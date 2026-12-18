const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { db } = require('../db');
const { requireAuth, requireRole, JWT_SECRET } = require('../middleware/auth');
const sec = require('../security');

const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 12);
const GENERIC_ERR = 'Credenciales inválidas';

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false });

function publicUser(u) {
  return {
    id: u.id,
    username: u.username,
    full_name: u.full_name,
    role: u.role,
    email: u.email || '',
    avatar_url: u.avatar_url || '',
    bio: u.bio || '',
    university: u.university || '',
    faculty: u.faculty || '',
    school: u.school || '',
    cycle: u.cycle || '',
    student_code: u.student_code || '',
    must_change_password: !!u.must_change_password
  };
}

function issueSession(req, res, user) {
  const token = jwt.sign(
    { id: user.id, username: user.username, full_name: user.full_name, role: user.role, tv: user.token_version || 1 },
    JWT_SECRET,
    { expiresIn: '12h' }
  );
  const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
  res.cookie('mitagi_token', token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: isHttps,
    maxAge: 12 * 3600 * 1000
  });
}

function finishLogin(req, res, user, method) {
  db.prepare('UPDATE users SET failed_attempts = 0, locked_until = 0 WHERE id = ?').run(user.id);
  sec.audit(db, user.id, 'LOGIN_OK', method, sec.clientIp(req));
  issueSession(req, res, user);
  return res.json({ user: publicUser(user) });
}

async function gateAfterAuth(req, res, user, method) {
  const ip = sec.clientIp(req);
  if ((user.role === 'docente' || user.role === 'admin') && !sec.isInLima(ip)) {
    if (user.totp_enabled && user.totp_secret) {
      const challenge = jwt.sign({ uid: user.id, purpose: 'totp', method }, JWT_SECRET, { expiresIn: '5m' });
      sec.audit(db, user.id, 'LOGIN_2FA_REQUIRED', `${method} fuera de Lima`, ip);
      return res.status(202).json({ need_totp: true, challenge });
    }
    const t = await sec.newTotpSecret(user.username);
    const challenge = jwt.sign({ uid: user.id, purpose: 'totp-setup', secret: t.secret, method }, JWT_SECRET, { expiresIn: '10m' });
    sec.audit(db, user.id, 'LOGIN_2FA_REQUIRED', `${method} fuera de Lima (enrolamiento)`, ip);
    return res.status(202).json({ need_totp_setup: true, challenge, qr: t.qr, secret: t.secret });
  }
  return finishLogin(req, res, user, method);
}

function registerFailure(req, user, why) {
  const ip = sec.clientIp(req);
  const attempts = (user.failed_attempts || 0) + 1;
  if (attempts >= sec.MAX_FAILED) {
    db.prepare('UPDATE users SET failed_attempts = 0, locked_until = ? WHERE id = ?').run(Date.now() + sec.LOCK_MS, user.id);
    sec.audit(db, user.id, 'ACCOUNT_LOCKED', why, ip);
  } else {
    db.prepare('UPDATE users SET failed_attempts = ? WHERE id = ?').run(attempts, user.id);
    sec.audit(db, user.id, 'LOGIN_FAIL', why, ip);
  }
}

const LOCKED_MSG = 'Cuenta bloqueada temporalmente. Intenta en unos minutos.';

router.get('/config', (req, res) => {
  res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || '' });
});

router.post('/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
  try {
    const key = String(username).trim();
    const user = db.prepare(
      "SELECT * FROM users WHERE LOWER(username) = LOWER(?) OR (email <> '' AND LOWER(email) = LOWER(?))"
    ).get(key, key);
    if (!user) {
      bcrypt.compareSync(String(password), DUMMY_HASH);
      sec.audit(db, null, 'LOGIN_FAIL', `usuario inexistente: ${key.slice(0, 40)}`, sec.clientIp(req));
      return res.status(401).json({ error: GENERIC_ERR });
    }
    if (sec.lockoutState(user, Date.now())) return res.status(423).json({ error: LOCKED_MSG });
    const ok = user.active && bcrypt.compareSync(String(password), user.password_hash);
    if (!ok) {
      if (user.active) registerFailure(req, user, 'password incorrecta');
      return res.status(401).json({ error: GENERIC_ERR });
    }
    return await gateAfterAuth(req, res, user, 'password');
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

router.post('/login/totp', loginLimiter, async (req, res) => {
  const { challenge, code } = req.body || {};
  try {
    let payload;
    try { payload = jwt.verify(String(challenge || ''), JWT_SECRET); } catch { return res.status(401).json({ error: 'Desafío expirado, inicia sesión de nuevo' }); }
    if (payload.purpose !== 'totp' && payload.purpose !== 'totp-setup') return res.status(401).json({ error: 'Desafío inválido' });
    const user = db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').get(payload.uid);
    if (!user) return res.status(401).json({ error: GENERIC_ERR });
    if (sec.lockoutState(user, Date.now())) return res.status(423).json({ error: LOCKED_MSG });
    const secret = payload.purpose === 'totp' ? user.totp_secret : payload.secret;
    if (!secret || !sec.verifyTotp(secret, code)) {
      registerFailure(req, user, 'codigo 2FA incorrecto');
      return res.status(401).json({ error: 'Código inválido' });
    }
    if (payload.purpose === 'totp-setup') {
      db.prepare('UPDATE users SET totp_secret = ?, totp_enabled = 1 WHERE id = ?').run(payload.secret, user.id);
      sec.audit(db, user.id, 'TOTP_ENROLLED', '', sec.clientIp(req));
    }
    return finishLogin(req, res, user, `${payload.method || 'password'}+totp`);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

router.post('/google', loginLimiter, async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return res.status(501).json({ error: 'Google no configurado' });
  try {
    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({ idToken: String((req.body || {}).credential || ''), audience: clientId });
    const p = ticket.getPayload();
    if (!p || p.email_verified !== true || !p.email) return res.status(401).json({ error: 'Correo de Google no verificado' });
    const user = db.prepare("SELECT * FROM users WHERE email <> '' AND LOWER(email) = LOWER(?) AND active = 1").get(p.email);
    if (!user) {
      sec.audit(db, null, 'LOGIN_FAIL', `google no registrado: ${p.email}`, sec.clientIp(req));
      return res.status(403).json({ error: 'Este correo no está registrado. Pide a soporte que lo vincule.' });
    }
    if (sec.lockoutState(user, Date.now())) return res.status(423).json({ error: LOCKED_MSG });
    return await gateAfterAuth(req, res, user, 'google');
  } catch (err) {
    res.status(401).json({ error: 'No se pudo verificar la cuenta de Google' });
  }
});

router.post('/logout', (req, res) => {
  try {
    const d = jwt.verify(req.cookies?.mitagi_token || '', JWT_SECRET);
    sec.audit(db, d.id, 'LOGOUT', '', sec.clientIp(req));
  } catch {}
  res.clearCookie('mitagi_token');
  res.json({ success: true });
});

router.post('/logout-all', requireAuth, (req, res) => {
  db.prepare('UPDATE users SET token_version = COALESCE(token_version, 1) + 1 WHERE id = ?').run(req.user.id);
  sec.audit(db, req.user.id, 'LOGOUT_ALL', '', sec.clientIp(req));
  res.clearCookie('mitagi_token');
  res.json({ success: true });
});

router.get('/me', requireAuth, (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(u) });
});

router.patch('/profile', requireAuth, (req, res) => {
  const b = req.body || {};
  const bio = typeof b.bio === 'string' ? b.bio.trim().slice(0, 280) : undefined;
  const avatar = typeof b.avatar_url === 'string' ? b.avatar_url.trim() : undefined;
  if (avatar !== undefined && avatar !== '' && (!/^data:image\/(jpeg|png|webp);base64,/.test(avatar) || avatar.length > 260000)) {
    return res.status(400).json({ error: 'Imagen inválida o demasiado grande (máx. 200 KB)' });
  }
  const sets = [];
  const vals = [];
  if (bio !== undefined) { sets.push('bio = ?'); vals.push(bio); }
  if (avatar !== undefined) { sets.push('avatar_url = ?'); vals.push(avatar); }
  if (!sets.length) return res.status(400).json({ error: 'Nada que actualizar' });
  vals.push(req.user.id);
  db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
  sec.audit(db, req.user.id, 'PROFILE_UPDATED', '', sec.clientIp(req));
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(updated) });
});

router.post('/change-password', requireAuth, (req, res) => {
  const { current_password, new_password } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(String(current_password || ''), u.password_hash)) {
    return res.status(401).json({ error: 'La contraseña actual no es correcta' });
  }
  const bad = sec.validatePasswordPolicy(new_password);
  if (bad) return res.status(400).json({ error: bad });
  if (new_password === current_password) return res.status(400).json({ error: 'La nueva contraseña debe ser distinta' });
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(bcrypt.hashSync(new_password, 12), u.id);
  db.prepare("UPDATE student_credentials SET temp_password_enc = '', status = 'activa', updated_at = CURRENT_TIMESTAMP WHERE user_id = ?").run(u.id);
  sec.audit(db, u.id, 'PASSWORD_CHANGED', '', sec.clientIp(req));
  res.json({ ok: true });
});

const USER_COLS = 'id, username, full_name, role, email, active, student_code, totp_enabled, must_change_password, locked_until, created_at';

function canManage(actor, target) {
  if (actor.role === 'admin') return true;
  return actor.role === 'docente' && target.role === 'estudiante';
}

router.get('/users', requireAuth, requireRole('admin', 'docente'), (req, res) => {
  const rows = req.user.role === 'admin'
    ? db.prepare(`SELECT ${USER_COLS} FROM users ORDER BY id ASC`).all()
    : db.prepare(`SELECT ${USER_COLS} FROM users WHERE role = 'estudiante' OR id = ? ORDER BY id ASC`).all(req.user.id);
  res.json({ users: rows });
});

router.post('/users', requireAuth, requireRole('admin', 'docente'), (req, res) => {
  const b = req.body || {};
  const username = String(b.username || '').trim();
  const full_name = String(b.full_name || '').trim();
  const role = String(b.role || '').trim();
  if (!/^[A-Za-z0-9._@-]{3,40}$/.test(username) || !full_name || !['docente', 'admin', 'estudiante'].includes(role)) {
    return res.status(400).json({ error: 'Datos inválidos (usuario 3-40 caracteres, nombre y rol requeridos)' });
  }
  if (req.user.role === 'docente' && role !== 'estudiante') {
    return res.status(403).json({ error: 'Un docente solo puede crear cuentas de estudiante' });
  }
  let password = b.password ? String(b.password) : '';
  if (password) {
    const bad = sec.validatePasswordPolicy(password);
    if (bad) return res.status(400).json({ error: bad });
  } else {
    password = sec.generateTempPassword();
  }
  try {
    const info = db.prepare(
      'INSERT INTO users (username, full_name, role, password_hash, email, student_code, must_change_password) VALUES (?, ?, ?, ?, ?, ?, 1)'
    ).run(username, full_name, role, bcrypt.hashSync(password, 12), String(b.email || '').trim(), String(b.student_code || '').trim());
    sec.audit(db, req.user.id, 'USER_CREATED', `${username} (${role})`, sec.clientIp(req));
    const user = db.prepare(`SELECT ${USER_COLS} FROM users WHERE id = ?`).get(info.lastInsertRowid);
    res.status(201).json({ user, temp_password: password });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ error: 'El usuario ya existe' });
    console.error(err);
    res.status(500).json({ error: 'Error al crear usuario' });
  }
});

router.patch('/users/:id', requireAuth, requireRole('admin', 'docente'), (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id));
  if (!target) return res.status(404).json({ error: 'No encontrado' });
  if (!canManage(req.user, target)) return res.status(403).json({ error: 'Permisos insuficientes' });
  const b = req.body || {};
  const self = target.id === req.user.id;
  const sets = [];
  const vals = [];
  if (typeof b.full_name === 'string' && b.full_name.trim()) { sets.push('full_name = ?'); vals.push(b.full_name.trim()); }
  if (typeof b.email === 'string') { sets.push('email = ?'); vals.push(b.email.trim()); }
  if (typeof b.student_code === 'string') { sets.push('student_code = ?'); vals.push(b.student_code.trim()); }
  if (b.active !== undefined) {
    if (self && !Number(b.active)) return res.status(400).json({ error: 'No puedes desactivarte a ti mismo' });
    sets.push('active = ?'); vals.push(Number(b.active) ? 1 : 0);
  }
  if (b.role !== undefined) {
    if (req.user.role !== 'admin' || self || !['docente', 'admin', 'estudiante'].includes(b.role)) {
      return res.status(403).json({ error: 'No puedes cambiar ese rol' });
    }
    sets.push('role = ?'); vals.push(b.role);
  }
  if (!sets.length) return res.status(400).json({ error: 'Nada que actualizar' });
  vals.push(target.id);
  db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
  const left = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active = 1").get().n;
  if (left === 0) {
    db.prepare('UPDATE users SET role = ?, active = ? WHERE id = ?').run(target.role, target.active, target.id);
    return res.status(400).json({ error: 'Debe existir al menos un administrador activo' });
  }
  sec.audit(db, req.user.id, 'USER_UPDATED', `${target.username}: ${sets.map(s => s.split(' ')[0]).join(',')}`, sec.clientIp(req));
  res.json({ user: db.prepare(`SELECT ${USER_COLS} FROM users WHERE id = ?`).get(target.id) });
});

router.post('/users/:id/reset-password', requireAuth, requireRole('admin', 'docente'), (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id));
  if (!target) return res.status(404).json({ error: 'No encontrado' });
  if (!canManage(req.user, target)) return res.status(403).json({ error: 'Permisos insuficientes' });
  const temp = sec.generateTempPassword();
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1, failed_attempts = 0, locked_until = 0 WHERE id = ?')
    .run(bcrypt.hashSync(temp, 12), target.id);
  sec.audit(db, req.user.id, 'PASSWORD_RESET', target.username, sec.clientIp(req));
  res.json({ temp_password: temp });
});

router.post('/users/:id/reset-2fa', requireAuth, requireRole('admin'), (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id));
  if (!target) return res.status(404).json({ error: 'No encontrado' });
  db.prepare("UPDATE users SET totp_secret = '', totp_enabled = 0 WHERE id = ?").run(target.id);
  sec.audit(db, req.user.id, 'TOTP_RESET', target.username, sec.clientIp(req));
  res.json({ ok: true });
});

router.post('/users/:id/unlock', requireAuth, requireRole('admin', 'docente'), (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id));
  if (!target) return res.status(404).json({ error: 'No encontrado' });
  if (!canManage(req.user, target)) return res.status(403).json({ error: 'Permisos insuficientes' });
  db.prepare('UPDATE users SET failed_attempts = 0, locked_until = 0 WHERE id = ?').run(target.id);
  sec.audit(db, req.user.id, 'ACCOUNT_UNLOCKED', target.username, sec.clientIp(req));
  res.json({ ok: true });
});

router.post('/users/bulk', requireAuth, requireRole('admin', 'docente'), (req, res) => {
  const list = Array.isArray((req.body || {}).students) ? req.body.students.slice(0, 500) : [];
  if (!list.length) return res.status(400).json({ error: 'Lista vacía' });
  const created = [];
  const skipped = [];
  const insert = db.prepare(
    "INSERT INTO users (username, full_name, role, password_hash, email, student_code, must_change_password) VALUES (?, ?, 'estudiante', ?, ?, ?, 1)"
  );
  db.transaction(() => {
    list.forEach(s => {
      const code = String(s.code || '').trim().replace(/[^A-Za-z0-9._@-]/g, '');
      const name = String(s.name || '').trim();
      if (code.length < 3 || !name) return;
      if (db.prepare('SELECT 1 FROM users WHERE LOWER(username) = LOWER(?)').get(code)) { skipped.push(code); return; }
      const pw = sec.generateTempPassword();
      insert.run(code, name, bcrypt.hashSync(pw, 12), String(s.email || '').trim(), code);
      created.push({ code, name, username: code, password: pw });
    });
  })();
  sec.audit(db, req.user.id, 'BULK_STUDENTS', `${created.length} creados, ${skipped.length} omitidos`, sec.clientIp(req));
  res.json({ created, skipped });
});

router.get('/audit', requireAuth, requireRole('admin', 'docente'), (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 200, 1), 500);
  const extra = req.user.role === 'admin' ? '' : "WHERE (u.role IS NULL OR u.role <> 'admin')";
  const logs = db.prepare(
    `SELECT a.id, a.action, a.details, a.ip, a.created_at, u.username, u.full_name FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id ${extra} ORDER BY a.id DESC LIMIT ?`
  ).all(limit);
  res.json({ logs });
});

module.exports = router;

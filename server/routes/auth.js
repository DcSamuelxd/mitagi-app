const express = require('express');
const router = express.Router();

const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../db');
const { requireAuth, requireRole, JWT_SECRET } = require('../middleware/auth');

function ensureUsersRoleConstraint() {
  try {
    const row = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get();
    if (row && row.sql && !row.sql.includes("'estudiante'")) {
      db.transaction(() => {
        db.exec(`
          CREATE TABLE users_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            full_name TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('docente', 'admin', 'estudiante')),
            password_hash TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          );
          INSERT INTO users_new (id, username, full_name, role, password_hash, created_at)
          SELECT id, username, full_name, role, password_hash, created_at FROM users;
          DROP TABLE users;
          ALTER TABLE users_new RENAME TO users;
        `);
      })();
    }
  } catch (err) {
    console.error('Error migrating users table:', err);
  }
}
ensureUsersRoleConstraint();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15
});

router.post('/login', loginLimiter, (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
  }

  try {
    const user = db.prepare('SELECT id, username, full_name, role, password_hash FROM users WHERE LOWER(username) = LOWER(?)').get(String(username).trim());
    if (!user) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }
    const match = bcrypt.compareSync(String(password), user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const payload = {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role
    };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '12h' });

    res.cookie('mitagi_token', token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 12 * 3600 * 1000
    });

    try {
      db.prepare('INSERT INTO audit_logs (user_id, action, details, ip) VALUES (?, ?, ?, ?)').run(
        user.id,
        'LOGIN',
        `Inicio de sesión (${user.role})`,
        req.ip || ''
      );
    } catch {}

    return res.json({ user: payload });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('mitagi_token');
  res.json({ success: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.get('/users', requireAuth, requireRole('admin', 'docente'), (req, res) => {
  try {
    const users = db.prepare('SELECT id, username, full_name, role, created_at FROM users ORDER BY id ASC').all();
    res.json({ users });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al listar usuarios' });
  }
});

router.post('/users', requireAuth, requireRole('admin', 'docente'), (req, res) => {
  const { username, full_name, role, password } = req.body || {};
  const cleanUser = String(username || '').trim();
  const cleanName = String(full_name || '').trim();
  const cleanRole = String(role || '').trim();
  const cleanPass = String(password || '');

  if (!cleanUser || !cleanName || !['docente', 'admin', 'estudiante'].includes(cleanRole) || cleanPass.length < 8) {
    return res.status(400).json({ error: 'Datos inválidos (contraseña mínimo 8 caracteres)' });
  }

  try {
    const hash = bcrypt.hashSync(cleanPass, 10);
    const info = db.prepare('INSERT INTO users (username, full_name, role, password_hash) VALUES (?, ?, ?, ?)').run(
      cleanUser,
      cleanName,
      cleanRole,
      hash
    );
    const created = db.prepare('SELECT id, username, full_name, role, created_at FROM users WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ user: created });
  } catch (err) {
    if (String(err.message || '').includes('UNIQUE')) {
      return res.status(409).json({ error: 'El usuario ya existe' });
    }
    console.error(err);
    res.status(500).json({ error: 'Error al crear usuario' });
  }
});

module.exports = router;

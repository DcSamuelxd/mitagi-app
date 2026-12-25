const crypto = require('crypto');
const geoip = require('geoip-lite');
const { authenticator } = require('otplib');
const qrcode = require('qrcode');
const fs = require('fs');
const path = require('path');

authenticator.options = { window: 1 };

const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;

function migrateRoleCheck(db, originalSql) {
  const cols = db.prepare('PRAGMA table_info(users)').all();
  const colNames = cols.map(c => `"${c.name}"`).join(', ');
  let roleValues = "'admin','docente','estudiante'";
  const m = originalSql.match(/CHECK\s*\(\s*role\s*IN\s*\(([^)]*)\)\s*\)/i);
  if (m) {
    const vals = m[1].split(',').map(v => v.trim()).filter(Boolean);
    if (!vals.some(v => /^['"]estudiante['"]$/i.test(v))) vals.push("'estudiante'");
    roleValues = vals.join(',');
  }
  const colDefs = cols.map(c => {
    let d = `"${c.name}" ${c.type || ''}`;
    if (c.notnull) d += ' NOT NULL';
    if (c.dflt_value !== null && c.dflt_value !== undefined) d += ` DEFAULT ${c.dflt_value}`;
    if (c.pk) d += ' PRIMARY KEY';
    if (c.name === 'username') d += ' UNIQUE';
    return d;
  }).join(', ');
  db.exec('BEGIN');
  try {
    db.exec('ALTER TABLE users RENAME TO users_migrate_backup');
    db.exec(`CREATE TABLE users (${colDefs}, CHECK (role IN (${roleValues})))`);
    db.exec(`INSERT INTO users (${colNames}) SELECT ${colNames} FROM users_migrate_backup`);
    db.exec('DROP TABLE users_migrate_backup');
    db.exec('COMMIT');
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch {}
    throw e;
  }
}

function migrate(db) {
  try {
    const row = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get();
    if (row && row.sql && /CHECK\s*\([^)]*role[^)]*\)/i.test(row.sql) && !/'estudiante'/i.test(row.sql)) {
      migrateRoleCheck(db, row.sql);
    }
  } catch {}

  const required = [
    { name: 'email', def: "TEXT DEFAULT ''" },
    { name: 'active', def: 'INTEGER NOT NULL DEFAULT 1' },
    { name: 'must_change_password', def: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'failed_attempts', def: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'locked_until', def: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'totp_secret', def: "TEXT DEFAULT ''" },
    { name: 'totp_enabled', def: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'student_code', def: "TEXT DEFAULT ''" },
    { name: 'token_version', def: 'INTEGER NOT NULL DEFAULT 1' },
    { name: 'avatar_url', def: "TEXT DEFAULT ''" },
    { name: 'bio', def: "TEXT DEFAULT ''" },
    { name: 'temp_password_hint', def: "TEXT DEFAULT ''" }
  ];

  const existing = new Set();
  try {
    db.prepare('PRAGMA table_info(users)').all().forEach(c => existing.add(c.name));
  } catch {}

  required.forEach(col => {
    if (!existing.has(col.name)) {
      try { db.exec(`ALTER TABLE users ADD COLUMN ${col.name} ${col.def}`); } catch {}
    }
  });

  try { db.exec('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)'); } catch {}
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at)'); } catch {}
  try { db.exec('CREATE TABLE IF NOT EXISTS site_settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)'); } catch {}
  try { db.prepare("UPDATE users SET full_name = 'Víctor Samuel Castro Delgado' WHERE role = 'admin' AND full_name LIKE 'Soporte DC Corp%'").run(); } catch {}
}

function clientIp(req) {
  let ip = req.ip || '';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  return ip;
}

function isInLima(ip) {
  if (!ip) return false;
  if (ip === '::1' || ip === '127.0.0.1' || ip.startsWith('127.') || ip.startsWith('10.') || ip.startsWith('192.168.')) return true;
  if (ip.startsWith('172.')) {
    const parts = ip.split('.');
    const second = parseInt(parts[1], 10);
    if (!isNaN(second) && second >= 16 && second <= 31) return true;
  }
  try {
    const geo = geoip.lookup(ip);
    if (!geo) return false;
    if (geo.country !== 'PE') return false;
    const city = String(geo.city || '');
    const region = String(geo.region || '');
    if (/lima|callao/i.test(city)) return true;
    return ['LIM', 'LMA', 'CAL'].includes(region);
  } catch {
    return false;
  }
}

function generateTempPassword() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '#@$%&*+-';
  const all = upper + lower + digits + symbols;
  const pw = [];
  pw.push(upper[crypto.randomInt(upper.length)]);
  pw.push(lower[crypto.randomInt(lower.length)]);
  pw.push(digits[crypto.randomInt(digits.length)]);
  pw.push(symbols[crypto.randomInt(symbols.length)]);
  for (let i = pw.length; i < 14; i++) pw.push(all[crypto.randomInt(all.length)]);
  for (let i = pw.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    const tmp = pw[i];
    pw[i] = pw[j];
    pw[j] = tmp;
  }
  return pw.join('');
}

function validatePasswordPolicy(pw) {
  if (typeof pw !== 'string') return 'La contraseña debe ser un texto';
  if (pw.length < 10) return 'La contraseña debe tener al menos 10 caracteres';
  if (pw.length > 128) return 'La contraseña no puede exceder 128 caracteres';
  if (!/[A-Za-z]/.test(pw)) return 'La contraseña debe contener al menos una letra';
  if (!/[0-9]/.test(pw)) return 'La contraseña debe contener al menos un dígito';
  return null;
}

function audit(db, userId, action, details, ip) {
  try {
    const d = typeof details === 'string' ? details : details == null ? '' : JSON.stringify(details);
    db.prepare('INSERT INTO audit_logs (user_id, action, details, ip) VALUES (?, ?, ?, ?)').run(userId, action, d, ip);
  } catch {}
}

async function newTotpSecret(accountName) {
  const secret = authenticator.generateSecret();
  const otpauth = authenticator.keyuri(accountName, 'MITAGI', secret);
  const qr = await qrcode.toDataURL(otpauth);
  return { secret, otpauth, qr };
}

function verifyTotp(secret, code) {
  try {
    const clean = String(code || '').replace(/\s/g, '');
    return authenticator.verify({ token: clean, secret });
  } catch {
    return false;
  }
}

function getJwtSecret() {
  const env = process.env.JWT_SECRET;
  if (env && env.length >= 32 && !env.includes('cambiar_por')) return env;
  const dir = path.join(__dirname, 'data');
  const file = path.join(dir, '.jwt_secret');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(file)) {
    const secret = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(file, secret, { mode: 0o600 });
    return secret;
  }
  return fs.readFileSync(file, 'utf8').trim();
}

function lockoutState(user, now) {
  return !!(user && user.locked_until > now);
}

module.exports = { migrate, clientIp, isInLima, generateTempPassword, validatePasswordPolicy, audit, newTotpSecret, verifyTotp, getJwtSecret, lockoutState, MAX_FAILED, LOCK_MS };

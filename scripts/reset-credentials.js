require('dotenv').config();
const bcrypt = require('bcryptjs');
const { db, initSchema } = require('../server/db');
const sec = require('../server/security');

initSchema();
sec.migrate(db);

const args = process.argv.slice(2);
const argVal = (name) => {
  const a = args.find(x => x.startsWith(`--${name}=`));
  return a ? a.split('=').slice(1).join('=').trim() : null;
};

const users = [
  { username: 'mtarazona', full_name: 'Mg. Miguel Ángel Tarazona Giraldo', role: 'docente', email: argVal('email-docente') },
  { username: 'dccorp', full_name: 'Soporte DC Corp (Administrador)', role: 'admin', email: argVal('email-admin') }
];

const rows = [];
users.forEach(u => {
  const temp = sec.generateTempPassword();
  const hash = bcrypt.hashSync(temp, 12);
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(u.username);
  if (exists) {
    db.prepare(
      'UPDATE users SET password_hash = ?, must_change_password = 1, active = 1, failed_attempts = 0, locked_until = 0, email = COALESCE(?, email) WHERE username = ?'
    ).run(hash, u.email, u.username);
  } else {
    db.prepare(
      "INSERT INTO users (username, full_name, role, password_hash, email, active, must_change_password) VALUES (?, ?, ?, ?, ?, 1, 1)"
    ).run(u.username, u.full_name, u.role, hash, u.email || '');
  }
  sec.audit(db, exists ? exists.id : null, 'CREDENTIALS_RESET', u.username, 'cli');
  rows.push({ Usuario: u.username, Rol: u.role, 'Contraseña temporal': temp });
});

console.table(rows);
console.log('Guarda estas credenciales ahora. En el primer ingreso se te pedirá cambiarlas. No se guardan en ningún archivo.');

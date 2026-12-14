require('dotenv').config();
const { db, initSchema } = require('../server/db');
const sec = require('../server/security');

initSchema();
sec.migrate(db);

const mode = db.pragma('journal_mode', { simple: true });
console.log(`journal_mode: ${mode}`);
console.log('Base de datos inicializada correctamente');

const total = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
if (total === 0) {
  console.log('No hay usuarios. Ejecuta: npm run reset-credentials  (genera contraseñas temporales aleatorias).');
}

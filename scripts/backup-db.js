require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { db } = require('../server/db');

let keep = 14;
process.argv.slice(2).forEach(arg => {
  if (arg.startsWith('--keep=')) {
    const n = parseInt(arg.split('=')[1], 10);
    if (!isNaN(n) && n > 0) keep = n;
  }
});

const backupDir = path.join(__dirname, '../server/data/backups');
fs.mkdirSync(backupDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1_$2');
const backupPath = path.join(backupDir, `mitagi_${stamp}.sqlite`);

(async () => {
  try {
    await db.backup(backupPath);
    const files = fs.readdirSync(backupDir).filter(f => f.endsWith('.sqlite')).sort();
    files.slice(0, Math.max(0, files.length - keep)).forEach(f => fs.unlinkSync(path.join(backupDir, f)));
    const retained = fs.readdirSync(backupDir).filter(f => f.endsWith('.sqlite')).length;
    console.log(`Backup creado: ${backupPath}`);
    console.log(`Backups conservados: ${retained}`);
    process.exit(0);
  } catch (err) {
    console.error('Error al crear backup:', err);
    process.exit(1);
  }
})();

const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'mitagi_prod.sqlite');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function ensureColumns(table, columns) {
  const existing = new Set(
    db.prepare(`PRAGMA table_info(${table})`).all().map((col) => col.name)
  );
  for (const [name, def] of columns) {
    if (!existing.has(name)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${def}`);
    }
  }
}

function initSchema() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  db.exec(sql);

  ensureColumns('users', [
    ['university', "TEXT DEFAULT ''"],
    ['faculty', "TEXT DEFAULT ''"],
    ['school', "TEXT DEFAULT ''"],
    ['cycle', "TEXT DEFAULT ''"],
    ['student_code', "TEXT DEFAULT ''"],
    ['must_change_password', 'INTEGER DEFAULT 0']
  ]);

  ensureColumns('enrollments', [
    ['university', "TEXT DEFAULT ''"],
    ['faculty', "TEXT DEFAULT ''"],
    ['school', "TEXT DEFAULT ''"],
    ['cycle', "TEXT DEFAULT ''"],
    ['user_id', 'INTEGER REFERENCES users(id) ON DELETE SET NULL']
  ]);

  try {
    db.exec(`
      DELETE FROM courses
      WHERE id NOT IN (SELECT MIN(id) FROM courses GROUP BY university, code, section)
        AND id NOT IN (SELECT DISTINCT course_id FROM enrollments)
    `);
  } catch {}
}

module.exports = { db, initSchema };

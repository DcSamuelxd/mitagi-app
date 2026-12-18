const express = require('express');
const router = express.Router();
const os = require('os');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const sec = require('../security');

const DB_PATH = path.join(__dirname, '../data/mitagi_prod.sqlite');
const BACKUP_DIR = path.join(__dirname, '../data/backups');

router.use(requireAuth, requireRole('admin'));

function listBackups() {
  try {
    if (!fs.existsSync(BACKUP_DIR)) return [];
    return fs.readdirSync(BACKUP_DIR)
      .filter(f => /^mitagi_\d{8}_\d{6}\.sqlite$/.test(f))
      .map(name => {
        const st = fs.statSync(path.join(BACKUP_DIR, name));
        return { name, bytes: st.size, mtime: st.mtime.toISOString() };
      })
      .sort((a, b) => b.name.localeCompare(a.name));
  } catch {
    return [];
  }
}

router.get('/metrics', (req, res) => {
  try {
    const cpus = os.cpus()?.length || 1;
    const loadavg = os.loadavg();
    const loadPct = Math.min(100, Math.round((loadavg[0] / cpus) * 100));
    const totalBytes = os.totalmem();
    const freeBytes = os.freemem();
    const usedBytes = Math.max(0, totalBytes - freeBytes);
    const usedPct = totalBytes ? Math.round((usedBytes / totalBytes) * 100) : 0;
    const mem = process.memoryUsage();

    let fileBytes = 0;
    try { fileBytes = fs.statSync(DB_PATH).size; } catch {}
    const journalMode = db.pragma('journal_mode', { simple: true });

    const roleRows = db.prepare('SELECT role, COUNT(*) AS n FROM users GROUP BY role').all();
    const countsByRole = Object.fromEntries(roleRows.map(r => [r.role, r.n]));
    const usersTotal = roleRows.reduce((s, r) => s + r.n, 0);
    const auditLogs = db.prepare('SELECT COUNT(*) AS n FROM audit_logs').get().n;
    const appRow = db.prepare('SELECT LENGTH(state_json) AS bytes, updated_at FROM app_state WHERE id = 1').get();

    res.json({
      cpus,
      loadavg,
      loadPct,
      totalBytes,
      usedBytes,
      usedPct,
      nodeRssBytes: mem.rss,
      nodeHeapBytes: mem.heapUsed,
      uptimeSec: Math.floor(os.uptime()),
      nodeUptimeSec: Math.floor(process.uptime()),
      nodeVersion: process.version,
      platform: `${os.platform()} ${os.arch()}`,
      db: {
        fileBytes,
        journalMode,
        counts: {
          users: usersTotal,
          admins: countsByRole.admin || 0,
          docentes: countsByRole.docente || 0,
          estudiantes: countsByRole.estudiante || 0,
          auditLogs,
          appStateBytes: appRow ? appRow.bytes : 0,
          appStateUpdatedAt: appRow ? appRow.updated_at : null
        },
        backups: listBackups()
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al obtener métricas' });
  }
});

router.post('/backup', async (req, res) => {
  try {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1_$2');
    const file = `mitagi_${stamp}.sqlite`;
    await db.backup(path.join(BACKUP_DIR, file));
    sec.audit(db, req.user.id, 'DB_BACKUP', file, sec.clientIp(req));
    res.json({ ok: true, file });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al crear backup' });
  }
});

router.get('/backups/:name', (req, res) => {
  const name = String(req.params.name || '');
  if (!/^mitagi_\d{8}_\d{6}\.sqlite$/.test(name)) {
    return res.status(400).json({ error: 'Nombre de backup inválido' });
  }
  const full = path.join(BACKUP_DIR, name);
  if (!fs.existsSync(full)) return res.status(404).json({ error: 'Backup no encontrado' });
  sec.audit(db, req.user.id, 'DB_BACKUP_DOWNLOAD', name, sec.clientIp(req));
  res.download(full, name);
});

router.post('/db/vacuum', (req, res) => {
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.exec('VACUUM');
    sec.audit(db, req.user.id, 'DB_VACUUM', '', sec.clientIp(req));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al optimizar BD' });
  }
});

router.get('/audit-logs', (req, res) => {
  try {
    const action = String(req.query.action || '').trim();
    let sql = `
      SELECT a.id, a.action, a.details, a.ip, a.created_at, u.username, u.full_name
      FROM audit_logs a
      LEFT JOIN users u ON a.user_id = u.id
    `;
    const params = [];
    if (action) {
      sql += ' WHERE a.action = ?';
      params.push(action);
    }
    sql += ' ORDER BY a.id DESC LIMIT 100';
    const logs = db.prepare(sql).all(...params);
    res.json({ logs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error consultando auditoría' });
  }
});

const TEST_ACCOUNT_PROFILES = {
  UNFV: {
    university: 'UNFV',
    username: 'test_unfv',
    full_name: 'ALUMNO TESTEO UNFV',
    student_code: 'test_unfv',
    password: 'TestUnfv2026*',
    email: 'test_unfv@unfv.edu.pe',
    faculty: 'Ingeniería Electrónica e Informática',
    school: 'Ingeniería de Telecomunicaciones',
    cycle: 'IV'
  },
  UNMSM: {
    university: 'UNMSM',
    username: 'test_unmsm',
    full_name: 'ALUMNO TESTEO UNMSM',
    student_code: 'test_unmsm',
    password: 'TestUnmsm2026*',
    email: 'test_unmsm@unmsm.edu.pe',
    faculty: 'Ciencias Matemáticas',
    school: 'Matemática',
    cycle: 'IV'
  },
  UCV: {
    university: 'UCV',
    username: 'test_ucv',
    full_name: 'ALUMNO TESTEO UCV',
    student_code: 'test_ucv',
    password: 'TestUcv2026*',
    email: 'test_ucv@ucv.edu.pe',
    faculty: 'Ingeniería y Arquitectura',
    school: 'Ingeniería Industrial',
    cycle: 'IV'
  }
};

router.get('/test-accounts', (req, res) => {
  try {
    const accounts = db.prepare(`
      SELECT id, username, full_name, university, faculty, school, cycle, student_code, email, created_at
      FROM users
      WHERE username IN ('test_unfv', 'test_unmsm', 'test_ucv')
      ORDER BY university ASC
    `).all();
    res.json({ accounts });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error consultando cuentas de testeo' });
  }
});

router.post('/test-accounts', (req, res) => {
  try {
    const reqUni = String(req.body?.university || 'ALL').toUpperCase();
    const targets = reqUni === 'ALL'
      ? Object.values(TEST_ACCOUNT_PROFILES)
      : (TEST_ACCOUNT_PROFILES[reqUni] ? [TEST_ACCOUNT_PROFILES[reqUni]] : []);
    if (!targets.length) {
      return res.status(400).json({ error: 'Universidad inválida (use UNFV, UNMSM, UCV o ALL)' });
    }

    const created = [];
    const tx = db.transaction(() => {
      for (const cfg of targets) {
        const hash = bcrypt.hashSync(cfg.password, 10);
        const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(cfg.username);
        let userId;
        if (existing) {
          db.prepare(`
            UPDATE users SET
              full_name = ?, role = 'estudiante', password_hash = ?, email = ?,
              university = ?, faculty = ?, school = ?, cycle = ?, student_code = ?,
              must_change_password = 0, active = 1, failed_attempts = 0, locked_until = 0
            WHERE id = ?
          `).run(
            cfg.full_name, hash, cfg.email,
            cfg.university, cfg.faculty, cfg.school, cfg.cycle, cfg.student_code,
            existing.id
          );
          userId = existing.id;
        } else {
          const info = db.prepare(`
            INSERT INTO users (username, full_name, role, password_hash, email, university, faculty, school, cycle, student_code, must_change_password, active)
            VALUES (?, ?, 'estudiante', ?, ?, ?, ?, ?, ?, ?, 0, 1)
          `).run(
            cfg.username, cfg.full_name, hash, cfg.email,
            cfg.university, cfg.faculty, cfg.school, cfg.cycle, cfg.student_code
          );
          userId = info.lastInsertRowid;
        }

        const firstCourse = db.prepare('SELECT id FROM courses WHERE university = ? ORDER BY id ASC LIMIT 1').get(cfg.university);
        if (firstCourse) {
          db.prepare(`
            INSERT INTO enrollments (course_id, student_code, full_name, email, university, faculty, school, cycle, user_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(course_id, student_code) DO UPDATE SET
              full_name = excluded.full_name,
              user_id = excluded.user_id
          `).run(firstCourse.id, cfg.student_code, cfg.full_name, cfg.email, cfg.university, cfg.faculty, cfg.school, cfg.cycle, userId);
        }

        created.push({
          id: userId,
          university: cfg.university,
          username: cfg.username,
          password: cfg.password,
          full_name: cfg.full_name,
          email: cfg.email,
          faculty: cfg.faculty,
          school: cfg.school,
          cycle: cfg.cycle
        });
      }
      sec.audit(db, req.user.id, 'CREATE_TEST_ACCOUNT', reqUni, sec.clientIp(req));
    });
    tx();
    res.json({ ok: true, accounts: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error creando cuentas de testeo' });
  }
});

router.delete('/test-accounts', (req, res) => {
  try {
    let deleted = 0;
    const tx = db.transaction(() => {
      db.prepare("DELETE FROM enrollments WHERE student_code IN ('test_unfv', 'test_unmsm', 'test_ucv')").run();
      const info = db.prepare("DELETE FROM users WHERE username IN ('test_unfv', 'test_unmsm', 'test_ucv')").run();
      deleted = info.changes || 0;
      sec.audit(db, req.user.id, 'DELETE_TEST_ACCOUNTS', `deleted=${deleted}`, sec.clientIp(req));
    });
    tx();
    res.json({ ok: true, deleted });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error eliminando cuentas de testeo' });
  }
});

module.exports = router;

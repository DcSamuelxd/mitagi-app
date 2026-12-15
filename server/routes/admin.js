const express = require('express');
const router = express.Router();
const os = require('os');
const fs = require('fs');
const path = require('path');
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

module.exports = router;

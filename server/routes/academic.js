const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const query = async (sql, params = []) => {
  const res = await db.query(sql, params);
  return res && res.rows !== undefined ? res.rows : res;
};

const toFixed2 = (n) => Number((n || 0).toFixed(2));

const numberToWords = (n) => {
  const v = Math.round(Math.max(0, Math.min(20, Number(n) || 0)));
  const words = [
    'cero','uno','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez',
    'once','doce','trece','catorce','quince','dieciséis','diecisiete','dieciocho','diecinueve','veinte'
  ];
  return words[v] || 'cero';
};

const computeStudentMetrics = (gradeRow, attRows, course) => {
  const g = gradeRow || {};
  const p = [g.p1, g.p2, g.p3, g.p4].filter(x => x != null).map(Number);
  let pracAvg = 0;
  if (p.length > 0) {
    if (course && course.drop_lowest_practice === 1 && p.length >= 4) {
      const sorted = p.slice().sort((a, b) => a - b);
      sorted.shift();
      pracAvg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    } else {
      pracAvg = p.reduce((a, b) => a + b, 0) / p.length;
    }
  }

  let ep = g.ep != null ? Number(g.ep) : 0;
  let ef = g.ef != null ? Number(g.ef) : 0;
  const isUnfv = course && String(course.university || '').toUpperCase() === 'UNFV';
  const sustiVal = (!isUnfv && g.susti != null) ? Number(g.susti) : null;
  if (sustiVal != null && sustiVal > Math.min(ep, ef)) {
    if (ep <= ef) ep = sustiVal;
    else ef = sustiVal;
  }

  const expo = g.expo != null ? Number(g.expo) : 0;
  const baseAvg = 0.30 * pracAvg + 0.30 * ep + 0.30 * ef + 0.10 * expo;
  const finalAvg = toFixed2(baseAvg);

  let pres = 0, aus = 0, tard = 0;
  (attRows || []).forEach((a) => {
    if (a.status === 'P') pres += 1;
    else if (a.status === 'A') aus += 1;
    else if (a.status === 'L') tard += 1;
  });
  const totalSesiones = (course && course.total_sessions != null) ? Number(course.total_sessions) : (attRows || []).length;
  const faltasEfectivas = aus + Math.floor(tard / 3);
  const inhabilitado = totalSesiones > 0 && (faltasEfectivas / totalSesiones) > 0.30;

  let estado;
  if (inhabilitado) {
    estado = 'INHABILITADO';
  } else if (g.aplazado === 1 || g.aplazado === true) {
    estado = 'APLAZADO';
  } else if (finalAvg >= 10.5) {
    estado = 'APROBADO';
  } else {
    estado = 'DESAPROBADO';
  }

  return {
    pracAvg: toFixed2(pracAvg),
    baseAvg: toFixed2(baseAvg),
    finalAvg,
    ep,
    ef,
    expo,
    susti: sustiVal,
    aplazado: g.aplazado === 1 || g.aplazado === true,
    pres,
    aus,
    tard,
    faltasEfectivas,
    totalSesiones,
    inhabilitado,
    estado,
    nota: numberToWords(finalAvg)
  };
};

const fetchGradeAndAttendance = async (enrollmentId) => {
  const [grade] = await query('SELECT * FROM grades WHERE enrollment_id = ?', [enrollmentId]);
  const att = await query('SELECT * FROM attendance WHERE enrollment_id = ? ORDER BY session_number', [enrollmentId]);
  return { grade, att };
};

router.get('/courses/:id/overview', requireAuth, async (req, res) => {
  try {
    const courseId = req.params.id;
    const courseRows = await query('SELECT * FROM courses WHERE id = ?', [courseId]);
    if (!courseRows.length) return res.status(404).json({ error: 'Curso no encontrado' });
    const course = courseRows[0];

    const enrollments = await query(
      'SELECT e.id, e.student_id, s.student_code, u.name AS student_name FROM enrollments e JOIN students s ON s.id = e.student_id JOIN users u ON u.id = s.user_id WHERE e.course_id = ?',
      [courseId]
    );

    const results = [];
    for (const e of enrollments) {
      const { grade, att } = await fetchGradeAndAttendance(e.id);
      const metrics = computeStudentMetrics(grade, att, course);
      results.push({ enrollment: e, metrics });
    }

    const totalStudents = results.length;
    const avgGrade = totalStudents ? toFixed2(results.reduce((a, b) => a + b.metrics.finalAvg, 0) / totalStudents) : 0;
    const approvedCount = results.filter(r => r.metrics.estado === 'APROBADO').length;
    const approvalRate = totalStudents ? toFixed2((approvedCount / totalStudents) * 100) : 0;
    const atRiskCount = results.filter(r => r.metrics.estado === 'DESAPROBADO' || r.metrics.estado === 'INHABILITADO').length;

    const segments = {
      approved: results.filter(r => r.metrics.estado === 'APROBADO').length,
      process: results.filter(r => r.metrics.estado === 'DESAPROBADO' || r.metrics.estado === 'APLAZADO').length,
      risk: results.filter(r => r.metrics.estado === 'INHABILITADO').length
    };

    const top5 = results
      .slice()
      .sort((a, b) => b.metrics.finalAvg - a.metrics.finalAvg)
      .slice(0, 5)
      .map(r => ({
        enrollment_id: r.enrollment.id,
        student_code: r.enrollment.student_code,
        student_name: r.enrollment.student_name,
        finalAvg: r.metrics.finalAvg,
        estado: r.metrics.estado
      }));

    res.json({ kpis: { totalStudents, avgGrade, approvalRate, atRiskCount }, segments, top5 });
  } catch (err) {
    res.status(500).json({ error: 'Error interno al procesar la solicitud académica' });
  }
});

router.get('/courses/:id/attendance', requireAuth, async (req, res) => {
  try {
    const enrollments = await query(
      'SELECT e.id AS enrollment_id, s.student_code FROM enrollments e JOIN students s ON s.id = e.student_id WHERE e.course_id = ?',
      [req.params.id]
    );
    const attendance = await query(
      'SELECT a.* FROM attendance a JOIN enrollments e ON e.id = a.enrollment_id WHERE e.course_id = ? ORDER BY a.enrollment_id, a.session_number',
      [req.params.id]
    );
    res.json({ enrollments, attendance });
  } catch (err) {
    res.status(500).json({ error: 'Error interno al procesar la solicitud académica' });
  }
});

router.put('/courses/:id/attendance', requireAuth, async (req, res) => {
  try {
    const { updates, markAllP, session_number } = req.body;
    const sql = 'INSERT INTO attendance (enrollment_id, session_number, status) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE status = VALUES(status)';
    if (markAllP && session_number != null) {
      const rows = await query('SELECT id FROM enrollments WHERE course_id = ?', [req.params.id]);
      for (const e of rows) {
        await db.query(sql, [e.id, session_number, 'P']);
      }
      return res.json({ ok: true, marked: rows.length, session_number });
    }
    if (Array.isArray(updates)) {
      for (const u of updates) {
        await db.query(sql, [u.enrollment_id, u.session_number, u.status]);
      }
      return res.json({ ok: true, updated: updates.length });
    }
    res.status(400).json({ error: 'Body inválido' });
  } catch (err) {
    res.status(500).json({ error: 'Error interno al procesar la solicitud académica' });
  }
});

router.get('/courses/:id/grades', requireAuth, async (req, res) => {
  try {
    const enrollments = await query(
      'SELECT e.id AS enrollment_id, s.student_code, u.name AS student_name FROM enrollments e JOIN students s ON s.id = e.student_id JOIN users u ON u.id = s.user_id WHERE e.course_id = ?',
      [req.params.id]
    );
    const course = (await query('SELECT * FROM courses WHERE id = ?', [req.params.id]))[0];
    const out = [];
    for (const e of enrollments) {
      const { grade, att } = await fetchGradeAndAttendance(e.enrollment_id);
      const metrics = computeStudentMetrics(grade, att, course);
      out.push({ ...e, grade, metrics });
    }
    res.json(out);
  } catch (err) {
    res.status(500).json({ error: 'Error interno al procesar la solicitud académica' });
  }
});

router.put('/courses/:id/grades', requireAuth, async (req, res) => {
  try {
    const { enrollment_id, p1, p2, p3, p4, ep, ef, expo, susti, aplazado } = req.body;
    if (!enrollment_id) return res.status(400).json({ error: 'enrollment_id requerido' });
    await db.query(
      `INSERT INTO grades (enrollment_id, p1, p2, p3, p4, ep, ef, expo, susti, aplazado)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE p1=VALUES(p1), p2=VALUES(p2), p3=VALUES(p3), p4=VALUES(p4), ep=VALUES(ep), ef=VALUES(ef), expo=VALUES(expo), susti=VALUES(susti), aplazado=VALUES(aplazado)`,
      [enrollment_id, p1, p2, p3, p4, ep, ef, expo, susti, aplazado]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Error interno al procesar la solicitud académica' });
  }
});

router.get('/courses/:id/ranking', requireAuth, async (req, res) => {
  try {
    const course = (await query('SELECT * FROM courses WHERE id = ?', [req.params.id]))[0];
    if (!course) return res.status(404).json({ error: 'Curso no encontrado' });

    const enrollments = await query(
      'SELECT e.id AS enrollment_id, s.student_code, u.name AS student_name FROM enrollments e JOIN students s ON s.id = e.student_id JOIN users u ON u.id = s.user_id WHERE e.course_id = ?',
      [req.params.id]
    );

    const ranking = [];
    for (const e of enrollments) {
      const { grade, att } = await fetchGradeAndAttendance(e.enrollment_id);
      const metrics = computeStudentMetrics(grade, att, course);
      ranking.push({ enrollment_id: e.enrollment_id, student_code: e.student_code, student_name: e.student_name, ...metrics });
    }

    ranking.sort((a, b) => b.finalAvg - a.finalAvg);

    const top3 = ranking.slice(0, 3);

    const distributionRanges = [
      { range: '0-10', count: ranking.filter(r => r.finalAvg >= 0 && r.finalAvg < 10).length },
      { range: '10-13', count: ranking.filter(r => r.finalAvg >= 10 && r.finalAvg < 13).length },
      { range: '13-16', count: ranking.filter(r => r.finalAvg >= 13 && r.finalAvg < 16).length },
      { range: '16-20', count: ranking.filter(r => r.finalAvg >= 16 && r.finalAvg <= 20).length }
    ];

    res.json({ top3, fullRanking: ranking, distributionRanges });
  } catch (err) {
    res.status(500).json({ error: 'Error interno al procesar la solicitud académica' });
  }
});

router.get('/courses/:id/materials', requireAuth, async (req, res) => {
  try {
    const materials = await query('SELECT * FROM course_materials WHERE course_id = ? ORDER BY uploaded_at DESC', [req.params.id]);
    res.json(materials);
  } catch (err) {
    res.status(500).json({ error: 'Error interno al procesar la solicitud académica' });
  }
});

router.post('/courses/:id/materials', requireAuth, async (req, res) => {
  try {
    const { title, url } = req.body;
    const r = await db.query('INSERT INTO course_materials (course_id, title, url) VALUES (?, ?, ?)', [req.params.id, title, url]);
    const id = r && r.insertId != null ? r.insertId : (r && r.id) || null;
    res.status(201).json({ id, course_id: req.params.id, title, url });
  } catch (err) {
    res.status(500).json({ error: 'Error interno al procesar la solicitud académica' });
  }
});

router.delete('/materials/:id', requireAuth, async (req, res) => {
  try {
    await db.query('DELETE FROM course_materials WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Error interno al procesar la solicitud académica' });
  }
});

router.post('/sync', requireAuth, async (req, res) => {
  let client;
  try {
    const { queue } = req.body;
    if (!Array.isArray(queue)) return res.status(400).json({ error: 'queue requerido' });

    const useTx = typeof db.getConnection === 'function';
    if (useTx) {
      client = await db.getConnection();
      await client.query('BEGIN');
    } else {
      await db.query('BEGIN');
    }

    const exec = (sql, params) => (useTx ? client.query(sql, params) : db.query(sql, params));

    for (const item of queue) {
      if (item.type === 'attendance') {
        const { course_id, payload } = item;
        if (!course_id || !payload) continue;
        if (payload.markAllP && payload.session_number != null) {
          const rows = await exec('SELECT id FROM enrollments WHERE course_id = ?', [course_id]);
          const arr = rows.rows || rows;
          for (const e of arr) {
            await exec('INSERT INTO attendance (enrollment_id, session_number, status) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE status = VALUES(status)', [e.id, payload.session_number, 'P']);
          }
        } else if (Array.isArray(payload.updates)) {
          for (const u of payload.updates) {
            await exec('INSERT INTO attendance (enrollment_id, session_number, status) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE status = VALUES(status)', [u.enrollment_id, u.session_number, u.status]);
          }
        }
      } else if (item.type === 'grade') {
        const { enrollment_id, p1, p2, p3, p4, ep, ef, expo, susti, aplazado } = item.payload || {};
        if (!enrollment_id) continue;
        await exec(
          `INSERT INTO grades (enrollment_id, p1, p2, p3, p4, ep, ef, expo, susti, aplazado)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE p1=VALUES(p1), p2=VALUES(p2), p3=VALUES(p3), p4=VALUES(p4), ep=VALUES(ep), ef=VALUES(ef), expo=VALUES(expo), susti=VALUES(susti), aplazado=VALUES(aplazado)`,
          [enrollment_id, p1, p2, p3, p4, ep, ef, expo, susti, aplazado]
        );
      }
    }

    if (useTx) await client.query('COMMIT');
    else await db.query('COMMIT');

    res.json({ ok: true, processed: queue.length });
  } catch (err) {
    try {
      if (client) await client.query('ROLLBACK');
      else await db.query('ROLLBACK');
    } catch (_) {}
    res.status(500).json({ error: 'Error interno al procesar la solicitud académica' });
  } finally {
    if (client && client.release) client.release();
  }
});

router.get('/student-portal', requireAuth, (req, res) => {
  try {
    const row = db.prepare('SELECT state_json FROM app_state WHERE id = 1').get();
    const state = row ? JSON.parse(row.state_json) : null;
    if (!state) return res.json({ student: null, courses: [] });
    const code = req.query.code || req.user.username;
    const filtered = stateForStudent(state, code);
    res.json({ student: filtered.students[0] || null, courses: filtered.courses || [], grades: filtered.grades, attendance: filtered.attendance });
  } catch (err) {
    res.status(500).json({ error: 'Error al consultar portal del estudiante' });
  }
});

function stateForStudent(state, studentCode) {
  if (!state) return state;
  const mine = (state.students || []).filter(s => String(s.code) === String(studentCode));
  const ids = new Set(mine.map(s => s.id));
  const pick = (obj) => {
    const out = {};
    Object.keys(obj || {}).forEach(cid => {
      out[cid] = {};
      Object.keys(obj[cid] || {}).forEach(k => {
        const v = obj[cid][k];
        if (ids.has(k)) out[cid][k] = v;
        else if (v && typeof v === 'object') {
          const inner = {};
          Object.keys(v).forEach(sid => { if (ids.has(sid)) inner[sid] = v[sid]; });
          if (Object.keys(inner).length) out[cid][k] = inner;
        }
      });
    });
    return out;
  };
  return { ...state, students: mine, grades: pick(state.grades), attendance: pick(state.attendance), authLogs: [], teacherBoxLatex: [] };
}

router.get('/state', requireAuth, (req, res) => {
  try {
    const row = db.prepare('SELECT state_json, updated_at FROM app_state WHERE id = 1').get();
    let state = row ? JSON.parse(row.state_json) : null;
    if (req.user.role === 'estudiante') {
      const u = db.prepare('SELECT student_code FROM users WHERE id = ?').get(req.user.id);
      state = stateForStudent(state, (u && u.student_code) || req.user.username);
    }
    res.json({ state, updated_at: row ? row.updated_at : null });
  } catch (err) {
    res.status(500).json({ error: 'Error al leer estado' });
  }
});

function syncRelationalTables(state) {
  try {
    const courses = Array.isArray(state?.courses) ? state.courses : [];
    const students = Array.isArray(state?.students) ? state.students : [];
    const insCourse = db.prepare(
      'INSERT OR IGNORE INTO courses (university, name, code, faculty, school, semester, section, weekly_sessions, drop_lowest_practice, schedule) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const findCourse = db.prepare('SELECT id FROM courses WHERE university = ? AND code = ? AND section = ?');
    const insEnroll = db.prepare('INSERT OR IGNORE INTO enrollments (course_id, student_code, full_name, email) VALUES (?, ?, ?, ?)');
    db.transaction(() => {
      courses.forEach(c => {
        if (!c?.university || !c?.code || !c?.name) return;
        const sec = c.section || 'A';
        insCourse.run(c.university, c.name, c.code, c.facultad || '', c.escuela || '', c.semestre || '', sec, c.frecuenciaSemanal === 2 ? 2 : 1, c.eliminarPracticaBaja === 'SI' ? 1 : 0, c.horario || '');
        const row = findCourse.get(c.university, c.code, sec);
        if (!row) return;
        students.filter(s => Array.isArray(s.courses) && s.courses.includes(c.id)).forEach(s => {
          if (s.code && s.name) insEnroll.run(row.id, String(s.code), s.name, s.email || '');
        });
      });
    })();
  } catch {}
}

router.put('/state', requireAuth, requireRole('docente', 'admin'), (req, res) => {
  try {
    const { state } = req.body;
    if (!state || typeof state !== 'object') {
      return res.status(400).json({ error: 'Estado inválido' });
    }
    const json = JSON.stringify(state);
    db.prepare(
      'INSERT INTO app_state (id, state_json, updated_at) VALUES (1, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET state_json = excluded.state_json, updated_at = CURRENT_TIMESTAMP'
    ).run(json);
    syncRelationalTables(state);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Error al guardar estado' });
  }
});

module.exports = router;

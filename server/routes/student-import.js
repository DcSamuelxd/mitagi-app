const express = require('express');
const router = express.Router();
const multer = require('multer');
const ExcelJS = require('exceljs');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { db } = require('../db');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = (file.originalname || '').split('.').pop().toLowerCase();
    const mime = file.mimetype || '';
    if (ext !== 'xlsx') {
      return cb(new Error('Solo se permiten archivos .xlsx'));
    }
    const allowedMimes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/octet-stream',
      'application/vnd.ms-excel',
      'application/zip',
      'application/x-zip-compressed'
    ];
    if (mime && !mime.startsWith('application/vnd.openxmlformats-officedocument.spreadsheetml') && !allowedMimes.includes(mime)) {
      return cb(new Error(`Tipo MIME de archivo inválido (${mime})`));
    }
    cb(null, true);
  }
});

function getEncKey() {
  const secret = process.env.CREDENTIAL_ENC_KEY || process.env.JWT_SECRET || 'mitagi-local-dev-key';
  return crypto.scryptSync(secret, 'mitagi-cred-salt', 32);
}

function encryptTempPassword(plain) {
  if (!plain) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptTempPassword(payload) {
  if (!payload || typeof payload !== 'string') return '';
  const parts = payload.split(':');
  if (parts.length !== 3) return '';
  try {
    const [ivHex, tagHex, encHex] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]);
    return dec.toString('utf8');
  } catch {
    return '';
  }
}

function sanitizeExcelCell(val) {
  const s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

function normalizeHeader(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function normalizeStudentCode(raw) {
  return String(raw || '').trim().replace(/\s+/g, '');
}

function generateTempPassword(code, mode, commonPassword) {
  if (mode === 'common' && commonPassword && String(commonPassword).trim().length >= 6) {
    return String(commonPassword).trim();
  }
  return `MTG-${code}`;
}

function cellToString(cellValue) {
  if (cellValue == null) return '';
  if (typeof cellValue === 'object') {
    if (cellValue.text) return String(cellValue.text).trim();
    if (Array.isArray(cellValue.richText)) {
      return cellValue.richText.map((r) => r.text || '').join('').trim();
    }
    if (cellValue.result != null) return String(cellValue.result).trim();
  }
  return String(cellValue).trim();
}

function resolveOrEnsureCourse(rawId, meta = {}) {
  const idStr = String(rawId || '').trim();
  if (/^\d+$/.test(idStr)) {
    const byId = db.prepare('SELECT * FROM courses WHERE id = ?').get(Number(idStr));
    if (byId) return byId;
  }

  const codeCandidate = String(meta.code || idStr).trim();
  if (codeCandidate) {
    const byCode = db.prepare('SELECT * FROM courses WHERE code = ?').get(codeCandidate);
    if (byCode) return byCode;
  }

  let stateCourse = null;
  try {
    const st = db.prepare('SELECT state_json FROM app_state WHERE id = 1').get();
    if (st && st.state_json) {
      const parsed = JSON.parse(st.state_json);
      if (Array.isArray(parsed.courses)) {
        stateCourse = parsed.courses.find((c) => String(c.id) === idStr || (c.code && String(c.code) === codeCandidate)) || null;
      }
    }
  } catch {}

  const uniRaw = String(meta.university || stateCourse?.university || stateCourse?.uni || 'UNMSM').toUpperCase();
  const university = ['UNMSM', 'UNFV', 'UCV'].includes(uniRaw) ? uniRaw : 'UNMSM';
  const name = String(meta.name || stateCourse?.name || `Curso ${idStr || 'MITAGI'}`).trim();
  const code = String(meta.code || stateCourse?.code || idStr || `CRS-${Date.now()}`).trim();
  const faculty = String(meta.faculty || stateCourse?.faculty || '').trim();
  const school = String(meta.school || stateCourse?.school || '').trim();
  const semester = String(meta.semester || stateCourse?.semester || '2026-II').trim();
  const section = String(meta.section || stateCourse?.section || 'A').trim();

  if (!name && !stateCourse && !meta.name) return null;

  const info = db.prepare(`
    INSERT INTO courses (university, name, code, faculty, school, semester, section)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(university, name, code, faculty, school, semester, section);

  return db.prepare('SELECT * FROM courses WHERE id = ?').get(info.lastInsertRowid);
}

router.get('/:id/students/template', async (req, res) => {
  try {
    const course = resolveOrEnsureCourse(req.params.id, req.query || {});
    if (!course) {
      return res.status(404).json({ error: 'Aula/curso no encontrado' });
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'MITAGI';
    wb.created = new Date();

    const ws = wb.addWorksheet('Alumnos');
    const titleRow = ws.addRow(['MITAGI — Plantilla de Carga Masiva de Alumnos']);
    ws.mergeCells('A1:C1');
    titleRow.height = 26;
    titleRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
    titleRow.getCell(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
    titleRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };

    const metaRows = [
      ['Universidad:', course.university || 'UNMSM', `Ciclo: ${course.semester || '2026-II'}`],
      ['Facultad:', course.faculty || '', ''],
      ['Escuela:', course.school || '', ''],
      ['Curso / Sección:', `${course.code || ''} ${course.name || ''} (Sección ${course.section || 'A'})`.trim(), '']
    ];
    for (const mr of metaRows) {
      const r = ws.addRow(mr);
      r.getCell(1).font = { bold: true, color: { argb: 'FF1E3A5F' }, size: 10 };
      r.getCell(2).font = { size: 10 };
      r.getCell(3).font = { bold: true, size: 10 };
    }
    ws.addRow([]);

    const headers = ['codigo_alumno', 'nombre_completo', 'correo'];
    const headerRow = ws.addRow(headers);
    headerRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });
    headerRow.height = 24;

    const uniDomains = { UNMSM: 'unmsm.edu.pe', UNFV: 'unfv.edu.pe', UCV: 'ucv.edu.pe' };
    const domain = uniDomains[course.university] || 'mitagi.edu.pe';
    ws.addRow([
      '22190045',
      'APELLIDOS Y NOMBRES DEL ALUMNO',
      `22190045@${domain}`
    ]);

    ws.columns = [
      { width: 22 },
      { width: 42 },
      { width: 30 }
    ];

    const wsInfo = wb.addWorksheet('Instrucciones_y_Aulas');
    wsInfo.addRow(['MITAGI — Instrucciones para Carga Masiva de Alumnos']).font = { bold: true, size: 13 };
    wsInfo.addRow(['1. En la hoja "Alumnos", llene únicamente codigo_alumno, nombre_completo y correo (opcional) desde la fila 8.']);
    wsInfo.addRow(['2. Los datos de Universidad, Facultad, Escuela, Ciclo y Curso se heredan automáticamente del aula actual.']);
    wsInfo.addRow(['3. codigo_alumno y nombre_completo son obligatorios. codigo_alumno será el usuario de acceso.']);
    wsInfo.addRow(['4. Universidades válidas en MITAGI: UNMSM, UNFV, UCV.']);
    wsInfo.addRow([]);
    const refHeader = wsInfo.addRow(['ID', 'Universidad', 'Código', 'Curso', 'Facultad', 'Escuela', 'Ciclo', 'Sección']);
    refHeader.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    });

    const courses = db.prepare(
      'SELECT MIN(id) AS id, university, code, name, faculty, school, semester, section FROM courses WHERE university = ? GROUP BY university, code, name, section ORDER BY name ASC'
    ).all(course.university);

    for (const c of courses) {
      wsInfo.addRow([c.id, c.university, c.code, c.name, c.faculty, c.school, c.semester, c.section]);
    }
    wsInfo.columns = [
      { width: 8 },
      { width: 14 },
      { width: 16 },
      { width: 32 },
      { width: 34 },
      { width: 34 },
      { width: 12 },
      { width: 10 }
    ];

    const buffer = await wb.xlsx.writeBuffer();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="Plantilla_Carga_Alumnos_MITAGI.xlsx"');
    res.send(Buffer.from(buffer));
  } catch (err) {
    res.status(500).json({ error: 'Error generando plantilla Excel' });
  }
});

router.post('/:id/students/import-excel', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Archivo inválido' });
    next();
  });
}, async (req, res) => {
  try {
    const course = resolveOrEnsureCourse(req.params.id, {
      university: req.body?.courseUniversity,
      name: req.body?.courseName,
      code: req.body?.courseCode,
      faculty: req.body?.courseFaculty,
      school: req.body?.courseSchool,
      semester: req.body?.courseSemester,
      section: req.body?.courseSection
    });
    if (!course) {
      return res.status(404).json({ error: 'Aula/curso no encontrado' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Debe adjuntar un archivo .xlsx' });
    }

    const dryRun = req.body.dryRun === 'true' || req.body.dryRun === '1' || req.query.dryRun === 'true';
    const passwordMode = req.body.passwordMode === 'common' ? 'common' : 'auto';
    const commonPassword = String(req.body.commonPassword || '').trim();
    const resetExisting = req.body.resetExisting === 'true' || req.body.resetExisting === '1';

    if (passwordMode === 'common' && commonPassword.length < 6) {
      return res.status(400).json({ error: 'La contraseña común del lote debe tener al menos 6 caracteres' });
    }

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(req.file.buffer);
    const ws = wb.getWorksheet('Alumnos') || wb.worksheets[0];
    if (!ws || ws.rowCount < 2) {
      return res.status(400).json({ error: 'El archivo Excel no contiene filas de alumnos' });
    }

    let headerRowIdx = 1;
    let colMap = {};
    const maxScan = Math.min(15, ws.rowCount);
    for (let r = 1; r <= maxScan; r++) {
      const candidate = {};
      ws.getRow(r).eachCell((cell, colNumber) => {
        const key = normalizeHeader(cellToString(cell.value));
        if (key) candidate[key] = colNumber;
      });
      const hasCode = Boolean(candidate.codigo_alumno || candidate.codigo || candidate.student_code || candidate.dni || candidate.matricula);
      const hasName = Boolean(candidate.nombre_completo || candidate.apellidos_y_nombres || candidate.nombres || candidate.nombre || candidate.full_name || candidate.estudiante);
      if (hasCode && hasName) {
        headerRowIdx = r;
        colMap = candidate;
        break;
      }
      if (r === 1) colMap = candidate;
    }

    const getCol = (row, aliases) => {
      for (const a of aliases) {
        if (colMap[a]) return cellToString(row.getCell(colMap[a]).value);
      }
      return '';
    };

    const uniDomains = { UNMSM: 'unmsm.edu.pe', UNFV: 'unfv.edu.pe', UCV: 'ucv.edu.pe' };
    const parsedRows = [];
    const seenCodes = new Set();

    for (let i = headerRowIdx + 1; i <= ws.rowCount; i++) {
      const row = ws.getRow(i);
      const rawUni = getCol(row, ['universidad', 'uni']);
      const faculty = getCol(row, ['facultad', 'faculty']) || course.faculty || '';
      const school = getCol(row, ['escuela', 'school', 'ep']) || course.school || '';
      const cycle = getCol(row, ['ciclo', 'cycle', 'semestre', 'semester']) || course.semester || '';
      const rawCourse = getCol(row, ['curso', 'course', 'asignatura']);
      const code = normalizeStudentCode(getCol(row, ['codigo_alumno', 'codigo', 'student_code', 'dni', 'matricula']));
      const fullName = getCol(row, ['nombre_completo', 'apellidos_y_nombres', 'nombres', 'nombre', 'full_name', 'estudiante']);
      const rawEmail = getCol(row, ['correo', 'email']);

      if (!code && !fullName && !rawUni && !rawCourse) continue;
      if (code === '22190045' && fullName.toUpperCase() === 'APELLIDOS Y NOMBRES DEL ALUMNO') continue;

      const errors = [];
      const warnings = [];
      const uni = (rawUni || course.university).toUpperCase();

      if (!['UNMSM', 'UNFV', 'UCV'].includes(uni)) {
        errors.push(`Universidad inválida: ${uni}`);
      } else if (rawUni && uni !== course.university) {
        errors.push(`Universidad distinta al aula (${uni} != ${course.university})`);
      }

      if (!code) errors.push('Falta codigo_alumno');
      if (!fullName) errors.push('Falta nombre_completo');
      if (code && seenCodes.has(code)) errors.push('Código duplicado en el archivo');
      if (code) seenCodes.add(code);

      if (rawCourse && rawCourse.toLowerCase() !== (course.name || '').toLowerCase() && rawCourse.toLowerCase() !== (course.code || '').toLowerCase()) {
        warnings.push(`Curso en Excel (${rawCourse}) difiere del aula (${course.code || course.name})`);
      }

      const existingUser = code ? db.prepare('SELECT id, username, must_change_password FROM users WHERE username = ?').get(code) : null;
      const existingEnrollment = code ? db.prepare('SELECT id FROM enrollments WHERE course_id = ? AND student_code = ?').get(course.id, code) : null;

      let status = 'Listo para crear';
      if (errors.length > 0) {
        status = 'Error de validación';
      } else if (existingUser || existingEnrollment) {
        status = 'Ya existe -> actualizar/vincular';
      }

      const willSetTempPass = errors.length === 0 && (!existingUser || resetExisting);
      const tempPassword = willSetTempPass ? generateTempPassword(code, passwordMode, commonPassword) : '(mantiene clave actual)';

      const email = rawEmail || (code ? `${code}@${uniDomains[uni] || 'mitagi.edu.pe'}` : '');

      parsedRows.push({
        rowNumber: i,
        university: uni,
        faculty,
        school,
        cycle,
        course: rawCourse || course.code || course.name,
        student_code: code,
        full_name: fullName,
        email,
        temp_password: tempPassword,
        willSetTempPass,
        status,
        errors,
        warnings
      });
    }

    const summary = {
      total: parsedRows.length,
      valid: parsedRows.filter((r) => r.errors.length === 0).length,
      toCreate: parsedRows.filter((r) => r.status === 'Listo para crear').length,
      toUpdate: parsedRows.filter((r) => r.status === 'Ya existe -> actualizar/vincular').length,
      errors: parsedRows.filter((r) => r.errors.length > 0).length
    };

    if (dryRun) {
      return res.json({
        dryRun: true,
        course: { id: course.id, university: course.university, name: course.name, code: course.code, section: course.section },
        summary,
        rows: parsedRows
      });
    }

    const batchId = `batch_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const validRows = parsedRows.filter((r) => r.errors.length === 0);
    const credentialsOut = [];

    const insertUserStmt = db.prepare(`
      INSERT INTO users (username, full_name, role, password_hash, university, faculty, school, cycle, student_code, must_change_password)
      VALUES (?, ?, 'estudiante', ?, ?, ?, ?, ?, ?, 1)
    `);
    const updateUserMetaStmt = db.prepare(`
      UPDATE users SET full_name = ?, university = ?, faculty = ?, school = ?, cycle = ?, student_code = ? WHERE id = ?
    `);
    const updateUserPassStmt = db.prepare(`
      UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?
    `);
    const upsertEnrollmentStmt = db.prepare(`
      INSERT INTO enrollments (course_id, student_code, full_name, email, university, faculty, school, cycle, user_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(course_id, student_code) DO UPDATE SET
        full_name = excluded.full_name,
        email = CASE WHEN excluded.email != '' THEN excluded.email ELSE enrollments.email END,
        university = excluded.university,
        faculty = excluded.faculty,
        school = excluded.school,
        cycle = excluded.cycle,
        user_id = COALESCE(excluded.user_id, enrollments.user_id)
    `);
    const getEnrollmentStmt = db.prepare('SELECT id FROM enrollments WHERE course_id = ? AND student_code = ?');
    const insertGradeStmt = db.prepare('INSERT OR IGNORE INTO grades (course_id, enrollment_id) VALUES (?, ?)');
    const upsertCredStmt = db.prepare(`
      INSERT INTO student_credentials (user_id, course_id, batch_id, temp_password_enc, status)
      VALUES (?, ?, ?, ?, 'pendiente_cambio')
      ON CONFLICT(user_id, course_id) DO UPDATE SET
        batch_id = excluded.batch_id,
        temp_password_enc = excluded.temp_password_enc,
        status = 'restablecida',
        updated_at = CURRENT_TIMESTAMP
    `);

    const runTx = db.transaction(() => {
      for (const r of validRows) {
        let user = db.prepare('SELECT id, must_change_password FROM users WHERE username = ?').get(r.student_code);
        if (!user) {
          const hash = bcrypt.hashSync(r.temp_password, 10);
          const info = insertUserStmt.run(
            r.student_code, r.full_name, hash, r.university, r.faculty, r.school, r.cycle, r.student_code
          );
          user = { id: info.lastInsertRowid };
        } else {
          updateUserMetaStmt.run(r.full_name, r.university, r.faculty, r.school, r.cycle, r.student_code, user.id);
          if (resetExisting) {
            const hash = bcrypt.hashSync(r.temp_password, 10);
            updateUserPassStmt.run(hash, user.id);
          }
        }

        upsertEnrollmentStmt.run(
          course.id, r.student_code, r.full_name, r.email || '', r.university, r.faculty, r.school, r.cycle, user.id
        );
        const enr = getEnrollmentStmt.get(course.id, r.student_code);
        if (enr) {
          insertGradeStmt.run(course.id, enr.id);
        }

        if (r.willSetTempPass) {
          upsertCredStmt.run(user.id, course.id, batchId, encryptTempPassword(r.temp_password));
        }

        credentialsOut.push({
          university: r.university,
          faculty: r.faculty,
          school: r.school,
          cycle: r.cycle,
          course: course.code || course.name,
          username: r.student_code,
          full_name: r.full_name,
          temp_password: r.temp_password,
          status: r.status
        });
      }

      db.prepare('INSERT INTO audit_logs (user_id, action, details, ip) VALUES (?, ?, ?, ?)').run(
        req.user?.id || null,
        'IMPORT_STUDENTS_EXCEL',
        JSON.stringify({ courseId: course.id, batchId, created: summary.toCreate, updated: summary.toUpdate }),
        req.ip || ''
      );
    });

    runTx();

    res.json({
      imported: true,
      batchId,
      course: { id: course.id, university: course.university, name: course.name, code: course.code, section: course.section },
      summary,
      credentials: credentialsOut
    });
  } catch (err) {
    console.error('[student-import] error:', err);
    res.status(500).json({ error: `Error procesando el archivo Excel: ${err.message || 'desconocido'}` });
  }
});

router.get('/:id/students/credentials-export', async (req, res) => {
  try {
    const course = resolveOrEnsureCourse(req.params.id, req.query || {});
    if (!course) {
      return res.status(404).json({ error: 'Aula/curso no encontrado' });
    }

    const batchId = req.query.batchId ? String(req.query.batchId) : '';
    const baseSelect = `
      SELECT e.student_code, e.full_name, e.university, e.faculty, e.school, e.cycle,
             sc.temp_password_enc, sc.status AS cred_status
      FROM enrollments e
      LEFT JOIN users u ON (e.user_id = u.id OR u.username = e.student_code)
      LEFT JOIN student_credentials sc ON sc.user_id = u.id AND sc.course_id = e.course_id
    `;

    let rows = [];
    if (batchId) {
      rows = db.prepare(`${baseSelect} WHERE e.course_id = ? AND sc.batch_id = ? ORDER BY e.full_name ASC`).all(course.id, batchId);
    }
    if (rows.length === 0) {
      rows = db.prepare(`${baseSelect} WHERE e.course_id = ? ORDER BY e.full_name ASC`).all(course.id);
    }
    if (rows.length === 0 && course.code) {
      rows = db.prepare(`
        ${baseSelect}
        WHERE e.course_id IN (SELECT id FROM courses WHERE university = ? AND code = ?)
        GROUP BY e.student_code
        ORDER BY e.full_name ASC
      `).all(course.university, course.code);
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'MITAGI';
    wb.created = new Date();
    const ws = wb.addWorksheet('Credenciales');

    const titleRow = ws.addRow([`MITAGI — Credenciales de Acceso: ${course.name} (${course.code || ''}) - Sección ${course.section || 'A'}`]);
    titleRow.font = { bold: true, size: 13, color: { argb: 'FF1E3A5F' } };
    ws.addRow([`Universidad: ${course.university} | Fecha de emisión: ${new Date().toISOString().slice(0, 10)}`]);
    ws.addRow([]);

    const headers = ['N°', 'Universidad', 'Facultad', 'Escuela', 'Ciclo', 'Curso', 'Usuario (Código de Alumno)', 'Nombre Completo', 'Contraseña Temporal', 'Estado'];
    const hRow = ws.addRow(headers);
    hRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    rows.forEach((r, idx) => {
      const plainPass = (r.cred_status !== 'activa' && r.temp_password_enc) ? decryptTempPassword(r.temp_password_enc) : '';
      const passDisplay = plainPass || 'Ya configurada por el alumno';
      const statusDisplay = r.cred_status === 'activa' ? 'Activa' : (plainPass ? 'Pendiente de cambio' : 'Sin clave temporal');

      ws.addRow([
        idx + 1,
        sanitizeExcelCell(r.university || course.university),
        sanitizeExcelCell(r.faculty || course.faculty || ''),
        sanitizeExcelCell(r.school || course.school || ''),
        sanitizeExcelCell(r.cycle || course.semester || ''),
        sanitizeExcelCell(course.code || course.name),
        sanitizeExcelCell(r.student_code),
        sanitizeExcelCell(r.full_name),
        sanitizeExcelCell(passDisplay),
        sanitizeExcelCell(statusDisplay)
      ]);
    });

    ws.columns = [
      { width: 6 },
      { width: 14 },
      { width: 32 },
      { width: 32 },
      { width: 10 },
      { width: 22 },
      { width: 22 },
      { width: 34 },
      { width: 26 },
      { width: 20 }
    ];

    const safeCourse = String(course.code || course.name || 'Curso').replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeSection = String(course.section || 'A').replace(/[^a-zA-Z0-9_-]/g, '_');
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `Credenciales_${safeCourse}_${safeSection}_${dateStr}.xlsx`;

    const buffer = await wb.xlsx.writeBuffer();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(Buffer.from(buffer));
  } catch (err) {
    res.status(500).json({ error: 'Error exportando credenciales a Excel' });
  }
});

module.exports = router;

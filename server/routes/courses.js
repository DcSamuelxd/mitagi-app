const express = require('express');
const router = express.Router();
const multer = require('multer');
const ExcelJS = require('exceljs');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.get('/', async (req, res) => {
  const { university } = req.query;
  let q = db('courses').select('*').orderBy('id', 'desc');
  if (university) {
    q = q.where('university', university);
  }
  const courses = await q;
  res.json(courses);
});

router.post('/', async (req, res) => {
  const { university, name, code, faculty, school, semester, section, weekly_sessions, drop_lowest_practice, schedule } = req.body;
  const [id] = await db('courses').insert({ university, name, code, faculty, school, semester, section, weekly_sessions: weekly_sessions || 0, drop_lowest_practice: drop_lowest_practice || false, schedule });
  res.json({ id });
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  await db('courses').where('id', id).update(req.body);
  res.json({ success: true });
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  await db('courses').where('id', id).del();
  res.json({ success: true });
});

router.get('/:id/enrollments', async (req, res) => {
  const { id } = req.params;
  const enrollments = await db('enrollments').where('course_id', id).orderBy('full_name', 'asc');
  res.json(enrollments);
});

router.post('/:id/enrollments', async (req, res) => {
  const { id: courseId } = req.params;
  const { students } = req.body;
  const studentList = Array.isArray(students) ? students : [students];
  await db.transaction(async (trx) => {
    for (const student of studentList) {
      const [enrollment] = await trx('enrollments').insert({
        course_id: courseId,
        student_code: student.student_code,
        full_name: student.full_name,
        email: student.email
      });
      await trx.raw('INSERT OR IGNORE INTO grades (course_id, enrollment_id) VALUES (?, ?)', [courseId, enrollment]);
    }
  });
  res.json({ success: true });
});

router.post('/:id/import-xlsx', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  const ext = req.file.originalname.split('.').pop().toLowerCase();
  if (ext !== 'xlsx') {
    return res.status(400).json({ error: 'Invalid extension' });
  }
  const mime = req.file.mimetype;
  if (!mime || !mime.startsWith('application/vnd.openxmlformats-officedocument.spreadsheetml')) {
    return res.status(400).json({ error: 'Invalid mimetype' });
  }

  const { id: courseId } = req.params;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.read(req.file.buffer);
  const worksheet = workbook.getWorksheet(1);
  const headers = worksheet.getRow(1).values.map(h => h ? String(h).trim().toLowerCase() : '');
  const codeIdx = headers.findIndex(h => h === 'code' || h.includes('codigo'));
  const nameIdx = headers.findIndex(h => h.includes('apellidos') || h.includes('nombres') || h === 'full_name' || h === 'nombre');
  if (codeIdx === -1) codeIdx = 0;
  if (nameIdx === -1) nameIdx = 1;

  await db.transaction(async (trx) => {
    for (let i = 2; i <= worksheet.rowCount; i++) {
      const row = worksheet.getRow(i);
      const code = codeIdx >= 0 ? row.getCell(codeIdx + 1).value : null;
      const full_name = nameIdx >= 0 ? row.getCell(nameIdx + 1).value : null;
      if (!code || !full_name) continue;
      const [enrollment] = await trx('enrollments').insert({
        course_id: courseId,
        student_code: code,
        full_name: full_name,
        email: null
      });
      await trx.raw('INSERT OR IGNORE INTO grades (course_id, enrollment_id) VALUES (?, ?)', [courseId, enrollment]);
    }
  });

  res.json({ imported: true });
});

module.exports = router;

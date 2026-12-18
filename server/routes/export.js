const express = require('express');
const router = express.Router();
const path = require('path');
const ExcelJS = require('exceljs');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');

router.get('/unfv/:courseId', requireAuth, async (req, res) => {
  try {
    const course = await db.Course.findById(req.params.courseId);
    if (!course) return res.status(404).send('Course not found');

    const students = await db.Student.findAll({
      where: { courseId: course.id },
      order: [['full_name', 'ASC']]
    });

    const templatePath = path.join(__dirname, "../../public/templates", course.weekly_sessions === 2 ? "plantilla_unfv_2ses.xlsx" : "plantilla_unfv_1ses.xlsx");

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);

    // Hoja "Datos"
    const sheetData = workbook.getSheet('Datos');
    if (sheetData) {
      sheetData.setValue('C5', course.university);
      sheetData.setValue('C6', course.faculty);
      sheetData.setValue('C7', course.school);
      sheetData.setValue('C8', course.name);
      sheetData.setValue('C9', course.code);
      sheetData.setValue('C10', course.semester);
      sheetData.setValue('C11', course.section);
    }

    // Hoja "Asistencia"
    const sheetAttendance = workbook.getSheet('Asistencia');
    if (sheetAttendance) {
      for (let i = 0; i < students.length; i++) {
        const r = 11 + i;
        const student = students[i];
        sheetAttendance.setValue(`B${r}`, student.student_code);
        sheetAttendance.setValue(`C${r}`, student.full_name);
        const sessionCount = course.weekly_sessions === 2 ? 16 : 32;
        for (let j = 0; j < sessionCount; j++) {
          const colLetter = String.fromCharCode(68 + j);
          const value = student.attendance && student.attendance[j] ? student.attendance[j] : 'P';
          sheetAttendance.setValue(`${colLetter}${r}`, value);
        }
      }
    }

    // Hoja "Notas"
    const sheetNotes = workbook.getSheet('Notas');
    if (sheetNotes) {
      for (let i = 0; i < students.length; i++) {
        const r = 11 + i;
        const student = students[i];
        sheetNotes.setValue(`D${r}`, student.p1);
        sheetNotes.setValue(`E${r}`, student.p2);
        sheetNotes.setValue(`F${r}`, student.p3);
        sheetNotes.setValue(`G${r}`, student.p4);
        sheetNotes.setValue(`I${r}`, student.ep);
        sheetNotes.setValue(`J${r}`, student.ef);
        sheetNotes.setValue(`K${r}`, student.expo);
        if (String(course.university || '').toUpperCase() !== 'UNFV') {
          sheetNotes.setValue(`L${r}`, student.susti);
        }
        if (student.aplazado !== null && student.aplazado !== undefined) {
          sheetNotes.setValue(`O${r}`, student.aplazado);
        }
      }
    }

    res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.set('Content-Disposition', 'attachment; filename="unfv_export.xlsx"');
    await workbook.xlsx.write(res);
  } catch (error) {
    console.error(error);
    res.status(500).send(error.message);
  }
});

module.exports = router;

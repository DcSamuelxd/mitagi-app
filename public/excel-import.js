// ============================================================================
// MITAGI v3.0 — Importador de Listas de Asistencia y Alumnos desde Excel
// ============================================================================
let pendingExcelStudents = [];

function normalizeKey(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function handleExcelRosterFile(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  if (!window.XLSX) {
    showMitagiToast('Cargando librería Excel... intenta de nuevo en un segundo.');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const wb = window.XLSX.read(data, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = window.XLSX.utils.sheet_to_json(sheet, { defval: '' });
      if (!rows.length) {
        showMitagiToast('El archivo Excel está vacío.');
        return;
      }

      const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
      const defaultUni = course?.university || 'UNMSM';

      pendingExcelStudents = rows.map((row) => {
        const mapped = {};
        Object.keys(row).forEach(k => { mapped[normalizeKey(k)] = String(row[k] ?? '').trim(); });

        const name = mapped.estudiante || mapped['apellidos y nombres'] || mapped.nombre || mapped.nombres || mapped.alumno || Object.values(row)[0] || '';
        const code = mapped.codigo || mapped.dni || mapped.matricula || mapped.id || String(Math.floor(20260000 + Math.random() * 8999));
        const uniRaw = (mapped.universidad || mapped.uni || defaultUni).toUpperCase();
        const uni = ['UNMSM', 'UNFV', 'UCV'].includes(uniRaw) ? uniRaw : defaultUni;
        const email = mapped.correo || mapped.email || `${code}@${UNIVERSITIES[uni]?.domain || 'mitagi.edu.pe'}`;
        const statusRaw = (mapped.estado || mapped.asistencia || '').toUpperCase();
        const att = ['P', 'T', 'J', 'F'].includes(statusRaw) ? statusRaw : '';

        return { name: String(name).trim(), code: String(code).trim(), uni, email, att };
      }).filter(item => item.name.length > 1);

      renderExcelImportPreview(file.name);
    } catch {
      showMitagiToast('No se pudo leer el archivo Excel. Verifica que sea .xlsx, .xls o .csv.');
    }
  };
  reader.readAsArrayBuffer(file);
  event.target.value = '';
}

function renderExcelImportPreview(fileName) {
  const box = document.getElementById('excelImportPreview');
  if (!box) return;
  if (!pendingExcelStudents.length) {
    box.classList.add('hidden');
    showMitagiToast('No se detectaron nombres válidos en el Excel.');
    return;
  }

  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  box.classList.remove('hidden');
  box.innerHTML = `
    <div class="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="text-xs font-bold text-[#1d4ed8]">Archivo leído: ${esc(fileName)}</span>
          <p class="text-xs text-slate-700">Se detectaron <strong>${pendingExcelStudents.length}</strong> estudiante(s) para importar a <strong>${esc(course?.code)} (${esc(course?.university)})</strong>.</p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" onclick="cancelExcelRosterImport()" class="px-3 py-1.5 rounded-full bg-white border border-slate-300 text-slate-800 text-xs font-bold">Cancelar</button>
          <button type="button" onclick="confirmExcelRosterImport('append')" class="px-4 py-1.5 rounded-full bg-[#1d4ed8] text-white text-xs font-bold">Agregar</button>
          <button type="button" onclick="confirmExcelRosterImport('replace')" class="px-4 py-1.5 rounded-full bg-rose-700 text-white text-xs font-bold">Reemplazar lista</button>
        </div>
      </div>
      <div class="max-h-40 overflow-y-auto mitagi-scroll rounded-xl bg-white border border-slate-200">
        <table class="w-full text-left text-xs border-collapse">
          <thead><tr class="bg-slate-100 text-slate-700"><th class="py-1.5 px-2.5">Estudiante</th><th class="py-1.5 px-2">Código</th><th class="py-1.5 px-2">Univ.</th><th class="py-1.5 px-2">Asist.</th></tr></thead>
          <tbody class="divide-y divide-slate-200">
            ${pendingExcelStudents.slice(0, 12).map(s => `
              <tr>
                <td class="py-1.5 px-2.5 font-semibold">${esc(s.name)}</td>
                <td class="py-1.5 px-2 font-mono-tech">${esc(s.code)}</td>
                <td class="py-1.5 px-2 font-bold">${esc(s.uni)}</td>
                <td class="py-1.5 px-2 font-mono-tech">${esc(s.att || '—')}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function cancelExcelRosterImport() {
  pendingExcelStudents = [];
  const box = document.getElementById('excelImportPreview');
  if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
}

function applyImportedStudentsToCourse(course, items, mode = 'append', slotObj = null) {
  if (!course || !items.length) return 0;

  if (mode === 'replace') {
    const keepIds = new Set();
    items.forEach(item => {
      const existing = db.students.find(s =>
        (item.code && s.code === item.code) ||
        s.name.toLowerCase() === item.name.toLowerCase()
      );
      if (existing) keepIds.add(existing.id);
    });
    db.students.forEach(s => {
      if (Array.isArray(s.courses) && s.courses.includes(course.id) && !keepIds.has(s.id)) {
        s.courses = s.courses.filter(cid => cid !== course.id);
      }
    });
  }

  let added = 0;
  items.forEach(item => {
    let existing = db.students.find(s =>
      (item.code && s.code === item.code) ||
      s.name.toLowerCase() === item.name.toLowerCase()
    );
    if (!existing) {
      existing = {
        id: makeId('st'),
        name: item.name,
        code: item.code,
        uni: item.uni || course.university || 'UNFV',
        email: item.email || `${item.code}@${UNIVERSITIES[course.university]?.domain || 'mitagi.edu.pe'}`,
        provider: 'local',
        courses: [course.id]
      };
      db.students.unshift(existing);
      added++;
    } else {
      if (item.code && !existing.code) existing.code = item.code;
      if (!Array.isArray(existing.courses)) existing.courses = [];
      if (!existing.courses.includes(course.id)) {
        existing.courses.push(course.id);
        added++;
      }
    }

    if (item.att && slotObj) {
      setAttendanceSlotValue(course, slotObj, existing.id, item.att);
    }
  });
  return added;
}

function confirmExcelRosterImport(mode = 'append') {
  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  const slots = course ? getCourseSessionSlots(course) : [];
  const slotObj = slots[uiState.attWeekIdx] || slots[0] || null;
  if (!course || !pendingExcelStudents.length) return;

  const added = applyImportedStudentsToCourse(course, pendingExcelStudents, mode, slotObj);
  saveAcademyState();
  cancelExcelRosterImport();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
  showMitagiToast(mode === 'replace'
    ? `Lista reemplazada en ${course.code} (${pendingExcelStudents.length || added} alumnos).`
    : `Lista Excel importada: ${added} alumno(s) agregados a ${course.code}.`);
}

function openPasteRosterModal() {
  const m = document.getElementById('pasteRosterModal');
  const ta = document.getElementById('pasteRosterTextarea');
  if (ta) ta.value = '';
  if (m) m.classList.remove('hidden');
}

function closePasteRosterModal() {
  document.getElementById('pasteRosterModal')?.classList.add('hidden');
}

function confirmPasteRosterImport() {
  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  const raw = document.getElementById('pasteRosterTextarea')?.value || '';
  const mode = document.querySelector('input[name="pasteRosterMode"]:checked')?.value || 'append';
  if (!course || !raw.trim()) { showMitagiToast('Pega al menos un alumno.'); return; }

  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const items = lines.map((line, idx) => {
    const parts = line.includes('\t') ? line.split('\t') : (line.includes(';') ? line.split(';') : (line.includes(',') && /^\d+/.test(line) ? line.split(',') : [line]));
    let code = '';
    let name = '';
    if (parts.length >= 2) {
      code = parts[0].trim();
      name = parts.slice(1).join(' ').trim();
    } else {
      name = parts[0].trim();
      code = String(20261000 + idx + Math.floor(Math.random() * 900));
    }
    return {
      code,
      name,
      uni: course.university || 'UNFV',
      email: `${code}@${UNIVERSITIES[course.university]?.domain || 'mitagi.edu.pe'}`,
      att: ''
    };
  }).filter(it => it.name.length > 1);

  if (!items.length) { showMitagiToast('No se detectaron nombres válidos.'); return; }
  const added = applyImportedStudentsToCourse(course, items, mode, null);
  saveAcademyState();
  closePasteRosterModal();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
  showMitagiToast(mode === 'replace'
    ? `Lista reemplazada: ${items.length} alumno(s) en ${course.code}.`
    : `Se agregaron ${added} alumno(s) a ${course.code}.`);
}

function downloadExcelRosterTemplate() {
  if (!window.XLSX) {
    showMitagiToast('Librería Excel no cargada aún.');
    return;
  }
  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  const uni = course?.university || 'UNMSM';
  const sample = [
    { 'Apellidos y Nombres': 'Alarcón Quispe, Renato', 'Código': '20261011', 'Universidad': uni, 'Correo': `20261011@${UNIVERSITIES[uni]?.domain || 'mitagi.edu.pe'}`, 'Asistencia': 'P' },
    { 'Apellidos y Nombres': 'Benites Chávez, Valeria', 'Código': '20261012', 'Universidad': uni, 'Correo': `20261012@${UNIVERSITIES[uni]?.domain || 'mitagi.edu.pe'}`, 'Asistencia': 'P' },
    { 'Apellidos y Nombres': 'Castro Mendoza, Diego', 'Código': '20261013', 'Universidad': uni, 'Correo': `20261013@${UNIVERSITIES[uni]?.domain || 'mitagi.edu.pe'}`, 'Asistencia': 'T' }
  ];
  const ws = window.XLSX.utils.json_to_sheet(sample);
  const wb = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(wb, ws, 'Lista_Asistencia');
  window.XLSX.writeFile(wb, `Plantilla_Lista_${uni}.xlsx`);
  showMitagiToast('Plantilla Excel descargada.');
}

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


// ============================================================================
// MITAGI — Carga Masiva de Alumnos por Excel + Credenciales Temporales
// ============================================================================
let studentImportState = {
  file: null,
  previewData: null,
  lastBatchId: ''
};

function escapeHtml(str) {
  if (typeof esc === 'function') return esc(str);
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getActiveCourseIdForImport() {
  const cid = (typeof uiState !== 'undefined' && (uiState.attCourseId || uiState.classroomCourseId))
    ? (uiState.attCourseId || uiState.classroomCourseId)
    : (typeof db !== 'undefined' && Array.isArray(db.courses) && db.courses[0]?.id ? db.courses[0].id : '');
  return cid;
}

function getActiveCourseMeta() {
  const cid = getActiveCourseIdForImport();
  const c = (typeof db !== 'undefined' && Array.isArray(db.courses))
    ? (db.courses.find((x) => String(x.id) === String(cid)) || db.courses[0])
    : null;
  return {
    id: cid,
    university: c?.university || c?.uni || 'UNMSM',
    name: c?.name || '',
    code: c?.code || '',
    faculty: c?.faculty || '',
    school: c?.school || '',
    semester: c?.semester || c?.cycle || '2026-II',
    section: c?.section || 'A'
  };
}

async function downloadExcelViaFetch(url, fallbackFilename) {
  try {
    const res = await fetch(url, { method: 'GET', credentials: 'same-origin' });
    if (!res.ok) {
      let msg = `Error HTTP ${res.status}`;
      try {
        const errJson = await res.json();
        if (errJson?.error) msg = errJson.error;
      } catch {}
      if (typeof showMitagiToast === 'function') showMitagiToast(msg);
      return;
    }
    const blob = await res.blob();
    const disp = res.headers.get('Content-Disposition') || '';
    const m = disp.match(/filename="?([^"]+)"?/i);
    const filename = m ? m[1] : fallbackFilename;
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  } catch {
    if (typeof showMitagiToast === 'function') showMitagiToast('No se pudo descargar el archivo Excel.');
  }
}

function downloadStudentTemplateExcel() {
  const meta = getActiveCourseMeta();
  if (!meta.id) {
    if (typeof showMitagiToast === 'function') showMitagiToast('Selecciona un aula/curso primero.');
    return;
  }
  const params = new URLSearchParams({
    university: meta.university,
    name: meta.name,
    code: meta.code,
    faculty: meta.faculty,
    school: meta.school,
    semester: meta.semester,
    section: meta.section
  });
  downloadExcelViaFetch(
    `/api/courses/${encodeURIComponent(meta.id)}/students/template?${params.toString()}`,
    'Plantilla_Carga_Alumnos_MITAGI.xlsx'
  );
}

function exportStudentCredentialsExcel(batchId) {
  const meta = getActiveCourseMeta();
  if (!meta.id) {
    if (typeof showMitagiToast === 'function') showMitagiToast('Selecciona un aula/curso primero.');
    return;
  }
  const params = new URLSearchParams({
    university: meta.university,
    name: meta.name,
    code: meta.code,
    faculty: meta.faculty,
    school: meta.school,
    semester: meta.semester,
    section: meta.section
  });
  if (batchId) params.set('batchId', batchId);
  downloadExcelViaFetch(
    `/api/courses/${encodeURIComponent(meta.id)}/students/credentials-export?${params.toString()}`,
    `Credenciales_${meta.code || 'MITAGI'}.xlsx`
  );
}

function ensureStudentImportModal() {
  let modal = document.getElementById('studentImportModal');
  if (modal) return modal;

  modal = document.createElement('div');
  modal.id = 'studentImportModal';
  modal.className = 'fixed inset-0 z-50 hidden items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4';
  modal.innerHTML = `
    <div class="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
      <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <div>
          <span class="font-mono-tech text-[11px] font-bold text-blue-700 uppercase tracking-wider">Carga Masiva + Credenciales</span>
          <h3 class="font-display text-lg font-bold text-slate-900">Importar Alumnos desde Excel (.xlsx)</h3>
        </div>
        <button type="button" onclick="closeStudentImportModal()" class="text-slate-500 hover:text-slate-800 text-xl font-bold px-2">&times;</button>
      </div>
      <div class="p-6 overflow-y-auto space-y-4 flex-1">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">1. Archivo Excel (.xlsx)</label>
            <input type="file" id="studentImportFileInput" accept=".xlsx" class="block w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100">
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">2. Modo de Contraseña Temporal</label>
            <select id="studentImportPassMode" onchange="toggleCommonPassInput()" class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white">
              <option value="auto">Automática por alumno (MTG-&lt;código&gt;)</option>
              <option value="common">Contraseña común del lote</option>
            </select>
            <input type="text" id="studentImportCommonPass" placeholder="Ej: Mitagi2026*" class="hidden mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-800">
          </div>
          <div class="flex flex-col justify-between">
            <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer mt-1">
              <input type="checkbox" id="studentImportResetExisting" class="rounded border-slate-300 text-blue-600">
              <span>Restablecer clave temporal de alumnos existentes</span>
            </label>
            <button type="button" onclick="previewStudentImportExcel()" class="mt-2 px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold">
              <i class="fa-solid fa-magnifying-glass mr-1"></i>Previsualizar y Validar
            </button>
          </div>
        </div>
        <div id="studentImportProgressWrap" class="hidden rounded-xl border border-slate-700 bg-slate-900/70 p-3 space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span id="studentImportProgressLabel" class="font-bold text-sky-300">Cargando datos...</span>
            <span id="studentImportProgressPct" class="font-mono-tech font-bold text-slate-300">0%</span>
          </div>
          <div class="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div id="studentImportProgressBar" class="h-full bg-blue-500 transition-all duration-300" style="width:0%"></div>
          </div>
        </div>
        <div id="studentImportPreviewArea" class="text-xs text-slate-300">
          Selecciona un archivo <code>.xlsx</code> generado con la plantilla oficial y haz clic en <strong>Previsualizar y Validar</strong>.
        </div>
      </div>
      <div class="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
        <button type="button" onclick="closeStudentImportModal()" class="px-4 py-2 rounded-full bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold">Cerrar</button>
        <div class="flex items-center gap-2">
          <button type="button" id="btnExportAfterImport" onclick="exportStudentCredentialsExcel(studentImportState.lastBatchId)" class="hidden px-4 py-2 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold">
            <i class="fa-solid fa-key mr-1"></i>Exportar Credenciales (.xlsx)
          </button>
          <button type="button" id="btnConfirmStudentImport" onclick="confirmStudentImportExcel()" disabled class="px-5 py-2 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-xs font-bold">
            <i class="fa-solid fa-check mr-1"></i>Confirmar e Importar
          </button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  return modal;
}

function toggleCommonPassInput() {
  const mode = document.getElementById('studentImportPassMode')?.value;
  const input = document.getElementById('studentImportCommonPass');
  if (input) input.classList.toggle('hidden', mode !== 'common');
}

function openStudentImportModal() {
  const courseId = getActiveCourseIdForImport();
  if (!courseId) {
    if (typeof showMitagiToast === 'function') showMitagiToast('Selecciona un aula/curso primero.');
    return;
  }
  const modal = ensureStudentImportModal();
  studentImportState = { file: null, previewData: null, lastBatchId: '' };
  document.getElementById('btnConfirmStudentImport').disabled = true;
  document.getElementById('btnExportAfterImport').classList.add('hidden');
  document.getElementById('studentImportPreviewArea').innerHTML = 'Selecciona un archivo <code>.xlsx</code> generado con la plantilla oficial y haz clic en <strong>Previsualizar y Validar</strong>.';
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeStudentImportModal() {
  const modal = document.getElementById('studentImportModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

async function previewStudentImportExcel() {
  const courseId = getActiveCourseIdForImport();
  const fileInput = document.getElementById('studentImportFileInput');
  const file = fileInput?.files?.[0];
  if (!file) {
    if (typeof showMitagiToast === 'function') showMitagiToast('Adjunta un archivo .xlsx primero.');
    return;
  }
  studentImportState.file = file;

  const meta = getActiveCourseMeta();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('dryRun', 'true');
  formData.append('passwordMode', document.getElementById('studentImportPassMode')?.value || 'auto');
  formData.append('commonPassword', document.getElementById('studentImportCommonPass')?.value || '');
  formData.append('resetExisting', document.getElementById('studentImportResetExisting')?.checked ? 'true' : 'false');
  formData.append('courseUniversity', meta.university);
  formData.append('courseName', meta.name);
  formData.append('courseCode', meta.code);
  formData.append('courseFaculty', meta.faculty);
  formData.append('courseSchool', meta.school);
  formData.append('courseSemester', meta.semester);
  formData.append('courseSection', meta.section);

  const previewArea = document.getElementById('studentImportPreviewArea');
  previewArea.innerHTML = '<div class="p-4 text-center text-slate-500 font-semibold">Validando archivo Excel contra SQLite...</div>';

  try {
    const res = await fetch(`/api/courses/${encodeURIComponent(courseId)}/students/import-excel`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'mitagi' },
      body: formData
    });
    const rawText = await res.text();
    let data = {};
    try { data = JSON.parse(rawText); } catch {}
    if (!res.ok) {
      const errMsg = data.error || `Error HTTP ${res.status}`;
      previewArea.innerHTML = `<div class="p-3 rounded-lg bg-rose-50 text-rose-700 font-semibold">${escapeHtml(errMsg)}</div>`;
      return;
    }

    studentImportState.previewData = data;
    const s = data.summary || {};
    document.getElementById('btnConfirmStudentImport').disabled = !(s.valid > 0);

    const rowsHtml = (data.rows || []).map((r) => {
      const badgeClass = r.errors?.length
        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
        : (r.status.includes('Ya existe') ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30');
      const detail = r.errors?.length ? r.errors.join('; ') : (r.warnings?.length ? r.warnings.join('; ') : r.status);
      return `
        <tr class="border-b border-slate-700/60 hover:bg-blue-500/15 transition-colors">
          <td class="px-3 py-2"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeClass}">${escapeHtml(detail)}</span></td>
          <td class="px-3 py-2 font-mono-tech font-bold text-slate-100">${escapeHtml(r.student_code)}</td>
          <td class="px-3 py-2 text-slate-200">${escapeHtml(r.full_name)}</td>
          <td class="px-3 py-2 font-mono-tech font-bold text-sky-400">${escapeHtml(r.temp_password)}</td>
        </tr>
      `;
    }).join('');

    const courseBanner = [meta.university, meta.faculty, meta.school, meta.semester, data.course?.name || meta.name].filter(Boolean).join(' · ');

    previewArea.innerHTML = `
      <div class="mb-3 px-3 py-2 rounded-xl bg-blue-500/15 border border-blue-400/30 text-sky-200 text-[11px] font-semibold">
        Aula destino: ${escapeHtml(courseBanner)}
      </div>
      <div class="flex flex-wrap gap-3 mb-3 text-xs">
        <span class="px-3 py-1 rounded-full bg-slate-700 text-slate-100 font-bold">Total: ${s.total || 0}</span>
        <span class="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">Nuevos: ${s.toCreate || 0}</span>
        <span class="px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold">Existentes: ${s.toUpdate || 0}</span>
        <span class="px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold">Errores: ${s.errors || 0}</span>
      </div>
      <div class="overflow-x-auto border border-slate-200 rounded-xl max-h-72">
        <table class="w-full text-left text-[11px]">
          <thead class="bg-slate-100 text-slate-700 uppercase sticky top-0">
            <tr>
              <th class="px-3 py-2">Estado</th>
              <th class="px-3 py-2">Código (Usuario)</th>
              <th class="px-3 py-2">Nombre Completo</th>
              <th class="px-3 py-2">Clave Temporal</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  } catch (err) {
    previewArea.innerHTML = `<div class="p-3 rounded-lg bg-rose-50 text-rose-700 font-semibold">Error al validar el archivo: ${escapeHtml(err?.message || 'Error de red')}</div>`;
  }
}

async function confirmStudentImportExcel() {
  const courseId = getActiveCourseIdForImport();
  if (!studentImportState.file) return;

  const meta = getActiveCourseMeta();
  const formData = new FormData();
  formData.append('file', studentImportState.file);
  formData.append('dryRun', 'false');
  formData.append('passwordMode', document.getElementById('studentImportPassMode')?.value || 'auto');
  formData.append('commonPassword', document.getElementById('studentImportCommonPass')?.value || '');
  formData.append('resetExisting', document.getElementById('studentImportResetExisting')?.checked ? 'true' : 'false');
  formData.append('courseUniversity', meta.university);
  formData.append('courseName', meta.name);
  formData.append('courseCode', meta.code);
  formData.append('courseFaculty', meta.faculty);
  formData.append('courseSchool', meta.school);
  formData.append('courseSemester', meta.semester);
  formData.append('courseSection', meta.section);

  const btn = document.getElementById('btnConfirmStudentImport');
  btn.disabled = true;

  const pWrap = document.getElementById('studentImportProgressWrap');
  const pLabel = document.getElementById('studentImportProgressLabel');
  const pPct = document.getElementById('studentImportProgressPct');
  const pBar = document.getElementById('studentImportProgressBar');
  if (pWrap) {
    pWrap.classList.remove('hidden');
    if (pLabel) { pLabel.textContent = 'Importando alumnos y generando credenciales...'; pLabel.className = 'font-bold text-sky-300'; }
    if (pPct) pPct.textContent = '60%';
    if (pBar) { pBar.style.width = '60%'; pBar.className = 'h-full bg-blue-500 transition-all duration-300'; }
  }

  try {
    const res = await fetch(`/api/courses/${encodeURIComponent(courseId)}/students/import-excel`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'mitagi' },
      body: formData
    });
    const rawText = await res.text();
    let data = {};
    try { data = JSON.parse(rawText); } catch {}
    if (!res.ok) {
      if (typeof showMitagiToast === 'function') showMitagiToast(data.error || `Error HTTP ${res.status} al importar alumnos.`);
      btn.disabled = false;
      return;
    }

    studentImportState.lastBatchId = data.batchId || '';
    document.getElementById('btnExportAfterImport').classList.remove('hidden');
    if (pWrap) {
      if (pLabel) {
        pLabel.textContent = `OK — Importación completada (${data.summary?.toCreate || 0} nuevos, ${data.summary?.toUpdate || 0} actualizados)`;
        pLabel.className = 'font-bold text-emerald-400';
      }
      if (pPct) pPct.textContent = '100%';
      if (pBar) { pBar.style.width = '100%'; pBar.className = 'h-full bg-emerald-500 transition-all duration-300'; }
    }

    if (typeof db !== 'undefined' && Array.isArray(db.students) && Array.isArray(data.credentials)) {
      const cid = getActiveCourseIdForImport();
      data.credentials.forEach((cred) => {
        const existing = db.students.find((s) => String(s.code) === String(cred.username));
        if (existing) {
          existing.name = cred.full_name || existing.name;
          existing.uni = cred.university || existing.uni;
          if (!Array.isArray(existing.courses)) existing.courses = [];
          if (cid && !existing.courses.includes(cid)) existing.courses.push(cid);
        } else {
          db.students.unshift({
            id: typeof makeId === 'function' ? makeId('st') : `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: cred.full_name,
            code: cred.username,
            uni: cred.university,
            email: `${cred.username}@mitagi.edu.pe`,
            provider: 'local',
            courses: cid ? [cid] : []
          });
        }
      });
      if (typeof saveDb === 'function') saveDb();
      if (typeof renderAttendance === 'function') renderAttendance();
    }

    if (typeof showMitagiToast === 'function') {
      showMitagiToast(`Importación completada: ${data.summary?.toCreate || 0} nuevos, ${data.summary?.toUpdate || 0} actualizados.`);
    }
  } catch (err) {
    if (typeof showMitagiToast === 'function') showMitagiToast(`Error al confirmar la importación: ${err?.message || 'Error de red'}`);
    btn.disabled = false;
  }
}

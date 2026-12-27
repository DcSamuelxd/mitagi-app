// ============================================================================
// MITAGI v3.0 — Reportes Oficiales por Universidad (Logo + Excel + PNG + PDF)
// ============================================================================

function getReportRangeSlice(course) {
  const weeks = Array.isArray(course?.weeks) ? course.weeks : [];
  if (!weeks.length) return { fromIdx: 0, toIdx: 0, slice: [] };
  const fromEl = document.getElementById('repWeekFrom');
  const toEl = document.getElementById('repWeekTo');
  let fromIdx = fromEl ? Number(fromEl.value || 0) : 0;
  let toIdx = toEl ? Number(toEl.value ?? weeks.length - 1) : weeks.length - 1;
  fromIdx = Math.max(0, Math.min(fromIdx, weeks.length - 1));
  toIdx = Math.max(fromIdx, Math.min(toIdx, weeks.length - 1));
  return { fromIdx, toIdx, slice: weeks.slice(fromIdx, toIdx + 1) };
}

function downloadBlobFile(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderAdminAttendanceReportPreview() {
  const container = document.getElementById('adminAttReportPreview');
  if (!container) return;
  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  if (!course) {
    container.innerHTML = '<p class="text-xs text-slate-600">Crea un curso para previsualizar el reporte.</p>';
    return;
  }

  const uniMeta = UNIVERSITIES[course.university] || UNIVERSITIES.UNMSM;
  const cfg = db.reportConfig || {};
  const cols = cfg.cols || {};
  const { fromIdx, toIdx, slice } = getReportRangeSlice(course);
  const roster = getCourseRosterStudents(course.id);
  const dateStr = new Date().toLocaleDateString('es-PE', { year: 'numeric', month: 'short', day: '2-digit' });

  let okCount = 0;
  let riskCount = 0;

  const rowsHtml = roster.map((stu, idx) => {
    const stats = computeStudentAttendanceSummary(course, stu.id, fromIdx, toIdx);
    if (stats.status === 'Habilitado') okCount++;
    else if (stats.status === 'En riesgo') riskCount++;

    const weekCells = cols.weekly
      ? slice.map(w => {
          const v = ((db.attendance[course.id] || {})[w.id] || {})[stu.id] || '—';
          const cls = v === 'P' ? 'text-emerald-700 font-bold'
            : v === 'T' ? 'text-amber-700 font-bold'
            : v === 'J' ? 'text-sky-700 font-bold'
            : v === 'F' ? 'text-rose-700 font-bold' : 'text-slate-400';
          return `<td class="py-1.5 px-1.5 text-center border border-slate-200 ${cls}">${esc(v)}</td>`;
        }).join('')
      : '';

    const statusBadge = stats.status === 'Habilitado'
      ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">Habilitado</span>'
      : stats.status === 'En riesgo'
        ? '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">En riesgo</span>'
        : '<span class="text-slate-500 text-xs">Sin registro</span>';

    return `
      <tr>
        <td class="py-1.5 px-2 border border-slate-200 text-slate-600 font-mono-tech">${idx + 1}</td>
        <td class="py-1.5 px-2.5 border border-slate-200 font-semibold">${esc(stu.name)}</td>
        ${cols.code ? `<td class="py-1.5 px-2 border border-slate-200 font-mono-tech">${esc(stu.code || '—')}</td>` : ''}
        ${cols.uni ? `<td class="py-1.5 px-2 border border-slate-200 font-bold">${esc(stu.uni || '—')}</td>` : ''}
        ${weekCells}
        ${cols.totals ? `<td class="py-1.5 px-2 border border-slate-200 text-center font-mono-tech">${stats.P}/${stats.T}/${stats.J}/${stats.F}</td>` : ''}
        ${cols.percent ? `<td class="py-1.5 px-2 border border-slate-200 text-center font-mono-tech font-bold">${stats.pct === null ? '—' : `${stats.pct}%`}</td>` : ''}
        ${cols.status ? `<td class="py-1.5 px-2 border border-slate-200 text-center">${statusBadge}</td>` : ''}
      </tr>`;
  }).join('');

  container.innerHTML = `
    <div class="space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3 pb-3 border-b-2 border-slate-900">
        <div class="flex items-center gap-3">
          ${getUniLogoSvg(course.university, 44)}
          <div>
            <div class="flex items-center gap-2 mb-0.5">
              <img src="./assets/logo-mitagi.png" alt="MITAGI" width="18" height="18" class="w-[18px] h-[18px] rounded object-cover">
              <span class="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[#b91c3c]">MITAGI · Consultorio Matemático</span>
            </div>
            <span class="font-mono-tech text-xs font-bold uppercase tracking-wider text-slate-600">${esc(uniMeta.fullName)} · ${esc(cfg.cycle || '')}</span>
            <h4 class="font-display text-lg font-bold text-slate-900">${esc(cfg.title || 'Reporte Oficial de Asistencia')}</h4>
            <p class="text-xs text-slate-600">${esc(course.code)} — ${esc(course.name)} (${esc(course.section || '')}) · ${esc(slice[0]?.label || '—')} a ${esc(slice[slice.length - 1]?.label || '—')}</p>
          </div>
        </div>
        <div class="text-right text-xs font-mono-tech text-slate-600">
          <p>Emitido: ${esc(dateStr)}</p>
          <p>Mínimo: <strong>${Number(cfg.minPercent ?? 70)}%</strong></p>
          <p>P=${cfg.weights?.P ?? 100}% · T=${cfg.weights?.T ?? 75}% · J=${cfg.weights?.J ?? 100}% · F=${cfg.weights?.F ?? 0}%</p>
        </div>
      </div>

      <div class="grid grid-cols-3 gap-2.5 text-center text-xs">
        <div class="p-2.5 rounded-xl bg-slate-100"><span class="block text-xs text-slate-600">Matriculados</span><strong class="font-mono-tech text-base">${roster.length}</strong></div>
        <div class="p-2.5 rounded-xl bg-emerald-50"><span class="block text-xs text-emerald-800">Habilitados</span><strong class="font-mono-tech text-base text-emerald-800">${okCount}</strong></div>
        <div class="p-2.5 rounded-xl bg-rose-50"><span class="block text-xs text-rose-800">En riesgo</span><strong class="font-mono-tech text-base text-rose-800">${riskCount}</strong></div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-xs">
          <thead>
            <tr class="bg-slate-900 text-white">
              <th class="py-2 px-2 border border-slate-700">#</th>
              <th class="py-2 px-2.5 border border-slate-700 text-left">Estudiante</th>
              ${cols.code ? '<th class="py-2 px-2 border border-slate-700">Código</th>' : ''}
              ${cols.uni ? '<th class="py-2 px-2 border border-slate-700">Univ.</th>' : ''}
              ${cols.weekly ? slice.map(w => `<th class="py-2 px-1.5 border border-slate-700 font-mono-tech">S${w.weekNumber}</th>`).join('') : ''}
              ${cols.totals ? '<th class="py-2 px-2 border border-slate-700">P/T/J/F</th>' : ''}
              ${cols.percent ? '<th class="py-2 px-2 border border-slate-700">%</th>' : ''}
              ${cols.status ? '<th class="py-2 px-2 border border-slate-700">Condición</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="20" class="py-6 text-center text-slate-500">Sin estudiantes inscritos en este curso.</td></tr>'}
          </tbody>
        </table>
      </div>

      <div class="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>${esc(cfg.footerNote || '')}</span>
        <span class="font-semibold text-slate-900">${esc(cfg.signer || CONFIG.docentePrincipal)}</span>
      </div>
    </div>`;
}

function exportAdminAttendanceExcel() {
  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  if (!course) return;
  const cfg = db.reportConfig || {};
  const cols = cfg.cols || {};
  const { fromIdx, toIdx, slice } = getReportRangeSlice(course);
  const roster = getCourseRosterStudents(course.id);

  let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body>`;
  html += `<h3>${esc(course.university)} — ${esc(cfg.title || 'Reporte de Asistencia')}</h3>`;
  html += `<p>${esc(course.code)} ${esc(course.name)} | Docente: ${esc(course.teacher)} | ${esc(cfg.cycle || '')}</p>`;
  html += `<table border="1" cellspacing="0" cellpadding="5"><thead><tr style="background:#0a1628;color:#ffffff;">`;
  html += `<th>#</th><th>Estudiante</th>`;
  if (cols.code) html += `<th>Código</th>`;
  if (cols.uni) html += `<th>Universidad</th>`;
  if (cols.weekly) slice.forEach(w => { html += `<th>${esc(w.label)}</th>`; });
  if (cols.totals) html += `<th>P</th><th>T</th><th>J</th><th>F</th>`;
  if (cols.percent) html += `<th>% Asistencia</th>`;
  if (cols.status) html += `<th>Condición</th>`;
  html += `</tr></thead><tbody>`;

  roster.forEach((stu, i) => {
    const s = computeStudentAttendanceSummary(course, stu.id, fromIdx, toIdx);
    html += `<tr><td>${i + 1}</td><td>${esc(stu.name)}</td>`;
    if (cols.code) html += `<td>${esc(stu.code || '')}</td>`;
    if (cols.uni) html += `<td>${esc(stu.uni || '')}</td>`;
    if (cols.weekly) slice.forEach(w => { html += `<td align="center">${esc(((db.attendance[course.id] || {})[w.id] || {})[stu.id] || '-')}</td>`; });
    if (cols.totals) html += `<td align="center">${s.P}</td><td align="center">${s.T}</td><td align="center">${s.J}</td><td align="center">${s.F}</td>`;
    if (cols.percent) html += `<td align="center">${s.pct === null ? '-' : `${s.pct}%`}</td>`;
    if (cols.status) html += `<td align="center">${esc(s.status)}</td>`;
    html += `</tr>`;
  });

  html += `</tbody></table><p>${esc(cfg.signer || '')}</p></body></html>`;
  downloadBlobFile('\ufeff' + html, 'application/vnd.ms-excel;charset=utf-8;', `MITAGI_${course.university}_Asistencia_${course.code}.xls`);
  showMitagiToast('Reporte Excel de asistencia descargado.');
}

function exportAdminAttendanceCsv() {
  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  if (!course) return;
  const { fromIdx, toIdx, slice } = getReportRangeSlice(course);
  const roster = getCourseRosterStudents(course.id);
  const header = ['N°', 'Estudiante', 'Codigo', 'Universidad', ...slice.map(w => w.label), 'P', 'T', 'J', 'F', '% Asistencia', 'Condicion'];
  const lines = [header.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')];
  roster.forEach((stu, idx) => {
    const s = computeStudentAttendanceSummary(course, stu.id, fromIdx, toIdx);
    const vals = [idx + 1, stu.name, stu.code || '', stu.uni || '', ...slice.map(w => ((db.attendance[course.id] || {})[w.id] || {})[stu.id] || '-'), s.P, s.T, s.J, s.F, s.pct === null ? '-' : `${s.pct}%`, s.status];
    lines.push(vals.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
  });
  downloadBlobFile('\ufeff' + lines.join('\n'), 'text/csv;charset=utf-8;', `MITAGI_${course.university}_Asistencia_${course.code}.csv`);
  showMitagiToast('CSV de asistencia descargado.');
}

function exportCourseGradesExcel() {
  const course = db.courses.find(c => c.id === uiState.gradeCourseId) || db.courses[0];
  if (!course) return;
  const practices = course.practices || [];
  const hasSusti = course.university !== 'UNFV';
  const roster = getCourseRosterStudents(course.id);
  let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body>`;
  html += `<h3>${esc(course.university)} — Acta de Notas (${esc(course.code)} ${esc(course.name)})</h3>`;
  html += `<p>Docente: ${esc(course.teacher)} | Fórmula: 40% Prácticas + 30% Parcial + 30% Final${hasSusti ? ' (Sustitutorio reemplaza menor examen)' : ''}</p>`;
  html += `<table border="1" cellspacing="0" cellpadding="5"><thead><tr style="background:#0a1628;color:#ffffff;">`;
  html += `<th>#</th><th>Estudiante</th><th>Código</th>`;
  practices.forEach(p => { html += `<th>${esc(p.name)}</th>`; });
  html += `<th>Prom. Prácticas (40%)</th><th>Parcial (30%)</th><th>Final (30%)</th>${hasSusti ? '<th>Sustitutorio</th><th>Reemplazo</th>' : ''}<th>Promedio Final</th><th>Estado</th><th>Observación</th></tr></thead><tbody>`;

  roster.forEach((stu, i) => {
    const entry = ((db.grades[course.id] || {})[stu.id]) || { practices: {}, ep: '', ef: '', sust: '', note: '' };
    const sum = computeUniversityGrade(course, stu.id);
    html += `<tr><td>${i + 1}</td><td>${esc(stu.name)}</td><td>${esc(stu.code || '')}</td>`;
    practices.forEach(p => { html += `<td align="center">${entry.practices?.[p.id] ?? '-'}</td>`; });
    html += `<td align="center">${sum.pp ?? '-'}</td><td align="center">${sum.ep ?? '-'}</td><td align="center">${sum.ef ?? '-'}</td>`;
    if (hasSusti) {
      html += `<td align="center">${sum.sust ?? '-'}</td>`;
      html += `<td align="center">${sum.sustReplaced === 'ep' ? 'Reemplazó Parcial' : (sum.sustReplaced === 'ef' ? 'Reemplazó Final' : '—')}</td>`;
    }
    html += `<td align="center"><b>${sum.average ?? '-'}</b></td><td align="center">${esc(sum.status)}</td><td>${esc(sum.note || '')}</td></tr>`;
  });

  html += `</tbody></table></body></html>`;
  downloadBlobFile('\ufeff' + html, 'application/vnd.ms-excel;charset=utf-8;', `MITAGI_${course.university}_Notas_${course.code}.xls`);
  showMitagiToast('Acta de notas Excel descargada.');
}

async function exportReportElementPng(elId, filename) {
  const el = document.getElementById(elId);
  if (!el) return;
  if (!window.html2canvas) { showMitagiToast('Usa Imprimir / PDF.'); return; }
  showMitagiToast('Generando imagen PNG...');
  try {
    const canvas = await window.html2canvas(el, { backgroundColor: '#ffffff', scale: 2, useCORS: true });
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = filename || 'Reporte_MITAGI.png';
    a.click();
    showMitagiToast('Imagen PNG descargada.');
  } catch {
    showMitagiToast('No se pudo generar la imagen. Usa Imprimir / PDF.');
  }
}

function printMitagiReport() { window.print(); }

function exportMitagiBackupJson() {
  downloadBlobFile(JSON.stringify(db, null, 2), 'application/json;charset=utf-8;', `MITAGI_Respaldo_${new Date().toISOString().slice(0, 10)}.json`);
  showMitagiToast('Respaldo JSON exportado.');
}

function importMitagiBackupJson(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || '{}'));
      if (!Array.isArray(parsed.courses) || !Array.isArray(parsed.students)) {
        showMitagiToast('JSON inválido.'); return;
      }
      db = parsed;
      saveAcademyState();
      renderAuthenticatedShell();
      showMitagiToast('Base de datos restaurada.');
    } catch { showMitagiToast('Error leyendo el archivo JSON.'); }
  };
  reader.readAsText(file);
  event.target.value = '';
}

// ============================================================================
// EXPORTACIÓN DIRECTA SOBRE PLANTILLAS OFICIALES UNFV (.xlsx) CON EXCELJS
// ============================================================================
function base64ToArrayBuffer(b64) {
  const clean = String(b64 || '').includes(',') ? String(b64).split(',')[1] : String(b64 || '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

async function loadOfficialTemplateBuffer(course) {
  if (course?.customTemplateB64) {
    return base64ToArrayBuffer(course.customTemplateB64);
  }
  const tplPath = Number(course?.frecuenciaSemanal) === 2
    ? './templates/plantilla_unfv_2ses.xlsx?v=20261209g'
    : './templates/plantilla_unfv_1ses.xlsx?v=20261209g';
  const url = new URL(tplPath, window.location.href).href;
  const resp = await fetch(url, { cache: 'no-store' });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} al cargar ${tplPath}`);
  return await resp.arrayBuffer();
}

function escapeXmlStr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetter(colIdx) {
  let n = Number(colIdx);
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function createSharedStringTable(ssXml) {
  const baseCount = (ssXml.match(/<si[\s>]/g) || []).length;
  const added = [];
  const map = new Map();
  return {
    add(str) {
      const key = String(str ?? '');
      if (map.has(key)) return map.get(key);
      const idx = baseCount + added.length;
      added.push(`<si><t xml:space="preserve">${escapeXmlStr(key)}</t></si>`);
      map.set(key, idx);
      return idx;
    },
    serialize() {
      if (!added.length) return ssXml;
      const total = baseCount + added.length;
      let out = ssXml.replace(/<sst([^>]*)>/, (_, attrs) => {
        let a = attrs.replace(/\bcount="\d+"/, `count="${total}"`).replace(/\buniqueCount="\d+"/, `uniqueCount="${total}"`);
        if (!/\bcount=/.test(a)) a += ` count="${total}"`;
        if (!/\buniqueCount=/.test(a)) a += ` uniqueCount="${total}"`;
        return `<sst${a}>`;
      });
      return out.replace('</sst>', `${added.join('')}</sst>`);
    }
  };
}

function patchSheetCellsXml(xmlStr, cellMap, sst) {
  return xmlStr.replace(/<c\s+r="([A-Z]+\d+)"([^>]*?)(?:\s*\/>|>([\s\S]*?)<\/c>)/g, (full, ref, attrs, inner) => {
    if (inner && inner.includes('<f')) return full;
    if (Object.prototype.hasOwnProperty.call(cellMap, ref)) {
      const spec = cellMap[ref];
      const sMatch = attrs.match(/\bs="(\d+)"/);
      const sAttr = sMatch ? ` s="${sMatch[1]}"` : '';
      if (!spec || spec.type === 'empty' || spec.value === null || spec.value === undefined || spec.value === '') {
        return `<c r="${ref}"${sAttr}/>`;
      }
      if (spec.type === 'num') {
        return `<c r="${ref}"${sAttr}><v>${Number(spec.value)}</v></c>`;
      }
      if (sst) {
        const idx = sst.add(spec.value);
        return `<c r="${ref}"${sAttr} t="s"><v>${idx}</v></c>`;
      }
      return `<c r="${ref}"${sAttr} t="inlineStr"><is><t xml:space="preserve">${escapeXmlStr(spec.value)}</t></is></c>`;
    }
    return full;
  });
}

function sanitizeFilenamePart(str) {
  return String(str || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Curso';
}

async function resolveWorkbookSheetPaths(zip) {
  const wbXml = await zip.file('xl/workbook.xml').async('string');
  const relsXml = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const ridToTarget = {};
  relsXml.replace(/<Relationship\s+[^>]*?Id="([^"]+)"[^>]*?Target="([^"]+)"[^>]*?>/g, (_, id, target) => {
    ridToTarget[id] = target.startsWith('xl/') ? target : `xl/${target.replace(/^\/+/, '')}`;
  });
  const sheets = {};
  wbXml.replace(/<sheet\s+[^>]*?name="([^"]+)"[^>]*?r:id="([^"]+)"[^>]*?>/g, (_, name, rid) => {
    if (ridToTarget[rid]) sheets[name] = ridToTarget[rid];
  });
  return { wbXml, sheets };
}

async function exportCourseOfficialUnfvExcel(courseId, silent = false, triggerBtn = null) {
  if (typeof isStaffRole === 'function' && !isStaffRole()) {
    showMitagiToast('Acción reservada solo para docentes.');
    return;
  }
  const course = normalizeCourseMetadata(db.courses.find(c => c.id === courseId) || db.courses[0]);
  if (!course) { showMitagiToast('No hay aula seleccionada.'); return; }
  if (course.university !== 'UNFV') {
    if (!silent) showMitagiToast('La plantilla oficial UNFV aplica únicamente a cursos UNFV.');
    return;
  }
  if (!window.JSZip) {
    showMitagiToast('Librería JSZip aún cargando. Intenta en un segundo.');
    return;
  }
  if (!silent) {
    const missing = [];
    if (!course.facultad) missing.push('Facultad');
    if (!course.escuela) missing.push('Escuela');
    if (!course.code) missing.push('Código');
    if (!course.horario || course.horario === 'Por definir') missing.push('Horario');
    const sumPesos = Math.round(((course.pesos?.ep ?? 0.3) + (course.pesos?.ef ?? 0.3) + (course.pesos?.pp ?? 0.3) + (course.pesos?.pa ?? 0.1)) * 100);
    if (sumPesos !== 100) missing.push(`Pesos suman ${sumPesos}% (deben ser 100%)`);
    if (missing.length && !confirm(`Faltan datos para la plantilla UNFV:\n- ${missing.join('\n- ')}\n\n¿Exportar de todas formas?`)) {
      return;
    }
  }

  const origHtml = triggerBtn ? triggerBtn.innerHTML : '';
  if (triggerBtn) {
    triggerBtn.disabled = true;
    triggerBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Generando...</span>';
  }

  try {
    if (!silent) showMitagiToast(`Generando Excel Oficial UNFV para ${course.name}...`);
    const buffer = await loadOfficialTemplateBuffer(course);
    const zip = await window.JSZip.loadAsync(buffer);
    const { wbXml, sheets } = await resolveWorkbookSheetPaths(zip);
    const ssFile = zip.file('xl/sharedStrings.xml');
    const sst = ssFile ? createSharedStringTable(await ssFile.async('string')) : null;

    const uniName = UNIVERSITIES[course.university]?.fullName?.toUpperCase() || 'UNIVERSIDAD NACIONAL FEDERICO VILLARREAL';
    const freq = Number(course.frecuenciaSemanal) === 2 ? 2 : 1;
    const totalSes = freq === 2 ? 32 : 16;

    // 1. Hoja Datos
    if (sheets['Datos'] && zip.file(sheets['Datos'])) {
      const datosXml = await zip.file(sheets['Datos']).async('string');
      const datosMap = {
        C5: { type: 'str', value: uniName },
        C6: { type: 'str', value: course.facultad || '' },
        C7: { type: 'str', value: course.escuela || '' },
        C8: { type: 'str', value: course.name || '' },
        C9: { type: 'str', value: course.code || '' },
        C10: { type: 'str', value: course.teacher || CONFIG.docentePrincipal },
        C11: { type: 'str', value: course.semestre || '2026-2' },
        C12: { type: 'str', value: course.section || 'A' },
        C13: { type: 'str', value: course.ciclo || 'II' },
        C14: { type: 'num', value: Number(course.creditos || 4) },
        C15: { type: 'str', value: course.horario || 'Por definir' },
        C16: { type: 'str', value: course.aulaModalidad || 'Presencial' },
        C19: { type: 'num', value: totalSes },
        C20: { type: 'num', value: Number(course.tardanzasPorFalta ?? 3) },
        C21: { type: 'num', value: Number(course.maxInasistencia ?? 0.3) },
        C22: { type: 'num', value: Number(course.notaMinAprob ?? 10.5) },
        C23: { type: 'num', value: Number(course.minAplazados ?? 7) },
        C24: { type: 'str', value: course.eliminarPracticaBaja === 'SI' ? 'SI' : 'NO' },
        C27: { type: 'num', value: Number(course.pesos?.ep ?? 0.3) },
        C28: { type: 'num', value: Number(course.pesos?.ef ?? 0.3) },
        C29: { type: 'num', value: Number(course.pesos?.pp ?? 0.3) },
        C30: { type: 'num', value: Number(course.pesos?.pa ?? 0.1) }
      };
      zip.file(sheets['Datos'], patchSheetCellsXml(datosXml, datosMap, sst));
    }

    const roster = getCourseRosterStudents(course.id).slice(0, 45);
    const slots = getCourseSessionSlots(course);

    // 2. Hoja Asistencia (filas 11 a 55; NO tocar col A ni resumen derecha)
    if (sheets['Asistencia'] && zip.file(sheets['Asistencia'])) {
      const asistXml = await zip.file(sheets['Asistencia']).async('string');
      const asistMap = {};
      for (let i = 0; i < 45; i++) {
        const rowNum = 11 + i;
        const stu = roster[i];
        asistMap[`B${rowNum}`] = stu ? { type: 'str', value: String(stu.code || '') } : { type: 'empty' };
        asistMap[`C${rowNum}`] = stu ? { type: 'str', value: String(stu.name || '').toUpperCase() } : { type: 'empty' };
        for (let s = 0; s < totalSes; s++) {
          const colLet = colIndexToLetter(4 + s);
          if (stu && slots[s]) {
            const val = getAttendanceSlotValue(course, slots[s], stu.id);
            asistMap[`${colLet}${rowNum}`] = ['P', 'T', 'F', 'J'].includes(val) ? { type: 'str', value: val } : { type: 'empty' };
          } else {
            asistMap[`${colLet}${rowNum}`] = { type: 'empty' };
          }
        }
      }
      zip.file(sheets['Asistencia'], patchSheetCellsXml(asistXml, asistMap, sst));
    }

    // 3. Hoja Notas (filas 11 a 55; NO tocar A, B, C, H, M, N, P, Q, R)
    if (sheets['Notas'] && zip.file(sheets['Notas'])) {
      const notasXml = await zip.file(sheets['Notas']).async('string');
      const notasMap = {};
      const practices = Array.isArray(course.practices) ? course.practices : defaultPractices();
      const numSpec = (v) => (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v)))
        ? { type: 'num', value: Number(v) } : { type: 'empty' };
      for (let i = 0; i < 45; i++) {
        const rowNum = 11 + i;
        const stu = roster[i];
        const entry = stu ? (((db.grades || {})[course.id] || {})[stu.id] || {}) : null;
        notasMap[`D${rowNum}`] = stu ? numSpec(entry?.practices?.[practices[0]?.id || 'pc1']) : { type: 'empty' };
        notasMap[`E${rowNum}`] = stu ? numSpec(entry?.practices?.[practices[1]?.id || 'pc2']) : { type: 'empty' };
        notasMap[`F${rowNum}`] = stu ? numSpec(entry?.practices?.[practices[2]?.id || 'pc3']) : { type: 'empty' };
        notasMap[`G${rowNum}`] = stu ? numSpec(entry?.practices?.[practices[3]?.id || 'pc4']) : { type: 'empty' };
        notasMap[`I${rowNum}`] = stu ? numSpec(entry?.pa) : { type: 'empty' };
        notasMap[`J${rowNum}`] = stu ? numSpec(entry?.ep) : { type: 'empty' };
        notasMap[`K${rowNum}`] = stu ? numSpec(entry?.ef) : { type: 'empty' };
        notasMap[`L${rowNum}`] = stu ? numSpec(entry?.sust) : { type: 'empty' };
        notasMap[`O${rowNum}`] = stu ? numSpec(entry?.aplazados) : { type: 'empty' };
      }
      zip.file(sheets['Notas'], patchSheetCellsXml(notasXml, notasMap, sst));
    }

    if (sst) {
      zip.file('xl/sharedStrings.xml', sst.serialize());
    }

    // 4. Hoja Resumen: NO TOCAR (gráficos y fórmulas 100% intactos)

    // Forzar recálculo completo al abrir en Excel
    const updatedWbXml = wbXml.includes('fullCalcOnLoad')
      ? wbXml
      : wbXml.replace(/<calcPr([^>]*?)\/>/, '<calcPr$1 fullCalcOnLoad="1"/>');
    zip.file('xl/workbook.xml', updatedWbXml);

    const outBlob = await zip.generateAsync({
      type: 'blob',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const filename = `Registro_UNFV_${sanitizeFilenamePart(course.name)}_Sec${sanitizeFilenamePart(course.section)}_${sanitizeFilenamePart(course.semestre)}.xlsx`;
    downloadBlobFile(outBlob, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', filename);
    if (triggerBtn) {
      triggerBtn.innerHTML = '<i class="fa-solid fa-check"></i><span>✓ Descargado</span>';
      setTimeout(() => { triggerBtn.innerHTML = origHtml; triggerBtn.disabled = false; }, 1800);
    }
    if (!silent) showMitagiToast(`Descargado: ${filename}`);
  } catch (err) {
    console.error(err);
    if (triggerBtn) { triggerBtn.innerHTML = origHtml; triggerBtn.disabled = false; }
    showMitagiToast(`Error al generar Excel UNFV: ${err?.message || 'error desconocido'}`);
  }
}

async function exportAllCoursesOfficialUnfvExcel() {
  const list = typeof getFilteredCourses === 'function' ? getFilteredCourses() : db.courses;
  if (!list.length) { showMitagiToast('No hay aulas para exportar.'); return; }
  showMitagiToast(`Exportando ${list.length} aula(s) en formato oficial UNFV...`);
  for (let i = 0; i < list.length; i++) {
    await exportCourseOfficialUnfvExcel(list[i].id, true);
    await new Promise(r => setTimeout(r, 350));
  }
  showMitagiToast(`Se exportaron ${list.length} archivo(s) oficiales UNFV (.xlsx).`);
}

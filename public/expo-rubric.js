// ============================================================================
// MITAGI v3.1 — Rúbrica Oficial de Exposición en Pizarra (Solo UNFV)
// Incluye: 7 Criterios (0-20), Sorteo de Expositores, Boleta PDF/WhatsApp y Excel
// ============================================================================

const UNFV_EXPO_CRITERIA = [
  {
    key: 'c1',
    short: 'C1: Pres./Voz',
    title: 'C1: Presentación, Postura y Modulación de Voz',
    max: 2,
    levels: {
      sobresaliente: 'Saludo formal. Postura erguida, contacto visual sin tapar la pizarra. Voz clara, audible y con ritmo firme.',
      competente: 'Saludo básico. Bloquea ocasionalmente la visión del ejercicio; volumen de voz bajo o monótono.',
      mejorar: 'Omite saludo. Da la espalda continuamente; tono inaudible o lenguaje corporal inadecuado.'
    }
  },
  {
    key: 'c2',
    short: 'C2: Pizarra/Orden',
    title: 'C2: Caligrafía, Orden y Limpieza de Pizarra',
    max: 2,
    levels: {
      sobresaliente: 'Notación pulcra y legible. Pizarra dividida lógicamente en 3 secciones para cada ejercicio; sin tachones.',
      competente: 'Letra comprensible con esfuerzo. Distribución desordenada o pasos mezclados que confunden la lectura.',
      mejorar: 'Grafía ininteligible, símbolos ambiguos (confusión entre dx y constantes). Pizarra saturada y caótica.'
    }
  },
  {
    key: 'c3',
    short: 'C3: Tiempo',
    title: 'C3: Manejo del Tiempo (<= 10 minutos)',
    max: 2,
    levels: {
      sobresaliente: 'Sustenta y concluye los 3 ejercicios dentro del rango de 7 a 10 minutos, administrando bien el tiempo.',
      competente: 'Termina los 3 ejercicios pero excede el límite por 1 a 2 min, o concluye apresuradamente en menos de 6 min.',
      mejorar: 'Excede los 12 minutos o no logra completar los 3 problemas reglamentarios.'
    }
  },
  {
    key: 'c4',
    short: 'C4: Teoría/Método',
    title: 'C4: Fundamentación Teórica y Método de Integración',
    max: 4,
    levels: {
      sobresaliente: 'Enuncia con rigor el método aplicado (sustitución, partes, trigonométricas, fracciones) y justifica teoremas.',
      competente: 'Identifica la técnica general pero titubea al justificar el cambio de variable o elección u, dv.',
      mejorar: 'Resuelve mecánicamente de memoria sin respaldo teórico; confunde propiedades y reglas básicas.'
    }
  },
  {
    key: 'c5',
    short: 'C5: Notación (+C)',
    title: 'C5: Rigor Matemático y Notación Formal (+C, dx)',
    max: 4,
    levels: {
      sobresaliente: 'Manejo estricto de diferenciales dx, símbolos integrales, pasos de igualdad y constante arbitraria +C explícita.',
      competente: 'Omite diferencial en pasos intermedios o agrega la constante +C al final sin coherencia entre pasos.',
      mejorar: 'Omite +C sistemáticamente, confunde variables o comete errores graves de álgebra elemental.'
    }
  },
  {
    key: 'c6',
    short: 'C6: Fluidez/Claridad',
    title: 'C6: Claridad Expositiva, Fluidez y Respuestas',
    max: 4,
    levels: {
      sobresaliente: 'Explica el raciocinio paso a paso con terminología técnica de ingeniería; fluidez natural y responde dudas con solidez.',
      competente: 'Explica mecánicamente ("aquí pasa esto"), léxico coloquial o dudas al justificar un paso algebraico.',
      mejorar: 'Incapacidad para argumentar los pasos; lectura textual sin demostración de entendimiento.'
    }
  },
  {
    key: 'c7',
    short: 'C7: Validación',
    title: 'C7: Eficiencia y Validación de la Solución',
    max: 2,
    levels: {
      sobresaliente: 'Algoritmo óptimo y directo; verifica la antiderivada derivando brevemente el resultado final.',
      competente: 'Llega al resultado pero por un camino excesivamente largo o con tropiezos aritméticos menores.',
      mejorar: 'Solución matemática final incorrecta debido a fallas conceptuales en la integración.'
    }
  }
];

function ensureExpoRubricEntry(courseId, practiceId, stuId) {
  if (!db.expoRubrics) db.expoRubrics = {};
  if (!db.expoRubrics[courseId]) db.expoRubrics[courseId] = {};
  if (!db.expoRubrics[courseId][practiceId]) db.expoRubrics[courseId][practiceId] = {};
  if (!db.expoRubrics[courseId][practiceId][stuId]) {
    db.expoRubrics[courseId][practiceId][stuId] = {
      c1: null, c2: null, c3: null, c4: null, c5: null, c6: null, c7: null, obs: ''
    };
  }
  return db.expoRubrics[courseId][practiceId][stuId];
}

function computeExpoTotal(entry) {
  if (!entry) return null;
  const keys = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'];
  const hasAny = keys.some(k => entry[k] !== null && entry[k] !== undefined && entry[k] !== '');
  if (!hasAny) return null;
  const sum = keys.reduce((acc, k) => acc + (Number(entry[k]) || 0), 0);
  return Math.max(0, Math.min(20, Number(sum.toFixed(1))));
}

function addExpoPracticeColumn() {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  if (!c || c.university !== 'UNFV') {
    showMitagiToast('La práctica tipo Exposición con rúbrica está habilitada solo para UNFV.');
    return;
  }
  if (!Array.isArray(c.practices)) c.practices = defaultPractices();
  const expoCount = c.practices.filter(p => p.kind === 'expo').length + 1;
  const newPrac = {
    id: makeId('expo'),
    name: expoCount === 1 ? 'Exposición' : `Exposición ${expoCount}`,
    kind: 'expo',
    topic: 'EXPOSICIÓN EN PIZARRA: INTEGRAL INDEFINIDA (3 EJERCICIOS - < 10 MIN)',
    date: new Date().toLocaleDateString('es-PE')
  };
  c.practices.push(newPrac);
  uiState.activeExpoPracticeId = newPrac.id;
  saveAcademyState();
  if (typeof renderTeacherGradesPanel === 'function') renderTeacherGradesPanel();
  if (typeof renderAulaNotasSub === 'function' && uiState.tab === 'classroom') renderAulaNotasSub();
  showMitagiToast(`${newPrac.name} (Rúbrica UNFV) añadida.`);
}

function openExpoRubricPanel(practiceId) {
  uiState.activeExpoPracticeId = practiceId;
  renderExpoRubricPanel();
  const target = document.getElementById('aulaExpoRubricPanel') || document.getElementById('expoRubricPanel');
  target?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeExpoRubricPanel() {
  uiState.activeExpoPracticeId = null;
  document.getElementById('expoRubricPanel')?.classList.add('hidden');
  document.getElementById('aulaExpoRubricPanel')?.classList.add('hidden');
}

function toggleExpoCriteriaGuide() {
  document.getElementById('expoCriteriaGuideBox')?.classList.toggle('hidden');
}

function setExpoCriterion(stuId, critKey, rawVal) {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  const pId = uiState.activeExpoPracticeId;
  if (!c || !pId) return;
  const crit = UNFV_EXPO_CRITERIA.find(x => x.key === critKey);
  const max = crit ? crit.max : 4;
  const entry = ensureExpoRubricEntry(c.id, pId, stuId);

  if (rawVal === '' || rawVal === null || rawVal === undefined) {
    entry[critKey] = null;
  } else {
    entry[critKey] = Math.max(0, Math.min(max, Number(rawVal)));
  }

  // Sincronizar Nota Final de la rúbrica hacia la columna de Práctica del curso
  const total = computeExpoTotal(entry);
  const gEntry = ensureGradeEntry(c.id, stuId);
  if (!gEntry.practices) gEntry.practices = {};
  gEntry.practices[pId] = total;

  saveAcademyState();
  if (typeof renderTeacherGradesPanel === 'function') renderTeacherGradesPanel();
  if (typeof renderAulaNotasSub === 'function' && uiState.tab === 'classroom') renderAulaNotasSub();
}

function setExpoObs(stuId, val) {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  const pId = uiState.activeExpoPracticeId;
  if (!c || !pId) return;
  const entry = ensureExpoRubricEntry(c.id, pId, stuId);
  entry.obs = String(val || '');
  saveAcademyState();
}

function sortearExpositorUnfv() {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  const pId = uiState.activeExpoPracticeId;
  if (!c || !pId) return;
  const roster = getCourseRosterStudents(c.id);
  if (!roster.length) {
    showMitagiToast('No hay estudiantes matriculados en esta aula.');
    return;
  }
  const pending = roster.filter(stu => {
    const entry = db.expoRubrics?.[c.id]?.[pId]?.[stu.id];
    return computeExpoTotal(entry) === null;
  });
  const pool = pending.length ? pending : roster;
  const chosen = pool[Math.floor(Math.random() * pool.length)];

  const topics = (c.weeks || []).map(w => w.title).filter(Boolean);
  const pickedTopics = [];
  for (let i = 0; i < 3; i++) {
    if (topics.length) {
      pickedTopics.push(topics[Math.floor(Math.random() * topics.length)]);
    } else {
      pickedTopics.push(`Ejercicio ${i + 1}`);
    }
  }

  const box = document.getElementById('expoSorteoBanner');
  if (box) {
    box.classList.remove('hidden', 'roulette-flash');
    void box.offsetWidth;
    box.classList.add('roulette-flash');
    box.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span class="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-amber-800">Expositor Sorteado (${pending.length ? `${pending.length} pendientes` : 'Todos evaluados'})</span>
          <p class="font-display text-base font-bold text-slate-900">${esc(chosen.name)} <span class="font-mono-tech text-xs text-slate-600">(${esc(chosen.code)})</span></p>
          <p class="text-xs text-slate-700 mt-0.5">3 ejercicios sugeridos: <strong>${esc(pickedTopics.join(' · '))}</strong></p>
        </div>
        <button type="button" onclick="document.getElementById('expoRow_${esc(chosen.id)}')?.scrollIntoView({behavior:'smooth',block:'center'})" class="px-3 py-1.5 rounded-full bg-[#0a1628] text-white text-xs font-bold">Ir a su fila</button>
      </div>`;
  }
}

function openExpoBoletaModal(stuId) {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  const pId = uiState.activeExpoPracticeId;
  const stu = db.students.find(s => s.id === stuId);
  if (!c || !pId || !stu) return;
  const prac = (c.practices || []).find(p => p.id === pId);
  const entry = ensureExpoRubricEntry(c.id, pId, stuId);
  const total = computeExpoTotal(entry);
  const approved = total !== null && total >= 11;

  const modal = document.getElementById('expoBoletaModal');
  const body = document.getElementById('expoBoletaContent');
  if (!modal || !body) return;

  body.innerHTML = `
    <div id="expoBoletaPrintable" class="space-y-4">
      <div class="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <span class="font-mono-tech text-xs font-bold text-[#c2410c]">UNFV · FIEI · RÚBRICA DE EXPOSICIÓN</span>
          <h3 class="font-display text-lg font-bold text-slate-900">${esc(stu.name)}</h3>
          <p class="text-xs text-slate-600">Código: <strong class="font-mono-tech">${esc(stu.code)}</strong> · ${esc(c.code)} ${esc(c.name)} · ${esc(prac?.name || 'Exposición')}</p>
        </div>
        <div class="text-right">
          <span class="font-mono-tech text-2xl font-bold ${approved ? 'text-emerald-700' : 'text-rose-700'}">${total !== null ? total : '—'}<span class="text-xs text-slate-500">/20</span></span>
          <span class="block text-xs font-bold ${approved ? 'text-emerald-700' : 'text-rose-700'}">${total === null ? 'Sin evaluar' : (approved ? 'APROBADO' : 'DESAPROBADO')}</span>
        </div>
      </div>

      <div class="space-y-2">
        ${UNFV_EXPO_CRITERIA.map(cr => {
          const val = entry[cr.key];
          const pct = val !== null && val !== undefined ? (Number(val) / cr.max) * 100 : 0;
          return `
            <div class="space-y-1">
              <div class="flex items-center justify-between text-xs">
                <span class="font-semibold text-slate-800">${esc(cr.title)}</span>
                <span class="font-mono-tech font-bold">${val ?? '—'} / ${cr.max} pts</span>
              </div>
              <div class="dash-bar-track"><div class="dash-bar-fill bg-[#1d4ed8]" style="width:${pct}%"></div></div>
            </div>`;
        }).join('')}
      </div>

      ${entry.obs ? `<p class="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200"><strong>Observaciones / Horario:</strong> ${esc(entry.obs)}</p>` : ''}
    </div>

    <div class="no-print flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200">
      <button type="button" onclick="shareExpoBoletaWhatsApp('${esc(stu.id)}')" class="px-4 py-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5">
        <i class="fa-brands fa-whatsapp"></i><span>Enviar por WhatsApp</span>
      </button>
      <button type="button" onclick="window.print()" class="px-4 py-2 rounded-full bg-[#0a1628] text-white text-xs font-bold inline-flex items-center gap-1.5">
        <i class="fa-solid fa-print"></i><span>Imprimir / PDF</span>
      </button>
    </div>
  `;

  modal.classList.remove('hidden');
}

function closeExpoBoletaModal() {
  document.getElementById('expoBoletaModal')?.classList.add('hidden');
}

function shareExpoBoletaWhatsApp(stuId) {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  const pId = uiState.activeExpoPracticeId;
  const stu = db.students.find(s => s.id === stuId);
  if (!c || !pId || !stu) return;
  const entry = ensureExpoRubricEntry(c.id, pId, stuId);
  const total = computeExpoTotal(entry);
  const lines = [
    `*MITAGI · UNFV — Boleta de Exposición*`,
    `Curso: ${c.code} ${c.name}`,
    `Estudiante: ${stu.name} (${stu.code})`,
    `---`,
    ...UNFV_EXPO_CRITERIA.map(cr => `${cr.short}: ${entry[cr.key] ?? 0}/${cr.max}`),
    `---`,
    `*NOTA FINAL: ${total ?? 0}/20* (${total !== null && total >= 11 ? 'Aprobado' : 'Desaprobado'})`,
    entry.obs ? `Obs: ${entry.obs}` : ''
  ].filter(Boolean).join('\n');

  window.open(`https://wa.me/?text=${encodeURIComponent(lines)}`, '_blank', 'noopener');
}

async function exportExpoRubricUnfvExcel() {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  const pId = uiState.activeExpoPracticeId;
  if (!c || !pId) return;
  if (!window.JSZip) {
    showMitagiToast('JSZip aún cargando, intenta en un segundo.');
    return;
  }

  try {
    showMitagiToast('Generando Excel de Rúbrica UNFV...');
    const res = await fetch('./templates/plantilla_unfv_rubrica_expo.xlsx');
    if (!res.ok) throw new Error('No se encontró plantilla_unfv_rubrica_expo.xlsx');
    const buffer = await res.arrayBuffer();
    const zip = await window.JSZip.loadAsync(buffer);
    const { wbXml, sheets } = await resolveWorkbookSheetPaths(zip);
    const ssFile = zip.file('xl/sharedStrings.xml');
    const sst = ssFile ? createSharedStringTable(await ssFile.async('string')) : null;

    const sheetPath = sheets['Registro de Notas'] || 'xl/worksheets/sheet1.xml';
    const xmlStr = await zip.file(sheetPath).async('string');
    const roster = getCourseRosterStudents(c.id).slice(0, 20);
    const prac = (c.practices || []).find(p => p.id === pId);
    const cellMap = {
      A4: { type: 'str', value: `Asignatura: ${c.name} (${c.code} ${c.section || ''})` },
      D4: { type: 'str', value: `Ciclo: ${c.semestre || '2026-2'}` },
      G4: { type: 'str', value: `Docente: ${c.teacher || CONFIG.docentePrincipal}` },
      K4: { type: 'str', value: `Fecha: ${prac?.date || new Date().toLocaleDateString('es-PE')}` }
    };

    for (let i = 0; i < 20; i++) {
      const r = 7 + i;
      const stu = roster[i];
      const entry = stu ? ensureExpoRubricEntry(c.id, pId, stu.id) : null;
      cellMap[`B${r}`] = stu ? { type: 'str', value: String(stu.code || '') } : { type: 'empty' };
      cellMap[`C${r}`] = stu ? { type: 'str', value: String(stu.name || '').toUpperCase() } : { type: 'empty' };
      const numOrEmpty = (v) => (v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v)))
        ? { type: 'num', value: Number(v) } : { type: 'empty' };
      cellMap[`D${r}`] = stu ? numOrEmpty(entry.c1) : { type: 'empty' };
      cellMap[`E${r}`] = stu ? numOrEmpty(entry.c2) : { type: 'empty' };
      cellMap[`F${r}`] = stu ? numOrEmpty(entry.c3) : { type: 'empty' };
      cellMap[`G${r}`] = stu ? numOrEmpty(entry.c4) : { type: 'empty' };
      cellMap[`H${r}`] = stu ? numOrEmpty(entry.c5) : { type: 'empty' };
      cellMap[`I${r}`] = stu ? numOrEmpty(entry.c6) : { type: 'empty' };
      cellMap[`J${r}`] = stu ? numOrEmpty(entry.c7) : { type: 'empty' };
      cellMap[`M${r}`] = stu && entry.obs ? { type: 'str', value: entry.obs } : { type: 'empty' };
    }

    zip.file(sheetPath, patchSheetCellsXml(xmlStr, cellMap, sst));
    if (sst) zip.file('xl/sharedStrings.xml', sst.serialize());
    const updatedWbXml = wbXml.includes('fullCalcOnLoad')
      ? wbXml
      : wbXml.replace(/<calcPr([^>]*?)\/>/, '<calcPr$1 fullCalcOnLoad="1"/>');
    zip.file('xl/workbook.xml', updatedWbXml);

    const blob = await zip.generateAsync({
      type: 'blob',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const filename = `Rubrica_Exposicion_UNFV_${sanitizeFilenamePart(c.name)}.xlsx`;
    downloadBlobFile(blob, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', filename);
    showMitagiToast(`Descargado: ${filename}`);
  } catch (err) {
    console.error(err);
    showMitagiToast(`Error al exportar rúbrica: ${err?.message || 'desconocido'}`);
  }
}

function renderExpoRubricPanel() {
  const panels = [
    document.getElementById('aulaExpoRubricPanel'),
    document.getElementById('expoRubricPanel')
  ].filter(Boolean);
  if (!panels.length) return;
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  const pId = uiState.activeExpoPracticeId;
  if (!c || c.university !== 'UNFV' || !pId) {
    panels.forEach(p => p.classList.add('hidden'));
    return;
  }
  const prac = (c.practices || []).find(p => p.id === pId);
  if (!prac) {
    panels.forEach(p => p.classList.add('hidden'));
    return;
  }

  panels.forEach(p => p.classList.remove('hidden'));
  const roster = getCourseRosterStudents(c.id);
  let sumGroup = 0, cntGroup = 0, passCount = 0, failCount = 0;

  const rowsHtml = roster.map((stu, idx) => {
    const entry = ensureExpoRubricEntry(c.id, pId, stu.id);
    const total = computeExpoTotal(entry);
    if (total !== null) {
      sumGroup += total;
      cntGroup++;
      if (total >= 11) passCount++;
      else failCount++;
    }
    const totalCls = total === null ? 'text-slate-400'
      : total >= 13 ? 'text-emerald-700 font-bold'
      : total >= 11 ? 'bg-yellow-200 text-slate-900 font-bold'
      : 'text-rose-700 font-bold';

    return `
      <tr id="expoRow_${esc(stu.id)}" class="row-stagger" style="--stagger-i:${Math.min(idx, 10)}">
        <td class="py-1.5 px-2 font-mono-tech text-slate-500">${String(idx + 1).padStart(3, '0')}</td>
        <td class="py-1.5 px-2 font-mono-tech text-slate-700">${esc(stu.code)}</td>
        <td class="py-1.5 px-2.5 font-semibold text-slate-900 whitespace-nowrap">${esc(stu.name)}</td>
        ${UNFV_EXPO_CRITERIA.map(cr => {
          const val = entry[cr.key];
          const valStr = (val !== null && val !== undefined && val !== '') ? String(val) : '—';
          return `
          <td class="py-1 px-1 text-center">
            <button type="button" onclick="openRubricScorePicker(event,'${esc(stu.id)}','${cr.key}',${cr.max})"
              class="w-12 py-1 rounded-lg border border-slate-300 bg-white/90 hover:border-[#c2410c] font-mono-tech text-xs font-bold text-slate-900">
              ${valStr}
            </button>
          </td>`;
        }).join('')}
        <td class="py-1.5 px-2 text-center font-mono-tech ${totalCls}">${total !== null ? total : '—'}</td>
        <td class="py-1.5 px-2 text-center">
          ${total === null ? '<span class="text-slate-400">—</span>'
            : total >= 11 ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">Aprobado</span>'
            : '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold">Desaprobado</span>'}
        </td>
        <td class="py-1 px-1.5">
          <input type="text" value="${esc(entry.obs || '')}" placeholder="09:45 - 09:57"
            onchange="setExpoObs('${esc(stu.id)}',this.value)"
            class="w-28 rounded border border-slate-300 px-2 py-1 text-xs font-mono-tech">
        </td>
        <td class="py-1 px-2 text-center whitespace-nowrap">
          <button type="button" onclick="openExpoBoletaModal('${esc(stu.id)}')" class="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold">Boleta</button>
        </td>
      </tr>`;
  }).join('');

  const avgGroup = cntGroup ? (sumGroup / cntGroup).toFixed(2) : '—';

  const html = `
    <div class="mitagi-card dash-panel-enter p-5 sm:p-6 space-y-4 border-2 border-[#c2410c]/30">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span class="font-mono-tech text-xs font-bold text-[#c2410c]">SOLO UNFV · RÚBRICA DE EXPOSICIÓN EN PIZARRA</span>
          <h3 class="font-display text-lg font-bold text-slate-900">${esc(prac.name)} — ${esc(c.code)} ${esc(c.name)}</h3>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" onclick="toggleExpoCriteriaGuide()" class="px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">Ver Rúbrica (7 Criterios)</button>
          <button type="button" onclick="sortearExpositorUnfv()" class="px-3.5 py-1.5 rounded-full bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold">Sortear Expositor</button>
          <button type="button" onclick="exportExpoRubricUnfvExcel()" class="px-3.5 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold">Exportar Rúbrica UNFV (.xlsx)</button>
          <button type="button" onclick="closeExpoRubricPanel()" class="px-3 py-1.5 rounded-full bg-slate-200 text-slate-800 text-xs font-bold">Cerrar</button>
        </div>
      </div>

      <div id="expoSorteoBanner" class="hidden p-3.5 rounded-xl bg-amber-50 border border-amber-300"></div>

      <div id="expoCriteriaGuideBox" class="hidden overflow-x-auto rounded-xl border border-slate-200">
        <table class="w-full text-left border-collapse text-xs">
          <thead class="bg-[#0a1628] text-white">
            <tr>
              <th class="p-2.5">Criterio</th>
              <th class="p-2.5">Sobresaliente</th>
              <th class="p-2.5">Competente</th>
              <th class="p-2.5">Por Mejorar</th>
              <th class="p-2.5 text-center">Pts</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 bg-white">
            ${UNFV_EXPO_CRITERIA.map(cr => `
              <tr>
                <td class="p-2.5 font-bold text-slate-900">${esc(cr.title)}</td>
                <td class="p-2.5 text-slate-700">${esc(cr.levels.sobresaliente)}</td>
                <td class="p-2.5 text-slate-700">${esc(cr.levels.competente)}</td>
                <td class="p-2.5 text-slate-700">${esc(cr.levels.mejorar)}</td>
                <td class="p-2.5 text-center font-mono-tech font-bold">${cr.max} pts</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div class="overflow-x-auto rounded-xl border border-slate-200">
        <table class="w-full text-left border-collapse text-xs">
          <thead class="bg-[#0a1628] text-white">
            <tr>
              <th class="py-2 px-2">N°</th>
              <th class="py-2 px-2">Código</th>
              <th class="py-2 px-2.5">Apellidos y Nombres</th>
              ${UNFV_EXPO_CRITERIA.map(cr => `<th class="py-2 px-1.5 text-center">${esc(cr.short)}<br><span class="text-[10px] opacity-80">(0-${cr.max}p)</span></th>`).join('')}
              <th class="py-2 px-2 text-center">Nota Final</th>
              <th class="py-2 px-2 text-center">Estado</th>
              <th class="py-2 px-2">Observaciones</th>
              <th class="py-2 px-2 text-center">Boleta</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 bg-white">${rowsHtml}</tbody>
          <tfoot class="bg-slate-50 font-bold text-xs border-t-2 border-slate-300">
            <tr>
              <td colspan="3" class="py-2 px-3 text-right">PROMEDIO DEL GRUPO:</td>
              <td colspan="7" class="py-2 px-3 font-mono-tech">${avgGroup}</td>
              <td class="py-2 px-2 text-center text-emerald-700 font-mono-tech">${passCount} Aprob.</td>
              <td class="py-2 px-2 text-center text-rose-700 font-mono-tech">${failCount} Desap.</td>
              <td colspan="2"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  `;
  panels.forEach(p => { p.innerHTML = html; });
}

function openRubricScorePicker(event, stuId, critKey, max) {
  event.stopPropagation();
  document.getElementById('floatingRubricPicker')?.remove();

  const btn = event.currentTarget;
  const rect = btn.getBoundingClientRect();
  const menu = document.createElement('div');
  menu.id = 'floatingRubricPicker';
  menu.className = 'rubric-picker-menu';
  menu.style.top = `${Math.min(window.innerHeight - 180, rect.bottom + 6)}px`;
  menu.style.left = `${Math.min(window.innerWidth - 190, Math.max(12, rect.left - 40))}px`;

  const steps = [];
  for (let v = 0; v <= max + 0.001; v += 0.5) {
    steps.push(Number(v.toFixed(1)));
  }

  steps.forEach((val) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    const ratio = val / max;
    const tone = ratio >= 0.75
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
      : ratio >= 0.45
        ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
        : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100';
    chip.className = `rubric-chip-btn ${tone}`;
    chip.textContent = String(val);
    chip.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.remove();
      setExpoCriterion(stuId, critKey, val);
    });
    menu.appendChild(chip);
  });

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'rubric-chip-btn bg-slate-100 text-slate-700 col-span-3';
  clearBtn.textContent = 'Limpiar (—)';
  clearBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.remove();
    setExpoCriterion(stuId, critKey, '');
  });
  menu.appendChild(clearBtn);

  document.body.appendChild(menu);
}

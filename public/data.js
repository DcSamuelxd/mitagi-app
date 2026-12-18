// ============================================================================
// MITAGI v3.0 — Intranet Universitaria (UNFV · UNMSM · UCV)
// Docente Principal: Mg. Miguel Ángel Tarazona Giraldo
// ============================================================================
const CONFIG = {
  nombreAcademia: 'MITAGI',
  subtitulo: 'Gestión Académica Universitaria',
  docentePrincipal: 'Mg. Miguel Ángel Tarazona Giraldo',
  whatsappDocente: '51992507489',
  accounts: {}
};

const STORAGE_KEY = 'mitagi_uni_intranet_v3';

const UNIVERSITIES = {
  UNMSM: {
    code: 'UNMSM',
    shortName: 'San Marcos',
    fullName: 'Universidad Nacional Mayor de San Marcos',
    founded: '1551 · Decana de América',
    domain: 'unmsm.edu.pe',
    primary: '#7f1d1d',
    secondary: '#d97706',
    badgeClass: 'bg-red-900 text-white',
    pillBg: 'bg-red-50 text-red-900 border-red-200',
    headerBg: 'bg-[#7f1d1d]'
  },
  UNFV: {
    code: 'UNFV',
    shortName: 'Federico Villarreal',
    fullName: 'Universidad Nacional Federico Villarreal',
    founded: '1963 · Educación Superior',
    domain: 'unfv.edu.pe',
    primary: '#c2410c',
    secondary: '#0f172a',
    badgeClass: 'bg-orange-700 text-white',
    pillBg: 'bg-orange-50 text-orange-900 border-orange-200',
    headerBg: 'bg-[#9a3412]'
  },
  UCV: {
    code: 'UCV',
    shortName: 'César Vallejo',
    fullName: 'Universidad César Vallejo',
    founded: '1991 · Innovación Académica',
    domain: 'ucvvirtual.edu.pe',
    primary: '#1d4ed8',
    secondary: '#dc2626',
    badgeClass: 'bg-blue-700 text-white',
    pillBg: 'bg-blue-50 text-blue-900 border-blue-200',
    headerBg: 'bg-[#1e3a8a]'
  }
};

function getUniLogoSvg(code, size = 40) {
  const s = Number(size) || 40;
  const map = {
    UNMSM: { src: './assets/logo-unmsm.svg', alt: 'Logo oficial UNMSM' },
    UNFV: { src: './assets/logo-unfv.png', alt: 'Logo oficial UNFV' },
    UCV: { src: './assets/logo-ucv.png', alt: 'Logo oficial UCV' }
  };
  const info = map[code] || map.UNMSM;
  return `<img src="${info.src}" alt="${info.alt}" width="${s}" height="${s}" style="width:${s}px;height:${s}px"
    class="object-contain bg-white rounded-xl p-1 border border-slate-200/80 shrink-0"
    onerror="this.onerror=null;this.style.display='none';">`;
}

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function buildWeeksFromTopics(topics, sampleYtId, prefix = 'Semana') {
  return topics.map((item, idx) => {
    const num = idx + 1;
    return {
      id: makeId(`wk${num}`),
      weekNumber: num,
      label: `${prefix} ${num}`,
      title: item[0],
      summary: item[1],
      formula: item[2],
      youtubeUrl: num <= 4 ? `https://www.youtube.com/watch?v=${sampleYtId}` : '',
      resources: [
        { id: makeId('res'), kind: 'Teoría PDF', title: `Teoria_${prefix}_${num}.pdf`, url: '' },
        { id: makeId('res'), kind: 'Práctica', title: `Practica_S${num}.pdf`, url: '' }
      ],
      status: 'published'
    };
  });
}

function defaultPractices() {
  return [
    { id: 'pc1', name: 'PC 1' },
    { id: 'pc2', name: 'PC 2' },
    { id: 'pc3', name: 'PC 3' },
    { id: 'pc4', name: 'PC 4' }
  ];
}

function defaultUcvColumns() {
  return [
    { key: 'pc', label: 'PC' },
    { key: 'ex', label: 'Examen' },
    { key: 't1', label: 'T1' },
    { key: 't2', label: 'T2' },
    { key: 't3', label: 'T3' }
  ];
}

function getInitialSeedData() {
  const courses = [];

  const students = [];

  const attendance = {};
  const grades = {};

  courses.forEach((c) => {
    attendance[c.id] = {};
    grades[c.id] = {};
    const enrolled = students.filter(s => s.courses.includes(c.id));

    c.weeks.slice(0, 3).forEach((w, wIdx) => {
      attendance[c.id][w.id] = {};
      enrolled.forEach((s, idx) => {
        attendance[c.id][w.id][s.id] = (wIdx + idx) % 6 === 0 ? 'T' : ((wIdx + idx) % 9 === 0 ? 'F' : 'P');
      });
    });

    enrolled.forEach((s, idx) => {
      const base = 11 + ((idx * 2) % 7);
      const hasSust = idx === 1 || idx === 2;
      grades[c.id][s.id] = c.evalSystem === 'ucv'
        ? {
            ucvScores: {
              pc: Math.min(20, base + 2),
              ex: Math.min(20, base + 1),
              t1: Math.min(20, base),
              t2: Math.min(20, base + 1),
              t3: Math.min(20, base + 2)
            },
            note: base >= 15 ? 'Excelente desempeño' : ''
          }
        : {
            practices: {
              pc1: Math.min(20, base + 2),
              pc2: Math.min(20, base),
              pc3: Math.min(20, Math.max(8, base - 1)),
              pc4: Math.min(20, base + 1)
            },
            ep: idx === 1 ? 8 : Math.min(20, base + 1),
            ef: idx === 2 ? 9 : Math.min(20, base),
            sust: hasSust ? 15 : null,
            note: hasSust ? 'Aprobó con Sustitutorio' : (base >= 15 ? 'Excelente desempeño' : '')
          };
    });
  });

  const notices = [];

  const authLogs = [];

  const generalLibrary = [
    {
      id: 'glib-1',
      topic: 'Cálculo Diferencial e Integral (Formularios & Libros)',
      description: 'Compendio de tablas de derivadas, integrales inmediatas y solucionarios Stewart / Larson.',
      driveUrl: 'https://drive.google.com',
      megaUrl: 'https://mega.nz'
    },
    {
      id: 'glib-2',
      topic: 'Álgebra Lineal & Matrices',
      description: 'Guías de espacios vectoriales, autovalores y diagonalización con ejercicios resueltos.',
      driveUrl: 'https://drive.google.com',
      megaUrl: 'https://mega.nz'
    },
    {
      id: 'glib-3',
      topic: 'Estadística Aplicada y Probabilidades',
      description: 'Tablas estadísticas Z, t-Student, Chi-cuadrado y guías prácticas en R / SPSS.',
      driveUrl: 'https://drive.google.com',
      megaUrl: 'https://mega.nz'
    }
  ];

  const uniLibrary = {
    UNMSM: [
      { id: 'ulib-sm-1', topic: 'Banco de Exámenes UNMSM (Cálculo I y Álgebra)', description: 'Exámenes parciales y finales de ciclos anteriores San Marcos.', driveUrl: 'https://drive.google.com', megaUrl: 'https://mega.nz' }
    ],
    UNFV: [
      { id: 'ulib-fv-1', topic: 'Guías FIEI — Cálculo II y EDO Villarreal', description: 'Prácticas dirigidas y seminarios oficiales UNFV.', driveUrl: 'https://drive.google.com', megaUrl: 'https://mega.nz' }
    ],
    UCV: [
      { id: 'ulib-cv-1', topic: 'Material T1, T2, T3 & Prácticas — UCV', description: 'Rúbricas, modelos de examen y guías semanales Vallejo.', driveUrl: 'https://drive.google.com', megaUrl: 'https://mega.nz' }
    ]
  };

  const teacherBoxLatex = [
    { id: 'box-1', university: 'UNMSM', title: 'Plantillas LaTeX — Exámenes Parciales & Prácticas (.tex)', fileType: 'Paquete .tex', boxUrl: 'https://app.box.com', notes: 'Repositorio privado de fuentes LaTeX para cátedras San Marcos.' },
    { id: 'box-2', university: 'UNFV', title: 'Guías LaTeX FIEI — Cálculo Integral & Laplace (.tex)', fileType: 'Guía .tex', boxUrl: 'https://app.box.com', notes: 'Archivos fuente Beamer y artículos para Villarreal.' },
    { id: 'box-3', university: 'UCV', title: 'Rúbricas y Evaluaciones T1-T3 en LaTeX (.tex)', fileType: 'Examen .tex', boxUrl: 'https://app.box.com', notes: 'Evaluaciones editables de Ingeniería y Estadística UCV.' }
  ];

  return {
    courses,
    students,
    attendance,
    grades,
    notices,
    authLogs,
    generalLibrary,
    uniLibrary,
    teacherBoxLatex,
    sessionDates: {},
    completedWeeks: {},
    studentNotes: {},
    reportConfig: {
      weights: { P: 100, T: 75, J: 100, F: 0 },
      minPercent: 70,
      title: 'Reporte Oficial de Asistencia Universitaria',
      cycle: 'Ciclo Académico 2026-II',
      signer: CONFIG.docentePrincipal,
      footerNote: 'Generado desde Intranet MITAGI — Soporte DC CORP.',
      cols: { code: true, uni: true, weekly: true, totals: true, percent: true, status: true }
    }
  };
}

// ============================================================================
// CÁLCULO OFICIAL DE NOTAS (40% PP + 30% EP + 30% EF + SUSTITUTORIO)
// ============================================================================
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLatexInto(el, latexStr) {
  if (!el) return;
  const clean = String(latexStr || '').trim();
  if (!clean) { el.textContent = '—'; return; }
  if (window.katex) {
    try { window.katex.render(clean, el, { throwOnError: false, displayMode: false }); return; } catch {}
  }
  el.textContent = clean;
}

function extractYoutubeEmbedId(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/embed\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/live\/([A-Za-z0-9_-]{11})/
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && m[1]) return m[1];
  }
  return /^[A-Za-z0-9_-]{11}$/.test(s) ? s : '';
}

function getCourseRosterStudents(courseId) {
  return (db.students || []).filter(s => Array.isArray(s.courses) && s.courses.includes(courseId));
}

const DEFAULT_FACULTIES = {
  UNFV: { facultad: 'Ingeniería Electrónica e Informática', escuela: 'Ingeniería de Telecomunicaciones' },
  UNMSM: { facultad: 'Ciencias Matemáticas', escuela: 'Matemática' },
  UCV: { facultad: 'Ingeniería y Arquitectura', escuela: 'Ingeniería Industrial' }
};

function normalizeCourseMetadata(course) {
  if (!course || typeof course !== 'object') return course;
  const uni = course.university || 'UNFV';
  const def = DEFAULT_FACULTIES[uni] || DEFAULT_FACULTIES.UNFV;
  course.facultad = course.facultad || def.facultad;
  course.escuela = course.escuela || def.escuela;
  course.semestre = course.semestre || '2026-2';
  course.ciclo = course.ciclo || 'II';
  course.creditos = Number(course.creditos || 4);
  course.horario = course.horario || (Array.isArray(course.scheduleSlots) && course.scheduleSlots.length
    ? course.scheduleSlots.map(s => `${s.day} (${s.start} - ${s.end})`).join(' ')
    : 'Por definir');
  course.aulaModalidad = course.aulaModalidad || (course.scheduleSlots?.[0]?.room || 'Presencial');
  course.frecuenciaSemanal = Number(course.frecuenciaSemanal) === 2 ? 2 : 1;
  course.tardanzasPorFalta = Number(course.tardanzasPorFalta || 3);
  course.maxInasistencia = Number(course.maxInasistencia ?? 0.3);
  course.notaMinAprob = Number(course.notaMinAprob ?? (uni === 'UNFV' ? 10.5 : 10.5));
  course.minAplazados = Number(course.minAplazados ?? 7);
  course.eliminarPracticaBaja = course.eliminarPracticaBaja === 'SI' ? 'SI' : 'NO';
  course.pesos = course.pesos && typeof course.pesos === 'object'
    ? {
        ep: Number(course.pesos.ep ?? 0.3),
        ef: Number(course.pesos.ef ?? 0.3),
        pp: Number(course.pesos.pp ?? 0.3),
        pa: Number(course.pesos.pa ?? 0.1)
      }
    : { ep: 0.3, ef: 0.3, pp: 0.3, pa: 0.1 };
  if (course.customTemplateB64 === undefined) course.customTemplateB64 = null;
  if (course.customTemplateName === undefined) course.customTemplateName = '';
  return course;
}

function getCourseSessionSlots(course) {
  const freq = Number(course?.frecuenciaSemanal) === 2 ? 2 : 1;
  const weeks = Array.isArray(course?.weeks) ? course.weeks : [];
  const slots = [];
  if (freq === 1) {
    for (let i = 0; i < 16; i++) {
      const w = weeks[i];
      slots.push({
        idx: i,
        key: w ? w.id : `ses-${i + 1}`,
        legacyKey: w ? w.id : null,
        label: `S${i + 1}`,
        title: w?.title || `Semana ${i + 1}`
      });
    }
  } else {
    for (let wIdx = 0; wIdx < 16; wIdx++) {
      const w = weeks[wIdx];
      for (let s = 1; s <= 2; s++) {
        const idx = wIdx * 2 + (s - 1);
        slots.push({
          idx,
          key: s === 1 && w ? w.id : `sem${wIdx + 1}-s${s}`,
          legacyKey: s === 1 && w ? w.id : null,
          label: `Sem ${wIdx + 1} · S${s}`,
          title: w?.title || `Semana ${wIdx + 1}`
        });
      }
    }
  }
  return slots;
}

function getAttendanceSlotValue(course, slot, studentId) {
  const att = db.attendance?.[course.id] || {};
  return att[slot.key]?.[studentId] || (slot.legacyKey ? att[slot.legacyKey]?.[studentId] : '') || '';
}

function setAttendanceSlotValue(course, slot, studentId, status) {
  if (!db.attendance[course.id]) db.attendance[course.id] = {};
  if (!db.attendance[course.id][slot.key]) db.attendance[course.id][slot.key] = {};
  if (status) db.attendance[course.id][slot.key][studentId] = status;
  else delete db.attendance[course.id][slot.key][studentId];
}

function computeUnfvAttendanceMetrics(course, studentId) {
  const slots = getCourseSessionSlots(course);
  const totalSes = slots.length;
  const tardanzasPorFalta = Math.max(1, Number(course?.tardanzasPorFalta || 3));
  const maxInasist = Number(course?.maxInasistencia ?? 0.3);
  let P = 0, T = 0, F = 0, J = 0, recorded = 0;
  slots.forEach(sl => {
    const v = getAttendanceSlotValue(course, sl, studentId);
    if (v === 'P') { P++; recorded++; }
    else if (v === 'T') { T++; recorded++; }
    else if (v === 'F') { F++; recorded++; }
    else if (v === 'J') { J++; recorded++; }
  });
  const faltasEquiv = F + Math.floor(T / tardanzasPorFalta);
  const pctInasist = totalSes > 0 ? (faltasEquiv / totalSes) : 0;
  const pctAsist = totalSes > 0 ? Math.max(0, Math.round((1 - pctInasist) * 100)) : 100;
  const inhabilitado = pctInasist > maxInasist;
  return { P, T, F, J, recorded, totalSes, faltasEquiv, pctAsist, inhabilitado };
}

function gradeNumberToSpanishWords(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  const words = [
    'CERO', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCH0'.replace('0', 'O'), 'NUEVE', 'DIEZ',
    'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE'
  ];
  const rounded = Math.max(0, Math.min(20, Math.round(Number(n))));
  return words[rounded] || String(rounded);
}

function computeUniversityGrade(course, studentId) {
  if (course?.evalSystem === 'ucv' || course?.university === 'UCV') {
    const cols = Array.isArray(course?.ucvColumns) && course.ucvColumns.length ? course.ucvColumns : defaultUcvColumns();
    const entry = ((db.grades || {})[course?.id] || {})[studentId] || { ucvScores: {}, note: '' };
    const scores = entry.ucvScores || {};
    const valid = [];
    cols.forEach(col => {
      const v = scores[col.key];
      if (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v))) {
        valid.push(Number(v));
      }
    });
    if (!valid.length) {
      return { evalSystem: 'ucv', ucvScores: scores, average: null, notaFinal: null, enLetras: '—', status: 'Sin notas', note: entry.note || '' };
    }
    const average = Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(2));
    const notaFinal = Math.round(average);
    const passing = Number(course?.notaMinAprob ?? course?.passingGrade ?? 10.5);
    let status = 'Desaprobado';
    if (average >= passing) status = 'Aprobado';
    else if (average >= passing - 1.5) status = 'En riesgo';
    return { evalSystem: 'ucv', ucvScores: scores, average, notaFinal, enLetras: gradeNumberToSpanishWords(notaFinal), status, note: entry.note || '' };
  }

  const practicesList = Array.isArray(course?.practices) ? course.practices : defaultPractices();
  const entry = ((db.grades || {})[course?.id] || {})[studentId] || { practices: {}, pa: null, ep: null, ef: null, sust: null, aplazados: null, note: '' };
  const pScores = entry.practices || {};

  const validP = [];
  practicesList.forEach(p => {
    const v = pScores[p.id];
    if (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v))) {
      validP.push(Number(v));
    }
  });
  let pp = null;
  if (validP.length) {
    const arr = [...validP];
    if (course?.eliminarPracticaBaja === 'SI' && arr.length > 1) {
      const minVal = Math.min(...arr);
      arr.splice(arr.indexOf(minVal), 1);
    }
    pp = Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2));
  }

  const isUnfv = String(course?.university || '').toUpperCase() === 'UNFV';
  const pa = entry.pa !== undefined && entry.pa !== null && entry.pa !== '' ? Number(entry.pa) : null;
  const ep = entry.ep !== undefined && entry.ep !== null && entry.ep !== '' ? Number(entry.ep) : null;
  const ef = entry.ef !== undefined && entry.ef !== null && entry.ef !== '' ? Number(entry.ef) : null;
  const sust = (!isUnfv && entry.sust !== undefined && entry.sust !== null && entry.sust !== '') ? Number(entry.sust) : null;
  const aplazados = entry.aplazados !== undefined && entry.aplazados !== null && entry.aplazados !== '' ? Number(entry.aplazados) : null;

  let epEff = ep;
  let efEff = ef;
  let sustReplaced = null;

  if (sust !== null && (ep !== null || ef !== null)) {
    const epVal = ep ?? 0;
    const efVal = ef ?? 0;
    if (epVal <= efVal && sust > epVal) {
      epEff = sust;
      sustReplaced = 'ep';
    } else if (efVal < epVal && sust > efVal) {
      efEff = sust;
      sustReplaced = 'ef';
    }
  }

  if (pp === null && epEff === null && efEff === null && pa === null) {
    return { pp: null, pa, ep, ef, sust, aplazados, epEff: null, efEff: null, sustReplaced: null, average: null, notaFinal: null, enLetras: '—', status: 'Sin notas', note: entry.note || '' };
  }

  const pesos = course?.pesos || { ep: 0.3, ef: 0.3, pp: 0.3, pa: 0.1 };
  const rawAvg = Number(pesos.pp ?? 0.3) * (pp ?? 0) + Number(pesos.ep ?? 0.3) * (epEff ?? 0) + Number(pesos.ef ?? 0.3) * (efEff ?? 0) + Number(pesos.pa ?? 0.1) * (pa ?? 0);
  const average = Number(rawAvg.toFixed(2));
  const minAplaz = Number(course?.minAplazados ?? 7);
  const passing = Number(course?.notaMinAprob ?? course?.passingGrade ?? 10.5);

  let notaFinal = Math.round(average);
  if (aplazados !== null && average >= minAplaz && average < passing) {
    notaFinal = Math.round(aplazados);
  }

  const attMetrics = computeUnfvAttendanceMetrics(course, studentId);
  let status = 'DESAPROBADO';
  if (attMetrics.inhabilitado) status = 'INHABILITADO';
  else if (notaFinal >= Math.ceil(passing) || average >= passing) status = 'APROBADO';

  return { pp, pa, ep, ef, sust, aplazados, epEff, efEff, sustReplaced, average, notaFinal, enLetras: gradeNumberToSpanishWords(notaFinal), status, note: entry.note || '' };
}

function computeStudentAttendanceSummary(course, studentId, fromIdx = 0, toIdx = null) {
  const weeks = Array.isArray(course?.weeks) ? course.weeks : [];
  const end = toIdx === null ? weeks.length - 1 : Math.min(weeks.length - 1, Math.max(0, toIdx));
  const start = Math.max(0, Math.min(fromIdx, end));
  const slice = weeks.slice(start, end + 1);
  const cfg = db.reportConfig || { weights: { P: 100, T: 75, J: 100, F: 0 }, minPercent: 70 };
  const wMap = cfg.weights || { P: 100, T: 75, J: 100, F: 0 };

  let P = 0, T = 0, J = 0, F = 0, scoreSum = 0, recorded = 0;
  slice.forEach(w => {
    const val = ((db.attendance[course.id] || {})[w.id] || {})[studentId];
    if (val === 'P') { P++; recorded++; scoreSum += Number(wMap.P ?? 100); }
    else if (val === 'T') { T++; recorded++; scoreSum += Number(wMap.T ?? 75); }
    else if (val === 'J') { J++; recorded++; scoreSum += Number(wMap.J ?? 100); }
    else if (val === 'F') { F++; recorded++; scoreSum += Number(wMap.F ?? 0); }
  });

  if (recorded === 0) return { P, T, J, F, recorded: 0, pct: null, status: 'Sin registro' };
  const pct = Math.round(scoreSum / recorded);
  const status = pct >= Number(cfg.minPercent ?? 70) ? 'Habilitado' : 'En riesgo';
  return { P, T, J, F, recorded, pct, status };
}

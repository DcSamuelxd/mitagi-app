// ============================================================================
// MITAGI — Store Local Desacoplado (Listo para migrar a /api/ en Fase 2)
// ============================================================================

(function (global) {
  'use strict';

  const STORAGE_KEY = 'mitagi_editorial_v1';
  const OFFLINE_QUEUE_KEY = 'mitagi_offline_queue';

  function buildSeedData() {
    const courses = [
      {
        id: 'unfv-fi202-a',
        university: 'UNFV',
        code: 'FI-202',
        name: 'Cálculo Integral',
        faculty: 'Facultad de Ingeniería Electrónica e Informática',
        school: 'Ingeniería Informática',
        semester: '2026-2',
        section: 'A',
        cycle: 'II',
        credits: 4,
        schedule: 'Mar / Jue 18:00 - 20:00',
        room: 'FIEI · Aula B-301',
        weeklySessions: 2,
        tardanzasPorFalta: 3,
        maxInasistencia: 0.30,
        notaMinAprob: 10.5,
        minAplazados: 7,
        dropLowestPc: 'SI',
        weights: { ep: 0.30, ef: 0.30, pp: 0.30, pa: 0.10 },
        teacher: 'Mg. Miguel Ángel Tarazona Giraldo'
      },
      {
        id: 'unfv-fi101-a1',
        university: 'UNFV',
        code: 'FI-101',
        name: 'Matemática Básica',
        faculty: 'Facultad de Ingeniería Electrónica e Informática',
        school: 'Ingeniería Electrónica',
        semester: '2026-2',
        section: 'A-1',
        cycle: 'I',
        credits: 4,
        schedule: 'Lun 16:00 - 19:00',
        room: 'FIEI · Aula A-104',
        weeklySessions: 1,
        tardanzasPorFalta: 3,
        maxInasistencia: 0.30,
        notaMinAprob: 10.5,
        minAplazados: 7,
        dropLowestPc: 'SI',
        weights: { ep: 0.30, ef: 0.30, pp: 0.30, pa: 0.10 },
        teacher: 'Mg. Miguel Ángel Tarazona Giraldo'
      },
      {
        id: 'unmsm-mat101-01',
        university: 'UNMSM',
        code: 'MAT-101',
        name: 'Cálculo Diferencial',
        faculty: 'Facultad de Ciencias Matemáticas',
        school: 'Matemática Pura',
        semester: '2026-2',
        section: '01',
        cycle: 'I',
        credits: 5,
        schedule: 'Lun / Mié 08:00 - 10:00',
        room: 'Pab. B · Aula 204',
        weeklySessions: 2,
        tardanzasPorFalta: 3,
        maxInasistencia: 0.30,
        notaMinAprob: 10.5,
        minAplazados: 7,
        dropLowestPc: 'SI',
        weights: { ep: 0.30, ef: 0.30, pp: 0.30, pa: 0.10 },
        teacher: 'Mg. Miguel Ángel Tarazona Giraldo'
      },
      {
        id: 'unmsm-mat301-b2',
        university: 'UNMSM',
        code: 'MAT-301',
        name: 'Ecuaciones Diferenciales Ordinarias',
        faculty: 'Facultad de Ingeniería de Sistemas e Informática',
        school: 'Ingeniería de Sistemas',
        semester: '2026-2',
        section: 'B-2',
        cycle: 'III',
        credits: 4,
        schedule: 'Vie 19:00 - 21:00',
        room: 'FISI · Aula 102',
        weeklySessions: 1,
        tardanzasPorFalta: 3,
        maxInasistencia: 0.30,
        notaMinAprob: 10.5,
        minAplazados: 7,
        dropLowestPc: 'NO',
        weights: { ep: 0.30, ef: 0.30, pp: 0.30, pa: 0.10 },
        teacher: 'Mg. Miguel Ángel Tarazona Giraldo'
      },
      {
        id: 'ucv-204-c1',
        university: 'UCV',
        code: 'UCV-204',
        name: 'Álgebra Lineal Aplicada',
        faculty: 'Facultad de Ingeniería y Arquitectura',
        school: 'Ingeniería Industrial',
        semester: '2026-2',
        section: 'C1',
        cycle: 'II',
        credits: 4,
        schedule: 'Sáb 09:00 - 12:00',
        room: 'Pabellón C · 402',
        weeklySessions: 1,
        tardanzasPorFalta: 3,
        maxInasistencia: 0.30,
        notaMinAprob: 10.5,
        minAplazados: 7,
        dropLowestPc: 'SI',
        weights: { ep: 0.30, ef: 0.30, pp: 0.30, pa: 0.10 },
        teacher: 'Mg. Miguel Ángel Tarazona Giraldo'
      }
    ];

    const enrollments = {
      'unfv-fi202-a': [
        { code: '2025014211', name: 'APAZA CONDORI, LUCÍA FERNANDA', email: '2025014211@unfv.edu.pe' },
        { code: '2025014218', name: 'BENITES VARGAS, DIEGO ALONSO', email: '2025014218@unfv.edu.pe' },
        { code: '2025014225', name: 'CAHUANA QUISPE, VALERIA SOFÍA', email: '2025014225@unfv.edu.pe' },
        { code: '2025014233', name: 'CHÁVEZ MENDOZA, SEBASTIÁN', email: '2025014233@unfv.edu.pe' },
        { code: '2025014240', name: 'ESPINOZA ROJAS, CAMILA ANDREA', email: '2025014240@unfv.edu.pe' },
        { code: '2025014249', name: 'FLORES HUAMÁN, RENATO GABRIEL', email: '2025014249@unfv.edu.pe' },
        { code: '2025014257', name: 'GUTIÉRREZ SALAZAR, PAULA JIMENA', email: '2025014257@unfv.edu.pe' },
        { code: '2025014264', name: 'HUARCAYA LÓPEZ, MATEO NICOLÁS', email: '2025014264@unfv.edu.pe' },
        { code: '2025014272', name: 'MAMANI TORRES, KIARA ALEXANDRA', email: '2025014272@unfv.edu.pe' },
        { code: '2025014281', name: 'PAREDES SILVA, RODRIGO MARTÍN', email: '2025014281@unfv.edu.pe' },
        { code: '2025014288', name: 'QUISPE CÁCERES, DANIELA BELÉN', email: '2025014288@unfv.edu.pe' },
        { code: '2025014295', name: 'RAMOS CASTILLO, JOSÉ ANTONIO', email: '2025014295@unfv.edu.pe' }
      ],
      'unfv-fi101-a1': [
        { code: '2026001101', name: 'ALARCÓN DÍAZ, BRUNO ESTEBAN', email: '2026001101@unfv.edu.pe' },
        { code: '2026001104', name: 'BUSTAMANTE RÍOS, ARIANA', email: '2026001104@unfv.edu.pe' },
        { code: '2026001109', name: 'CORNEJO VERA, FABRICIO', email: '2026001109@unfv.edu.pe' },
        { code: '2026001115', name: 'DELGADO SOTO, MARÍA FERNANDA', email: '2026001115@unfv.edu.pe' },
        { code: '2026001122', name: 'GONZALES CRUZ, ÁNGEL', email: '2026001122@unfv.edu.pe' },
        { code: '2026001130', name: 'MEDINA PALOMINO, XIOMARA', email: '2026001130@unfv.edu.pe' }
      ],
      'unmsm-mat101-01': [
        { code: '25200012', name: 'QUISPE HUAMÁN, ALEJANDRO', email: 'a.quispe@unmsm.edu.pe' },
        { code: '25200019', name: 'CCAHUANA LIMA, ROSA MARÍA', email: 'r.ccahuana@unmsm.edu.pe' },
        { code: '25200024', name: 'PORTUGAL ARCE, DANIEL', email: 'd.portugal@unmsm.edu.pe' },
        { code: '25200031', name: 'SALVATIERRA NÚÑEZ, CLAUDIA', email: 'c.salvatierra@unmsm.edu.pe' },
        { code: '25200045', name: 'VILCA CONDORI, JORGE LUIS', email: 'j.vilca@unmsm.edu.pe' },
        { code: '25200058', name: 'ZAVALA PEÑA, NATALY', email: 'n.zavala@unmsm.edu.pe' }
      ],
      'unmsm-mat301-b2': [
        { code: '24200105', name: 'CARRILLO MORALES, KEVIN', email: 'k.carrillo@unmsm.edu.pe' },
        { code: '24200112', name: 'HUAMÁN SÁNCHEZ, FIORELLA', email: 'f.huaman@unmsm.edu.pe' },
        { code: '24200118', name: 'LAZO REYES, GONZALO', email: 'g.lazo@unmsm.edu.pe' },
        { code: '24200127', name: 'TAPIA GUERRA, MILAGROS', email: 'm.tapia@unmsm.edu.pe' }
      ],
      'ucv-204-c1': [
        { code: '70024101', name: 'AGUILAR VÁSQUEZ, PIERO', email: 'paguilar@ucvvirtual.edu.pe' },
        { code: '70024108', name: 'CAMPOS HERRERA, BRIGITTE', email: 'bcampos@ucvvirtual.edu.pe' },
        { code: '70024114', name: 'DURÁN PÉREZ, CRISTIAN', email: 'cduran@ucvvirtual.edu.pe' },
        { code: '70024122', name: 'MEJÍA ORTIZ, SANDRA', email: 'smejia@ucvvirtual.edu.pe' },
        { code: '70024130', name: 'RODRÍGUEZ LUNA, HÉCTOR', email: 'hrodriguez@ucvvirtual.edu.pe' }
      ]
    };

    const attendance = {};
    const grades = {};

    // Seed realistic attendance & grades for every enrolled student
    courses.forEach((course) => {
      const stuList = enrollments[course.id] || [];
      const sessions = global.MitagiCalc.getCourseSessionKeys(course);
      attendance[course.id] = {};
      grades[course.id] = {};

      stuList.forEach((stu, idx) => {
        const attRow = {};
        const activeCount = Math.min(sessions.length, course.weeklySessions === 2 ? 12 : 8);
        for (let s = 0; s < activeCount; s++) {
          const sk = sessions[s].key;
          if (idx === 5 && s < 10) attRow[sk] = 'F'; // 10 faltas -> inhabilitado en 32 ses (>30% si 10/32=31.25%)
          else if (idx === 7 && s < 7) attRow[sk] = 'F'; // en riesgo (>20%)
          else if (s % 5 === 2 && idx % 3 === 1) attRow[sk] = 'T';
          else attRow[sk] = 'P';
        }
        attendance[course.id][stu.code] = attRow;

        const base = 18 - (idx % 7) * 1.4;
        const clamp = (v) => Number(Math.max(4, Math.min(20, v)).toFixed(1));
        grades[course.id][stu.code] = {
          pc1: clamp(base),
          pc2: clamp(base - 1.0),
          pc3: clamp(base + 0.5),
          pc4: clamp(base - 0.5),
          pa: clamp(Math.min(20, base + 1.2)),
          ep: clamp(base - 0.8),
          ef: clamp(base + 0.4),
          susti: idx === 4 ? 13 : null,
          aplazados: null
        };
      });
    });

    const materials = {
      'unfv-fi202-a': [
        {
          id: 'mat-1',
          title: 'Integración por Partes (ILATE)',
          latex: '\\int u\\,dv = u\\,v - \\int v\\,du',
          notes: 'Prioridad de elección para u: Inversa, Logarítmica, Algebraica, Trigonométrica, Exponencial.'
        },
        {
          id: 'mat-2',
          title: 'Teorema Fundamental del Cálculo',
          latex: '\\int_a^b f(x)\\,dx = F(b) - F(a),\\quad F\'(x) = f(x)',
          notes: 'Condición: f continua en [a, b]. Base para cálculo de áreas y volúmenes.'
        },
        {
          id: 'mat-3',
          title: 'Volumen por Capas Cilíndricas',
          latex: 'V = 2\\pi \\int_a^b x\\,f(x)\\,dx',
          notes: 'Útil cuando el eje de rotación es paralelo al eje vertical de las franjas.'
        },
        {
          id: 'mat-4',
          title: 'Integral Impropia de 1ra Especie',
          latex: '\\int_a^{\\infty} f(x)\\,dx = \\lim_{t \\to \\infty} \\int_a^t f(x)\\,dx',
          notes: 'Converge si el límite existe y es finito.'
        }
      ],
      'unmsm-mat101-01': [
        {
          id: 'mat-5',
          title: 'Definición Formal de Límite (ε - δ)',
          latex: '\\lim_{x \\to a} f(x) = L \\iff \\forall \\varepsilon > 0,\\; \\exists \\delta > 0 : 0 < |x-a| < \\delta \\implies |f(x)-L| < \\varepsilon',
          notes: 'Demostración rigurosa exigida en primera práctica calificada UNMSM.'
        },
        {
          id: 'mat-6',
          title: 'Regla de la Cadena',
          latex: '\\frac{d}{dx}[f(g(x))] = f\'(g(x))\\cdot g\'(x)',
          notes: 'Fundamental para derivación implícita y razones de cambio relacionadas.'
        }
      ],
      'ucv-204-c1': [
        {
          id: 'mat-7',
          title: 'Ecuación Característica (Autovalores)',
          latex: '\\det(A - \\lambda I) = 0',
          notes: 'Las raíces del polinomio característico determinan los valores propios de A.'
        }
      ]
    };

    return { courses, enrollments, attendance, grades, materials };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.courses) && parsed.courses.length > 0) {
          return parsed;
        }
      }
    } catch (_) {
      // Fallback a semilla
    }
    const seed = buildSeedData();
    saveState(seed);
    return seed;
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignorar si almacenamiento lleno
    }
  }

  let db = loadState();

  function getOfflineQueue() {
    try {
      return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
    } catch (_) {
      return [];
    }
  }

  function enqueueOfflineOp(op) {
    if (navigator.onLine) return;
    const q = getOfflineQueue();
    q.push({ ...op, ts: Date.now() });
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(q));
    } catch (_) {}
  }

  function flushOfflineQueue() {
    const q = getOfflineQueue();
    if (!q.length) return 0;
    try {
      localStorage.removeItem(OFFLINE_QUEUE_KEY);
    } catch (_) {}
    return q.length;
  }

  function getCoursesByUniversity(uni, semester) {
    return db.courses.filter((c) => {
      const matchUni = !uni || c.university === uni;
      const matchSem = !semester || c.semester === semester;
      return matchUni && matchSem;
    });
  }

  function getCourse(courseId) {
    return db.courses.find((c) => c.id === courseId) || null;
  }

  function createCourse(payload) {
    const id = `${String(payload.university || 'UNFV').toLowerCase()}-${Date.now().toString(36)}`;
    const course = {
      id,
      university: payload.university || 'UNFV',
      code: String(payload.code || 'MAT-100').toUpperCase().trim(),
      name: String(payload.name || 'Nuevo Curso').trim(),
      faculty: String(payload.faculty || 'Facultad de Ingeniería').trim(),
      school: String(payload.school || 'Escuela Profesional').trim(),
      semester: String(payload.semester || '2026-2').trim(),
      section: String(payload.section || 'A').trim(),
      cycle: String(payload.cycle || 'II').trim(),
      credits: Number(payload.credits || 4),
      schedule: String(payload.schedule || 'Por definir').trim(),
      room: String(payload.room || 'Por asignar').trim(),
      weeklySessions: Number(payload.weeklySessions) === 2 ? 2 : 1,
      tardanzasPorFalta: 3,
      maxInasistencia: 0.30,
      notaMinAprob: 10.5,
      minAplazados: 7,
      dropLowestPc: payload.dropLowestPc === 'NO' ? 'NO' : 'SI',
      weights: { ep: 0.30, ef: 0.30, pp: 0.30, pa: 0.10 },
      teacher: 'Mg. Miguel Ángel Tarazona Giraldo'
    };
    db.courses.push(course);
    db.enrollments[id] = [];
    db.attendance[id] = {};
    db.grades[id] = {};
    db.materials[id] = [];
    saveState(db);
    enqueueOfflineOp({ type: 'createCourse', id });
    return course;
  }

  function updateCourse(courseId, patch) {
    const idx = db.courses.findIndex((c) => c.id === courseId);
    if (idx === -1) return null;
    db.courses[idx] = { ...db.courses[idx], ...patch };
    saveState(db);
    enqueueOfflineOp({ type: 'updateCourse', courseId });
    return db.courses[idx];
  }

  function getRoster(courseId) {
    return db.enrollments[courseId] || [];
  }

  function getCourseAttendance(courseId) {
    return db.attendance[courseId] || {};
  }

  function getCourseGrades(courseId) {
    return db.grades[courseId] || {};
  }

  function getCourseMaterials(courseId) {
    return db.materials[courseId] || [];
  }

  function importStudents(courseId, students) {
    if (!db.enrollments[courseId]) db.enrollments[courseId] = [];
    const existing = new Set(db.enrollments[courseId].map((s) => s.code));
    let added = 0;
    students.forEach((s) => {
      const code = String(s.code || '').trim();
      const name = String(s.name || '').trim().toUpperCase();
      if (!code || !name || existing.has(code)) return;
      existing.add(code);
      db.enrollments[courseId].push({
        code,
        name,
        email: String(s.email || `${code}@mitagi.edu.pe`).trim()
      });
      added++;
    });
    saveState(db);
    enqueueOfflineOp({ type: 'importStudents', courseId, added });
    return added;
  }

  function setAttendanceCell(courseId, studentCode, sessionKey, status) {
    if (!db.attendance[courseId]) db.attendance[courseId] = {};
    if (!db.attendance[courseId][studentCode]) db.attendance[courseId][studentCode] = {};
    if (!status) {
      delete db.attendance[courseId][studentCode][sessionKey];
    } else {
      db.attendance[courseId][studentCode][sessionKey] = status;
    }
    saveState(db);
    enqueueOfflineOp({ type: 'attendance', courseId, studentCode, sessionKey, status });
  }

  function markSessionAllPresent(courseId, sessionKey) {
    const roster = getRoster(courseId);
    if (!db.attendance[courseId]) db.attendance[courseId] = {};
    roster.forEach((stu) => {
      if (!db.attendance[courseId][stu.code]) db.attendance[courseId][stu.code] = {};
      db.attendance[courseId][stu.code][sessionKey] = 'P';
    });
    saveState(db);
    enqueueOfflineOp({ type: 'attendanceBulk', courseId, sessionKey });
  }

  function setGradeCell(courseId, studentCode, field, value) {
    if (!db.grades[courseId]) db.grades[courseId] = {};
    if (!db.grades[courseId][studentCode]) db.grades[courseId][studentCode] = {};
    db.grades[courseId][studentCode][field] = global.MitagiCalc.numOrNull(value);
    saveState(db);
    enqueueOfflineOp({ type: 'grade', courseId, studentCode, field });
  }

  function addMaterial(courseId, payload) {
    if (!db.materials[courseId]) db.materials[courseId] = [];
    const item = {
      id: `mat-${Date.now().toString(36)}`,
      title: String(payload.title || 'Fórmula').trim(),
      latex: String(payload.latex || '').trim(),
      notes: String(payload.notes || '').trim()
    };
    db.materials[courseId].unshift(item);
    saveState(db);
    return item;
  }

  function deleteMaterial(courseId, matId) {
    if (!db.materials[courseId]) return;
    db.materials[courseId] = db.materials[courseId].filter((m) => m.id !== matId);
    saveState(db);
  }

  function parsePastedRoster(text, defaultUni) {
    const domain = global.MitagiCalc.UNIVERSITIES[defaultUni]?.domain || 'mitagi.edu.pe';
    const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const out = [];
    lines.forEach((line, idx) => {
      const parts = line.includes('\t')
        ? line.split('\t')
        : line.includes(';')
          ? line.split(';')
          : line.split(/,(?=\s*[A-Za-zÁÉÍÓÚÑ])/);
      if (parts.length >= 2) {
        const code = parts[0].trim();
        const name = parts[1].trim();
        if (name.length > 1) {
          out.push({ code, name, email: `${code}@${domain}` });
        }
      } else {
        const code = String(20260001 + idx);
        out.push({ code, name: line, email: `${code}@${domain}` });
      }
    });
    return out;
  }

  function parseXlsxRoster(arrayBuffer, defaultUni) {
    if (!global.XLSX) {
      throw new Error('La librería SheetJS aún está cargando.');
    }
    const wb = global.XLSX.read(new Uint8Array(arrayBuffer), { type: 'array' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = global.XLSX.utils.sheet_to_json(sheet, { defval: '' });
    const domain = global.MitagiCalc.UNIVERSITIES[defaultUni]?.domain || 'mitagi.edu.pe';

    return rows.map((row, idx) => {
      const norm = {};
      Object.keys(row).forEach((k) => {
        const clean = String(k).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
        norm[clean] = String(row[k] ?? '').trim();
      });
      const name = norm['apellidos y nombres'] || norm.estudiante || norm.alumno || norm.nombre || norm.nombres || Object.values(row)[1] || Object.values(row)[0] || '';
      const code = norm.codigo || norm.dni || norm.matricula || Object.values(row)[0] || String(20260001 + idx);
      const email = norm.correo || norm.email || `${code}@${domain}`;
      return { code: String(code).trim(), name: String(name).trim(), email: String(email).trim() };
    }).filter((r) => r.name.length > 1);
  }

  global.MitagiStore = {
    getCoursesByUniversity,
    getCourse,
    createCourse,
    updateCourse,
    getRoster,
    getCourseAttendance,
    getCourseGrades,
    getCourseMaterials,
    importStudents,
    setAttendanceCell,
    markSessionAllPresent,
    setGradeCell,
    addMaterial,
    deleteMaterial,
    parsePastedRoster,
    parseXlsxRoster,
    getOfflineQueueCount: () => getOfflineQueue().length,
    flushOfflineQueue
  };
})(window);

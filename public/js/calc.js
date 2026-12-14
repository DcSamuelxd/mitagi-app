// ============================================================================
// MITAGI — Motor Puro de Cálculo Académico & Seguridad DOM
// ============================================================================

(function (global) {
  'use strict';

  const UNIVERSITIES = {
    UNFV: {
      code: 'UNFV',
      shortName: 'Federico Villarreal',
      fullName: 'Universidad Nacional Federico Villarreal',
      domain: 'unfv.edu.pe',
      logo: './assets/logo-unfv.png'
    },
    UNMSM: {
      code: 'UNMSM',
      shortName: 'San Marcos',
      fullName: 'Universidad Nacional Mayor de San Marcos',
      domain: 'unmsm.edu.pe',
      logo: './assets/logo-unmsm.svg'
    },
    UCV: {
      code: 'UCV',
      shortName: 'César Vallejo',
      fullName: 'Universidad César Vallejo',
      domain: 'ucvvirtual.edu.pe',
      logo: './assets/logo-ucv.png'
    }
  };

  const WORDS_0_20 = [
    'CERO', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ',
    'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE'
  ];

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeIcons() {
    try {
      if (global.lucide && typeof global.lucide.createIcons === 'function') {
        global.lucide.createIcons({ attrs: { 'stroke-width': 1.5 } });
      }
    } catch (_) {
      // Fallback silencioso si el CDN de iconos no está disponible offline
    }
  }

  function numberToSpanishWords(n) {
    if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
    const idx = Math.max(0, Math.min(20, Math.round(Number(n))));
    return WORDS_0_20[idx] || '—';
  }

  function getCourseSessionKeys(course) {
    const freq = Number(course?.weeklySessions) === 2 ? 2 : 1;
    const keys = [];
    if (freq === 1) {
      for (let w = 1; w <= 16; w++) {
        keys.push({ key: `S${String(w).padStart(2, '0')}`, label: `S${w}` });
      }
    } else {
      for (let w = 1; w <= 16; w++) {
        keys.push({ key: `S${String(w).padStart(2, '0')}A`, label: `S${w}-A` });
        keys.push({ key: `S${String(w).padStart(2, '0')}B`, label: `S${w}-B` });
      }
    }
    return keys;
  }

  function computeAttendanceStats(course, studentCode, courseAttendance) {
    const sessions = getCourseSessionKeys(course);
    const totalSessions = sessions.length;
    const stuMap = (courseAttendance && courseAttendance[studentCode]) || {};

    let P = 0, T = 0, F = 0, J = 0;
    sessions.forEach((s) => {
      const val = stuMap[s.key];
      if (val === 'P') P++;
      else if (val === 'T') T++;
      else if (val === 'F') F++;
      else if (val === 'J') J++;
    });

    const tardanzasPorFalta = Number(course?.tardanzasPorFalta ?? 3) || 3;
    const faltasEquiv = F + Math.floor(T / tardanzasPorFalta);
    const markedCount = P + T + F + J;
    const maxInasistenciaRatio = Number(course?.maxInasistencia ?? 0.30);
    const maxPctInasistencia = maxInasistenciaRatio * 100;
    const pctInasistencia = totalSessions > 0 ? (faltasEquiv / totalSessions) * 100 : 0;
    const pctAsistencia = Math.max(0, 100 - pctInasistencia);
    const maxFaltasPermitidas = Math.floor(totalSessions * maxInasistenciaRatio);
    const margenFaltas = Math.max(0, maxFaltasPermitidas - faltasEquiv);

    const inhabilitado = pctInasistencia > maxPctInasistencia;
    const enRiesgo = !inhabilitado && pctInasistencia > 20;
    const status = inhabilitado ? 'INHABILITADO' : (enRiesgo ? 'EN RIESGO' : 'HABILITADO');

    return {
      P, T, F, J,
      markedCount,
      totalSessions,
      faltasEquiv,
      pctInasistencia: Number(pctInasistencia.toFixed(1)),
      pctAsistencia: Number(pctAsistencia.toFixed(1)),
      maxFaltasPermitidas,
      margenFaltas,
      inhabilitado,
      enRiesgo,
      status
    };
  }

  function numOrNull(v) {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    if (Number.isNaN(n)) return null;
    return Math.max(0, Math.min(20, n));
  }

  function computeGradeStats(course, gradeEntry, attStats) {
    const g = gradeEntry || {};
    const pc1 = numOrNull(g.pc1);
    const pc2 = numOrNull(g.pc2);
    const pc3 = numOrNull(g.pc3);
    const pc4 = numOrNull(g.pc4);
    const pa = numOrNull(g.pa);
    const ep = numOrNull(g.ep);
    const ef = numOrNull(g.ef);
    const susti = numOrNull(g.susti);
    const aplazados = numOrNull(g.aplazados);

    const pcs = [pc1, pc2, pc3, pc4].filter((x) => x !== null);
    let pp = null;
    if (pcs.length > 0) {
      let usedPcs = [...pcs];
      if (course?.dropLowestPc === 'SI' && usedPcs.length >= 2) {
        const minVal = Math.min(...usedPcs);
        const minIdx = usedPcs.indexOf(minVal);
        usedPcs.splice(minIdx, 1);
      }
      pp = usedPcs.reduce((a, b) => a + b, 0) / usedPcs.length;
    }

    let effEp = ep;
    let effEf = ef;
    if (susti !== null) {
      if (effEp !== null && effEf !== null) {
        if (effEp <= effEf && susti > effEp) effEp = susti;
        else if (effEf < effEp && susti > effEf) effEf = susti;
      } else if (effEp === null && effEf !== null) {
        effEp = susti;
      } else if (effEf === null && effEp !== null) {
        effEf = susti;
      }
    }

    const w = course?.weights || { ep: 0.30, ef: 0.30, pp: 0.30, pa: 0.10 };
    const hasAnyGrade = pp !== null || pa !== null || effEp !== null || effEf !== null;

    let promedio = null;
    if (hasAnyGrade) {
      const valEp = effEp ?? 0;
      const valEf = effEf ?? 0;
      const valPp = pp ?? 0;
      const valPa = pa ?? 0;
      promedio = valEp * w.ep + valEf * w.ef + valPp * w.pp + valPa * w.pa;
    }

    const notaMinAprob = Number(course?.notaMinAprob ?? 10.5);
    const minAplazados = Number(course?.minAplazados ?? 7);

    let notaFinal = promedio !== null ? Math.round(promedio) : null;
    if (
      aplazados !== null &&
      promedio !== null &&
      promedio < notaMinAprob &&
      promedio >= minAplazados
    ) {
      notaFinal = Math.round(aplazados);
    }

    let condicion = 'SIN NOTAS';
    if (attStats && attStats.inhabilitado) {
      condicion = 'INHABILITADO';
    } else if (promedio !== null) {
      const checkVal = aplazados !== null && promedio < notaMinAprob && promedio >= minAplazados
        ? aplazados
        : promedio;
      if (checkVal >= notaMinAprob) condicion = 'APROBADO';
      else if (checkVal >= minAplazados) condicion = 'RECUPERACIÓN';
      else condicion = 'DESAPROBADO';
    }

    return {
      pc1, pc2, pc3, pc4, pa, ep, ef, susti, aplazados,
      pp: pp !== null ? Number(pp.toFixed(2)) : null,
      promedio: promedio !== null ? Number(promedio.toFixed(2)) : null,
      notaFinal,
      enLetras: notaFinal !== null ? numberToSpanishWords(notaFinal) : '—',
      condicion
    };
  }

  global.MitagiCalc = {
    UNIVERSITIES,
    escapeHtml,
    safeIcons,
    numberToSpanishWords,
    getCourseSessionKeys,
    computeAttendanceStats,
    computeGradeStats,
    numOrNull
  };
})(window);

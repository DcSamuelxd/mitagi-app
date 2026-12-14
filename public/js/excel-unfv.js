// ============================================================================
// MITAGI — Exportador Oficial UNFV (.xlsx) preservando fórmulas y estilos
// ============================================================================

(function (global) {
  'use strict';

  function colIndexToLetter(colIdx) {
    let n = colIdx;
    let s = '';
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function escapeXmlStr(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function createSharedStringTable(ssXml) {
    const map = new Map();
    const added = [];
    let existingCount = 0;

    ssXml.replace(/<si>([\s\S]*?)<\/si>/g, (m, inner) => {
      const text = inner.replace(/<[^>]+>/g, '');
      if (!map.has(text)) map.set(text, existingCount);
      existingCount++;
      return m;
    });

    return {
      add(val) {
        const str = String(val ?? '');
        if (map.has(str)) return map.get(str);
        const idx = existingCount + added.length;
        map.set(str, idx);
        added.push(`<si><t xml:space="preserve">${escapeXmlStr(str)}</t></si>`);
        return idx;
      },
      serialize() {
        if (!added.length) return ssXml;
        const total = existingCount + added.length;
        const out = ssXml.replace(/<sst([^>]*)>/, (_, attrs) => {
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
      if (inner && inner.includes('<f')) return full; // Nunca sobrescribir fórmulas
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

  function sanitizeFilenamePart(str) {
    return String(str || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Curso';
  }

  async function exportOfficialUnfv(courseId) {
    const course = global.MitagiStore.getCourse(courseId);
    if (!course) throw new Error('Aula no encontrada.');
    if (!global.JSZip) throw new Error('Librería JSZip no disponible.');

    const freq = Number(course.weeklySessions) === 2 ? 2 : 1;
    const totalSes = freq === 2 ? 32 : 16;
    const tplPath = freq === 2
      ? './templates/plantilla_unfv_2ses.xlsx'
      : './templates/plantilla_unfv_1ses.xlsx';

    const res = await fetch(tplPath);
    if (!res.ok) throw new Error(`No se pudo cargar la plantilla ${tplPath}`);
    const buffer = await res.arrayBuffer();

    const zip = await global.JSZip.loadAsync(buffer);
    const { wbXml, sheets } = await resolveWorkbookSheetPaths(zip);
    const ssFile = zip.file('xl/sharedStrings.xml');
    const sst = ssFile ? createSharedStringTable(await ssFile.async('string')) : null;

    const uniFullName = (global.MitagiCalc.UNIVERSITIES[course.university]?.fullName || 'UNIVERSIDAD NACIONAL FEDERICO VILLARREAL').toUpperCase();

    // 1. Hoja Datos
    if (sheets['Datos'] && zip.file(sheets['Datos'])) {
      const datosXml = await zip.file(sheets['Datos']).async('string');
      const w = course.weights || { ep: 0.30, ef: 0.30, pp: 0.30, pa: 0.10 };
      const datosMap = {
        C5: { type: 'str', value: uniFullName },
        C6: { type: 'str', value: course.faculty || '' },
        C7: { type: 'str', value: course.school || '' },
        C8: { type: 'str', value: course.name || '' },
        C9: { type: 'str', value: course.code || '' },
        C10: { type: 'str', value: course.teacher || 'Mg. Miguel Ángel Tarazona Giraldo' },
        C11: { type: 'str', value: course.semester || '2026-2' },
        C12: { type: 'str', value: course.section || 'A' },
        C13: { type: 'str', value: course.cycle || 'II' },
        C14: { type: 'num', value: Number(course.credits || 4) },
        C15: { type: 'str', value: course.schedule || 'Por definir' },
        C16: { type: 'str', value: course.room || 'Presencial' },
        C19: { type: 'num', value: totalSes },
        C20: { type: 'num', value: Number(course.tardanzasPorFalta ?? 3) },
        C21: { type: 'num', value: Number(course.maxInasistencia ?? 0.30) },
        C22: { type: 'num', value: Number(course.notaMinAprob ?? 10.5) },
        C23: { type: 'num', value: Number(course.minAplazados ?? 7) },
        C24: { type: 'str', value: course.dropLowestPc === 'NO' ? 'NO' : 'SI' },
        C27: { type: 'num', value: Number(w.ep ?? 0.30) },
        C28: { type: 'num', value: Number(w.ef ?? 0.30) },
        C29: { type: 'num', value: Number(w.pp ?? 0.30) },
        C30: { type: 'num', value: Number(w.pa ?? 0.10) }
      };
      zip.file(sheets['Datos'], patchSheetCellsXml(datosXml, datosMap, sst));
    }

    const roster = global.MitagiStore.getRoster(course.id).slice(0, 45);
    const sessions = global.MitagiCalc.getCourseSessionKeys(course);
    const attData = global.MitagiStore.getCourseAttendance(course.id);
    const gradesData = global.MitagiStore.getCourseGrades(course.id);

    // 2. Hoja Asistencia (B11:C55 y D11:S55 / D11:AI55)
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
          const sessKey = sessions[s]?.key;
          const val = stu && sessKey ? (attData[stu.code]?.[sessKey] || '') : '';
          asistMap[`${colLet}${rowNum}`] = ['P', 'T', 'F', 'J'].includes(val)
            ? { type: 'str', value: val }
            : { type: 'empty' };
        }
      }
      zip.file(sheets['Asistencia'], patchSheetCellsXml(asistXml, asistMap, sst));
    }

    // 3. Hoja Notas (D11:G55, I11:L55, O11:O55)
    if (sheets['Notas'] && zip.file(sheets['Notas'])) {
      const notasXml = await zip.file(sheets['Notas']).async('string');
      const notasMap = {};
      const numSpec = (v) => (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v)))
        ? { type: 'num', value: Number(v) }
        : { type: 'empty' };

      for (let i = 0; i < 45; i++) {
        const rowNum = 11 + i;
        const stu = roster[i];
        const g = stu ? (gradesData[stu.code] || {}) : {};
        notasMap[`D${rowNum}`] = stu ? numSpec(g.pc1) : { type: 'empty' };
        notasMap[`E${rowNum}`] = stu ? numSpec(g.pc2) : { type: 'empty' };
        notasMap[`F${rowNum}`] = stu ? numSpec(g.pc3) : { type: 'empty' };
        notasMap[`G${rowNum}`] = stu ? numSpec(g.pc4) : { type: 'empty' };
        notasMap[`I${rowNum}`] = stu ? numSpec(g.pa) : { type: 'empty' };
        notasMap[`J${rowNum}`] = stu ? numSpec(g.ep) : { type: 'empty' };
        notasMap[`K${rowNum}`] = stu ? numSpec(g.ef) : { type: 'empty' };
        notasMap[`L${rowNum}`] = stu ? numSpec(g.susti) : { type: 'empty' };
        notasMap[`O${rowNum}`] = stu ? numSpec(g.aplazados) : { type: 'empty' };
      }
      zip.file(sheets['Notas'], patchSheetCellsXml(notasXml, notasMap, sst));
    }

    if (sst) {
      zip.file('xl/sharedStrings.xml', sst.serialize());
    }

    const updatedWbXml = wbXml.includes('fullCalcOnLoad')
      ? wbXml
      : wbXml.replace(/<calcPr([^>]*?)\/>/, '<calcPr$1 fullCalcOnLoad="1"/>');
    zip.file('xl/workbook.xml', updatedWbXml);

    const outBlob = await zip.generateAsync({
      type: 'blob',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });

    const filename = `Registro_UNFV_${sanitizeFilenamePart(course.name)}_Sec${sanitizeFilenamePart(course.section)}_${sanitizeFilenamePart(course.semester)}.xlsx`;
    const url = URL.createObjectURL(outBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    return filename;
  }

  global.MitagiExcel = { exportOfficialUnfv };
})(window);

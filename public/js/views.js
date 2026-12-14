// ============================================================================
// MITAGI — Renderizadores de las 5 Vistas Editoriales (XSS-safe)
// ============================================================================

(function (global) {
  'use strict';

  const { escapeHtml, getCourseSessionKeys, computeAttendanceStats, computeGradeStats } = global.MitagiCalc;

  function computeCourseSnapshot(course) {
    const roster = global.MitagiStore.getRoster(course.id);
    const attMap = global.MitagiStore.getCourseAttendance(course.id);
    const gradesMap = global.MitagiStore.getCourseGrades(course.id);

    const rows = roster.map((stu) => {
      const att = computeAttendanceStats(course, stu.code, attMap);
      const gr = computeGradeStats(course, gradesMap[stu.code], att);
      return { stu, att, gr };
    });

    const total = rows.length;
    const avgAtt = total > 0
      ? Number((rows.reduce((s, r) => s + r.att.pctAsistencia, 0) / total).toFixed(1))
      : 100;

    const graded = rows.filter((r) => r.gr.promedio !== null);
    const avgGrade = graded.length > 0
      ? Number((graded.reduce((s, r) => s + r.gr.promedio, 0) / graded.length).toFixed(2))
      : 0;

    const approved = rows.filter((r) => r.gr.condicion === 'APROBADO').length;
    const recovery = rows.filter((r) => r.gr.condicion === 'RECUPERACIÓN' || r.gr.condicion === 'SIN NOTAS').length;
    const failedOrBlocked = rows.filter((r) => r.gr.condicion === 'DESAPROBADO' || r.gr.condicion === 'INHABILITADO').length;
    const atRiskOrBlocked = rows.filter((r) => r.att.inhabilitado || r.att.enRiesgo);

    const ranked = [...rows]
      .filter((r) => r.gr.promedio !== null)
      .sort((a, b) => (b.gr.promedio ?? 0) - (a.gr.promedio ?? 0));

    return {
      rows,
      total,
      avgAtt,
      avgGrade,
      approved,
      recovery,
      failedOrBlocked,
      atRiskOrBlocked,
      ranked
    };
  }

  function getGreetingText() {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 19) return 'Buenas tardes';
    return 'Buenas noches';
  }

  function formatSpanishDate() {
    return new Date().toLocaleDateString('es-PE', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  // --------------------------------------------------------------------------
  // VISTA 1: Resumen Académico (Overview)
  // --------------------------------------------------------------------------
  function renderOverview(course, state) {
    const snap = computeCourseSnapshot(course);
    const pctApp = snap.total ? (snap.approved / snap.total) * 100 : 0;
    const pctRec = snap.total ? (snap.recovery / snap.total) * 100 : 0;
    const pctFail = snap.total ? (snap.failedOrBlocked / snap.total) * 100 : 0;

    const top5Html = snap.ranked.slice(0, 5).map((r, i) => {
      const pctBar = Math.min(100, Math.max(0, ((r.gr.promedio ?? 0) / 20) * 100));
      return `
        <div class="rank-row">
          <span class="rank-pos">#${i + 1}</span>
          <div class="rank-bar-wrap">
            <span class="rank-name">${escapeHtml(r.stu.name)}</span>
            <div class="rank-track">
              <div class="rank-fill" style="width:${pctBar}%"></div>
            </div>
          </div>
          <span class="rank-score">${r.gr.promedio.toFixed(1)}</span>
        </div>`;
    }).join('') || '<p class="card-subtitle">Sin calificaciones registradas aún.</p>';

    const alertsHtml = snap.atRiskOrBlocked.slice(0, 4).map((r) => {
      const cls = r.att.inhabilitado ? 'status-bad' : 'status-warn';
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid var(--border-hairline);">
          <div style="min-width:0;">
            <div style="font-size:12.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(r.stu.name)}</div>
            <div class="mono" style="font-size:11px;color:var(--text-secondary);">${escapeHtml(r.stu.code)} · ${r.att.pctInasistencia}% inasist.</div>
          </div>
          <span class="status-pill ${cls}">${escapeHtml(r.att.status)}</span>
        </div>`;
    }).join('');

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${getGreetingText()}, Mg. Miguel Ángel Tarazona Giraldo</h1>
          <p class="page-subtitle">${escapeHtml(formatSpanishDate())} · ${escapeHtml(course.code)} ${escapeHtml(course.name)} (Sec. ${escapeHtml(course.section)})</p>
        </div>
        <div class="toolbar-group">
          <select id="semesterSelect" class="select-clean" aria-label="Semestre académico">
            <option value="2026-2" ${state.semester === '2026-2' ? 'selected' : ''}>Semestre 2026-2</option>
            <option value="2026-1" ${state.semester === '2026-1' ? 'selected' : ''}>Semestre 2026-1</option>
          </select>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label"><span>Alumnos Matriculados</span><i data-lucide="users" width="14" height="14"></i></div>
          <div class="kpi-value">${snap.total}</div>
          <div class="kpi-meta">${escapeHtml(course.room)} · ${course.weeklySessions} ses/sem</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>Asistencia Promedio</span><i data-lucide="calendar-check" width="14" height="14"></i></div>
          <div class="kpi-value">${snap.avgAtt}%</div>
          <div class="kpi-meta">Límite reglamento: 70% mín.</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>Promedio General</span><i data-lucide="bar-chart-2" width="14" height="14"></i></div>
          <div class="kpi-value">${snap.avgGrade.toFixed(2)}</div>
          <div class="kpi-meta">Nota mínima aprobatoria: ${course.notaMinAprob}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>En Riesgo / Inhabilitados</span><i data-lucide="alert-circle" width="14" height="14"></i></div>
          <div class="kpi-value" style="color:${snap.atRiskOrBlocked.length ? 'var(--accent-crimson)' : 'var(--text-primary)'}">${snap.atRiskOrBlocked.length}</div>
          <div class="kpi-meta">&gt;20% riesgo · &gt;30% inhabilitado</div>
        </div>
      </div>

      <div class="overview-split">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Avance del Ciclo y Distribución Académica</h2>
              <span class="card-subtitle">Proporción actual sobre ${snap.total} estudiantes matriculados</span>
            </div>
            <span class="mono" style="font-size:12px;color:var(--text-secondary);">${escapeHtml(course.schedule)}</span>
          </div>

          <div class="segmented-bar" role="img" aria-label="Distribución de rendimiento del aula">
            <div class="seg-part seg-emerald" style="width:${pctApp}%"></div>
            <div class="seg-part seg-amber" style="width:${pctRec}%"></div>
            <div class="seg-part seg-crimson" style="width:${pctFail}%"></div>
          </div>

          <div class="breakdown-3">
            <div>
              <div class="breakdown-item-label"><span class="dot dot-emerald"></span>Aprobados</div>
              <div class="breakdown-item-val">${snap.approved} <span style="font-size:12px;color:var(--text-secondary);font-weight:400;">(${pctApp.toFixed(0)}%)</span></div>
            </div>
            <div>
              <div class="breakdown-item-label"><span class="dot dot-amber"></span>En Proceso / Recup.</div>
              <div class="breakdown-item-val">${snap.recovery} <span style="font-size:12px;color:var(--text-secondary);font-weight:400;">(${pctRec.toFixed(0)}%)</span></div>
            </div>
            <div>
              <div class="breakdown-item-label"><span class="dot dot-crimson"></span>Desaprob. / Inhab.</div>
              <div class="breakdown-item-val">${snap.failedOrBlocked} <span style="font-size:12px;color:var(--text-secondary);font-weight:400;">(${pctFail.toFixed(0)}%)</span></div>
            </div>
          </div>

          ${alertsHtml ? `
            <div style="margin-top:18px;">
              <div style="font-size:11.5px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-secondary);margin-bottom:6px;">Alertas de Asistencia</div>
              ${alertsHtml}
            </div>` : ''}
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Top Rendimiento del Aula</h2>
              <span class="card-subtitle">Primeros 5 promedios ponderados</span>
            </div>
          </div>
          <div class="rank-list">${top5Html}</div>
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // VISTA 2: Asistencia Oficial (Matriz P / T / F / J)
  // --------------------------------------------------------------------------
  function renderAttendance(course, state) {
    const subtab = state.attSubtab || 'matrix';
    const sessions = getCourseSessionKeys(course);
    const activeSession = state.activeSessionKey || sessions[0]?.key || 'S01';
    const roster = global.MitagiStore.getRoster(course.id);
    const attMap = global.MitagiStore.getCourseAttendance(course.id);

    const subtabsHtml = `
      <div class="subtabs">
        <button class="subtab ${subtab === 'matrix' ? 'active' : ''}" data-att-subtab="matrix">Registro por Sesión</button>
        <button class="subtab ${subtab === 'summary' ? 'active' : ''}" data-att-subtab="summary">Resumen de Inasistencias</button>
        <button class="subtab ${subtab === 'rules' ? 'active' : ''}" data-att-subtab="rules">Configuración de Reglas</button>
      </div>
    `;

    if (subtab === 'rules') {
      return `
        <div class="page-header">
          <div>
            <h1 class="page-title">Asistencia Oficial · ${escapeHtml(course.code)}</h1>
            <p class="page-subtitle">Reglamento de inhabilitación y frecuencia semanal</p>
          </div>
        </div>
        ${subtabsHtml}
        <div class="card" style="max-width:560px;">
          <div class="field-row-2">
            <div class="field">
              <label class="field-label">Sesiones por semana</label>
              <select id="ruleWeeklySessions" class="input-clean">
                <option value="1" ${course.weeklySessions === 1 ? 'selected' : ''}>1 sesión / semana (16 sesiones)</option>
                <option value="2" ${course.weeklySessions === 2 ? 'selected' : ''}>2 sesiones / semana (32 sesiones)</option>
              </select>
            </div>
            <div class="field">
              <label class="field-label">Tardanzas por 1 falta equiv.</label>
              <input id="ruleTardanzas" type="number" min="1" max="10" class="input-clean mono" value="${Number(course.tardanzasPorFalta ?? 3)}">
            </div>
          </div>
          <div class="field-row-2" style="margin-top:12px;">
            <div class="field">
              <label class="field-label">Máximo % inasistencia permitido</label>
              <input id="ruleMaxInasist" type="number" min="10" max="50" class="input-clean mono" value="${Math.round((course.maxInasistencia ?? 0.30) * 100)}">
            </div>
            <div class="field">
              <label class="field-label">Eliminar práctica más baja</label>
              <select id="ruleDropLowest" class="input-clean">
                <option value="SI" ${course.dropLowestPc === 'SI' ? 'selected' : ''}>SI (elimina la menor PC)</option>
                <option value="NO" ${course.dropLowestPc === 'NO' ? 'selected' : ''}>NO (promedia todas)</option>
              </select>
            </div>
          </div>
          <div style="margin-top:16px;">
            <button id="saveCourseRulesBtn" class="btn btn-primary">Guardar configuración</button>
          </div>
        </div>
      `;
    }

    if (subtab === 'summary') {
      const filter = state.attFilter || 'all';
      const rows = roster.map((stu, i) => ({ stu, idx: i + 1, stats: computeAttendanceStats(course, stu.code, attMap) }))
        .filter((r) => {
          if (filter === 'risk') return r.stats.enRiesgo;
          if (filter === 'blocked') return r.stats.inhabilitado;
          return true;
        });

      return `
        <div class="page-header">
          <div>
            <h1 class="page-title">Resumen de Inasistencias · ${escapeHtml(course.code)}</h1>
            <p class="page-subtitle">Faltas Equiv. = F + INT(T / ${course.tardanzasPorFalta ?? 3}) · Límite 30%</p>
          </div>
          <div class="toolbar-group">
            <select id="attSummaryFilter" class="select-clean">
              <option value="all" ${filter === 'all' ? 'selected' : ''}>Todos (${roster.length})</option>
              <option value="risk" ${filter === 'risk' ? 'selected' : ''}>En riesgo (&gt;20%)</option>
              <option value="blocked" ${filter === 'blocked' ? 'selected' : ''}>Inhabilitados (&gt;30%)</option>
            </select>
          </div>
        </div>
        ${subtabsHtml}
        <div class="sheet-wrap">
          <table class="sheet-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Código</th>
                <th style="text-align:left;">Apellidos y Nombres</th>
                <th>P</th><th>T</th><th>F</th><th>J</th>
                <th>Faltas Equiv.</th>
                <th>Margen Rest.</th>
                <th>% Asistencia</th>
                <th>Condición</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map((r) => {
                const badgeCls = r.stats.inhabilitado ? 'status-bad' : r.stats.enRiesgo ? 'status-warn' : 'status-ok';
                return `
                  <tr>
                    <td class="mono" style="text-align:center;">${r.idx}</td>
                    <td class="mono">${escapeHtml(r.stu.code)}</td>
                    <td style="font-weight:500;">${escapeHtml(r.stu.name)}</td>
                    <td class="mono" style="text-align:center;">${r.stats.P}</td>
                    <td class="mono" style="text-align:center;">${r.stats.T}</td>
                    <td class="mono" style="text-align:center;">${r.stats.F}</td>
                    <td class="mono" style="text-align:center;">${r.stats.J}</td>
                    <td class="mono" style="text-align:center;font-weight:600;">${r.stats.faltasEquiv}</td>
                    <td class="mono" style="text-align:center;">${r.stats.margenFaltas}</td>
                    <td class="mono" style="text-align:center;font-weight:600;">${r.stats.pctAsistencia}%</td>
                    <td style="text-align:center;"><span class="status-pill ${badgeCls}">${escapeHtml(r.stats.status)}</span></td>
                  </tr>`;
              }).join('') || '<tr><td colspan="11" style="text-align:center;padding:24px;color:var(--text-secondary);">Sin registros en este filtro.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    }

    // Subtab: Matriz por sesión
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Asistencia Oficial · ${escapeHtml(course.code)}</h1>
          <p class="page-subtitle">Clic cíclico o teclado (P, T, F, J) sobre cualquier celda · ${sessions.length} sesiones</p>
        </div>
        <div class="toolbar-group">
          <button id="openImportStudentsBtn" class="btn"><i data-lucide="user-plus" width="14" height="14"></i>Importar Alumnos</button>
        </div>
      </div>
      ${subtabsHtml}
      <div class="toolbar">
        <div class="toolbar-group">
          <label class="field-label" for="activeSessionSelect">Sesión activa:</label>
          <select id="activeSessionSelect" class="select-clean mono">
            ${sessions.map((s) => `<option value="${s.key}" ${s.key === activeSession ? 'selected' : ''}>${s.label}</option>`).join('')}
          </select>
          <button id="markAllPresentBtn" class="btn btn-primary btn-sm">Marcar todos Presente (P)</button>
        </div>
        <div class="toolbar-group" style="font-size:12px;color:var(--text-secondary);">
          <span class="mono">P</span> Presente · <span class="mono">T</span> Tardanza · <span class="mono">F</span> Falta · <span class="mono">J</span> Justificada
        </div>
      </div>
      <div class="sheet-wrap">
        <table class="sheet-table">
          <thead>
            <tr>
              <th class="sticky-col-idx">#</th>
              <th class="sticky-col-code">Código</th>
              <th class="sticky-col-name" style="text-align:left;">Apellidos y Nombres</th>
              ${sessions.map((s) => `<th style="${s.key === activeSession ? 'color:var(--text-primary);text-decoration:underline;' : ''}">${s.label}</th>`).join('')}
              <th>F. Eq.</th>
              <th>% Asist.</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            ${roster.map((stu, rIdx) => {
              const stAtt = attMap[stu.code] || {};
              const stats = computeAttendanceStats(course, stu.code, attMap);
              const badgeCls = stats.inhabilitado ? 'status-bad' : stats.enRiesgo ? 'status-warn' : 'status-ok';
              return `
                <tr>
                  <td class="sticky-col-idx mono">${rIdx + 1}</td>
                  <td class="sticky-col-code mono">${escapeHtml(stu.code)}</td>
                  <td class="sticky-col-name" style="font-weight:500;">${escapeHtml(stu.name)}</td>
                  ${sessions.map((s) => {
                    const v = stAtt[s.key] || '';
                    const cls = v ? `att-${v}` : 'att-empty';
                    return `<td class="att-cell ${cls}" tabindex="0" data-code="${escapeHtml(stu.code)}" data-session="${s.key}" data-row="${rIdx}">${v || '·'}</td>`;
                  }).join('')}
                  <td class="mono" style="text-align:center;font-weight:600;">${stats.faltasEquiv}</td>
                  <td class="mono" style="text-align:center;font-weight:600;">${stats.pctAsistencia}%</td>
                  <td style="text-align:center;"><span class="status-pill ${badgeCls}">${escapeHtml(stats.status)}</span></td>
                </tr>`;
            }).join('') || '<tr><td colspan="20" style="text-align:center;padding:24px;color:var(--text-secondary);">No hay alumnos matriculados. Usa "Importar Alumnos".</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // VISTA 3: Registro de Notas (Inline Spreadsheet Editing)
  // --------------------------------------------------------------------------
  function renderGrades(course) {
    const roster = global.MitagiStore.getRoster(course.id);
    const attMap = global.MitagiStore.getCourseAttendance(course.id);
    const gradesMap = global.MitagiStore.getCourseGrades(course.id);

    const editableCols = [
      { key: 'pc1', label: 'PC1' },
      { key: 'pc2', label: 'PC2' },
      { key: 'pc3', label: 'PC3' },
      { key: 'pc4', label: 'PC4' },
      { key: 'pa',  label: 'PA' },
      { key: 'ep',  label: 'EP' },
      { key: 'ef',  label: 'EF' },
      { key: 'susti', label: 'Susti' },
      { key: 'aplazados', label: 'Aplaz.' }
    ];

    const w = course.weights || { ep: 0.30, ef: 0.30, pp: 0.30, pa: 0.10 };

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Registro de Notas · ${escapeHtml(course.code)}</h1>
          <p class="page-subtitle">Edición directa en celda · Navegación con Enter, Tab y Flechas</p>
        </div>
        <div class="toolbar-group">
          <span class="kbd">EP ${Math.round(w.ep * 100)}% · EF ${Math.round(w.ef * 100)}% · PP ${Math.round(w.pp * 100)}% · PA ${Math.round(w.pa * 100)}%</span>
          <button id="toggleDropLowestBtn" class="btn btn-sm">Eliminar PC más baja: <strong>${course.dropLowestPc}</strong></button>
        </div>
      </div>

      <div class="sheet-wrap">
        <table class="sheet-table">
          <thead>
            <tr>
              <th class="sticky-col-idx">#</th>
              <th class="sticky-col-code">Código</th>
              <th class="sticky-col-name" style="text-align:left;">Apellidos y Nombres</th>
              ${editableCols.slice(0, 4).map((c) => `<th>${c.label}</th>`).join('')}
              <th>Prom. Práct.</th>
              ${editableCols.slice(4).map((c) => `<th>${c.label}</th>`).join('')}
              <th>Promedio</th>
              <th>Final</th>
              <th>En Letras</th>
              <th>Condición</th>
            </tr>
          </thead>
          <tbody>
            ${roster.map((stu, rIdx) => {
              const att = computeAttendanceStats(course, stu.code, attMap);
              const gr = computeGradeStats(course, gradesMap[stu.code], att);
              const cellHtml = (colKey, cIdx) => {
                const val = gr[colKey];
                const colorCls = val === null ? '' : (val >= 10.5 ? 'grade-pass' : 'grade-fail');
                return `<td class="grade-cell ${colorCls}" data-code="${escapeHtml(stu.code)}" data-field="${colKey}" data-row="${rIdx}" data-col="${cIdx}">${val !== null ? val : '—'}</td>`;
              };
              const condCls = gr.condicion === 'APROBADO' ? 'status-ok'
                : gr.condicion === 'RECUPERACIÓN' ? 'status-warn'
                : (gr.condicion === 'DESAPROBADO' || gr.condicion === 'INHABILITADO') ? 'status-bad'
                : 'status-mute';

              return `
                <tr>
                  <td class="sticky-col-idx mono">${rIdx + 1}</td>
                  <td class="sticky-col-code mono">${escapeHtml(stu.code)}</td>
                  <td class="sticky-col-name" style="font-weight:500;">${escapeHtml(stu.name)}</td>
                  ${editableCols.slice(0, 4).map((c, idx) => cellHtml(c.key, idx)).join('')}
                  <td class="mono" style="text-align:center;background:var(--bg-subtle);font-weight:600;">${gr.pp !== null ? gr.pp.toFixed(1) : '—'}</td>
                  ${editableCols.slice(4).map((c, idx) => cellHtml(c.key, idx + 4)).join('')}
                  <td class="mono" style="text-align:center;font-weight:600;">${gr.promedio !== null ? gr.promedio.toFixed(2) : '—'}</td>
                  <td class="mono ${gr.notaFinal !== null ? (gr.notaFinal >= 11 ? 'grade-pass' : 'grade-fail') : ''}" style="text-align:center;font-weight:700;">${gr.notaFinal !== null ? String(gr.notaFinal).padStart(2, '0') : '—'}</td>
                  <td style="font-size:11px;font-weight:600;color:var(--text-secondary);">${escapeHtml(gr.enLetras)}</td>
                  <td style="text-align:center;"><span class="status-pill ${condCls}">${escapeHtml(gr.condicion)}</span></td>
                </tr>`;
            }).join('') || '<tr><td colspan="18" style="text-align:center;padding:24px;color:var(--text-secondary);">Sin alumnos matriculados.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // VISTA 4: Rendimiento y Ranking (Leaderboard & Diagnóstico)
  // --------------------------------------------------------------------------
  function renderRanking(course, state) {
    const subtab = state.rankSubtab || 'leaderboard';
    const snap = computeCourseSnapshot(course);
    const materials = global.MitagiStore.getCourseMaterials(course.id);

    const subtabsHtml = `
      <div class="subtabs">
        <button class="subtab ${subtab === 'leaderboard' ? 'active' : ''}" data-rank-subtab="leaderboard">Ranking del Curso</button>
        <button class="subtab ${subtab === 'distribution' ? 'active' : ''}" data-rank-subtab="distribution">Distribución por Rangos</button>
        <button class="subtab ${subtab === 'latex' ? 'active' : ''}" data-rank-subtab="latex">Biblioteca LaTeX</button>
      </div>
    `;

    if (subtab === 'latex') {
      return `
        <div class="page-header">
          <div>
            <h1 class="page-title">Biblioteca LaTeX · ${escapeHtml(course.code)}</h1>
            <p class="page-subtitle">Fórmulas clave del curso renderizadas con KaTeX</p>
          </div>
          <button id="openAddLatexBtn" class="btn btn-primary btn-sm"><i data-lucide="plus" width="14" height="14"></i>Nueva fórmula</button>
        </div>
        ${subtabsHtml}
        <div class="latex-grid">
          ${materials.map((m) => `
            <div class="latex-card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <strong style="font-size:13.5px;">${escapeHtml(m.title)}</strong>
                <button class="btn btn-sm" data-delete-mat="${escapeHtml(m.id)}" title="Eliminar fórmula">
                  <i data-lucide="trash-2" width="13" height="13"></i>
                </button>
              </div>
              <div class="latex-render" data-latex="${escapeHtml(m.latex)}">${escapeHtml(m.latex)}</div>
              <p style="margin:0;font-size:12.5px;color:var(--text-secondary);">${escapeHtml(m.notes)}</p>
            </div>
          `).join('') || '<p class="card-subtitle">No hay fórmulas registradas para este curso.</p>'}
        </div>
      `;
    }

    if (subtab === 'distribution') {
      const buckets = [
        { label: '17 – 20', min: 17, max: 20.1, color: 'var(--accent-emerald)' },
        { label: '14 – 16', min: 14, max: 17, color: 'var(--accent-emerald)' },
        { label: '11 – 13', min: 10.5, max: 14, color: 'var(--accent-blue)' },
        { label: '06 – 10', min: 6, max: 10.5, color: 'var(--accent-amber)' },
        { label: '00 – 05', min: 0, max: 6, color: 'var(--accent-crimson)' }
      ];
      const graded = snap.ranked;
      const totalGraded = graded.length || 1;

      return `
        <div class="page-header">
          <div>
            <h1 class="page-title">Distribución por Rangos · ${escapeHtml(course.code)}</h1>
            <p class="page-subtitle">Análisis de dispersión sobre ${graded.length} estudiantes evaluados</p>
          </div>
        </div>
        ${subtabsHtml}
        <div class="card">
          ${buckets.map((b) => {
            const count = graded.filter((r) => r.gr.promedio >= b.min && r.gr.promedio < b.max).length;
            const pct = (count / totalGraded) * 100;
            return `
              <div class="hist-row">
                <span class="mono" style="font-size:12px;font-weight:600;">${b.label}</span>
                <div class="rank-track" style="height:10px;">
                  <div class="rank-fill" style="width:${pct}%;background:${b.color};"></div>
                </div>
                <span class="mono" style="text-align:right;font-size:12px;">${count} (${pct.toFixed(0)}%)</span>
              </div>`;
          }).join('')}
        </div>
      `;
    }

    // Subtab: Leaderboard
    const top3 = snap.ranked.slice(0, 3);
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Rendimiento y Ranking · ${escapeHtml(course.code)}</h1>
          <p class="page-subtitle">Orden de mérito según promedio ponderado actual</p>
        </div>
      </div>
      ${subtabsHtml}
      <div class="podium-grid">
        ${top3.map((r, idx) => `
          <div class="podium-card ${idx === 0 ? 'first' : ''}">
            <div class="podium-rank">PUESTO #${idx + 1} · ${escapeHtml(r.stu.code)}</div>
            <div class="podium-name">${escapeHtml(r.stu.name)}</div>
            <div class="podium-score">${r.gr.promedio.toFixed(2)}</div>
            <div class="kpi-meta">Asistencia: ${r.att.pctAsistencia}% · ${escapeHtml(r.gr.condicion)}</div>
          </div>
        `).join('') || '<p class="card-subtitle">Sin suficientes calificaciones para el podio.</p>'}
      </div>

      <div class="card">
        <div class="rank-list">
          ${snap.ranked.map((r, idx) => {
            const pctBar = Math.min(100, Math.max(0, (r.gr.promedio / 20) * 100));
            return `
              <div class="rank-row">
                <span class="rank-pos">#${idx + 1}</span>
                <div class="rank-bar-wrap">
                  <span class="rank-name">${escapeHtml(r.stu.name)} <span class="mono" style="font-size:11px;color:var(--text-tertiary);">(${escapeHtml(r.stu.code)})</span></span>
                  <div class="rank-track"><div class="rank-fill" style="width:${pctBar}%"></div></div>
                </div>
                <span class="rank-score">${r.gr.promedio.toFixed(2)}</span>
              </div>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // VISTA 5: Portal Estudiante
  // --------------------------------------------------------------------------
  function renderStudentPortal(course, state) {
    const snap = computeCourseSnapshot(course);
    const roster = global.MitagiStore.getRoster(course.id);
    const selectedCode = state.studentCode || roster[0]?.code;
    const entry = snap.rows.find((r) => r.stu.code === selectedCode) || snap.rows[0];
    const materials = global.MitagiStore.getCourseMaterials(course.id);

    if (!entry) {
      return '<div class="card"><p class="card-subtitle">No hay estudiantes matriculados en esta aula.</p></div>';
    }

    const rankPos = snap.ranked.findIndex((r) => r.stu.code === entry.stu.code) + 1;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Portal Estudiante · ${escapeHtml(entry.stu.name)}</h1>
          <p class="page-subtitle">Código ${escapeHtml(entry.stu.code)} · ${escapeHtml(course.code)} ${escapeHtml(course.name)}</p>
        </div>
        <select id="studentPortalSelect" class="select-clean">
          ${roster.map((s) => `<option value="${escapeHtml(s.code)}" ${s.code === entry.stu.code ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
        </select>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label"><span>Promedio Actual</span></div>
          <div class="kpi-value">${entry.gr.promedio !== null ? entry.gr.promedio.toFixed(2) : '—'}</div>
          <div class="kpi-meta">${escapeHtml(entry.gr.condicion)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>Posición en el Aula</span></div>
          <div class="kpi-value">${rankPos > 0 ? `#${rankPos}` : '—'} <span style="font-size:14px;color:var(--text-secondary);">/ ${snap.total}</span></div>
          <div class="kpi-meta">Orden de mérito</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>Asistencia</span></div>
          <div class="kpi-value">${entry.att.pctAsistencia}%</div>
          <div class="kpi-meta">${entry.att.status}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>Margen de Faltas</span></div>
          <div class="kpi-value">${entry.att.margenFaltas}</div>
          <div class="kpi-meta">Antes del límite 30% (${entry.att.maxFaltasPermitidas} máx.)</div>
        </div>
      </div>

      <div class="card" style="margin-bottom:16px;">
        <div class="card-header">
          <h2 class="card-title">Desglose de Evaluaciones</h2>
          <span class="mono" style="font-size:12px;">Nota Final: ${entry.gr.notaFinal ?? '—'} (${escapeHtml(entry.gr.enLetras)})</span>
        </div>
        <div class="sheet-wrap">
          <table class="sheet-table">
            <thead>
              <tr>
                <th>PC1</th><th>PC2</th><th>PC3</th><th>PC4</th><th>Prom. Práct.</th><th>PA</th><th>EP</th><th>EF</th><th>Susti</th><th>Final</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="mono" style="text-align:center;">${entry.gr.pc1 ?? '—'}</td>
                <td class="mono" style="text-align:center;">${entry.gr.pc2 ?? '—'}</td>
                <td class="mono" style="text-align:center;">${entry.gr.pc3 ?? '—'}</td>
                <td class="mono" style="text-align:center;">${entry.gr.pc4 ?? '—'}</td>
                <td class="mono" style="text-align:center;font-weight:600;">${entry.gr.pp ?? '—'}</td>
                <td class="mono" style="text-align:center;">${entry.gr.pa ?? '—'}</td>
                <td class="mono" style="text-align:center;">${entry.gr.ep ?? '—'}</td>
                <td class="mono" style="text-align:center;">${entry.gr.ef ?? '—'}</td>
                <td class="mono" style="text-align:center;">${entry.gr.susti ?? '—'}</td>
                <td class="mono" style="text-align:center;font-weight:700;">${entry.gr.notaFinal ?? '—'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="latex-grid">
        ${materials.map((m) => `
          <div class="latex-card">
            <strong style="font-size:13.5px;">${escapeHtml(m.title)}</strong>
            <div class="latex-render" data-latex="${escapeHtml(m.latex)}">${escapeHtml(m.latex)}</div>
            <p style="margin:0;font-size:12.5px;color:var(--text-secondary);">${escapeHtml(m.notes)}</p>
          </div>
        `).join('')}
      </div>
    `;
  }

  global.MitagiViews = {
    renderOverview,
    renderAttendance,
    renderGrades,
    renderRanking,
    renderStudentPortal
  };
})(window);

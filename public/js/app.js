// ============================================================================
// MITAGI — Controlador Principal del Workspace Editorial & PWA
// ============================================================================

(function (global) {
  'use strict';

  const { escapeHtml, safeIcons, numOrNull } = global.MitagiCalc;
  const Store = global.MitagiStore;
  const Views = global.MitagiViews;

  const state = {
    university: 'UNFV',
    semester: '2026-2',
    courseId: 'unfv-fi202-a',
    view: 'overview',
    attSubtab: 'matrix',
    attFilter: 'all',
    activeSessionKey: 'S01',
    rankSubtab: 'leaderboard',
    role: 'docente',
    studentCode: null
  };

  let deferredInstallPrompt = null;
  let shimmerTimer = null;

  function toast(msg) {
    const root = document.getElementById('toastRoot');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => { el.remove(); }, 2800);
  }

  function updateSyncBadge() {
    const pill = document.getElementById('syncPill');
    const txt = document.getElementById('syncText');
    if (!pill || !txt) return;
    const qCount = Store.getOfflineQueueCount();
    if (!navigator.onLine) {
      pill.classList.add('offline');
      txt.textContent = `Sin conexión · ${qCount} pendiente(s)`;
    } else {
      pill.classList.remove('offline');
      txt.textContent = 'Sincronizado';
    }
  }

  function ensureActiveCourse() {
    const list = Store.getCoursesByUniversity(state.university, state.semester);
    if (!list.some((c) => c.id === state.courseId)) {
      state.courseId = list[0]?.id || null;
    }
    return Store.getCourse(state.courseId);
  }

  function renderSidebarCourses() {
    const container = document.getElementById('sec-aulas');
    if (!container) return;
    const list = Store.getCoursesByUniversity(state.university, state.semester);
    container.innerHTML = list.map((c) => `
      <button class="nav-item course-item ${c.id === state.courseId ? 'active' : ''}" data-course-id="${escapeHtml(c.id)}" type="button">
        <span class="nav-item-label">${escapeHtml(c.name)}</span>
        <span class="course-code-tag">${escapeHtml(c.code)}</span>
      </button>
    `).join('') || '<div style="padding:6px 8px;font-size:12px;color:var(--text-tertiary);">Sin aulas en este ciclo</div>';
  }

  function renderTopbar(course) {
    const pill = document.getElementById('topbarUniPill');
    const title = document.getElementById('topbarCourseName');
    if (pill) {
      pill.dataset.uni = state.university;
      pill.textContent = state.university;
    }
    if (title) {
      title.textContent = course
        ? `${course.name} — Sec. ${course.section}`
        : 'Sin aula seleccionada';
    }
  }

  function renderLatexNodes() {
    if (!global.katex) return;
    document.querySelectorAll('.latex-render[data-latex]').forEach((el) => {
      const tex = el.getAttribute('data-latex') || '';
      try {
        global.katex.render(tex, el, { displayMode: true, throwOnError: false });
      } catch (_) {
        el.textContent = tex;
      }
    });
  }

  function renderCanvas(withShimmer = false) {
    const canvas = document.getElementById('canvas');
    if (!canvas) return;
    const course = ensureActiveCourse();
    renderSidebarCourses();
    renderTopbar(course);

    document.querySelectorAll('.uni-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.uni === state.university);
    });
    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === state.view);
    });

    if (!course) {
      canvas.innerHTML = `
        <div class="card" style="max-width:480px;margin:40px auto;text-align:center;">
          <h2 class="card-title">No hay aulas en ${escapeHtml(state.university)} (${escapeHtml(state.semester)})</h2>
          <p class="card-subtitle" style="margin:8px 0 16px;">Crea una nueva aula para comenzar a registrar asistencia y notas.</p>
          <button id="emptyNewCourseBtn" class="btn btn-primary">+ Crear Aula</button>
        </div>`;
      safeIcons();
      return;
    }

    const paint = () => {
      if (state.view === 'overview') canvas.innerHTML = Views.renderOverview(course, state);
      else if (state.view === 'attendance') canvas.innerHTML = Views.renderAttendance(course, state);
      else if (state.view === 'grades') canvas.innerHTML = Views.renderGrades(course, state);
      else if (state.view === 'ranking') canvas.innerHTML = Views.renderRanking(course, state);
      else if (state.view === 'student') canvas.innerHTML = Views.renderStudentPortal(course, state);
      safeIcons();
      renderLatexNodes();
    };

    if (withShimmer) {
      clearTimeout(shimmerTimer);
      canvas.innerHTML = `
        <div class="skeleton-wrap">
          <div class="skeleton-box" style="height:44px;width:45%;"></div>
          <div class="kpi-grid">
            <div class="skeleton-box" style="height:88px;"></div>
            <div class="skeleton-box" style="height:88px;"></div>
            <div class="skeleton-box" style="height:88px;"></div>
            <div class="skeleton-box" style="height:88px;"></div>
          </div>
          <div class="skeleton-box" style="height:240px;"></div>
        </div>`;
      shimmerTimer = setTimeout(paint, 190);
    } else {
      paint();
    }
  }

  // --------------------------------------------------------------------------
  // Modals: Nueva Aula, Importar Alumnos, Nueva Fórmula LaTeX, ⌘K Palette
  // --------------------------------------------------------------------------
  function closeModal() {
    const root = document.getElementById('modalRoot');
    if (root) root.innerHTML = '';
  }

  function openNewCourseModal() {
    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" data-close-modal="1">
        <div class="modal-box" role="dialog" aria-modal="true" aria-label="Nueva Aula">
          <div class="modal-head">
            <h3 class="modal-title">Nueva Aula (${escapeHtml(state.university)})</h3>
            <button type="button" data-close-modal="1"><i data-lucide="x" width="16" height="16"></i></button>
          </div>
          <form id="newCourseForm" class="modal-body">
            <div class="field-row-2">
              <div class="field">
                <label class="field-label">Universidad</label>
                <select name="university" class="input-clean">
                  <option value="UNFV" ${state.university === 'UNFV' ? 'selected' : ''}>UNFV</option>
                  <option value="UNMSM" ${state.university === 'UNMSM' ? 'selected' : ''}>UNMSM</option>
                  <option value="UCV" ${state.university === 'UCV' ? 'selected' : ''}>UCV</option>
                </select>
              </div>
              <div class="field">
                <label class="field-label">Código del curso</label>
                <input name="code" required class="input-clean mono" placeholder="FI-203">
              </div>
            </div>
            <div class="field">
              <label class="field-label">Nombre de la asignatura</label>
              <input name="name" required class="input-clean" placeholder="Cálculo Vectorial">
            </div>
            <div class="field-row-2">
              <div class="field">
                <label class="field-label">Sección</label>
                <input name="section" required class="input-clean" value="A">
              </div>
              <div class="field">
                <label class="field-label">Sesiones por semana</label>
                <select name="weeklySessions" class="input-clean">
                  <option value="1">1 sesión / sem (16 ses.)</option>
                  <option value="2">2 sesiones / sem (32 ses.)</option>
                </select>
              </div>
            </div>
            <div class="field-row-2">
              <div class="field">
                <label class="field-label">Horario</label>
                <input name="schedule" class="input-clean" placeholder="Lun / Mié 18:00 - 20:00">
              </div>
              <div class="field">
                <label class="field-label">Ambiente / Aula</label>
                <input name="room" class="input-clean" placeholder="Pab. B · Aula 201">
              </div>
            </div>
          </form>
          <div class="modal-foot">
            <button type="button" class="btn" data-close-modal="1">Cancelar</button>
            <button type="submit" form="newCourseForm" class="btn btn-primary">Crear Aula</button>
          </div>
        </div>
      </div>`;
    safeIcons();
  }

  function openImportStudentsModal() {
    const course = ensureActiveCourse();
    if (!course) return;
    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" data-close-modal="1">
        <div class="modal-box" role="dialog" aria-modal="true" aria-label="Importar Alumnos">
          <div class="modal-head">
            <h3 class="modal-title">Importar Alumnos · ${escapeHtml(course.code)}</h3>
            <button type="button" data-close-modal="1"><i data-lucide="x" width="16" height="16"></i></button>
          </div>
          <div class="modal-body">
            <div class="field">
              <label class="field-label">Opción 1: Subir archivo Excel (.xlsx / .csv)</label>
              <input id="xlsxRosterInput" type="file" accept=".xlsx,.xls,.csv" class="input-clean">
            </div>
            <div class="field">
              <label class="field-label">Opción 2: Pegar desde Excel (Código [TAB] Apellidos y Nombres)</label>
              <textarea id="pasteRosterInput" rows="6" class="textarea-clean mono" placeholder="2026010011&#9;PÉREZ GÓMEZ, JUAN CARLOS&#10;2026010012&#9;TORRES LÓPEZ, MARÍA"></textarea>
            </div>
          </div>
          <div class="modal-foot">
            <button type="button" class="btn" data-close-modal="1">Cancelar</button>
            <button type="button" id="confirmPasteImportBtn" class="btn btn-primary">Importar lista</button>
          </div>
        </div>
      </div>`;
    safeIcons();
  }

  function openAddLatexModal() {
    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" data-close-modal="1">
        <div class="modal-box" role="dialog" aria-modal="true" aria-label="Nueva Fórmula LaTeX">
          <div class="modal-head">
            <h3 class="modal-title">Agregar Fórmula LaTeX</h3>
            <button type="button" data-close-modal="1"><i data-lucide="x" width="16" height="16"></i></button>
          </div>
          <form id="addLatexForm" class="modal-body">
            <div class="field">
              <label class="field-label">Título</label>
              <input name="title" required class="input-clean" placeholder="Teorema de Stokes">
            </div>
            <div class="field">
              <label class="field-label">Expresión LaTeX</label>
              <input name="latex" required class="input-clean mono" placeholder="\\iint_S (\\nabla \\times \\mathbf{F})\\cdot d\\mathbf{S} = \\oint_{\\partial S} \\mathbf{F}\\cdot d\\mathbf{r}">
            </div>
            <div class="field">
              <label class="field-label">Nota / Aplicación</label>
              <textarea name="notes" rows="2" class="textarea-clean" placeholder="Relaciona la integral de superficie del rotacional con la circulación en la frontera."></textarea>
            </div>
          </form>
          <div class="modal-foot">
            <button type="button" class="btn" data-close-modal="1">Cancelar</button>
            <button type="submit" form="addLatexForm" class="btn btn-primary">Guardar</button>
          </div>
        </div>
      </div>`;
    safeIcons();
  }

  function openCommandPalette() {
    const root = document.getElementById('cmdPaletteRoot');
    const courses = Store.getCoursesByUniversity(state.university, state.semester);
    root.innerHTML = `
      <div class="modal-backdrop" data-close-cmd="1">
        <div class="modal-box" role="dialog" aria-modal="true" aria-label="Búsqueda rápida">
          <div class="modal-head">
            <input id="cmdSearchInput" class="input-clean" placeholder="Ir a vista, aula o acción..." autofocus>
          </div>
          <div class="modal-body">
            <div id="cmdResults" class="cmd-list">
              <button class="cmd-item" data-cmd-view="overview"><span>Resumen Académico</span><span class="kbd">Vista</span></button>
              <button class="cmd-item" data-cmd-view="attendance"><span>Asistencia Oficial (P/T/F/J)</span><span class="kbd">Vista</span></button>
              <button class="cmd-item" data-cmd-view="grades"><span>Registro de Notas</span><span class="kbd">Vista</span></button>
              <button class="cmd-item" data-cmd-view="ranking"><span>Rendimiento y Ranking</span><span class="kbd">Vista</span></button>
              <button class="cmd-item" data-cmd-view="student"><span>Portal Estudiante</span><span class="kbd">Vista</span></button>
              ${courses.map((c) => `
                <button class="cmd-item" data-cmd-course="${escapeHtml(c.id)}">
                  <span>${escapeHtml(c.name)} (Sec. ${escapeHtml(c.section)})</span>
                  <span class="kbd">${escapeHtml(c.code)}</span>
                </button>`).join('')}
            </div>
          </div>
        </div>
      </div>`;
    setTimeout(() => document.getElementById('cmdSearchInput')?.focus(), 20);
  }

  function closeCommandPalette() {
    const root = document.getElementById('cmdPaletteRoot');
    if (root) root.innerHTML = '';
  }

  // --------------------------------------------------------------------------
  // Inline Grade Editing
  // --------------------------------------------------------------------------
  function startInlineGradeEdit(cell) {
    if (cell.querySelector('input')) return;
    const code = cell.dataset.code;
    const field = cell.dataset.field;
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    const currentText = cell.textContent.trim();
    const initialVal = currentText === '—' ? '' : currentText;

    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.max = '20';
    input.step = '0.5';
    input.className = 'grade-input';
    input.value = initialVal;
    cell.textContent = '';
    cell.appendChild(input);
    input.focus();
    input.select();

    let committed = false;
    const commit = (moveDir = null) => {
      if (committed) return;
      committed = true;
      const val = numOrNull(input.value);
      Store.setGradeCell(state.courseId, code, field, val);
      updateSyncBadge();
      renderCanvas(false);

      if (moveDir) {
        const nextRow = moveDir === 'down' ? row + 1 : moveDir === 'up' ? row - 1 : row;
        const nextCol = moveDir === 'right' ? col + 1 : moveDir === 'left' ? col - 1 : col;
        const target = document.querySelector(`.grade-cell[data-row="${nextRow}"][data-col="${nextCol}"]`);
        if (target) startInlineGradeEdit(target);
      }
    };

    input.addEventListener('blur', () => commit(null));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); commit('down'); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); commit('up'); }
      else if (e.key === 'Tab') { e.preventDefault(); commit('right'); }
      else if (e.key === 'Escape') { committed = true; renderCanvas(false); }
    });
  }

  // --------------------------------------------------------------------------
  // Event Delegation
  // --------------------------------------------------------------------------
  document.addEventListener('click', async (e) => {
    const t = e.target;

    if (t.closest('[data-close-modal]')) { closeModal(); return; }
    if (t.closest('[data-close-cmd]')) { closeCommandPalette(); return; }

    const uniBtn = t.closest('.uni-btn');
    if (uniBtn) {
      state.university = uniBtn.dataset.uni;
      renderCanvas(true);
      return;
    }

    const navView = t.closest('.nav-item[data-view]');
    if (navView) {
      state.view = navView.dataset.view;
      document.getElementById('sidebar')?.classList.remove('open');
      document.getElementById('sidebarBackdrop')?.classList.remove('open');
      renderCanvas(true);
      return;
    }

    const courseBtn = t.closest('.nav-item[data-course-id]');
    if (courseBtn) {
      state.courseId = courseBtn.dataset.courseId;
      document.getElementById('sidebar')?.classList.remove('open');
      document.getElementById('sidebarBackdrop')?.classList.remove('open');
      renderCanvas(true);
      return;
    }

    const secHeader = t.closest('[data-toggle-section]');
    if (secHeader) {
      const secId = `sec-${secHeader.dataset.toggleSection}`;
      document.getElementById(secId)?.classList.toggle('collapsed');
      return;
    }

    const attSub = t.closest('[data-att-subtab]');
    if (attSub) {
      state.attSubtab = attSub.dataset.attSubtab;
      renderCanvas(true);
      return;
    }

    const rankSub = t.closest('[data-rank-subtab]');
    if (rankSub) {
      state.rankSubtab = rankSub.dataset.rankSubtab;
      renderCanvas(true);
      return;
    }

    const attCell = t.closest('.att-cell');
    if (attCell) {
      const cycle = ['', 'P', 'T', 'F', 'J'];
      const cur = attCell.textContent.trim() === '·' ? '' : attCell.textContent.trim();
      const next = cycle[(cycle.indexOf(cur) + 1) % cycle.length];
      Store.setAttendanceCell(state.courseId, attCell.dataset.code, attCell.dataset.session, next);
      updateSyncBadge();
      renderCanvas(false);
      return;
    }

    const gradeCell = t.closest('.grade-cell');
    if (gradeCell) {
      startInlineGradeEdit(gradeCell);
      return;
    }

    if (t.closest('#markAllPresentBtn')) {
      Store.markSessionAllPresent(state.courseId, state.activeSessionKey);
      updateSyncBadge();
      renderCanvas(false);
      toast(`Sesión ${state.activeSessionKey} marcada como Presente (P).`);
      return;
    }

    if (t.closest('#toggleDropLowestBtn')) {
      const c = ensureActiveCourse();
      if (c) {
        const nextVal = c.dropLowestPc === 'SI' ? 'NO' : 'SI';
        Store.updateCourse(c.id, { dropLowestPc: nextVal });
        renderCanvas(false);
        toast(`Eliminar práctica más baja: ${nextVal}`);
      }
      return;
    }

    if (t.closest('#saveCourseRulesBtn')) {
      const c = ensureActiveCourse();
      if (c) {
        const weeklySessions = Number(document.getElementById('ruleWeeklySessions')?.value || 1);
        const tardanzasPorFalta = Math.max(1, Number(document.getElementById('ruleTardanzas')?.value || 3));
        const maxInasistencia = Math.max(0.1, Math.min(0.5, Number(document.getElementById('ruleMaxInasist')?.value || 30) / 100));
        const dropLowestPc = document.getElementById('ruleDropLowest')?.value === 'NO' ? 'NO' : 'SI';
        Store.updateCourse(c.id, { weeklySessions, tardanzasPorFalta, maxInasistencia, dropLowestPc });
        toast('Reglas del aula actualizadas.');
        renderCanvas(false);
      }
      return;
    }

    if (t.closest('#newCourseBtn') || t.closest('#emptyNewCourseBtn')) { openNewCourseModal(); return; }
    if (t.closest('#openImportStudentsBtn')) { openImportStudentsModal(); return; }
    if (t.closest('#openAddLatexBtn')) { openAddLatexModal(); return; }
    if (t.closest('#cmdPaletteBtn')) { openCommandPalette(); return; }

    const delMat = t.closest('[data-delete-mat]');
    if (delMat) {
      Store.deleteMaterial(state.courseId, delMat.dataset.deleteMat);
      renderCanvas(false);
      toast('Fórmula eliminada.');
      return;
    }

    if (t.closest('#confirmPasteImportBtn')) {
      const txt = document.getElementById('pasteRosterInput')?.value || '';
      const list = Store.parsePastedRoster(txt, state.university);
      if (!list.length) { toast('Pega al menos un alumno válido.'); return; }
      const added = Store.importStudents(state.courseId, list);
      closeModal();
      renderCanvas(false);
      toast(`Se importaron ${added} alumno(s).`);
      return;
    }

    if (t.closest('#exportUnfvBtn')) {
      const btn = document.getElementById('exportUnfvBtn');
      try {
        btn.disabled = true;
        const file = await global.MitagiExcel.exportOfficialUnfv(state.courseId);
        toast(`Exportado: ${file}`);
      } catch (err) {
        toast(`Error al exportar: ${err.message}`);
      } finally {
        btn.disabled = false;
      }
      return;
    }

    if (t.closest('#roleSwitchBtn')) {
      state.role = state.role === 'docente' ? 'estudiante' : 'docente';
      const btn = document.getElementById('roleSwitchBtn');
      const nameEl = document.getElementById('profileName');
      const roleEl = document.getElementById('profileRole');
      const avEl = document.getElementById('profileAvatar');
      if (state.role === 'estudiante') {
        state.view = 'student';
        btn.textContent = 'Volver a Vista Docente';
        nameEl.textContent = 'Vista Estudiante';
        roleEl.textContent = 'Modo Previsualización';
        avEl.textContent = 'ES';
      } else {
        state.view = 'overview';
        btn.textContent = 'Cambiar a Vista Estudiante';
        nameEl.textContent = 'Mg. Miguel Ángel Tarazona';
        roleEl.textContent = 'Docente Principal';
        avEl.textContent = 'MT';
      }
      renderCanvas(true);
      return;
    }

    if (t.closest('#mobileMenuBtn')) {
      document.getElementById('sidebar')?.classList.toggle('open');
      document.getElementById('sidebarBackdrop')?.classList.toggle('open');
      return;
    }

    if (t.id === 'sidebarBackdrop') {
      document.getElementById('sidebar')?.classList.remove('open');
      document.getElementById('sidebarBackdrop')?.classList.remove('open');
      return;
    }

    const cmdView = t.closest('[data-cmd-view]');
    if (cmdView) {
      state.view = cmdView.dataset.cmdView;
      closeCommandPalette();
      renderCanvas(true);
      return;
    }

    const cmdCourse = t.closest('[data-cmd-course]');
    if (cmdCourse) {
      state.courseId = cmdCourse.dataset.cmdCourse;
      closeCommandPalette();
      renderCanvas(true);
      return;
    }

    if (t.closest('#installAppBtn') && deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      document.getElementById('installAppBtn').style.display = 'none';
    }
  });

  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.id === 'semesterSelect') {
      state.semester = t.value;
      renderCanvas(true);
    } else if (t.id === 'activeSessionSelect') {
      state.activeSessionKey = t.value;
      renderCanvas(false);
    } else if (t.id === 'attSummaryFilter') {
      state.attFilter = t.value;
      renderCanvas(false);
    } else if (t.id === 'studentPortalSelect') {
      state.studentCode = t.value;
      renderCanvas(false);
    } else if (t.id === 'xlsxRosterInput') {
      const file = t.files?.[0];
      if (!file) return;
      try {
        const buf = await file.arrayBuffer();
        const list = Store.parseXlsxRoster(buf, state.university);
        const added = Store.importStudents(state.courseId, list);
        closeModal();
        renderCanvas(false);
        toast(`Excel importado: ${added} alumno(s) nuevos.`);
      } catch (err) {
        toast(`Error al leer Excel: ${err.message}`);
      }
    }
  });

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'newCourseForm') {
      e.preventDefault();
      const fd = new FormData(e.target);
      const created = Store.createCourse({
        university: fd.get('university'),
        code: fd.get('code'),
        name: fd.get('name'),
        section: fd.get('section'),
        weeklySessions: Number(fd.get('weeklySessions')),
        schedule: fd.get('schedule'),
        room: fd.get('room'),
        semester: state.semester
      });
      state.university = created.university;
      state.courseId = created.id;
      closeModal();
      renderCanvas(true);
      toast(`Aula ${created.code} creada.`);
    } else if (e.target.id === 'addLatexForm') {
      e.preventDefault();
      const fd = new FormData(e.target);
      Store.addMaterial(state.courseId, {
        title: fd.get('title'),
        latex: fd.get('latex'),
        notes: fd.get('notes')
      });
      closeModal();
      renderCanvas(false);
      toast('Fórmula agregada.');
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCommandPalette();
      return;
    }
    if (e.key === 'Escape') {
      closeModal();
      closeCommandPalette();
      return;
    }
    const activeAtt = document.activeElement?.closest?.('.att-cell');
    if (activeAtt) {
      const k = e.key.toUpperCase();
      if (['P', 'T', 'F', 'J'].includes(k)) {
        e.preventDefault();
        Store.setAttendanceCell(state.courseId, activeAtt.dataset.code, activeAtt.dataset.session, k);
        updateSyncBadge();
        renderCanvas(false);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        Store.setAttendanceCell(state.courseId, activeAtt.dataset.code, activeAtt.dataset.session, '');
        updateSyncBadge();
        renderCanvas(false);
      }
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'cmdSearchInput') {
      const q = e.target.value.toLowerCase().trim();
      document.querySelectorAll('#cmdResults .cmd-item').forEach((item) => {
        item.style.display = item.textContent.toLowerCase().includes(q) ? 'flex' : 'none';
      });
    }
  });

  // PWA Install & Service Worker
  global.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById('installAppBtn');
    if (btn) btn.style.display = 'inline-flex';
  });

  global.addEventListener('online', () => {
    const flushed = Store.flushOfflineQueue();
    updateSyncBadge();
    if (flushed > 0) toast(`Conexión restablecida. ${flushed} cambio(s) sincronizados.`);
  });

  global.addEventListener('offline', () => {
    updateSyncBadge();
    toast('Modo sin conexión activo. Los cambios se guardan localmente.');
  });

  if ('serviceWorker' in navigator) {
    global.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    updateSyncBadge();
    renderCanvas(false);
  });
})(window);

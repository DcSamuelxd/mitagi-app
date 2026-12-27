// ============================================================================
// MITAGI — Gestor de Semestres por Año (AAAA-I, AAAA-II y AAAA-N Verano)
// Migración automática sin pérdida de datos + apertura, cierre y reapertura.
// ============================================================================

function normalizeSemesterCode(raw) {
  const s = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!s) return '2026-II';
  const m = s.match(/^(\d{4})[-_\/]?(I{1,2}|1|2|0|N|V|VERANO)$/);
  if (!m) return s;
  const year = m[1];
  const t = m[2];
  if (t === '1' || t === 'I') return `${year}-I`;
  if (t === '2' || t === 'II') return `${year}-II`;
  return `${year}-N`;
}

function parseSemesterMeta(id) {
  const norm = normalizeSemesterCode(id);
  const m = norm.match(/^(\d{4})-(I|II|N)$/);
  if (!m) {
    const y = Number((norm.match(/^(\d{4})/) || [])[1]) || new Date().getFullYear();
    return { id: norm, year: y, term: norm.replace(/^\d{4}-?/, '') || 'I' };
  }
  return { id: `${m[1]}-${m[2]}`, year: Number(m[1]), term: m[2] };
}

function semesterSortOrder(term) {
  if (term === 'N') return 0; // Verano al inicio del año
  if (term === 'I') return 1;
  if (term === 'II') return 2;
  return 3;
}

function getSemesterTermLabel(term) {
  if (term === 'N') return 'Verano (N)';
  if (term === 'I') return 'Ciclo I';
  if (term === 'II') return 'Ciclo II';
  return term;
}

function ensureMitagiSemesters() {
  if (!db) return [];
  if (!Array.isArray(db.semesters)) db.semesters = [];

  const byId = new Map();
  db.semesters.forEach(s => {
    if (!s || !s.id) return;
    const meta = parseSemesterMeta(s.id);
    byId.set(meta.id, {
      id: meta.id,
      year: meta.year,
      term: meta.term,
      status: s.status === 'closed' ? 'closed' : 'open',
      openedAt: s.openedAt || new Date().toISOString().slice(0, 10),
      closedAt: s.closedAt || null
    });
  });

  // Garantizar semestres regulares del año actual (2026) si aún está vacío
  const currentYear = new Date().getFullYear();
  if (!byId.size) {
    byId.set(`${currentYear}-I`, {
      id: `${currentYear}-I`,
      year: currentYear,
      term: 'I',
      status: 'closed',
      openedAt: `${currentYear}-03-01`,
      closedAt: `${currentYear}-07-31`
    });
    byId.set(`${currentYear}-II`, {
      id: `${currentYear}-II`,
      year: currentYear,
      term: 'II',
      status: 'open',
      openedAt: `${currentYear}-08-15`,
      closedAt: null
    });
  }

  // Migración automática de cursos existentes sin perder datos
  let mutatedCourses = false;
  (db.courses || []).forEach(c => {
    const normalized = normalizeSemesterCode(c.semestre || `${currentYear}-II`);
    if (c.semestre !== normalized) {
      c.semestre = normalized;
      mutatedCourses = true;
    }
    if (!byId.has(normalized)) {
      const meta = parseSemesterMeta(normalized);
      byId.set(meta.id, {
        id: meta.id,
        year: meta.year,
        term: meta.term,
        status: 'open',
        openedAt: new Date().toISOString().slice(0, 10),
        closedAt: null
      });
    }
  });

  db.semesters = Array.from(byId.values()).sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    return semesterSortOrder(a.term) - semesterSortOrder(b.term);
  });

  if (typeof uiState !== 'undefined') {
    const years = Array.from(new Set(db.semesters.map(s => s.year))).sort((a, b) => b - a);
    if (!uiState.selectedYear || !years.includes(Number(uiState.selectedYear))) {
      const openSem = db.semesters.find(s => s.status === 'open');
      uiState.selectedYear = openSem ? openSem.year : (years[0] || currentYear);
    }
    if (!uiState.selectedSemester) {
      uiState.selectedSemester = 'ALL';
    }
  }

  if (mutatedCourses && typeof saveDb === 'function') {
    try { saveDb(); } catch (_) {}
  }
  return db.semesters;
}

function getSemesterRecord(semId) {
  const list = ensureMitagiSemesters();
  const norm = normalizeSemesterCode(semId);
  return list.find(s => s.id === norm) || null;
}

function isSemesterClosed(semId) {
  const rec = getSemesterRecord(semId);
  return Boolean(rec && rec.status === 'closed');
}

function courseMatchesActiveSemester(course) {
  if (typeof uiState === 'undefined') return true;
  if (!uiState.selectedSemester || uiState.selectedSemester === 'ALL') return true;
  const cSem = normalizeSemesterCode(course?.semestre || '');
  return cSem === normalizeSemesterCode(uiState.selectedSemester);
}

function getNextSuggestedSemester() {
  const list = ensureMitagiSemesters();
  const regular = list.filter(s => s.term === 'I' || s.term === 'II');
  if (!regular.length) return { year: new Date().getFullYear(), term: 'I', id: `${new Date().getFullYear()}-I` };
  // Tomar el más reciente cronológicamente
  const latest = regular.slice().sort((a, b) => (a.year - b.year) || (semesterSortOrder(a.term) - semesterSortOrder(b.term))).pop();
  if (latest.term === 'I') return { year: latest.year, term: 'II', id: `${latest.year}-II` };
  return { year: latest.year + 1, term: 'I', id: `${latest.year + 1}-I` };
}

function setActiveSemesterYear(year) {
  uiState.selectedYear = Number(year) || new Date().getFullYear();
  uiState.selectedSemester = 'ALL';
  renderMitagiSemesterBar();
  if (typeof renderHubTab === 'function') renderHubTab();
  if (typeof renderClassroomTab === 'function') renderClassroomTab();
}

function setActiveSemesterFilter(semId) {
  uiState.selectedSemester = semId || 'ALL';
  renderMitagiSemesterBar();
  if (typeof renderHubTab === 'function') renderHubTab();
  if (typeof renderClassroomTab === 'function') renderClassroomTab();
}

function renderSemesterBarInto(el) {
  if (!el) return;
  const list = ensureMitagiSemesters();
  const years = Array.from(new Set(list.map(s => s.year))).sort((a, b) => b - a);
  const selYear = Number(uiState.selectedYear) || years[0] || new Date().getFullYear();
  const yearSems = list.filter(s => s.year === selYear);
  const selSem = uiState.selectedSemester || 'ALL';
  const activeRec = selSem !== 'ALL' ? yearSems.find(s => s.id === selSem) : null;
  const staff = typeof isStaffRole === 'function' && isStaffRole();

  el.innerHTML = `
    <div class="mitagi-card p-3 sm:p-3.5 space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <div class="flex flex-wrap items-center gap-2">
          <label class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <span>Año</span>
            <select onchange="setActiveSemesterYear(this.value)" aria-label="Seleccionar año académico"
              class="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-mono-tech font-bold">
              ${years.map(y => `<option value="${y}" ${y === selYear ? 'selected' : ''}>${y}</option>`).join('')}
            </select>
          </label>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" onclick="setActiveSemesterFilter('ALL')"
              class="px-3 py-1 rounded-full text-xs font-semibold border transition ${selSem === 'ALL' ? 'bg-[#18161a] text-white border-[#18161a]' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'}">
              Todos (${selYear})
            </button>
            ${yearSems.map(s => {
              const isSel = selSem === s.id;
              const isClosed = s.status === 'closed';
              const tag = s.term === 'N' ? `${s.id} · Verano` : s.id;
              const badge = isClosed ? '🔒' : '●';
              return `<button type="button" onclick="setActiveSemesterFilter('${esc(s.id)}')"
                class="px-3 py-1 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 transition ${isSel ? 'bg-[#b91c3c] text-white border-[#b91c3c]' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'}">
                <span class="${isClosed ? 'opacity-70' : (isSel ? 'text-emerald-200' : 'text-emerald-600')} text-[10px]">${badge}</span>
                <span>${esc(tag)}</span>
              </button>`;
            }).join('')}
          </div>
        </div>
        ${staff ? `<button type="button" onclick="openSemesterManagerModal()" class="px-3.5 py-1.5 rounded-full bg-[#18161a] hover:bg-[#b91c3c] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition">
          <i class="fa-solid fa-calendar-plus"></i><span>Gestionar Semestres</span>
        </button>` : ''}
      </div>
      ${activeRec && activeRec.status === 'closed' ? `
        <div class="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
          <span><strong>${esc(activeRec.id)}</strong> está <strong>cerrado</strong> (histórico protegido en modo consulta).</span>
          ${staff ? `<button type="button" onclick="toggleSemesterStatus('${esc(activeRec.id)}', 'open')" class="underline font-bold">Reabrir semestre</button>` : ''}
        </div>` : ''}
    </div>`;
}

function renderMitagiSemesterBar() {
  renderSemesterBarInto(document.getElementById('hubSemesterBar'));
  renderSemesterBarInto(document.getElementById('classroomSemesterBar'));
}

function populateCourseSemesterSelect(currentVal = '') {
  const sel = document.getElementById('ncSemestre');
  if (!sel) return;
  const list = ensureMitagiSemesters();
  const target = normalizeSemesterCode(currentVal || (list.find(s => s.status === 'open')?.id) || '2026-II');
  const years = Array.from(new Set(list.map(s => s.year))).sort((a, b) => b - a);

  sel.innerHTML = years.map(y => {
    const items = list.filter(s => s.year === y && (s.status === 'open' || s.id === target));
    if (!items.length) return '';
    return `<optgroup label="Año ${y}">${items.map(s => {
      const label = s.term === 'N' ? `${s.id} — Verano / Recuperación` : `${s.id} — ${getSemesterTermLabel(s.term)}`;
      const closedTag = s.status === 'closed' ? ' (Cerrado)' : '';
      return `<option value="${esc(s.id)}" ${s.id === target ? 'selected' : ''}>${esc(label + closedTag)}</option>`;
    }).join('')}</optgroup>`;
  }).join('');

  if (!sel.value && list[0]) sel.value = list[0].id;
}

function openSemesterManagerModal() {
  ensureMitagiSemesters();
  const next = getNextSuggestedSemester();
  const yInp = document.getElementById('semMgrYearInput');
  if (yInp) yInp.value = String(uiState.selectedYear || new Date().getFullYear());
  const nextBtn = document.getElementById('semMgrNextBtn');
  if (nextBtn) nextBtn.textContent = `+ Abrir siguiente (${next.id})`;
  renderSemesterManagerList();
  document.getElementById('semesterManagerModal')?.classList.remove('hidden');
}

function closeSemesterManagerModal() {
  document.getElementById('semesterManagerModal')?.classList.add('hidden');
}

function createMitagiSemester(year, term) {
  const list = ensureMitagiSemesters();
  const y = Number(year) || new Date().getFullYear();
  const normTerm = term === 'N' ? 'N' : (term === 'II' ? 'II' : 'I');
  const id = `${y}-${normTerm}`;
  const existing = list.find(s => s.id === id);
  if (existing) {
    existing.status = 'open';
    existing.closedAt = null;
    if (typeof showMitagiToast === 'function') showMitagiToast(`Semestre ${id} ya existía — ahora está abierto.`);
  } else {
    db.semesters.push({
      id,
      year: y,
      term: normTerm,
      status: 'open',
      openedAt: new Date().toISOString().slice(0, 10),
      closedAt: null
    });
    if (typeof showMitagiToast === 'function') {
      showMitagiToast(normTerm === 'N' ? `Verano ${id} abierto correctamente.` : `Semestre ${id} abierto correctamente.`);
    }
  }
  uiState.selectedYear = y;
  uiState.selectedSemester = id;
  if (typeof saveDb === 'function') saveDb();
  ensureMitagiSemesters();
  renderSemesterManagerList();
  renderMitagiSemesterBar();
  populateCourseSemesterSelect(id);
  if (typeof renderHubTab === 'function') renderHubTab();
  if (typeof renderClassroomTab === 'function') renderClassroomTab();
}

function openNextSuggestedSemester() {
  const next = getNextSuggestedSemester();
  createMitagiSemester(next.year, next.term);
}

function openSummerSemesterFromModal() {
  const y = Number(document.getElementById('semMgrYearInput')?.value) || new Date().getFullYear();
  createMitagiSemester(y, 'N');
}

function openRegularSemesterFromModal(term) {
  const y = Number(document.getElementById('semMgrYearInput')?.value) || new Date().getFullYear();
  createMitagiSemester(y, term);
}

function toggleSemesterStatus(semId, nextStatus) {
  const rec = getSemesterRecord(semId);
  if (!rec) return;
  rec.status = nextStatus === 'closed' ? 'closed' : 'open';
  rec.closedAt = rec.status === 'closed' ? new Date().toISOString().slice(0, 10) : null;
  if (typeof saveDb === 'function') saveDb();
  renderSemesterManagerList();
  renderMitagiSemesterBar();
  populateCourseSemesterSelect();
  if (typeof showMitagiToast === 'function') {
    showMitagiToast(rec.status === 'closed' ? `Semestre ${rec.id} cerrado.` : `Semestre ${rec.id} reabierto.`);
  }
}

function closeAndOpenNextSemester(semId) {
  const rec = getSemesterRecord(semId);
  if (!rec) return;
  rec.status = 'closed';
  rec.closedAt = new Date().toISOString().slice(0, 10);
  const nextYear = rec.term === 'II' ? rec.year + 1 : rec.year;
  const nextTerm = rec.term === 'I' ? 'II' : (rec.term === 'N' ? 'I' : 'I');
  createMitagiSemester(nextYear, nextTerm);
}

function renderSemesterManagerList() {
  const host = document.getElementById('semesterManagerList');
  if (!host) return;
  const list = ensureMitagiSemesters();
  const years = Array.from(new Set(list.map(s => s.year))).sort((a, b) => b - a);
  const nextBtn = document.getElementById('semMgrNextBtn');
  if (nextBtn) {
    const next = getNextSuggestedSemester();
    nextBtn.textContent = `+ Abrir siguiente (${next.id})`;
  }

  host.innerHTML = years.map(y => {
    const items = list.filter(s => s.year === y);
    return `
      <div class="space-y-2">
        <h4 class="font-display font-bold text-sm text-slate-900 border-b border-slate-200 pb-1">Año ${y}</h4>
        <div class="space-y-2">
          ${items.map(s => {
            const count = (db.courses || []).filter(c => normalizeSemesterCode(c.semestre) === s.id).length;
            const isClosed = s.status === 'closed';
            const badge = isClosed
              ? '<span class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-bold">Cerrado 🔒</span>'
              : '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">Activo</span>';
            return `
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div class="flex items-center gap-2">
                    <strong class="font-mono-tech text-sm">${esc(s.id)}</strong>
                    <span class="text-slate-600">${esc(getSemesterTermLabel(s.term))}</span>
                    ${badge}
                  </div>
                  <span class="text-[11px] text-slate-500">${count} aula(s) · Abierto: ${esc(s.openedAt || '—')}${s.closedAt ? ` · Cerrado: ${esc(s.closedAt)}` : ''}</span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  ${isClosed
                    ? `<button type="button" onclick="toggleSemesterStatus('${esc(s.id)}','open')" class="px-3 py-1 rounded-full bg-white border border-slate-300 font-semibold hover:bg-slate-100">Reabrir</button>`
                    : `<button type="button" onclick="closeAndOpenNextSemester('${esc(s.id)}')" class="px-3 py-1 rounded-full bg-[#b91c3c] hover:bg-[#9f1239] text-white font-semibold">Cerrar y abrir siguiente</button>
                       <button type="button" onclick="toggleSemesterStatus('${esc(s.id)}','closed')" class="px-3 py-1 rounded-full bg-white border border-slate-300 font-semibold hover:bg-slate-100">Solo cerrar</button>`}
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>`;
  }).join('') || '<p class="text-xs text-slate-500">Sin semestres registrados.</p>';
}

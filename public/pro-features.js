// ============================================================================
// MITAGI — Módulo Pro Features (#3, #5, #6, #7, #8, #9, #13, #14, #16, #18)
// ============================================================================

// #3 Avatares con iniciales
function mitagiAvatar(name, seed = '') {
  const parts = String(name || 'U').trim().split(/\s+/);
  const ini = ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'U';
  const colors = ['bg-slate-900', 'bg-blue-800', 'bg-orange-700', 'bg-rose-900'];
  let h = 0;
  for (const ch of String(seed || name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `<span class="inline-flex items-center justify-center w-7 h-7 rounded-full ${colors[h % colors.length]} text-white text-[11px] font-bold shrink-0">${esc(ini)}</span>`;
}

// #5 Toast interactivo con "Deshacer"
function showUndoToast(msg, onUndo) {
  let bar = document.getElementById('mitagiUndoToast');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'mitagiUndoToast';
    bar.className = 'fixed bottom-5 right-5 z-[90] bg-[#0a1628] text-white px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-semibold';
    document.body.appendChild(bar);
  }
  bar.innerHTML = `<span>${esc(msg)}</span><button type="button" id="mitagiUndoBtn" class="px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-bold">Deshacer</button>`;
  bar.classList.remove('hidden');
  const t = setTimeout(() => bar.classList.add('hidden'), 5000);
  document.getElementById('mitagiUndoBtn').onclick = () => {
    clearTimeout(t);
    bar.classList.add('hidden');
    if (typeof onUndo === 'function') onUndo();
  };
}

// #6 Densidad de tablas
function toggleTableDensity() {
  const compact = document.body.classList.toggle('table-compact');
  try { localStorage.setItem('mitagi_table_compact', compact ? '1' : '0'); } catch {}
  showMitagiToast(compact ? 'Vista compacta activada.' : 'Vista cómoda activada.');
}
try { if (localStorage.getItem('mitagi_table_compact') === '1') document.body.classList.add('table-compact'); } catch {}

// #18 Cerrar todas las sesiones
async function logoutAllSessions() {
  if (!confirm('¿Cerrar sesión en todos tus dispositivos y navegadores?')) return;
  try { await apiFetch('/api/auth/logout-all', { method: 'POST' }); } catch {}
  saveSession(null);
  uiState.publicView = 'auth';
  renderAppMode();
  showMitagiToast('Todas las sesiones fueron cerradas.');
}

// #8 Siguiente clase + #7 Gráfico SVG + #14 Alertas de riesgo
function getNextClassInfo(courses) {
  const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const now = new Date();
  const todayIdx = now.getDay();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let best = null;
  (courses || []).forEach(c => {
    (c.scheduleSlots || []).forEach(sl => {
      const dIdx = days.indexOf(sl.day);
      if (dIdx < 0) return;
      const [sh, sm] = String(sl.start || '08:00').split(':').map(Number);
      const sMin = (sh || 8) * 60 + (sm || 0);
      let diffDays = (dIdx - todayIdx + 7) % 7;
      if (diffDays === 0 && sMin < nowMin) diffDays = 7;
      const diffMin = diffDays * 1440 + (sMin - nowMin);
      if (!best || diffMin < best.diffMin) best = { course: c, slot: sl, diffMin, diffDays };
    });
  });
  return best;
}

function renderProDashboardInsights() {
  const box = document.getElementById('proDashboardInsights');
  if (!box) return;
  const courses = typeof getFilteredCourses === 'function' ? getFilteredCourses() : (db.courses || []);
  const next = getNextClassInfo(courses);
  const nextHtml = next
    ? `<div class="space-y-1">
        <span class="font-mono-tech text-[10px] font-bold text-emerald-700">SIGUIENTE CLASE</span>
        <p class="font-display font-bold text-base text-slate-900">${esc(next.course.code)} · ${esc(next.course.name)}</p>
        <p class="text-xs text-slate-600">${esc(next.slot.day)} ${esc(next.slot.start)}–${esc(next.slot.end)} · ${esc(next.slot.room)}</p>
        <p class="text-[11px] font-bold text-[#1d4ed8]">${next.diffDays === 0 ? `En ${next.diffMin} min` : `En ${next.diffDays} día(s)`}</p>
      </div>`
    : `<div class="space-y-1"><span class="font-mono-tech text-[10px] font-bold text-slate-500">SIGUIENTE CLASE</span><p class="text-xs text-slate-500">Sin bloques horarios programados.</p></div>`;

  // #7 SVG Aprobados vs Desaprobados
  const bars = courses.slice(0, 5).map(c => {
    const roster = typeof getCourseRosterStudents === 'function' ? getCourseRosterStudents(c.id) : [];
    let ok = 0, fail = 0;
    roster.forEach(s => {
      const sum = typeof computeStudentCourseSummary === 'function' ? computeStudentCourseSummary(c, s.id) : null;
      if (sum && sum.notaFinal !== null) {
        if (sum.notaFinal >= (c.notaMinAprob || 10.5)) ok++; else fail++;
      }
    });
    const tot = Math.max(1, ok + fail);
    return `<div class="space-y-0.5 text-[11px]">
      <div class="flex justify-between"><span class="font-semibold truncate">${esc(c.code)}</span><span class="font-mono-tech">${ok}✓ / ${fail}✕</span></div>
      <div class="w-full h-2 rounded-full bg-slate-200 overflow-hidden flex">
        <div class="bg-emerald-500 h-full" style="width:${(ok / tot) * 100}%"></div>
        <div class="bg-rose-500 h-full" style="width:${(fail / tot) * 100}%"></div>
      </div>
    </div>`;
  }).join('') || '<p class="text-xs text-slate-500">Sin calificaciones aún.</p>';

  // #14 Alertas de riesgo académico
  const alerts = [];
  courses.forEach(c => {
    const roster = typeof getCourseRosterStudents === 'function' ? getCourseRosterStudents(c.id) : [];
    roster.forEach(s => {
      const att = typeof computeStudentAttendanceSummary === 'function' ? computeStudentAttendanceSummary(c, s.id) : null;
      if (att && att.pct !== null && (100 - att.pct) >= 20) {
        alerts.push(`${s.name} (${c.code}): ${100 - att.pct}% inasistencia`);
      }
    });
  });

  box.innerHTML = `
    <div class="mitagi-card p-4">${nextHtml}</div>
    <div class="mitagi-card p-4 space-y-2"><span class="font-mono-tech text-[10px] font-bold text-[#1d4ed8] block">RENDIMIENTO POR CURSO</span>${bars}</div>
    <div class="mitagi-card p-4 space-y-1.5">
      <span class="font-mono-tech text-[10px] font-bold text-rose-700 block">ALERTAS DE RIESGO (${alerts.length})</span>
      <div class="space-y-1 text-[11px] max-h-24 overflow-y-auto">${alerts.slice(0, 5).map(a => `<p class="text-rose-700 font-semibold">⚠ ${esc(a)}</p>`).join('') || '<p class="text-slate-500">Sin alumnos en riesgo.</p>'}</div>
    </div>`;
}

// #13 Simulador de nota mínima para aprobar (Alumno)
function renderStudentGradeSimulator() {
  const box = document.getElementById('studentGradeSimulator');
  if (!box) return;
  box.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="font-display font-bold text-sm text-slate-900">Simulador: ¿Cuánto necesito en el Examen Final?</span>
      <span class="font-mono-tech text-[11px] text-slate-500">Base 40% PP · 30% EP · 30% EF (Mín. 10.5)</span>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
      <div><label class="block font-bold mb-1">Prom. Prácticas (PP)</label><input type="number" id="simPP" min="0" max="20" step="0.5" value="12" oninput="calcSimTarget()" class="w-full rounded-xl border border-slate-300 px-3 py-1.5 font-mono"></div>
      <div><label class="block font-bold mb-1">Examen Parcial (EP)</label><input type="number" id="simEP" min="0" max="20" step="0.5" value="10" oninput="calcSimTarget()" class="w-full rounded-xl border border-slate-300 px-3 py-1.5 font-mono"></div>
      <div id="simResult" class="px-3 py-2 rounded-xl bg-blue-50 text-blue-900 font-bold text-center">—</div>
    </div>`;
  calcSimTarget();
}

function calcSimTarget() {
  const pp = Number(document.getElementById('simPP')?.value || 0);
  const ep = Number(document.getElementById('simEP')?.value || 0);
  const need = (10.5 - (0.4 * pp + 0.3 * ep)) / 0.3;
  const el = document.getElementById('simResult');
  if (!el) return;
  if (need <= 0) el.textContent = 'Ya apruebas (necesitas 00)';
  else if (need > 20) el.textContent = `Necesitas ${need.toFixed(1)} (requiere Sustitutorio)`;
  else el.textContent = `Necesitas ${need.toFixed(1)} en el Final`;
}

// #16 Banco de problemas LaTeX con vista previa KaTeX
function renderLatexBankSection() {
  const box = document.getElementById('latexBankSection');
  if (!box) return;
  if (!Array.isArray(db.latexBank)) db.latexBank = [];
  const staff = typeof isStaffRole === 'function' && isStaffRole();
  box.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <span class="font-mono-tech text-[10px] font-bold text-[#1d4ed8]">BANCO DE PROBLEMAS LATEX</span>
        <h3 class="font-display font-bold text-base text-slate-900">Prácticas &amp; Exámenes con KaTeX</h3>
      </div>
      <button type="button" onclick="printLatexPractice()" class="px-3.5 py-1.5 rounded-full bg-slate-900 text-white font-bold">Imprimir práctica</button>
    </div>
    ${staff ? `<form onsubmit="event.preventDefault(); addLatexProblem();" class="grid grid-cols-1 sm:grid-cols-4 gap-2">
      <input type="text" id="lxTopic" required placeholder="Tema (ej: Integrales)" class="rounded-xl border border-slate-300 px-3 py-1.5">
      <input type="text" id="lxExpr" required placeholder="LaTeX (ej: \\int_0^1 x^2 dx)" oninput="previewLatexProblem(this.value)" class="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-1.5 font-mono">
      <button type="submit" class="px-4 py-1.5 rounded-full bg-[#1d4ed8] text-white font-bold">Guardar</button>
    </form>
    <div id="lxLivePreview" class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 min-h-[36px]"></div>` : ''}
    <div id="lxBankList" class="space-y-1.5 max-h-56 overflow-y-auto">
      ${db.latexBank.map((p, i) => `
        <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <div><span class="font-bold text-slate-700 mr-2">${i + 1}. [${esc(p.topic)}]</span><span class="lx-render" data-tex="${esc(p.expr)}">${esc(p.expr)}</span></div>
          ${staff ? `<button type="button" onclick="removeLatexProblem('${esc(p.id)}')" class="text-rose-600 font-bold">✕</button>` : ''}
        </div>`).join('') || '<p class="text-slate-500">Sin problemas guardados aún.</p>'}
    </div>`;
  if (window.katex) {
    box.querySelectorAll('.lx-render').forEach(el => {
      try { window.katex.render(el.getAttribute('data-tex') || '', el, { throwOnError: false }); } catch {}
    });
  }
}

function previewLatexProblem(val) {
  const el = document.getElementById('lxLivePreview');
  if (!el) return;
  if (window.katex) {
    try { window.katex.render(val || '', el, { throwOnError: false, displayMode: false }); return; } catch {}
  }
  el.textContent = val || '';
}

function addLatexProblem() {
  const topic = document.getElementById('lxTopic')?.value.trim();
  const expr = document.getElementById('lxExpr')?.value.trim();
  if (!topic || !expr) return;
  if (!Array.isArray(db.latexBank)) db.latexBank = [];
  db.latexBank.unshift({ id: makeId('lx'), topic, expr });
  saveAcademyState();
  renderLatexBankSection();
}

function removeLatexProblem(id) {
  db.latexBank = (db.latexBank || []).filter(p => p.id !== id);
  saveAcademyState();
  renderLatexBankSection();
}

function printLatexPractice() {
  window.print();
}

// Hooks limpios sin tocar app.js
(function attachProHooks() {
  const origShell = window.renderAuthenticatedShell;
  window.renderAuthenticatedShell = function () {
    if (typeof origShell === 'function') origShell();
    renderSidebarProfileCard();
    renderProDashboardInsights();
    renderStudentGradeSimulator();
    renderLatexBankSection();
  };

  const origRemoveSlot = window.removeScheduleSlot;
  window.removeScheduleSlot = function (courseId, slotId) {
    const c = db.courses.find(x => x.id === courseId);
    const backup = c?.scheduleSlots?.find(s => s.id === slotId);
    if (typeof origRemoveSlot === 'function') origRemoveSlot(courseId, slotId);
    if (backup && c) {
      showUndoToast('Horario eliminado.', () => {
        c.scheduleSlots.push(backup);
        if (typeof syncCourseHorarioText === 'function') syncCourseHorarioText(c);
        saveAcademyState();
        if (typeof renderScheduleTab === 'function') renderScheduleTab();
      });
    }
  };

  const origVig = window.renderMitagiVignette;
  window.renderMitagiVignette = function (q) {
    if (typeof origVig === 'function') origVig(q);
    const grid = document.getElementById('mitagiVignetteQuickGrid');
    const clean = String(q || '').trim().toLowerCase();
    if (!grid || !clean) return;
    const stuMatches = (db.students || []).filter(s => `${s.code} ${s.name}`.toLowerCase().includes(clean)).slice(0, 4);
    stuMatches.forEach(s => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-left text-xs flex items-center gap-2';
      btn.innerHTML = `${mitagiAvatar(s.name, s.code)}<div><div class="font-bold text-white">${esc(s.name)}</div><div class="text-[10px] text-slate-300">${esc(s.code)} · ${esc(s.uni)}</div></div>`;
      btn.onclick = () => { if (typeof switchWorkspaceTab === 'function') switchWorkspaceTab('grades'); };
      grid.appendChild(btn);
    });
  };
})();


// ==================== PERFIL EN BARRA LATERAL (FOTO, ROL, NOMBRE, BIO) ====================
let pendingAvatarDataUrl = null;

function roleLabelEs(role) {
  if (role === 'admin') return 'ADMINISTRADOR';
  if (role === 'teacher') return 'DOCENTE';
  return 'ESTUDIANTE';
}

function renderSidebarProfileCard() {
  const box = document.getElementById('sidebarProfileCard');
  const s = uiState.session;
  if (!box || !s) return;
  const avatarHtml = s.avatarUrl
    ? `<img src="${esc(s.avatarUrl)}" alt="Foto" class="w-24 h-24 rounded-full object-cover border-2 border-white/40 shadow-md mx-auto">`
    : `<div class="flex justify-center"><span class="inline-flex items-center justify-center w-24 h-24 rounded-full text-2xl font-bold shadow-md" style="background: var(--uni-primary, #c2410c); color: #ffffff !important;">${esc(((s.name || 'U').trim().split(/\s+/).slice(0, 2).map(p => p[0] || '').join('') || 'U').toUpperCase())}</span></div>`;
  box.innerHTML = `
    <div class="text-center space-y-1.5">
      ${avatarHtml}
      <div>
        <span class="inline-block px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-mono-tech font-bold tracking-wider">${esc(roleLabelEs(s.role))}</span>
        <p class="font-display font-bold text-sm leading-snug mt-1">${esc(s.name)}</p>
        ${s.bio ? `<p class="text-[11px] opacity-80 leading-snug mt-1 line-clamp-3">${esc(s.bio)}</p>` : ''}
      </div>
      <div class="flex flex-col items-center gap-1.5 pt-1">
        <button type="button" onclick="openProfileModal()" class="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-bold inline-flex items-center gap-1">
          <i class="fa-solid fa-pen"></i><span>Editar perfil</span>
        </button>
        ${(s.role === 'teacher' || s.role === 'admin') ? `<button type="button" onclick="openTeacherProfileEditor()" class="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold inline-flex items-center gap-1"><i class="fa-solid fa-id-card"></i><span>Sobre el Docente</span></button>` : ''}
      </div>
    </div>`;
}

function renderProfileAvatarPreview(url) {
  const prev = document.getElementById('profAvatarPreview');
  if (!prev) return;
  const s = uiState.session || {};
  prev.innerHTML = url
    ? `<img src="${esc(url)}" alt="Preview" class="w-full h-full object-cover">`
    : mitagiAvatar(s.name || 'U', s.email || '').replace('w-7 h-7', 'w-16 h-16 text-xl');
}

function openProfileModal() {
  const s = uiState.session;
  if (!s) return;
  pendingAvatarDataUrl = s.avatarUrl || '';
  renderProfileAvatarPreview(pendingAvatarDataUrl);
  const bioEl = document.getElementById('profBioInput');
  if (bioEl) bioEl.value = s.bio || '';
  document.getElementById('profOpenLandingEditorBtn')?.classList.toggle('hidden', !(s.role === 'teacher' || s.role === 'admin'));
  document.getElementById('profileModal')?.classList.remove('hidden');
}

function closeProfileModal() {
  document.getElementById('profileModal')?.classList.add('hidden');
}

function clearProfileAvatar() {
  pendingAvatarDataUrl = '';
  renderProfileAvatarPreview('');
}

function handleProfileAvatarFile(ev) {
  const file = ev.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const min = Math.min(img.width, img.height);
      const sx = (img.width - min) / 2;
      const sy = (img.height - min) / 2;
      ctx.drawImage(img, sx, sy, min, min, 0, 0, size, size);
      pendingAvatarDataUrl = canvas.toDataURL('image/jpeg', 0.8);
      renderProfileAvatarPreview(pendingAvatarDataUrl);
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

async function saveProfileChanges() {
  const bio = document.getElementById('profBioInput')?.value.trim() || '';
  try {
    const res = await apiFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ bio, avatar_url: pendingAvatarDataUrl ?? '' })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.user) {
      showMitagiToast(data.error || 'No se pudo guardar el perfil.');
      return;
    }
    const updated = { ...uiState.session, avatarUrl: data.user.avatar_url || '', bio: data.user.bio || '' };
    saveSession(updated);
    renderSidebarProfileCard();
    closeProfileModal();
    showMitagiToast('Perfil actualizado.');
  } catch {
    showMitagiToast('Error de conexión al guardar perfil.');
  }
}


// ==================== MODO OSCURO AUTOMÁTICO POR HORA (19:00 - 06:00) ====================
function applyAutoTimeTheme() {
  try {
    if (localStorage.getItem('mitagi_theme_manual') === '1') return;
    const hr = new Date().getHours();
    const shouldDark = hr >= 19 || hr < 6;
    document.body.classList.toggle('theme-dark', shouldDark);
    const btn = document.getElementById('themeToggleBtn');
    if (btn) btn.innerHTML = shouldDark ? '<i class="fa-solid fa-sun"></i> Claro' : '<i class="fa-solid fa-moon"></i> Oscuro';
  } catch {}
}

(function hookAutoTheme() {
  const origToggle = window.toggleMitagiTheme;
  window.toggleMitagiTheme = function () {
    try { localStorage.setItem('mitagi_theme_manual', '1'); } catch {}
    if (typeof origToggle === 'function') origToggle();
  };
  applyAutoTimeTheme();
  setInterval(applyAutoTimeTheme, 5 * 60 * 1000);
})();


// ==================== EXPORTAR HORARIO A .ICS (GOOGLE / APPLE CALENDAR) ====================
function exportScheduleIcs() {
  const courses = typeof getFilteredCourses === 'function' ? getFilteredCourses() : (db.courses || []);
  const byDay = { Lunes: 'MO', Martes: 'TU', Miércoles: 'WE', Jueves: 'TH', Viernes: 'FR', Sábado: 'SA' };
  const dayOffset = { Lunes: 1, Martes: 2, Miércoles: 3, Jueves: 4, Viernes: 5, Sábado: 6 };
  const events = [];
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));

  courses.forEach(c => {
    (c.scheduleSlots || []).forEach(sl => {
      const codeDay = byDay[sl.day];
      if (!codeDay) return;
      const d = new Date(monday);
      d.setDate(monday.getDate() + (dayOffset[sl.day] - 1));
      const ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
      const st = String(sl.start || '08:00').replace(':', '') + '00';
      const en = String(sl.end || '10:00').replace(':', '') + '00';
      events.push([
        'BEGIN:VEVENT',
        `UID:${sl.id || makeId('ev')}@mitagi`,
        `DTSTART:${ymd}T${st}`,
        `DTEND:${ymd}T${en}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${codeDay};COUNT=16`,
        `SUMMARY:${c.code} - ${c.name} (${sl.kind || 'Teoría'})`,
        `LOCATION:${sl.room || c.aulaModalidad || 'MITAGI'}`,
        'END:VEVENT'
      ].join('\r\n'));
    });
  });

  if (!events.length) { showMitagiToast('No hay bloques horarios para exportar.'); return; }
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MITAGI//Horarios//ES', ...events, 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'horario_mitagi.ics';
  a.click();
  showMitagiToast('Horario .ics descargado.');
}

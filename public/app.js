// ============================================================================
// MITAGI v3.0 — Controlador Principal (Auth Google/Outlook, 3 Roles, Hub,
// Horarios, Notas 40/30/30 + Sustitutorio, Asistencia Excel y Animaciones)
// ============================================================================
function safeIcons() {
  if (window.lucide?.createIcons) {
    try { window.lucide.createIcons(); } catch {}
  }
}

let db = loadAcademyState();

const SESSION_KEY = 'mitagi_uni_session_v3';
const uiState = {
  session: loadSession(),
  uniFilter: 'TODAS',
  teacherUniTab: 'UNFV',
  tab: 'hub',
  classroomCourseId: db.courses[0]?.id || '',
  classroomWeekIdx: 0,
  gradeCourseId: db.courses[0]?.id || '',
  attCourseId: db.courses[0]?.id || '',
  attWeekIdx: 0,
  oauthProvider: 'google',
  lastSustStudentId: null
};

function loadAcademyState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.courses)) {
        const seed = getInitialSeedData();
        if (!parsed.grades) parsed.grades = {};
        if (!parsed.attendance) parsed.attendance = {};
        if (!parsed.students) parsed.students = [];
        if (!parsed.notices) parsed.notices = [];
        if (!parsed.authLogs) parsed.authLogs = [];
        if (!parsed.reportConfig) parsed.reportConfig = seed.reportConfig;
        if (!Array.isArray(parsed.generalLibrary)) parsed.generalLibrary = seed.generalLibrary;
        if (!parsed.uniLibrary) parsed.uniLibrary = seed.uniLibrary;
        if (!Array.isArray(parsed.teacherBoxLatex)) parsed.teacherBoxLatex = seed.teacherBoxLatex;
        parsed.courses = parsed.courses.map(c => normalizeCourseMetadata(c));
        return parsed;
      }
    }
  } catch {}
  const fresh = getInitialSeedData();
  fresh.courses = fresh.courses.map(c => normalizeCourseMetadata(c));
  return fresh;
}

function saveAcademyState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); }
  catch { showMitagiToast('Archivo muy grande para caché local; usa enlace Drive.'); }
  if (typeof pushServerState === 'function') pushServerState();
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

function saveSession(sess) {
  uiState.session = sess;
  try {
    if (sess) localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    else localStorage.removeItem(SESSION_KEY);
  } catch {}
}

function isStaffRole() {
  return uiState.session?.role === 'teacher' || uiState.session?.role === 'admin';
}

function showMitagiToast(msg) {
  const el = document.getElementById('mitagiToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showMitagiToast._t);
  showMitagiToast._t = setTimeout(() => el.classList.add('hidden'), 2800);
}

function triggerCardReveal(elOrId) {
  const el = typeof elOrId === 'string' ? document.getElementById(elOrId) : elOrId;
  if (!el) return;
  el.classList.remove('card-reveal-enter');
  void el.offsetWidth;
  el.classList.add('card-reveal-enter');
}

// ==================== PALETA INTERACTIVA POR MOMENTO DEL DÍA ====================
function getHourDayPhase() {
  const h = new Date().getHours();
  if (h >= 5 && h < 9) return 'amanecer';
  if (h >= 9 && h < 17) return 'dia';
  if (h >= 17 && h < 20) return 'atardecer';
  return 'noche';
}

function getSavedMitagiTheme() {
  try {
    const t = localStorage.getItem('mitagi_theme') || localStorage.getItem('mitagi_intranet_theme');
    return t === 'dark' ? 'dark' : 'light';
  } catch (_) {
    return 'light';
  }
}

function applyMitagiTheme() {
  const isDark = getSavedMitagiTheme() === 'dark';
  document.body.removeAttribute('data-day-phase');
  document.body.classList.toggle('theme-dark', isDark);

  const iconCls = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon text-stone-500';
  const labelTxt = isDark ? 'Claro' : 'Oscuro';

  document.querySelectorAll('.mitagi-theme-icon').forEach(el => {
    el.className = `mitagi-theme-icon ${iconCls}`;
  });
  document.querySelectorAll('.mitagi-theme-label').forEach(el => {
    el.textContent = labelTxt;
  });

  const icon = document.getElementById('intranetThemeIcon');
  const label = document.getElementById('intranetThemeLabel');
  if (icon) icon.className = `mitagi-theme-icon ${iconCls}`;
  if (label) label.textContent = labelTxt;
}

function toggleMitagiLightDark() {
  const next = document.body.classList.contains('theme-dark') ? 'light' : 'dark';
  try {
    localStorage.setItem('mitagi_theme', next);
    localStorage.setItem('mitagi_intranet_theme', next);
  } catch (_) {}
  applyMitagiTheme();
  closeDayPalettePopover();
}

function setDayPhase(phase) {
  const next = phase === 'noche' || phase === 'dark' ? 'dark' : 'light';
  try {
    localStorage.setItem('mitagi_theme', next);
    localStorage.setItem('mitagi_intranet_theme', next);
  } catch (_) {}
  applyMitagiTheme();
  closeDayPalettePopover();
  showMitagiToast(next === 'dark' ? 'Modo oscuro activado' : 'Modo claro activado');
}

function toggleDayPalettePopover(e) {
  if (e) e.stopPropagation();
  toggleMitagiLightDark();
}

function closeDayPalettePopover() {
  document.getElementById('dayPalettePopover')?.classList.add('hidden');
}

function cycleMitagiTheme() {
  toggleMitagiLightDark();
}

document.addEventListener('click', (e) => {
  const pop = document.getElementById('dayPalettePopover');
  if (pop && !pop.classList.contains('hidden') && !pop.contains(e.target) && !e.target.closest('[onclick*="toggleDayPalettePopover"]')) {
    closeDayPalettePopover();
  }
});

function syncMitagiFocusBtns() {
  const collapsed = document.body.classList.contains('sidebar-collapsed');
  document.querySelectorAll('.toggle-focus-btn').forEach(btn => {
    btn.innerHTML = collapsed
      ? '<i class="fa-solid fa-compress text-sky-300"></i><span>Mostrar menú</span>'
      : '<i class="fa-solid fa-expand text-sky-300"></i><span>Ancho completo</span>';
  });
}

function toggleMitagiSidebarFocus() {
  document.body.classList.toggle('sidebar-collapsed');
  try { localStorage.setItem('dc_mitagi_sidebar_collapsed', document.body.classList.contains('sidebar-collapsed') ? '1' : '0'); } catch {}
  syncMitagiFocusBtns();
}

// ==================== AUTENTICACIÓN (GOOGLE / OUTLOOK / LOCAL) ====================
function renderAuthScreen() {
  const row = document.getElementById('authUniLogosRow');
  if (row) {
    row.innerHTML = ['UNMSM', 'UNFV', 'UCV'].map(code => {
      const u = UNIVERSITIES[code];
      return `
        <div class="p-3 rounded-2xl bg-white/[0.06] border border-white/10 flex flex-col items-center text-center gap-2">
          ${getUniLogoSvg(code, 42)}
          <div>
            <span class="font-display text-xs font-bold text-white block">${u.code}</span>
            <span class="text-xs text-slate-300 block truncate max-w-[100px]">${u.shortName}</span>
          </div>
        </div>`;
    }).join('');
  }
}

function togglePasswordVisibility(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  const icon = btn?.querySelector('i');
  if (icon) {
    icon.classList.toggle('fa-eye', !show);
    icon.classList.toggle('fa-eye-slash', show);
  }
}

function mapBackendRole(role) {
  if (role === 'docente') return 'teacher';
  if (role === 'admin') return 'admin';
  return 'student';
}

function apiFetch(url, opts = {}) {
  const headers = { 'X-Requested-With': 'mitagi', ...(opts.headers || {}) };
  if (opts.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  return fetch(url, { ...opts, headers, credentials: 'include' });
}

function sessionFromUser(u) {
  const role = mapBackendRole(u.role);
  const code = String(u.student_code || u.username || '').trim().toLowerCase();
  const stu = role === 'student'
    ? (db.students || []).find(s =>
        (code && String(s.code || '').trim().toLowerCase() === code) ||
        (s.email || '').toLowerCase() === String(u.email || u.username).toLowerCase()
      )
    : null;
  return {
    id: u.id,
    username: u.username || '',
    studentCode: u.student_code || stu?.code || (role === 'student' ? u.username : ''),
    name: u.full_name,
    email: u.email || u.username,
    role,
    studentId: stu?.id || null,
    uni: u.university || stu?.uni || 'TODAS',
    faculty: u.faculty || '',
    school: u.school || '',
    cycle: u.cycle || '',
    provider: 'local',
    avatarUrl: u.avatar_url || '',
    bio: u.bio || '',
    mustChangePassword: !!u.must_change_password
  };
}

function getCurrentStudentRecord() {
  const sess = uiState.session || {};
  const list = Array.isArray(db.students) ? db.students : [];
  const code = String(sess.studentCode || sess.username || '').trim().toLowerCase();
  return list.find(s =>
    (sess.studentId && String(s.id) === String(sess.studentId)) ||
    (code && String(s.code || '').trim().toLowerCase() === code)
  ) || null;
}

function showLoginError(msg) {
  const err = document.getElementById('loginErrorMsg');
  if (!err) return;
  err.textContent = msg;
  err.classList.toggle('hidden', !msg);
  if (msg) {
    const card = err.closest('.mitagi-card');
    if (card) {
      card.classList.remove('auth-shake');
      void card.offsetWidth;
      card.classList.add('auth-shake');
    }
  }
}

async function handleAuthResponse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.user) {
    showLoginError(data.error || 'Credenciales inválidas.');
    return;
  }
  showLoginError('');
  document.getElementById('loginPass').value = '';
  await finalizeLogin(data.user);
}

async function finalizeLogin(user) {
  const sess = sessionFromUser(user);
  await loadServerState();
  completeSignIn(sessionFromUser(user));
  if (sess.mustChangePassword) openChangePassword(true);
}

async function submitLocalLogin() {
  const username = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPass').value;
  const btn = document.querySelector('#viewAuth form button[type="submit"]');
  const origHtml = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Ingresando...'; }
  showLoginError('');
  try {
    const res = await apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    await handleAuthResponse(res);
  } catch {
    showLoginError('No se pudo conectar con el servidor de autenticación.');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
  }
}

async function onGoogleCredential(resp) {
  try {
    const res = await apiFetch('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential: resp.credential }) });
    await handleAuthResponse(res);
  } catch {
    showLoginError('No se pudo iniciar sesión con Google.');
  }
}

async function initGoogleLogin() {
  try {
    const cfg = await (await apiFetch('/api/auth/config')).json();
    if (!cfg.googleClientId) return;
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
    window.google.accounts.id.initialize({ client_id: cfg.googleClientId, callback: onGoogleCredential });
    window.google.accounts.id.renderButton(document.getElementById('googleSignInBtn'), { theme: 'outline', size: 'large', text: 'continue_with', width: 320 });
    document.getElementById('googleLoginWrap')?.classList.remove('hidden');
  } catch {}
}

// ---- Estado académico en servidor (SQLite) ----
let serverStateTimer = null;

async function loadServerState() {
  try {
    const res = await apiFetch('/api/academic/state');
    if (!res.ok) return;
    const data = await res.json();
    if (data.state && Array.isArray(data.state.courses)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data.state));
      db = loadAcademyState();
    } else if (data.state === null) {
      pushServerState();
    }
  } catch {}
}

function setSyncStatus(text) {
  const el = document.getElementById('syncStatusBadge');
  if (el) el.textContent = text;
}

let hasPendingServerSave = false;

function pushServerState() {
  if (!uiState.session || (uiState.session.role !== 'teacher' && uiState.session.role !== 'admin')) return;
  hasPendingServerSave = true;
  setSyncStatus('Guardando...');
  clearTimeout(serverStateTimer);
  serverStateTimer = setTimeout(async () => {
    try {
      const res = await apiFetch('/api/academic/state', { method: 'PUT', body: JSON.stringify({ state: db }) });
      if (res.ok) {
        hasPendingServerSave = false;
        setSyncStatus('Guardado en servidor');
      } else {
        setSyncStatus('Error al guardar');
        showMitagiToast('No se pudo guardar en el servidor.');
      }
    } catch {
      setSyncStatus('Sin conexión');
    }
  }, 400);
}

function flushServerState() {
  if (!hasPendingServerSave || !uiState.session) return;
  if (uiState.session.role !== 'teacher' && uiState.session.role !== 'admin') return;
  clearTimeout(serverStateTimer);
  hasPendingServerSave = false;
  try {
    fetch('/api/academic/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'mitagi' },
      credentials: 'include',
      keepalive: true,
      body: JSON.stringify({ state: db })
    });
  } catch {}
}

window.addEventListener('pagehide', flushServerState);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushServerState();
});

// ---- Cambio de contraseña ----
function openChangePassword(forced) {
  document.getElementById('cpCancel')?.classList.toggle('hidden', !!forced);
  document.getElementById('cpError')?.classList.add('hidden');
  document.getElementById('changePassModal')?.classList.remove('hidden');
}

function closeChangePassword() {
  document.getElementById('changePassModal')?.classList.add('hidden');
}

async function submitChangePassword() {
  const current_password = document.getElementById('cpCurrent').value;
  const new_password = document.getElementById('cpNew').value;
  const err = document.getElementById('cpError');
  try {
    const res = await apiFetch('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ current_password, new_password }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      err.textContent = data.error || 'No se pudo cambiar la contraseña.';
      err.classList.remove('hidden');
      return;
    }
    document.getElementById('cpCurrent').value = '';
    document.getElementById('cpNew').value = '';
    closeChangePassword();
    showMitagiToast('Contraseña actualizada.');
  } catch {
    err.textContent = 'Error de conexión.';
    err.classList.remove('hidden');
  }
}

function completeSignIn(sess) {
  saveSession(sess);
  uiState.uniFilter = sess.role === 'student' && sess.uni ? sess.uni : 'TODAS';
  uiState.tab = sess.role === 'admin' ? 'support' : 'hub';
  renderAppMode();
  showMitagiToast(`Bienvenido, ${sess.name}`);
}

async function logoutMitagi() {
  try {
    if (uiState.session && (uiState.session.role === 'teacher' || uiState.session.role === 'admin')) {
      clearTimeout(serverStateTimer);
      await apiFetch('/api/academic/state', { method: 'PUT', body: JSON.stringify({ state: db }) });
    }
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch {}
  saveSession(null);
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  db = loadAcademyState();
  uiState.publicView = 'auth';
  renderAppMode();
}

(async function syncAuthSessionOnBoot() {
  initGoogleLogin();
  try {
    const res = await apiFetch('/api/auth/me');
    if (!res.ok) {
      if (uiState.session) {
        saveSession(null);
        renderAppMode();
      }
      return;
    }
    const data = await res.json();
    if (data?.user) {
      await loadServerState();
      saveSession(sessionFromUser(data.user));
      renderAppMode();
      if (data.user.must_change_password) openChangePassword(true);
    }
  } catch {}
})();

function openAuthView(uniCode) {
  if (uniCode && ['UNMSM', 'UNFV', 'UCV'].includes(uniCode)) {
    uiState.uniFilter = uniCode;
  }
  if (uiState.session) {
    renderAppMode();
    return;
  }
  uiState.publicView = 'auth';
  renderAppMode();
}

function goToPublicLanding() {
  uiState.publicView = 'landing';
  document.body.classList.remove('in-intranet', 'mobile-sidebar-open');
  document.body.removeAttribute('data-uni-theme');
  if (typeof applyMitagiTheme === 'function') applyMitagiTheme();
  document.getElementById('viewLanding')?.classList.remove('hidden');
  document.getElementById('viewAuth')?.classList.add('hidden');
  document.getElementById('appShell')?.classList.add('hidden');
  renderPublicLanding();
  if (typeof fetchPublicLandingData === 'function') fetchPublicLandingData();
  if (typeof initLandingRevealObserver === 'function') initLandingRevealObserver();
  updateMitagiGuide('landing');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

const LANDING_FORMULAS = [
  "\\int_{a}^{b} f'(x)\\,dx = f(b) - f(a)",
  "\\int u\\,dv = u\\,v - \\int v\\,du",
  "\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}",
  "\\mathcal{L}\\{f(t)\\} = \\int_{0}^{\\infty} e^{-st}f(t)\\,dt",
  "\\int [\\alpha f(x) + \\beta g(x)]\\,dx = \\alpha\\!\\int f(x)\\,dx + \\beta\\!\\int g(x)\\,dx",
  "e^{i\\pi} + 1 = 0",
  "f(x) = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(a)}{n!}(x - a)^n",
  "\\left|\\langle u, v \\rangle\\right| \\le \\|u\\|\\,\\|v\\|"
];

function cycleLandingFormula() {
  uiState.landingFormulaIdx = ((uiState.landingFormulaIdx || 0) + 1) % LANDING_FORMULAS.length;
  renderLatexInto(document.getElementById('landingMathPreview'), LANDING_FORMULAS[uiState.landingFormulaIdx]);
}

function setLandingCourseFilter(code) {
  uiState.landingFilter = code;
  renderPublicLanding();
}

function renderPublicLanding() {
  const kpis = document.getElementById('landingKpis');
  if (typeof renderPublicLandingKpis === 'function' && typeof publicLandingData !== 'undefined' && publicLandingData?.stats) {
    renderPublicLandingKpis(publicLandingData.stats);
  } else if (kpis) {
    const coursesArr = Array.isArray(db.courses) ? db.courses : [];
    const cycleWeeks = coursesArr.length ? Math.max(...coursesArr.map(c => c.weeks?.length || 0), 16) : 16;
    const pinnedCount = Array.isArray(db.notices) ? db.notices.filter(n => n && n.pinned).length : 0;
    const uniCount = new Set(coursesArr.map(c => c.university).filter(Boolean)).size || 3;
    kpis.innerHTML = `
      <div class="mitagi-kpi-card p-3.5 rounded-2xl border"><span class="font-display font-bold text-2xl block mitagi-ink">${coursesArr.length}</span><span class="text-[11px] mitagi-muted">Cátedras</span></div>
      <div class="mitagi-kpi-card p-3.5 rounded-2xl border"><span class="font-display font-bold text-2xl block mitagi-ink">${uniCount}</span><span class="text-[11px] mitagi-muted">Universidades</span></div>
      <div class="mitagi-kpi-card p-3.5 rounded-2xl border"><span class="font-display font-bold text-2xl block mitagi-ink">${cycleWeeks}</span><span class="text-[11px] mitagi-muted">Semanas / Ciclo</span></div>
      <div class="mitagi-kpi-card p-3.5 rounded-2xl border"><span class="font-display font-bold text-2xl block mitagi-ink">${pinnedCount}</span><span class="text-[11px] mitagi-muted">Avisos Fijados</span></div>`;
  }
  renderLatexInto(document.getElementById('landingMathPreview'), LANDING_FORMULAS[uiState.landingFormulaIdx || 0]);
  if (typeof updateFormulaCaption === 'function') updateFormulaCaption(uiState.landingFormulaIdx || 0);
  if (typeof renderPublicLandingCourses === 'function' && typeof publicLandingData !== 'undefined' && publicLandingData) {
    renderPublicLandingCourses();
  }

  const uniCards = document.getElementById('landingUniCards');
  if (uniCards) {
    uniCards.innerHTML = ['UNMSM', 'UNFV', 'UCV'].map((code, idx) => {
      const u = UNIVERSITIES[code];
      const count = db.courses.filter(c => c.university === code).length;
      return `
        <article class="stagger-item mitagi-card mitagi-card-hover p-5 flex flex-col justify-between gap-4" style="--stagger-i:${idx}">
          <div class="flex items-center gap-3.5">
            ${getUniLogoSvg(code, 52)}
            <div class="min-w-0">
              <span class="font-mono-tech text-xs font-bold text-[#1d4ed8]">${esc(u.code)}</span>
              <h3 class="font-display font-bold text-lg text-slate-900 truncate">${esc(u.shortName)}</h3>
              <p class="text-xs text-slate-600 truncate">${esc(u.founded)}</p>
            </div>
          </div>
          <div class="flex items-center justify-between pt-3 border-t border-slate-200 text-xs">
            <span class="font-bold text-slate-700">${count} cátedra(s) activas</span>
            <button type="button" onclick="openAuthView('${code}')" class="px-4 py-2 rounded-full bg-[#0a1628] hover:bg-[#1d4ed8] text-white font-bold transition">
              Entrar →
            </button>
          </div>
        </article>`;
    }).join('');
  }

  const filter = uiState.landingFilter || 'TODAS';
  const fBar = document.getElementById('landingCourseFilterBar');
  if (fBar) {
    fBar.innerHTML = ['TODAS', 'UNMSM', 'UNFV', 'UCV'].map(c => `
      <button type="button" onclick="setLandingCourseFilter('${c}')"
        class="px-3.5 py-1.5 rounded-full text-xs font-bold border ${filter === c ? 'bg-[#1d4ed8] text-white border-[#1d4ed8]' : 'bg-white text-slate-800 border-slate-300'}">${c === 'TODAS' ? 'Todas' : c}</button>`).join('');
  }

  const list = filter === 'TODAS' ? db.courses : db.courses.filter(c => c.university === filter);
  const cGrid = document.getElementById('landingCoursesGrid');
  if (cGrid) {
    cGrid.innerHTML = list.map(c => {
      const u = UNIVERSITIES[c.university] || UNIVERSITIES.UNMSM;
      return `
        <article class="mitagi-card p-5 flex flex-col justify-between gap-4">
          <div class="space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${u.badgeClass}">${esc(c.university)} · ${esc(c.code)}</span>
              <span class="font-mono-tech text-xs text-slate-600">${c.weeks?.length || 0} sem.</span>
            </div>
            <h3 class="font-display font-bold text-base text-slate-900">${esc(c.name)}</h3>
            <p class="text-xs text-slate-600">${esc(c.description)}</p>
          </div>
          <div class="flex items-center justify-between pt-3 border-t border-slate-200 text-xs">
            <span class="text-slate-600 font-semibold">${esc(c.section || '')}</span>
            <button type="button" onclick="openAuthView('${esc(c.university)}')" class="font-bold text-[#1d4ed8] hover:underline">Acceder en Intranet →</button>
          </div>
        </article>`;
    }).join('');
  }
}

function renderAppMode() {
  const logged = Boolean(uiState.session);
  const landingEl = document.getElementById('viewLanding');
  const authEl = document.getElementById('viewAuth');
  const shellEl = document.getElementById('appShell');

  if (logged) {
    landingEl?.classList.add('hidden');
    authEl?.classList.add('hidden');
    shellEl?.classList.remove('hidden');
    renderAuthenticatedShell();
    return;
  }

  shellEl?.classList.add('hidden');
  if (uiState.publicView === 'auth') {
    landingEl?.classList.add('hidden');
    authEl?.classList.remove('hidden');
    renderAuthScreen();
    updateMitagiGuide('auth');
  } else {
    authEl?.classList.add('hidden');
    landingEl?.classList.remove('hidden');
    renderPublicLanding();
    updateMitagiGuide('landing');
  }
}

// ==================== FILTRO UNIVERSIDAD & SHELL ====================
function getFilteredCourses() {
  let list = db.courses || [];
  if (uiState.session?.role === 'student') {
    const stu = db.students.find(s => s.id === uiState.session.studentId);
    const stuUni = stu?.uni || uiState.session.uni;
    if (stu) {
      return list.filter(c => c.university === stuUni && stu.courses.includes(c.id));
    }
    return stuUni ? list.filter(c => c.university === stuUni) : list;
  }
  if (uiState.uniFilter !== 'TODAS') {
    list = list.filter(c => c.university === uiState.uniFilter);
  }
  if (typeof courseMatchesActiveSemester === 'function') {
    list = list.filter(courseMatchesActiveSemester);
  }
  return list;
}

function setGlobalUniFilter(uniCode) {
  if (uiState.session?.role === 'student') return;
  uiState.uniFilter = uniCode;
  const avail = getFilteredCourses();
  if (avail.length && !avail.some(c => c.id === uiState.classroomCourseId)) uiState.classroomCourseId = avail[0].id;
  if (avail.length && !avail.some(c => c.id === uiState.gradeCourseId)) uiState.gradeCourseId = avail[0].id;
  if (avail.length && !avail.some(c => c.id === uiState.attCourseId)) uiState.attCourseId = avail[0].id;
  renderAuthenticatedShell();
}

function renderUniFilterBars() {
  const isStudent = uiState.session?.role === 'student';
  const bar = document.getElementById('globalUniFilterBar');
  const mobBar = document.getElementById('hubMobileUniFilter');
  if (isStudent) {
    bar?.classList.add('hidden');
    mobBar?.classList.add('hidden');
    return;
  }

  const options = [
    { code: 'TODAS', label: 'Todas' },
    { code: 'UNMSM', label: 'UNMSM' },
    { code: 'UNFV', label: 'UNFV' },
    { code: 'UCV', label: 'UCV' }
  ];
  const clickFn = (code) => code === 'TODAS'
    ? `setGlobalUniFilter('TODAS')`
    : `openUniFlipPortal('${code}', this)`;

  if (bar) {
    bar.classList.remove('hidden');
    bar.innerHTML = options.map(o => {
      const act = uiState.uniFilter === o.code;
      return `<button type="button" onclick="${clickFn(o.code)}"
        class="px-3 py-1 rounded-full transition ${act ? 'bg-[#1d4ed8] text-white' : 'text-slate-200 hover:bg-white/10'}">${o.label}</button>`;
    }).join('');
  }

  if (mobBar) {
    mobBar.classList.remove('hidden');
    mobBar.innerHTML = options.map(o => {
      const act = uiState.uniFilter === o.code;
      return `<button type="button" onclick="${clickFn(o.code)}"
        class="px-3 py-1 rounded-full text-xs font-bold border ${act ? 'bg-[#1d4ed8] text-white border-[#1d4ed8]' : 'bg-white text-slate-800 border-slate-300'}">${o.label}</button>`;
    }).join('');
  }
}

function toggleIntranetLightDark() {
  toggleMitagiLightDark();
}

function renderAuthenticatedShell() {
  document.body.classList.add('in-intranet');
  applyMitagiTheme();
  if (typeof ensureMitagiSemesters === 'function') ensureMitagiSemesters();
  if (typeof applyUniversityAtmosphere === 'function') {
    applyUniversityAtmosphere(uiState.uniFilter === 'TODAS' ? (uiState.teacherUniTab || 'UNFV') : uiState.uniFilter);
  }
  const s = uiState.session;
  if (!s) return;
  const roleLabel = s.role === 'teacher' ? 'DOCENTE PRINCIPAL' : (s.role === 'admin' ? 'ADMIN SOPORTE' : 'ESTUDIANTE');
  document.getElementById('sidebarRoleTag').textContent = roleLabel;
  document.getElementById('sidebarUserName').textContent = s.name;
  document.getElementById('sidebarUserSub').textContent = `${s.email} (${s.provider || 'local'})`;
  document.getElementById('sessionUserBadge').textContent = `${roleLabel} · ${s.uni || 'TODAS'}`;

  const isAdmin = s.role === 'admin';
  const staff = isStaffRole();
  const showSupport = isAdmin || s.role === 'teacher';
  document.getElementById('navTabHub')?.classList.remove('hidden');
  document.getElementById('navTabGrades')?.classList.toggle('hidden', staff);
  document.getElementById('navTabAttendance')?.classList.toggle('hidden', staff);
  document.getElementById('navTabSupport')?.classList.toggle('hidden', !showSupport);
  document.getElementById('vigTileSupport')?.classList.toggle('hidden', !showSupport);

  const gradesNavSpan = document.querySelector('#navTabGrades span');
  const attNavSpan = document.querySelector('#navTabAttendance span');
  if (gradesNavSpan) gradesNavSpan.textContent = staff ? 'Notas & Registro' : 'Mis Notas';
  if (attNavSpan) attNavSpan.textContent = staff ? 'Asistencia & Excel' : 'Mi Asistencia';

  if (staff && (uiState.tab === 'grades' || uiState.tab === 'attendance')) {
    uiState.tab = 'classroom';
  }
  renderUniFilterBars();
  switchWorkspaceTab(uiState.tab || 'hub');
}

function switchWorkspaceTab(tab) {
  uiState.tab = tab;
  const tabs = ['hub', 'classroom', 'schedule', 'grades', 'attendance', 'library', 'support'];
  tabs.forEach(t => {
    const cap = t[0].toUpperCase() + t.slice(1);
    const sec = document.getElementById(`tab${cap}`);
    if (sec) {
      sec.classList.toggle('hidden', t !== tab);
      if (t === tab) {
        sec.classList.remove('tab-panel-reveal');
        void sec.offsetWidth;
        sec.classList.add('tab-panel-reveal');
      }
    }
    document.getElementById(`navTab${cap}`)?.classList.toggle('is-active', t === tab);
  });
  document.querySelectorAll('#mobileBottomDock .mob-dock-btn').forEach(btn => {
    btn.classList.toggle('is-active', btn.getAttribute('data-mobtab') === tab);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (tab === 'hub') renderHubTab();
  if (tab === 'classroom') {
    if (isStaffRole()) renderTeacherGlobalKpis();
    renderClassroomTab();
  }
  if (tab === 'schedule') renderScheduleTab();
  if (tab === 'grades') renderGradesTab();
  if (tab === 'attendance') renderAttendanceTab();
  if (tab === 'library') renderLibraryTab();
  if (tab === 'support') renderSupportTab();
  updateMitagiGuide(tab);
}

function animateCountUp(el, target, opts = {}) {
  const decimals = opts.decimals ?? 0;
  const suffix = opts.suffix ?? '';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = Number(target).toFixed(decimals) + suffix;
    return;
  }
  const duration = 480;
  const start = performance.now();
  function frame(now) {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = (target * eased).toFixed(decimals) + suffix;
    if (p < 1) requestAnimationFrame(frame);
    else el.textContent = Number(target).toFixed(decimals) + suffix;
  }
  requestAnimationFrame(frame);
}

// ==================== TAB 1: HUB UNIVERSITARIO CON LOGOS ====================
function renderHubTab() {
  if (typeof renderMitagiSemesterBar === 'function') renderMitagiSemesterBar();
  const s = uiState.session;
  const isStudent = s.role === 'student';
  document.getElementById('hubRoleBanner').textContent =
    s.role === 'teacher' ? 'VISTA DOCENTE · CÁTEDRAS UNFV / UNMSM / UCV'
    : s.role === 'admin' ? 'VISTA ADMIN SOPORTE · DC CORP'
    : `PORTAL DEL ESTUDIANTE · ${s.uni || 'MITAGI'}`;
  document.getElementById('hubWelcomeTitle').textContent = `Bienvenido, ${s.name}`;

  const cardsBox = document.getElementById('hubUniversityCards');
  if (cardsBox) {
    if (isStudent) {
      const stu = db.students.find(x => x.id === s.studentId);
      const myUni = stu?.uni || s.uni || 'UNMSM';
      const u = UNIVERSITIES[myUni] || UNIVERSITIES.UNMSM;
      const myCourses = getFilteredCourses();

      cardsBox.className = 'space-y-5';
      cardsBox.innerHTML = `
        <div class="mitagi-card overflow-hidden">
          <div class="p-6 ${u.headerBg} text-white flex flex-wrap items-center justify-between gap-4">
            <div class="flex items-center gap-4">
              ${getUniLogoSvg(myUni, 56)}
              <div>
                <span class="font-mono-tech text-xs font-bold opacity-90">${esc(u.code)} · ${esc(stu?.code || '')}</span>
                <h2 class="font-display text-xl sm:text-2xl font-bold">${esc(u.fullName)}</h2>
                <p class="text-xs text-white/85">${esc(u.founded)} • Solo tus cursos matriculados</p>
              </div>
            </div>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mitagi-stagger">
          ${myCourses.map((c, idx) => {
            const gSum = computeUniversityGrade(c, stu?.id);
            const aSum = computeStudentAttendanceSummary(c, stu?.id);
            return `
              <article class="stagger-item mitagi-card mitagi-card-hover p-5 flex flex-col justify-between gap-4" style="--stagger-i:${idx}">
                <div class="space-y-1.5">
                  <div class="flex items-center justify-between">
                    <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${u.badgeClass}">${esc(c.code)}</span>
                    <span class="font-mono-tech text-xs text-slate-600">${c.weeks?.length || 0} sem.</span>
                  </div>
                  <h3 class="font-display font-bold text-base text-slate-900">${esc(c.name)}</h3>
                  <p class="text-xs text-slate-600">Prom: <strong>${gSum.average ?? '—'}</strong> · Asist: <strong>${aSum.pct === null ? '—' : `${aSum.pct}%`}</strong></p>
                </div>
                <div class="flex items-center justify-between pt-3 border-t border-slate-200 text-xs">
                  <button type="button" onclick="uniFlipJump('${esc(c.id)}','classroom')" class="px-4 py-2 rounded-full bg-[#0a1628] hover:bg-[#1d4ed8] text-white font-bold transition">Ir al Aula →</button>
                  <button type="button" onclick="uniFlipJump('${esc(c.id)}','grades')" class="font-bold text-[#1d4ed8] hover:underline">Mis Notas</button>
                </div>
              </article>`;
          }).join('')}
        </div>`;
    } else {
      cardsBox.className = 'grid grid-cols-1 md:grid-cols-3 gap-5';
      cardsBox.innerHTML = ['UNMSM', 'UNFV', 'UCV'].map((code, idx) => {
        const u = UNIVERSITIES[code];
        const uCourses = db.courses.filter(c => c.university === code);
        const uStudents = db.students.filter(st => st.uni === code);
        const active = uiState.uniFilter === code;

        return `
          <article class="stagger-item mitagi-card mitagi-card-hover overflow-hidden flex flex-col justify-between ${active ? 'ring-2 ring-[#1d4ed8]' : ''}" style="--stagger-i:${idx}">
            <div class="p-5 ${u.headerBg} text-white flex items-center gap-3.5">
              ${getUniLogoSvg(code, 48)}
              <div class="min-w-0">
                <span class="font-mono-tech text-xs font-bold opacity-90">${esc(u.code)}</span>
                <h3 class="font-display font-bold text-lg leading-tight truncate">${esc(u.shortName)}</h3>
                <p class="text-xs text-white/85 truncate">${esc(u.founded)}</p>
              </div>
            </div>
            <div class="p-5 space-y-4">
              <div class="grid grid-cols-2 gap-3 text-xs">
                <div><span class="block text-slate-500">Cursos</span><strong class="font-mono-tech text-lg text-slate-900">${uCourses.length}</strong></div>
                <div><span class="block text-slate-500">Alumnos</span><strong class="font-mono-tech text-lg text-slate-900">${uStudents.length}</strong></div>
              </div>
              <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
                <button type="button" onclick="openUniFlipPortal('${code}', this)" class="px-4 py-2 rounded-full bg-[#0a1628] hover:bg-[#1d4ed8] text-white text-xs font-bold transition">
                  Desplegar ${code} →
                </button>
                <button type="button" onclick="enterUniversityHub('${code}', 'grades')" class="text-xs font-bold text-[#1d4ed8] hover:underline">
                  Notas
                </button>
              </div>
            </div>
          </article>`;
      }).join('');
    }
  }

  const courses = getFilteredCourses();

  if (isStudent) {
    let attSum = 0, attCount = 0, gradeSum = 0, gradeCount = 0, approvedCount = 0, minMargin = null;
    const myCourseRows = courses.map(c => {
      const aSum = computeStudentAttendanceSummary(c, s.studentId);
      const gSum = computeUniversityGrade(c, s.studentId);
      if (aSum.pct !== null) { attSum += aSum.pct; attCount++; }
      const totalSes = Number(c.frecuenciaSemanal) === 2 ? 32 : 16;
      const maxFaltas = Math.floor(totalSes * Number(c.maxInasistencia ?? 0.30));
      const margin = Math.max(0, maxFaltas - (aSum.equivFaltas ?? aSum.F ?? 0));
      if (minMargin === null || margin < minMargin) minMargin = margin;
      const avg = (gSum.average !== null && !Number.isNaN(Number(gSum.average))) ? Number(gSum.average) : null;
      if (avg !== null) {
        gradeSum += avg;
        gradeCount++;
        if (avg >= 10.5 && (aSum.pct === null || aSum.pct >= 70)) approvedCount++;
      }
      return { course: c, aSum, gSum, avg };
    });

    const myAvg = gradeCount ? (gradeSum / gradeCount) : 0;
    const myAtt = attCount ? (attSum / attCount) : 100;

    document.getElementById('hubKpisRow').innerHTML = `
      <div class="mitagi-card mitagi-kpi-card dash-panel-enter p-4" style="--stagger-i:0">
        <span class="text-xs text-slate-600 block">Mi Promedio General</span>
        <strong class="font-display text-2xl font-bold text-[#1d4ed8] tabular-nums" data-countup="${myAvg.toFixed(2)}" data-decimals="2">0.00</strong>
        <span class="text-[11px] text-slate-500 block mt-0.5">Base vigesimal (00–20)</span>
      </div>
      <div class="mitagi-card mitagi-kpi-card dash-panel-enter p-4" style="--stagger-i:1">
        <span class="text-xs text-slate-600 block">Mi Asistencia</span>
        <strong class="font-display text-2xl font-bold text-emerald-700 tabular-nums" data-countup="${myAtt.toFixed(1)}" data-decimals="1" data-suffix="%">0%</strong>
        <span class="text-[11px] text-slate-500 block mt-0.5">Mínimo reglamento: 70%</span>
      </div>
      <div class="mitagi-card mitagi-kpi-card dash-panel-enter p-4" style="--stagger-i:2">
        <span class="text-xs text-slate-600 block">Cursos Aprobados</span>
        <strong class="font-display text-2xl font-bold tabular-nums" data-countup="${approvedCount}" data-decimals="0">0</strong>
        <span class="text-[11px] text-slate-500 block mt-0.5">De ${courses.length} matriculado(s)</span>
      </div>
      <div class="mitagi-card mitagi-kpi-card dash-panel-enter p-4" style="--stagger-i:3">
        <span class="text-xs text-slate-600 block">Margen de Faltas</span>
        <strong class="font-display text-2xl font-bold tabular-nums" data-countup="${minMargin ?? 0}" data-decimals="0">0</strong>
        <span class="text-[11px] text-slate-500 block mt-0.5">Antes del límite 30%</span>
      </div>
    `;
    document.querySelectorAll('#hubKpisRow [data-countup]').forEach(el => {
      animateCountUp(el, Number(el.dataset.countup || 0), {
        decimals: Number(el.dataset.decimals || 0),
        suffix: el.dataset.suffix || ''
      });
    });

    const analyticsBox = document.getElementById('hubAnalyticsGrid');
    if (analyticsBox) {
      analyticsBox.innerHTML = `
        <div class="lg:col-span-7 mitagi-card dash-panel-enter p-5 space-y-3" style="--stagger-i:1">
          <div class="flex items-center justify-between">
            <h2 class="font-display font-bold text-base text-slate-900">Mi Rendimiento por Curso</h2>
            <span class="font-mono-tech text-xs text-slate-500">Notas &amp; Estado</span>
          </div>
          <div class="space-y-3">
            ${myCourseRows.map(r => `
              <div class="space-y-1">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-semibold text-slate-800 truncate">${esc(r.course.code)} · ${esc(r.course.name)}</span>
                  <span class="font-mono-tech font-bold text-slate-900">${r.avg !== null ? r.avg.toFixed(1) : '—'} <span class="text-[11px] font-normal text-slate-500">(${r.aSum.pct ?? 100}% asist.)</span></span>
                </div>
                <div class="dash-bar-track">
                  <div class="dash-bar-fill bg-[#1d4ed8]" data-target-w="${r.avg !== null ? Math.min(100, (r.avg / 20) * 100).toFixed(1) : 0}%" style="width:0%"></div>
                </div>
              </div>
            `).join('') || '<p class="text-xs text-slate-500">Sin cursos matriculados.</p>'}
          </div>
        </div>
        <div class="lg:col-span-5 mitagi-card dash-panel-enter p-5 space-y-3 flex flex-col justify-between" style="--stagger-i:2">
          <div>
            <h2 class="font-display font-bold text-base text-slate-900">Accesos Rápidos</h2>
            <p class="text-xs text-slate-600 mt-0.5">Consulta tu boleta oficial o récord de asistencia</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="switchWorkspaceTab('grades')" class="px-4 py-2 rounded-full bg-[#1d4ed8] text-white text-xs font-bold">Ver Mis Notas</button>
            <button type="button" onclick="switchWorkspaceTab('attendance')" class="px-4 py-2 rounded-full bg-slate-100 text-slate-900 text-xs font-bold">Ver Mi Asistencia</button>
          </div>
        </div>
      `;
      requestAnimationFrame(() => {
        analyticsBox.querySelectorAll('[data-target-w]').forEach(el => { el.style.width = el.dataset.targetW; });
      });
    }
  } else {
  const stuMap = new Map();
  let attSum = 0;
  let attCount = 0;
  let gradeSum = 0;
  let gradeCount = 0;
  let approvedCount = 0;
  let processCount = 0;
  let riskOrFailCount = 0;
  const rankingPool = [];
  const riskAlerts = [];

  courses.forEach(c => {
    const roster = isStudent
      ? db.students.filter(st => st.id === s.studentId)
      : getCourseRosterStudents(c.id);
    roster.forEach(stu => {
      if (!stuMap.has(stu.id)) stuMap.set(stu.id, stu);
      const aSum = computeStudentAttendanceSummary(c, stu.id);
      const gSum = computeUniversityGrade(c, stu.id);
      if (aSum.pct !== null) {
        attSum += aSum.pct;
        attCount++;
      }
      if (aSum.pct !== null && aSum.pct < 80) {
        riskAlerts.push({ name: stu.name, course: c.code, pct: aSum.pct, blocked: aSum.pct < 70 });
      }
      if (gSum.average !== null && !Number.isNaN(Number(gSum.average))) {
        const avg = Number(gSum.average);
        gradeSum += avg;
        gradeCount++;
        rankingPool.push({ name: stu.name, course: c.code, avg });
        if (aSum.pct !== null && aSum.pct < 70) riskOrFailCount++;
        else if (avg >= 10.5) approvedCount++;
        else if (avg >= 7) processCount++;
        else riskOrFailCount++;
      } else {
        processCount++;
      }
    });
  });

  const totalStu = isStudent ? 1 : stuMap.size;
  const avgAtt = attCount ? (attSum / attCount) : 100;
  const avgGrade = gradeCount ? (gradeSum / gradeCount) : 0;
  const totalEval = Math.max(1, approvedCount + processCount + riskOrFailCount);
  const pctApp = (approvedCount / totalEval) * 100;
  const pctProc = (processCount / totalEval) * 100;
  const pctRisk = (riskOrFailCount / totalEval) * 100;

  document.getElementById('hubKpisRow').innerHTML = `
    <div class="mitagi-card mitagi-kpi-card dash-panel-enter p-4" style="--stagger-i:0">
      <span class="text-xs text-slate-600 block">Alumnos Matriculados</span>
      <strong class="font-display text-2xl font-bold tabular-nums" data-countup="${totalStu}" data-decimals="0">0</strong>
      <span class="text-[11px] text-slate-500 block mt-0.5">${courses.length} aula(s) activa(s)</span>
    </div>
    <div class="mitagi-card mitagi-kpi-card dash-panel-enter p-4" style="--stagger-i:1">
      <span class="text-xs text-slate-600 block">Asistencia Promedio</span>
      <strong class="font-display text-2xl font-bold text-emerald-700 tabular-nums" data-countup="${avgAtt.toFixed(1)}" data-decimals="1" data-suffix="%">0%</strong>
      <span class="text-[11px] text-slate-500 block mt-0.5">Mínimo reglamento: 70%</span>
    </div>
    <div class="mitagi-card mitagi-kpi-card dash-panel-enter p-4" style="--stagger-i:2">
      <span class="text-xs text-slate-600 block">Promedio General</span>
      <strong class="font-display text-2xl font-bold text-[#1d4ed8] tabular-nums" data-countup="${avgGrade.toFixed(2)}" data-decimals="2">0.00</strong>
      <span class="text-[11px] text-slate-500 block mt-0.5">Base vigesimal (00–20)</span>
    </div>
    <div class="mitagi-card mitagi-kpi-card dash-panel-enter p-4" style="--stagger-i:3">
      <span class="text-xs text-slate-600 block">En Riesgo / Inhabilitados</span>
      <strong class="font-display text-2xl font-bold ${riskAlerts.length ? 'text-rose-700' : 'text-slate-900'} tabular-nums" data-countup="${riskAlerts.length}" data-decimals="0">0</strong>
      <span class="text-[11px] text-slate-500 block mt-0.5">&lt;80% asistencia o &lt;10.5</span>
    </div>
  `;

  document.querySelectorAll('#hubKpisRow [data-countup]').forEach(el => {
    animateCountUp(el, Number(el.dataset.countup || 0), {
      decimals: Number(el.dataset.decimals || 0),
      suffix: el.dataset.suffix || ''
    });
  });

  const analyticsBox = document.getElementById('hubAnalyticsGrid');
  if (analyticsBox) {
    const top5 = rankingPool.sort((a, b) => b.avg - a.avg).slice(0, 5);
    analyticsBox.innerHTML = `
      <div class="lg:col-span-7 mitagi-card dash-panel-enter p-5 space-y-4" style="--stagger-i:1">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="font-display font-bold text-base text-slate-900">Avance del Ciclo y Distribución</h2>
            <p class="text-xs text-slate-600">Estado académico consolidado en ${courses.length} aula(s)</p>
          </div>
          <span class="font-mono-tech text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">${esc(uiState.uniFilter)}</span>
        </div>
        <div class="dash-seg-bar" role="img" aria-label="Distribución de rendimiento">
          <div class="dash-seg-part bg-emerald-600" data-target-w="${pctApp.toFixed(1)}%" style="width:0%"></div>
          <div class="dash-seg-part bg-amber-500" data-target-w="${pctProc.toFixed(1)}%" style="width:0%"></div>
          <div class="dash-seg-part bg-rose-600" data-target-w="${pctRisk.toFixed(1)}%" style="width:0%"></div>
        </div>
        <div class="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200 text-xs">
          <div>
            <span class="inline-flex items-center gap-1.5 text-slate-600"><span class="w-2 h-2 rounded-full bg-emerald-600"></span>Aprobados</span>
            <strong class="block font-mono-tech text-lg font-bold text-slate-900 mt-0.5">${approvedCount} <span class="text-xs font-normal text-slate-500">(${pctApp.toFixed(0)}%)</span></strong>
          </div>
          <div>
            <span class="inline-flex items-center gap-1.5 text-slate-600"><span class="w-2 h-2 rounded-full bg-amber-500"></span>En Proceso</span>
            <strong class="block font-mono-tech text-lg font-bold text-slate-900 mt-0.5">${processCount} <span class="text-xs font-normal text-slate-500">(${pctProc.toFixed(0)}%)</span></strong>
          </div>
          <div>
            <span class="inline-flex items-center gap-1.5 text-slate-600"><span class="w-2 h-2 rounded-full bg-rose-600"></span>Riesgo / Desap.</span>
            <strong class="block font-mono-tech text-lg font-bold text-slate-900 mt-0.5">${riskOrFailCount} <span class="text-xs font-normal text-slate-500">(${pctRisk.toFixed(0)}%)</span></strong>
          </div>
        </div>
      </div>

      <div class="lg:col-span-5 mitagi-card dash-panel-enter p-5 space-y-3" style="--stagger-i:2">
        <div class="flex items-center justify-between">
          <h2 class="font-display font-bold text-base text-slate-900">Top 5 Rendimiento</h2>
          <span class="font-mono-tech text-xs text-slate-500">Promedio</span>
        </div>
        <div class="space-y-2.5">
          ${top5.map((r, idx) => `
            <div class="space-y-1">
              <div class="flex items-center justify-between text-xs">
                <span class="font-semibold text-slate-800 truncate"><span class="font-mono-tech text-slate-500 mr-1.5">#${idx + 1}</span>${esc(r.name)}</span>
                <span class="font-mono-tech font-bold text-slate-900">${r.avg.toFixed(1)}</span>
              </div>
              <div class="dash-bar-track">
                <div class="dash-bar-fill bg-[#1d4ed8]" data-target-w="${Math.min(100, (r.avg / 20) * 100).toFixed(1)}%" style="width:0%"></div>
              </div>
            </div>
          `).join('') || '<p class="text-xs text-slate-500">Sin calificaciones registradas aún.</p>'}
        </div>
      </div>
    `;
    requestAnimationFrame(() => {
      analyticsBox.querySelectorAll('[data-target-w]').forEach(el => {
        el.style.width = el.dataset.targetW;
      });
    });
  }
  }

  const targetUni = isStudent ? (s.uni || 'UNMSM') : uiState.uniFilter;
  const notices = (db.notices || []).filter(n => targetUni === 'TODAS' || n.university === 'TODAS' || n.university === targetUni);
  document.getElementById('hubNoticesGrid').innerHTML = notices.map(n => `
    <article class="mitagi-card p-4 space-y-1.5">
      <div class="flex items-center justify-between text-xs font-mono-tech">
        <span class="font-bold text-[#1d4ed8]">${esc(n.university || 'MITAGI')}</span>
        <span class="text-slate-500">${esc(n.date || '')}</span>
      </div>
      <h3 class="font-display font-bold text-sm text-slate-900">${esc(n.title)}</h3>
      <p class="text-xs text-slate-600">${esc(n.body)}</p>
    </article>`).join('') || '<p class="text-xs text-slate-500">Sin avisos recientes.</p>';
}

function enterUniversityHub(uniCode, tab) {
  uiState.uniFilter = uniCode;
  const first = db.courses.find(c => c.university === uniCode);
  if (first) {
    uiState.classroomCourseId = first.id;
    uiState.gradeCourseId = first.id;
    uiState.attCourseId = first.id;
  }
  uiState.tab = tab;
  renderAuthenticatedShell();
}

// ==================== HELPER: TABLERO AGRUPADO DE AULAS (2 PASOS) ====================
function getUnitLabel(uni, plural = false) {
  if (uni === 'UNFV') return plural ? 'Semanas / Temas' : 'Semana / Tema';
  return plural ? 'Temas' : 'Tema';
}

function selectTeacherUniTab(uniCode, idx) {
  uiState.teacherUniTab = uniCode;
  if (typeof applyUniversityAtmosphere === 'function') applyUniversityAtmosphere(uniCode);
  const bar = document.getElementById('teacherUniTabsBar');
  if (bar) {
    bar.setAttribute('data-active-idx', String(idx));
    bar.querySelectorAll('.uni-tab-btn').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-unitab') === uniCode);
    });
  }
  const uniLbl = document.getElementById('uniUnifiedLabel');
  if (uniLbl) uniLbl.textContent = `GESTIÓN INTEGRAL · ${uniCode}`;
  const ncUni = document.getElementById('ncUni');
  if (ncUni) {
    ncUni.value = uniCode;
    onCourseCreatorUniChange();
  }
  if (typeof renderTeacherGlobalKpis === 'function') renderTeacherGlobalKpis();
  renderClassroomTab();
  triggerCardReveal('classroomGroupedCards');
}

function jumpUniLibraryFromTab() {
  const uni = uiState.teacherUniTab || 'UNFV';
  const sel = document.getElementById('uniLibSelector');
  if (sel) sel.value = uni;
  switchWorkspaceTab('library');
}

function onCourseCreatorUniChange() {
  const uni = document.getElementById('ncUni')?.value || 'UNFV';
  const def = DEFAULT_FACULTIES[uni] || DEFAULT_FACULTIES.UNFV;
  const facInp = document.getElementById('ncFacultad');
  const escInp = document.getElementById('ncEscuela');
  const codeInp = document.getElementById('ncCode');
  const editId = document.getElementById('ncEditId')?.value;
  if (!editId) {
    if (facInp) facInp.value = def.facultad;
    if (escInp) escInp.value = def.escuela;
  }
  if (codeInp && !codeInp.value.trim()) {
    codeInp.placeholder = uni === 'UNFV' ? '100558 M A' : (uni === 'UCV' ? 'UCV-205' : 'MAT-205');
  }
}

function renderGroupedCourseCards(containerId, selectFnName, mode, filterUniOverride = null, searchQuery = '') {
  const box = document.getElementById(containerId);
  if (!box) return;
  let courses = getFilteredCourses();
  if (filterUniOverride && isStaffRole()) {
    courses = courses.filter(c => c.university === filterUniOverride);
  }
  if (searchQuery) {
    courses = courses.filter(c =>
      `${c.name || ''} ${c.code || ''} ${c.semestre || ''}`.toLowerCase().includes(searchQuery)
    );
  }
  if (!courses.length) {
    renderEmptyCoursesState(containerId, filterUniOverride || uiState.uniFilter);
    return;
  }

  const order = ['UNFV', 'UNMSM', 'UCV'];
  const groups = order.filter(u => courses.some(c => c.university === u));

  box.innerHTML = groups.map(uCode => {
    const u = UNIVERSITIES[uCode];
    const uCourses = courses.filter(c => c.university === uCode);
    return `
      <div class="space-y-3">
        <div class="flex items-center gap-2.5">
          ${getUniLogoSvg(uCode, 32)}
          <div>
            <h3 class="font-display font-bold text-base text-slate-900">${esc(u.code)} — ${esc(u.shortName)}</h3>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mitagi-stagger">
          ${uCourses.map((c, idx) => {
            const roster = getCourseRosterStudents(c.id);
            const cNorm = normalizeCourseMetadata(c);
            const unitTxt = getUnitLabel(uCode, true).toLowerCase();
            const meta = mode === 'grades'
              ? `${roster.length} alumno(s) • ${cNorm.semestre} • ${cNorm.frecuenciaSemanal === 2 ? '32 ses.' : '16 ses.'}`
              : mode === 'attendance'
                ? `${roster.length} alumno(s) • ${cNorm.frecuenciaSemanal === 2 ? '32 ses.' : '16 ses.'}`
                : `${cNorm.weeks?.length || 0} ${unitTxt} • ${cNorm.section || ''} • ${cNorm.semestre}`;
            return `
              <div class="stagger-item mitagi-card mitagi-card-hover p-5 text-left flex flex-col justify-between gap-4" style="--stagger-i:${idx}">
                <div class="space-y-1.5 cursor-pointer" onclick="${selectFnName}('${esc(c.id)}')">
                  <div class="flex items-center justify-between gap-2 min-w-0">
                    <span class="px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 ${u.badgeClass}">${esc(c.code)}</span>
                    <div class="flex items-center gap-1.5 min-w-0 justify-end">
                      ${hasCourseClassToday(cNorm) ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold whitespace-nowrap shrink-0">HOY</span>' : ''}
                      <span class="font-mono-tech text-[11px] font-semibold text-slate-600 truncate">${esc(formatCourseScheduleBadge(cNorm))}</span>
                    </div>
                  </div>
                  <h4 class="font-display font-bold text-base text-slate-900">${esc(c.name)}</h4>
                  <p class="text-[11px] text-slate-500 truncate">${esc(cNorm.facultad)} · ${esc(cNorm.escuela)}</p>
                  <p class="text-xs text-slate-600">${esc(meta)}</p>
                </div>
                <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <button type="button" onclick="${selectFnName}('${esc(c.id)}')" class="text-xs font-bold text-[#1d4ed8] inline-flex items-center gap-1.5">
                    <span>Abrir aula</span><i class="fa-solid fa-arrow-right"></i>
                  </button>
                  ${isStaffRole() ? `
                    <div class="flex items-center gap-1.5 text-[11px] font-bold">
                      <button type="button" onclick="openCourseCreatorDrawer('${esc(c.id)}')" title="Editar aula" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"><i class="fa-solid fa-pen"></i></button>
                      <button type="button" onclick="duplicateCourse('${esc(c.id)}')" title="Duplicar aula" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"><i class="fa-solid fa-copy"></i></button>
                      <button type="button" onclick="deleteCourse('${esc(c.id)}')" title="Eliminar aula" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700"><i class="fa-solid fa-trash"></i></button>
                    </div>` : ''}
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>`;
  }).join('');
  renderScheduleGeneralTable(courses);
}

function renderEmptyCoursesState(containerId, uniCode) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const uniLabel = uniCode && uniCode !== 'TODAS' ? uniCode : 'la academia';
  el.innerHTML = `
    <div class="mitagi-card p-8 text-center space-y-4">
      <div class="w-12 h-12 mx-auto rounded-2xl bg-blue-50 text-[#1d4ed8] flex items-center justify-center text-xl">
        <i class="fa-solid fa-folder-open"></i>
      </div>
      <div class="space-y-1">
        <h3 class="font-display font-bold text-lg text-slate-900">Sin cursos en ${esc(uniLabel)}</h3>
        <p class="text-xs text-slate-600">Las plantillas oficiales están listas. Crea tu primer curso o descarga una plantilla vacía.</p>
      </div>
      <div class="flex flex-wrap justify-center gap-2 pt-1">
        ${isStaffRole() ? `<button type="button" onclick="openCourseCreatorDrawer('', '${esc(uniCode)}')" class="px-5 py-2.5 rounded-full bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs font-bold">+ Crear primer curso</button>` : ''}
        <a href="/templates/plantilla_unfv_1ses.xlsx" download class="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">Plantilla 16 ses.</a>
        <a href="/templates/plantilla_unfv_2ses.xlsx" download class="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">Plantilla 32 ses.</a>
        <a href="/templates/plantilla_unfv_rubrica_expo.xlsx" download class="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">Rúbrica Expo</a>
      </div>
    </div>`;
}

// ==================== TAB 2: AULAS, CURSOS & TEMAS ====================
function renderClassroomTab() {
  if (typeof renderMitagiSemesterBar === 'function') renderMitagiSemesterBar();
  const courses = getFilteredCourses();
  const picker = document.getElementById('classroomPickerView');
  const workspace = document.getElementById('classroomWorkspaceView');
  document.getElementById('classroomManageBtns')?.classList.toggle('hidden', !isStaffRole());
  document.getElementById('btnAddWeekInsideWorkspace')?.classList.toggle('hidden', !isStaffRole());
  document.getElementById('teacherUniTabsWrap')?.classList.toggle('hidden', !isStaffRole());

  if (!courses.length) {
    picker?.classList.remove('hidden');
    workspace?.classList.add('hidden');
    renderEmptyCoursesState('classroomGroupedCards', isStaffRole() ? uiState.teacherUniTab : uiState.uniFilter);
    return;
  }
  if (!courses.some(c => c.id === uiState.classroomCourseId)) uiState.classroomCourseId = courses[0]?.id || '';

  if (!uiState.classroomSelected) {
    picker?.classList.remove('hidden');
    workspace?.classList.add('hidden');
    const q = (document.getElementById('aulaCourseSearch')?.value || '').trim().toLowerCase();
    renderGroupedCourseCards('classroomGroupedCards', 'selectClassroomCourse', 'classroom', isStaffRole() ? uiState.teacherUniTab : null, q);
    return;
  }

  picker?.classList.add('hidden');
  workspace?.classList.remove('hidden');

  const course = courses.find(c => c.id === uiState.classroomCourseId) || courses[0];
  const weeks = course.weeks || [];
  if (uiState.classroomWeekIdx >= weeks.length) uiState.classroomWeekIdx = Math.max(0, weeks.length - 1);

  const unitLabel = getUnitLabel(course.university, false);
  const addBtn = document.getElementById('btnAddWeekInsideWorkspace');
  if (addBtn) addBtn.textContent = `+ Añadir ${unitLabel}`;
  const delBtn = document.getElementById('btnDeleteActiveWeek');
  if (delBtn) delBtn.textContent = `Eliminar ${unitLabel}`;

  document.getElementById('teacherInlineWeekForm')?.classList.toggle('hidden', !isStaffRole());
  document.getElementById('btnDeleteActiveWeek')?.classList.toggle('hidden', !isStaffRole());

  document.getElementById('classroomUniLogo').innerHTML = getUniLogoSvg(course.university, 36);
  document.getElementById('sidebarCourseName').textContent = `${course.code} · ${course.name}`;
  document.getElementById('sidebarTeacherInfo').textContent = `${course.university} · ${course.section || ''}`;
  document.getElementById('sidebarWeekCountBadge').textContent = `${weeks.length}`;

  const doneIds = db.completedWeeks[course.id] || [];
  document.getElementById('weeksSidebarList').innerHTML = weeks.map((w, idx) => {
    const act = idx === uiState.classroomWeekIdx;
    const done = doneIds.includes(w.id);
    return `
      <button type="button" onclick="selectClassroomWeek(${idx})"
        class="week-item-btn w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 ${act ? 'active' : ''}">
        <div class="min-w-0">
          <span class="block font-mono-tech text-xs font-bold ${act ? 'text-sky-200' : 'text-[#1d4ed8]'}">${esc(w.label)}</span>
          <span class="block text-xs font-semibold truncate">${esc(w.title)}</span>
        </div>
        ${done ? '<i class="fa-solid fa-circle-check text-emerald-500 text-xs shrink-0"></i>' : ''}
      </button>`;
  }).join('');

  const wk = weeks[uiState.classroomWeekIdx];
  if (!wk) return;
  pushMitagiRecent(course.id, uiState.classroomWeekIdx, `[${course.university}] ${course.code} • ${wk.label}`);

  document.getElementById('activeWeekBadge').textContent = wk.label;
  document.getElementById('activeWeekUniBadge').textContent = `${course.university} · ${course.section || ''}`;
  document.getElementById('activeWeekTitle').textContent = wk.title;
  document.getElementById('activeWeekSummary').textContent = wk.summary || 'Sin resumen.';
  renderLatexInto(document.getElementById('activeWeekFormula'), wk.formula);

  if (isStaffRole()) {
    document.getElementById('ewLabel').value = wk.label || '';
    document.getElementById('ewTitle').value = wk.title || '';
    const sumEl = document.getElementById('ewSummary');
    if (sumEl) sumEl.value = wk.summary || '';
    document.getElementById('ewYoutube').value = wk.youtubeUrl || '';
    document.getElementById('ewFormula').value = wk.formula || '';
    previewInlineFormula();
  }

  const ytId = extractYoutubeEmbedId(wk.youtubeUrl);
  document.getElementById('activeVideoContainer').innerHTML = ytId
    ? `<iframe src="https://www.youtube.com/embed/${esc(ytId)}?rel=0" title="${esc(wk.title)}" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe><a href="https://www.youtube.com/watch?v=${esc(ytId)}" target="_blank" rel="noopener noreferrer" class="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#1d4ed8] hover:underline">Abrir en YouTube ↗</a>`
    : `<div class="yt-placeholder flex flex-col items-center justify-center text-slate-300 p-6 text-center space-y-2">
         <i class="fa-brands fa-youtube text-4xl text-red-500/80"></i>
         <p class="text-xs font-semibold">Clase sin enlace YouTube todavía.</p>
       </div>`;

  const resList = Array.isArray(wk.resources) ? wk.resources : [];
  const staff = isStaffRole();
  const kindMeta = {
    PDF: { cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: 'fa-file-pdf text-rose-600' },
    'Teoría PDF': { cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: 'fa-file-pdf text-rose-600' },
    PPTX: { cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'fa-file-powerpoint text-amber-600' },
    Drive: { cls: 'bg-blue-50 text-blue-800 border-blue-200', icon: 'fa-brands fa-google-drive text-blue-600' },
    MEGA: { cls: 'bg-red-50 text-red-800 border-red-200', icon: 'fa-cloud-arrow-down text-red-600' },
    Imagen: { cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: 'fa-image text-emerald-600' }
  };
  document.getElementById('activeWeekMaterialsGrid').innerHTML = resList.map(r => {
    const km = kindMeta[r.kind] || { cls: 'bg-slate-50 text-slate-800 border-slate-200', icon: 'fa-file-lines text-[#1d4ed8]' };
    const iconCls = km.icon.startsWith('fa-brands') ? km.icon : `fa-solid ${km.icon}`;
    return `
    <div class="p-3.5 rounded-xl border ${km.cls} transition flex items-center justify-between gap-2">
      <button type="button" onclick="openResourceItem('${esc(r.url || '')}', '${esc(r.title)}')" class="text-left flex items-center gap-2.5 min-w-0 flex-1">
        <i class="${iconCls} text-lg shrink-0"></i>
        <div class="min-w-0">
          <span class="block text-[10px] font-bold uppercase tracking-wider opacity-85">${esc(r.kind || 'Material')}</span>
          <span class="block text-xs font-bold text-slate-900 truncate">${esc(r.title)}</span>
        </div>
      </button>
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" onclick="openResourceItem('${esc(r.url || '')}', '${esc(r.title)}')" class="text-xs text-slate-600 hover:text-slate-900 px-1" title="Abrir">
          <i class="fa-solid fa-arrow-up-right-from-square"></i>
        </button>
        ${staff ? `<button type="button" onclick="removeInlineWeekResource('${esc(r.id)}')" class="text-xs text-rose-700 hover:text-rose-900 font-bold px-1" title="Quitar">✕</button>` : ''}
      </div>
    </div>`;
  }).join('') || '<p class="col-span-full text-xs text-slate-500">Sin materiales adjuntos.</p>';
}

function selectClassroomCourse(id, initialInnerTab = 'asistencia') {
  uiState.classroomCourseId = id;
  uiState.attCourseId = id;
  uiState.gradeCourseId = id;
  uiState.classroomWeekIdx = 0;
  uiState.classroomSelected = true;
  renderClassroomTab();
  const idxMap = { asistencia: 0, notas: 1, temas: 2, config: 3 };
  switchAulaInnerTab(initialInnerTab, idxMap[initialInnerTab] ?? 0);
  triggerCardReveal('classroomWorkspaceView');
}
function backToClassroomPicker() {
  uiState.classroomSelected = false;
  renderClassroomTab();
}
function selectClassroomWeek(idx) { uiState.classroomWeekIdx = idx; renderClassroomTab(); triggerCardReveal('classroomDetailCol'); }
let pendingCustomTemplateB64 = null;
let pendingCustomTemplateName = '';

function toggleCourseCreatorDrawer() {
  const drawer = document.getElementById('courseCreatorDrawer');
  drawer?.classList.toggle('hidden');
  const overlay = document.getElementById('courseCreatorOverlay');
  if (overlay && drawer?.classList.contains('hidden')) {
    overlay.classList.add('hidden');
    overlay.classList.remove('flex');
  }
}

function updateUnfvHeaderPreview() {
  const box = document.getElementById('unfvHeaderPreview');
  if (!box) return;
  const uni = document.getElementById('ncUni')?.value || 'UNFV';
  const fac = document.getElementById('ncFacultad')?.value.trim() || '—';
  const escu = document.getElementById('ncEscuela')?.value.trim() || '—';
  const cod = document.getElementById('ncCode')?.value.trim().toUpperCase() || '—';
  const nom = document.getElementById('ncName')?.value.trim() || '—';
  const sec = document.getElementById('ncSection')?.value.trim() || 'A';
  const sem = document.getElementById('ncSemestre')?.value.trim() || '2026-2';
  const cic = document.getElementById('ncCiclo')?.value.trim() || 'II';
  const hor = document.getElementById('ncHorario')?.value.trim() || 'Por definir';
  const ep = Number(document.getElementById('ncPesoEP')?.value || 0);
  const ef = Number(document.getElementById('ncPesoEF')?.value || 0);
  const pp = Number(document.getElementById('ncPesoPP')?.value || 0);
  const pa = Number(document.getElementById('ncPesoPA')?.value || 0);
  const sum = ep + ef + pp + pa;
  const sumCls = sum === 100 ? 'text-emerald-700' : 'text-rose-700';
  box.innerHTML = `
    <div class="flex flex-wrap justify-between gap-2 mb-1">
      <span class="font-bold text-slate-900">Cabecera Excel (${esc(uni)} · Datos!C5:C16)</span>
      <span class="font-bold ${sumCls}">Pesos: ${ep}+${ef}+${pp}+${pa} = ${sum}%</span>
    </div>
    <div>${esc(fac)} · ${esc(escu)}</div>
    <div><strong>${esc(cod)}</strong> — ${esc(nom)} (Sec. ${esc(sec)} · ${esc(sem)} · Ciclo ${esc(cic)}) · ${esc(hor)}</div>`;
}

let draftCourseSlots = [];

function parseHorarioTextToSlots(text, room = 'Por definir') {
  const str = String(text || '');
  const dayMap = { lunes: 'Lunes', martes: 'Martes', miercoles: 'Miércoles', miércoles: 'Miércoles', jueves: 'Jueves', viernes: 'Viernes', sabado: 'Sábado', sábado: 'Sábado' };
  const re = /(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)\s*\(\s*(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})\s*\)/gi;
  const out = [];
  let m;
  while ((m = re.exec(str)) !== null) {
    const key = m[1].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const day = dayMap[key];
    const pad = t => t.length === 4 ? `0${t}` : t;
    if (day) out.push({ id: makeId('sl'), day, kind: 'Teoría', start: pad(m[2]), end: pad(m[3]), room: room || 'Por definir' });
  }
  return out;
}

function hasDraftSlotConflict(sl) {
  const editId = document.getElementById('ncEditId')?.value || '';
  return (db.courses || []).some(c =>
    c.id !== editId && (c.scheduleSlots || []).some(s => s.day === sl.day && !(sl.end <= s.start || sl.start >= s.end))
  );
}

function renderDraftCourseSlots() {
  const box = document.getElementById('ncDraftSlotsList');
  if (!box) return;
  box.innerHTML = draftCourseSlots.map((sl, i) => {
    const clash = hasDraftSlotConflict(sl);
    return `
    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${clash ? 'bg-rose-100 text-rose-900 border border-rose-300' : 'bg-blue-100 text-blue-900'} font-mono-tech text-[11px] font-bold">
      ${clash ? '⚠ Cruce: ' : ''}${esc(sl.day)} ${esc(sl.start)}–${esc(sl.end)}
      <button type="button" onclick="removeDraftCourseSlot(${i})" class="text-rose-700 font-bold">✕</button>
    </span>`;
  }).join('') || '<span class="text-[11px] text-slate-500">Agrega bloques horarios aquí o escríbelos arriba.</span>';
}

function addDraftCourseSlot() {
  const day = document.getElementById('ncSlotDay')?.value || 'Lunes';
  const start = document.getElementById('ncSlotStart')?.value || '08:00';
  const end = document.getElementById('ncSlotEnd')?.value || '10:30';
  const room = document.getElementById('ncAulaModalidad')?.value.trim() || 'Por definir';
  if (start >= end) { showMitagiToast('La hora de fin debe ser mayor a la de inicio.'); return; }
  const sl = { id: makeId('sl'), day, kind: 'Teoría', start, end, room };
  if (hasDraftSlotConflict(sl)) showMitagiToast('Aviso: este bloque se cruza con otra cátedra.');
  draftCourseSlots.push(sl);
  const tmp = { scheduleSlots: draftCourseSlots };
  if (typeof syncCourseHorarioText === 'function') syncCourseHorarioText(tmp);
  if (document.getElementById('ncHorario')) document.getElementById('ncHorario').value = tmp.horario || '';
  renderDraftCourseSlots();
  if (typeof updateUnfvHeaderPreview === 'function') updateUnfvHeaderPreview();
}

function removeDraftCourseSlot(idx) {
  draftCourseSlots.splice(idx, 1);
  const tmp = { scheduleSlots: draftCourseSlots };
  if (typeof syncCourseHorarioText === 'function') syncCourseHorarioText(tmp);
  if (document.getElementById('ncHorario')) document.getElementById('ncHorario').value = tmp.horario || '';
  renderDraftCourseSlots();
  if (typeof updateUnfvHeaderPreview === 'function') updateUnfvHeaderPreview();
}

function openCourseCreatorDrawer(editCourseId = '', defaultUni = '') {
  if (!isStaffRole()) {
    showMitagiToast('Acción reservada solo para docentes.');
    return;
  }
  const drawer = document.getElementById('courseCreatorDrawer');
  if (!drawer) return;
  drawer.classList.remove('hidden');
  if (drawer.offsetParent === null) {
    let overlay = document.getElementById('courseCreatorOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'courseCreatorOverlay';
      overlay.className = 'fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm overflow-y-auto p-4 sm:p-8 flex items-start justify-center';
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) toggleCourseCreatorDrawer();
      });
      document.body.appendChild(overlay);
    }
    drawer.classList.add('max-w-4xl', 'w-full', 'my-auto');
    overlay.appendChild(drawer);
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
  }
  const titleEl = document.getElementById('ncFormTitle');
  const editInp = document.getElementById('ncEditId');
  const existing = editCourseId ? normalizeCourseMetadata(db.courses.find(c => c.id === editCourseId)) : null;

  if (editInp) editInp.value = existing ? existing.id : '';
  if (titleEl) titleEl.textContent = existing ? `Editar Aula: ${existing.name}` : 'Crear Nueva Aula / Curso';

  const uni = existing ? existing.university : (['UNFV', 'UNMSM', 'UCV'].includes(defaultUni) ? defaultUni : (uiState.teacherUniTab || 'UNFV'));
  const def = DEFAULT_FACULTIES[uni] || DEFAULT_FACULTIES.UNFV;
  document.getElementById('ncUni').value = uni;
  document.getElementById('ncFacultad').value = existing ? existing.facultad : def.facultad;
  document.getElementById('ncEscuela').value = existing ? existing.escuela : def.escuela;
  if (typeof populateCourseSemesterSelect === 'function') {
    populateCourseSemesterSelect(existing ? existing.semestre : '');
  } else {
    document.getElementById('ncSemestre').value = existing ? existing.semestre : '2026-II';
  }
  document.getElementById('ncCode').value = existing ? existing.code : '';
  document.getElementById('ncName').value = existing ? existing.name : '';
  document.getElementById('ncSection').value = existing ? existing.section : 'A';
  document.getElementById('ncCiclo').value = existing ? existing.ciclo : 'II';
  const ncBaseEl = document.getElementById('ncBase');
  if (ncBaseEl) ncBaseEl.value = existing ? (existing.base || 'Base 2025') : 'Base 2025';
  document.getElementById('ncCreditos').value = existing ? existing.creditos : 4;
  document.getElementById('ncHorario').value = existing ? existing.horario : '';
  draftCourseSlots = existing
    ? (Array.isArray(existing.scheduleSlots) && existing.scheduleSlots.length ? JSON.parse(JSON.stringify(existing.scheduleSlots)) : parseHorarioTextToSlots(existing.horario, existing.aulaModalidad))
    : [];
  renderDraftCourseSlots();
  document.getElementById('ncAulaModalidad').value = existing ? existing.aulaModalidad : 'Presencial';
  document.getElementById('ncFrecuencia').value = existing ? String(existing.frecuenciaSemanal) : '1';
  document.getElementById('ncDropLowest').value = existing ? existing.eliminarPracticaBaja : 'NO';
  document.getElementById('ncTardanzasFalta').value = existing ? existing.tardanzasPorFalta : 3;
  document.getElementById('ncMaxInasist').value = existing ? Math.round((existing.maxInasistencia ?? 0.3) * 100) : 30;
  document.getElementById('ncNotaMin').value = existing ? existing.notaMinAprob : 10.5;
  document.getElementById('ncMinAplaz').value = existing ? existing.minAplazados : 7;
  document.getElementById('ncPesoEP').value = existing ? Math.round((existing.pesos?.ep ?? 0.3) * 100) : 30;
  document.getElementById('ncPesoEF').value = existing ? Math.round((existing.pesos?.ef ?? 0.3) * 100) : 30;
  document.getElementById('ncPesoPP').value = existing ? Math.round((existing.pesos?.pp ?? 0.3) * 100) : 30;
  document.getElementById('ncPesoPA').value = existing ? Math.round((existing.pesos?.pa ?? 0.1) * 100) : 10;

  pendingCustomTemplateB64 = existing?.customTemplateB64 || null;
  pendingCustomTemplateName = existing?.customTemplateName || '';
  updateCustomTemplateStatusUI();
  drawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function updateCustomTemplateStatusUI() {
  const st = document.getElementById('ncCustomTemplateStatus');
  const btn = document.getElementById('ncClearCustomTemplateBtn');
  if (st) st.textContent = pendingCustomTemplateB64 ? `Plantilla custom: ${pendingCustomTemplateName || 'archivo.xlsx'}` : 'Usando plantilla oficial UNFV';
  if (btn) btn.classList.toggle('hidden', !pendingCustomTemplateB64);
}

function handleCustomTemplateUpload(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    pendingCustomTemplateB64 = String(reader.result || '');
    pendingCustomTemplateName = file.name;
    updateCustomTemplateStatusUI();
    showMitagiToast(`Plantilla personalizada "${file.name}" cargada.`);
  };
  reader.readAsDataURL(file);
  event.target.value = '';
}

function clearCustomTemplate() {
  pendingCustomTemplateB64 = null;
  pendingCustomTemplateName = '';
  updateCustomTemplateStatusUI();
}

function saveNewCourseFromDrawer() {
  const editId = document.getElementById('ncEditId')?.value || '';
  const university = document.getElementById('ncUni').value;
  const facultad = document.getElementById('ncFacultad').value.trim();
  const escuela = document.getElementById('ncEscuela').value.trim();
  const semestre = document.getElementById('ncSemestre').value.trim() || '2026-2';
  const code = document.getElementById('ncCode').value.trim().toUpperCase();
  const name = document.getElementById('ncName').value.trim();
  const section = document.getElementById('ncSection').value.trim() || 'A';
  const ciclo = document.getElementById('ncCiclo').value.trim() || 'II';
  const base = document.getElementById('ncBase')?.value.trim() || 'Base 2025';
  const creditos = Number(document.getElementById('ncCreditos').value || 4);
  const horario = document.getElementById('ncHorario').value.trim() || 'Por definir';
  const aulaModalidad = document.getElementById('ncAulaModalidad').value.trim() || 'Presencial';
  const frecuenciaSemanal = Number(document.getElementById('ncFrecuencia').value) === 2 ? 2 : 1;
  const eliminarPracticaBaja = document.getElementById('ncDropLowest').value === 'SI' ? 'SI' : 'NO';
  const tardanzasPorFalta = Number(document.getElementById('ncTardanzasFalta').value || 3);
  const maxInasistencia = Number(document.getElementById('ncMaxInasist').value || 30) / 100;
  const notaMinAprob = Number(document.getElementById('ncNotaMin').value || 10.5);
  const minAplazados = Number(document.getElementById('ncMinAplaz').value || 7);
  const pesos = {
    ep: Number(document.getElementById('ncPesoEP').value || 30) / 100,
    ef: Number(document.getElementById('ncPesoEF').value || 30) / 100,
    pp: Number(document.getElementById('ncPesoPP').value || 30) / 100,
    pa: Number(document.getElementById('ncPesoPA').value || 10) / 100
  };
  if (!code || !name || !facultad || !escuela) {
    showMitagiToast('Completa Universidad, Facultad, Escuela, Código y Asignatura.');
    return;
  }
  const sumPesos = Math.round((pesos.ep + pesos.ef + pesos.pp + pesos.pa) * 100);
  if (sumPesos !== 100) {
    showMitagiToast(`Los pesos EP+EF+PP+PA deben sumar 100% (actual: ${sumPesos}%).`);
    return;
  }

  const finalSlots = draftCourseSlots.length ? JSON.parse(JSON.stringify(draftCourseSlots)) : parseHorarioTextToSlots(horario, aulaModalidad);
  const unitPrefix = university === 'UNFV' ? 'Semana' : 'Tema';
  if (editId) {
    const existing = db.courses.find(c => c.id === editId);
    if (existing) {
      Object.assign(existing, {
        university, facultad, escuela, semestre, code, name, section, ciclo, creditos,
        horario, aulaModalidad, frecuenciaSemanal, eliminarPracticaBaja, tardanzasPorFalta,
        maxInasistencia, notaMinAprob, minAplazados, pesos,
        scheduleSlots: finalSlots,
        customTemplateB64: pendingCustomTemplateB64,
        customTemplateName: pendingCustomTemplateName
      });
      saveAcademyState();
      toggleCourseCreatorDrawer();
      renderAuthenticatedShell();
      showMitagiToast(`Aula "${name}" actualizada.`);
      return;
    }
  }

  const newId = makeId('crs');
  db.courses.push(normalizeCourseMetadata({
    id: newId,
    university,
    facultad,
    escuela,
    semestre,
    code,
    section,
    ciclo,
    creditos,
    horario,
    aulaModalidad,
    frecuenciaSemanal,
    eliminarPracticaBaja,
    tardanzasPorFalta,
    maxInasistencia,
    notaMinAprob,
    minAplazados,
    pesos,
    customTemplateB64: pendingCustomTemplateB64,
    customTemplateName: pendingCustomTemplateName,
    name,
    teacher: CONFIG.docentePrincipal,
    scheduleSlots: finalSlots,
    weekPrefix: unitPrefix,
    evalSystem: university === 'UCV' ? 'ucv' : 'standard',
    ucvColumns: university === 'UCV' ? defaultUcvColumns() : undefined,
    passingGrade: notaMinAprob,
    practices: defaultPractices(),
    description: `${name} — ${facultad} (${escuela}).`,
    exams: [],
    weeks: Array.from({ length: 16 }, (_, i) => ({
      id: makeId(`wk${i + 1}`), weekNumber: i + 1, label: `${unitPrefix} ${i + 1}`,
      title: university === 'UNFV' ? `Tema de Semana ${i + 1}` : `Tema ${i + 1}`,
      summary: 'Sesión universitaria.', formula: '', youtubeUrl: '', resources: [], status: 'published'
    }))
  }));
  saveAcademyState();
  toggleCourseCreatorDrawer();
  uiState.teacherUniTab = university;
  if (typeof applyUniversityAtmosphere === 'function') applyUniversityAtmosphere(university);
  uiState.classroomCourseId = newId;
  uiState.classroomWeekIdx = 0;
  renderAuthenticatedShell();
  showMitagiToast(`Aula ${code} (${university}) creada.`);
}

function duplicateCourse(courseId) {
  const src = db.courses.find(c => c.id === courseId);
  if (!src) return;
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = makeId('crs');
  copy.section = `${copy.section || 'A'} (Copia)`;
  db.courses.push(normalizeCourseMetadata(copy));
  db.grades[copy.id] = {};
  db.attendance[copy.id] = {};
  saveAcademyState();
  renderAuthenticatedShell();
  showMitagiToast(`Aula "${src.name}" duplicada (sin alumnos).`);
}

function deleteCourse(courseId) {
  const src = db.courses.find(c => c.id === courseId);
  if (!src) return;
  if (!confirm(`¿Eliminar el aula "${src.name} (${src.section})"?`)) return;
  db.courses = db.courses.filter(c => c.id !== courseId);
  if (uiState.classroomCourseId === courseId) uiState.classroomCourseId = db.courses[0]?.id || '';
  if (uiState.gradeCourseId === courseId) uiState.gradeCourseId = db.courses[0]?.id || '';
  if (uiState.attCourseId === courseId) uiState.attCourseId = db.courses[0]?.id || '';
  saveAcademyState();
  renderAuthenticatedShell();
  showMitagiToast(`Aula "${src.name}" eliminada.`);
}

function addCustomWeekToActiveCourse() {
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  if (!c) return;
  const n = c.weeks.length + 1;
  const prefix = c.university === 'UNFV' ? 'Semana' : (c.weekPrefix || 'Tema');
  c.weeks.push({ id: makeId(`wk${n}`), weekNumber: n, label: `${prefix} ${n}`, title: `${getUnitLabel(c.university, false)} ${n}`, summary: 'Contenido de sesión.', formula: '', youtubeUrl: '', resources: [], status: 'published' });
  uiState.classroomWeekIdx = c.weeks.length - 1;
  saveAcademyState();
  renderClassroomTab();
  showMitagiToast(`${getUnitLabel(c.university, false)} añadido.`);
}

function previewInlineFormula() {
  const inp = document.getElementById('ewFormula');
  const box = document.getElementById('ewFormulaPreview');
  if (inp && box) renderLatexInto(box, inp.value);
}

function saveInlineWeekEdit() {
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  const wk = c?.weeks?.[uiState.classroomWeekIdx];
  if (!wk) return;
  wk.label = document.getElementById('ewLabel').value.trim() || wk.label;
  wk.title = document.getElementById('ewTitle').value.trim() || wk.title;
  const sumEl = document.getElementById('ewSummary');
  if (sumEl) wk.summary = sumEl.value.trim() || wk.summary;
  wk.youtubeUrl = document.getElementById('ewYoutube').value.trim();
  wk.formula = document.getElementById('ewFormula').value.trim();
  saveAcademyState();
  renderClassroomTab();
  showMitagiToast(`${getUnitLabel(c.university, false)} actualizado.`);
}

function handleInlineMaterialUpload(e) {
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  const wk = c?.weeks?.[uiState.classroomWeekIdx];
  if (!wk) return;
  const files = Array.from(e.target.files || []);
  if (!files.length) return;
  files.forEach(file => {
    const n = (file.name || '').toLowerCase();
    const kind = n.endsWith('.pdf') ? 'PDF'
      : (n.endsWith('.ppt') || n.endsWith('.pptx')) ? 'PPTX'
      : /\.(png|jpg|jpeg|webp)$/i.test(n) ? 'Imagen' : 'Documento';
    const blobUrl = URL.createObjectURL(file);
    wk.resources.push({ id: makeId('res'), kind, title: file.name, url: blobUrl });
  });
  e.target.value = '';
  saveAcademyState();
  renderClassroomTab();
  showMitagiToast(`${files.length} archivo(s) adjuntado(s) al tema.`);
}

function addInlineLinkResource() {
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  const wk = c?.weeks?.[uiState.classroomWeekIdx];
  if (!wk) return;
  const kind = document.getElementById('ewResKind')?.value || 'PDF';
  const titleEl = document.getElementById('ewResTitle');
  const urlEl = document.getElementById('ewResUrl');
  const title = titleEl?.value.trim();
  const url = urlEl?.value.trim() || '';
  if (!title) { showMitagiToast('Escribe un nombre para el material.'); return; }
  wk.resources.push({ id: makeId('res'), kind, title, url });
  if (titleEl) titleEl.value = '';
  if (urlEl) urlEl.value = '';
  saveAcademyState();
  renderClassroomTab();
  showMitagiToast('Material agregado al tema.');
}

function removeInlineWeekResource(resId) {
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  const wk = c?.weeks?.[uiState.classroomWeekIdx];
  if (!wk) return;
  wk.resources = (wk.resources || []).filter(r => r.id !== resId);
  saveAcademyState();
  renderClassroomTab();
}

function addInlineWeekResource() {
  document.getElementById('ewResTitle')?.focus();
}

function deleteActiveWeek() {
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  if (!c || c.weeks.length <= 1) return;
  c.weeks.splice(uiState.classroomWeekIdx, 1);
  uiState.classroomWeekIdx = Math.max(0, uiState.classroomWeekIdx - 1);
  saveAcademyState();
  renderClassroomTab();
}

function toggleCurrentWeekCompleted() {
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  const wk = c?.weeks?.[uiState.classroomWeekIdx];
  if (!c || !wk) return;
  const list = db.completedWeeks[c.id] || [];
  db.completedWeeks[c.id] = list.includes(wk.id) ? list.filter(x => x !== wk.id) : [...list, wk.id];
  saveAcademyState();
  renderClassroomTab();
}

function openResourceItem(url, title) {
  if (url) { window.open(url, '_blank', 'noopener'); return; }
  showMitagiToast(`"${title}" aún no tiene enlace asignado.`);
}

// ==================== TAB 3: HORARIOS SEMANALES ====================
function setScheduleViewMode(mode) {
  uiState.scheduleViewMode = mode === 'calendar' ? 'calendar' : 'cards';
  document.getElementById('btnSchModeCards')?.classList.toggle('bg-[#0a1628]', uiState.scheduleViewMode === 'cards');
  document.getElementById('btnSchModeCards')?.classList.toggle('text-white', uiState.scheduleViewMode === 'cards');
  document.getElementById('btnSchModeCards')?.classList.toggle('bg-slate-100', uiState.scheduleViewMode !== 'cards');
  document.getElementById('btnSchModeCal')?.classList.toggle('bg-[#0a1628]', uiState.scheduleViewMode === 'calendar');
  document.getElementById('btnSchModeCal')?.classList.toggle('text-white', uiState.scheduleViewMode === 'calendar');
  document.getElementById('btnSchModeCal')?.classList.toggle('bg-slate-100', uiState.scheduleViewMode !== 'calendar');
  renderScheduleTab();
}

function getTodayDayName() {
  const map = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  return map[new Date().getDay()] || '';
}

function isSlotNow(slot) {
  if (!slot || slot.day !== getTodayDayName()) return false;
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return slot.start <= hhmm && hhmm <= slot.end;
}

function hasCourseClassToday(course) {
  const today = getTodayDayName();
  if (!today || !course) return false;
  const slots = (course.scheduleSlots && course.scheduleSlots.length)
    ? course.scheduleSlots
    : (course.horario && course.horario !== 'Por definir' ? parseHorarioTextToSlots(course.horario, course.aulaModalidad) : []);
  return slots.some(s => s.day === today);
}

function formatCourseScheduleBadge(course) {
  const slots = (course?.scheduleSlots && course.scheduleSlots.length)
    ? course.scheduleSlots
    : (course?.horario && course.horario !== 'Por definir' ? parseHorarioTextToSlots(course.horario, course.aulaModalidad) : []);
  if (!slots.length) return (course?.horario && course.horario !== 'Por definir') ? course.horario : 'Sin horario';
  const abbr = { Lunes: 'Lun', Martes: 'Mar', Miércoles: 'Mié', Jueves: 'Jue', Viernes: 'Vie', Sábado: 'Sáb' };
  const order = { Lunes: 1, Martes: 2, Miércoles: 3, Jueves: 4, Viernes: 5, Sábado: 6 };
  return slots.slice().sort((a, b) => (order[a.day] || 9) - (order[b.day] || 9) || String(a.start || '').localeCompare(String(b.start || '')))
    .slice(0, 2)
    .map(s => `${abbr[s.day] || s.day} ${s.start}–${s.end}`)
    .join(' · ') + (slots.length > 2 ? '…' : '');
}

function setScheduleDayFilter(day) {
  uiState.scheduleDayFilter = day || 'ALL';
  document.querySelectorAll('#scheduleDayFilterBar [data-schday]').forEach(btn => {
    const active = btn.getAttribute('data-schday') === uiState.scheduleDayFilter;
    btn.classList.toggle('bg-[#0a1628]', active);
    btn.classList.toggle('text-white', active);
    btn.classList.toggle('bg-slate-100', !active);
    btn.classList.toggle('text-slate-800', !active);
  });
  renderScheduleTab();
}

function openCourseFromSchedule(courseId) {
  uiState.classroomCourseId = courseId;
  uiState.classroomSelected = true;
  uiState.classroomWeekIdx = 0;
  switchWorkspaceTab('classroom');
}

function printScheduleView() {
  window.print();
}

function renderScheduleGeneralTable(courses) {
  const wrap = document.getElementById('scheduleGeneralTableWrap');
  if (!wrap) return;
  if (typeof renderScheduleCalendarGrid === 'function') {
    wrap.innerHTML = renderScheduleCalendarGrid(courses, uiState.scheduleDayFilter || 'ALL');
  }
}

function syncCourseHorarioText(course) {
  if (!course) return;
  const order = { Lunes: 1, Martes: 2, Miércoles: 3, Jueves: 4, Viernes: 5, Sábado: 6 };
  const slots = (course.scheduleSlots || []).slice().sort((a, b) => {
    const da = order[a.day] || 9, dbb = order[b.day] || 9;
    return da !== dbb ? da - dbb : String(a.start || '').localeCompare(String(b.start || ''));
  });
  course.horario = slots.length
    ? slots.map(s => `${s.day} (${s.start} - ${s.end})`).join(', ')
    : 'Por definir';
}

function renderScheduleTab() {
  document.getElementById('btnToggleScheduleForm')?.classList.toggle('hidden', !isStaffRole());
  const board = document.getElementById('scheduleGridBoard');
  if (!db.courses.length) {
    document.getElementById('scheduleSlotForm')?.classList.add('hidden');
    if (board) {
      board.className = 'block';
      renderEmptyCoursesState('scheduleGridBoard', uiState.uniFilter);
    }
    const gWrap = document.getElementById('scheduleGeneralTableWrap');
    if (gWrap) gWrap.innerHTML = '';
    return;
  }
  const cSel = document.getElementById('schCourseSelect');
  if (cSel) {
    cSel.innerHTML = db.courses.map(c => `<option value="${esc(c.id)}">${esc(c.code)} — ${esc(c.name)}</option>`).join('');
    if (!db.courses.some(c => c.id === cSel.value)) cSel.value = db.courses[0].id;
  }
  if (typeof createGlassDropdown === 'function') {
    createGlassDropdown('schCourseDropdown', {
      searchable: true,
      value: cSel?.value || db.courses[0]?.id || '',
      options: db.courses.map(c => ({
        value: c.id,
        label: `${c.code} — ${c.name}`,
        badge: c.university,
        badgeClass: (UNIVERSITIES[c.university] || UNIVERSITIES.UNFV).badgeClass
      })),
      onChange: (val) => { if (cSel) cSel.value = val; }
    });
    const tSel = document.getElementById('schTypeSelect');
    createGlassDropdown('schTypeDropdown', {
      value: tSel?.value || 'Teoría',
      options: ['Teoría', 'Práctica', 'Laboratorio', 'Asesoría'].map(k => ({ value: k, label: k })),
      onChange: (val) => { if (tSel) tSel.value = val; }
    });
  }

  let courses = getFilteredCourses();
  courses.forEach(c => {
    if ((!c.scheduleSlots || !c.scheduleSlots.length) && c.horario && c.horario !== 'Por definir') {
      const parsed = parseHorarioTextToSlots(c.horario, c.aulaModalidad);
      if (parsed.length) c.scheduleSlots = parsed;
    }
  });
  const modFilter = document.getElementById('schModalityFilter')?.value || 'ALL';
  if (modFilter !== 'ALL') {
    courses = courses.filter(c => `${c.aulaModalidad || ''} ${(c.scheduleSlots || []).map(s => s.room).join(' ')}`.toLowerCase().includes(modFilter.toLowerCase()));
  }
  if (!board) return;

  if (uiState.scheduleViewMode === 'calendar' && typeof renderScheduleCalendarGrid === 'function') {
    board.className = 'block';
    board.innerHTML = renderScheduleCalendarGrid(courses);
    return;
  }
  const allDays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const dayFilter = uiState.scheduleDayFilter && uiState.scheduleDayFilter !== 'ALL' ? uiState.scheduleDayFilter : null;
  const days = dayFilter ? [dayFilter] : allDays;
  const todayName = getTodayDayName();
  board.className = dayFilter ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4';

  board.innerHTML = days.map((day, dIdx) => {
    const items = [];
    courses.forEach(c => {
      (c.scheduleSlots || []).forEach(sl => {
        if (sl.day === day) items.push({ course: c, slot: sl });
      });
    });
    items.sort((a, b) => (a.slot.start || '').localeCompare(b.slot.start || ''));
    const isToday = day === todayName;

    return `
      <div class="stagger-item mitagi-card p-5 space-y-3 ${isToday ? 'ring-2 ring-emerald-500/40' : ''}" style="--stagger-i:${dIdx}">
        <div class="flex items-center justify-between pb-2 border-b border-slate-200">
          <div class="flex items-center gap-2">
            <h3 class="font-display font-bold text-base text-slate-900">${day}</h3>
            ${isToday ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">HOY</span>' : ''}
          </div>
          <span class="font-mono-tech text-xs text-slate-500">${items.length} clase(s)</span>
        </div>
        <div class="space-y-2.5">
          ${items.map(({ course, slot }) => {
            const u = UNIVERSITIES[course.university] || UNIVERSITIES.UNMSM;
            const liveNow = isSlotNow(slot);
            return `
              <div class="p-3 rounded-xl ${liveNow ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-200'} border space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="px-2 py-0.5 rounded text-xs font-bold ${u.badgeClass}">${esc(course.university)}</span>
                  <span class="px-2 py-0.5 rounded bg-slate-200/80 text-slate-700 text-[11px] font-semibold">${esc(slot.kind || 'Teoría')}</span>
                  ${liveNow ? '<span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">EN CURSO</span>' : ''}
                  <span class="font-mono-tech text-xs font-bold text-slate-800">${esc(slot.start)} – ${esc(slot.end)}</span>
                </div>
                <p onclick="openCourseFromSchedule('${esc(course.id)}')" class="font-bold text-xs text-slate-900 hover:text-[#1d4ed8] cursor-pointer">${esc(course.code)} · ${esc(course.name)}</p>
                <div class="flex items-center justify-between text-xs text-slate-600">
                  <span>${esc(slot.room)}</span>
                  ${isStaffRole() ? `<div class="flex items-center gap-2"><button type="button" onclick="editScheduleSlot('${esc(course.id)}', '${esc(slot.id)}')" title="Editar" class="text-[#1d4ed8] font-bold">✎</button><button type="button" onclick="removeScheduleSlot('${esc(course.id)}', '${esc(slot.id)}')" title="Eliminar" class="text-rose-600 font-bold">✕</button></div>` : ''}
                </div>
              </div>`;
          }).join('') || '<p class="text-xs text-slate-500 py-2">Sin clases programadas.</p>'}
        </div>
      </div>`;
  }).join('');
  renderScheduleGeneralTable(courses);
}

function toggleScheduleSlotForm() {
  const form = document.getElementById('scheduleSlotForm');
  if (!form) return;
  const opening = form.classList.contains('hidden');
  if (opening && document.getElementById('schEditSlotId')) document.getElementById('schEditSlotId').value = '';
  form.classList.toggle('hidden');
}

function editScheduleSlot(courseId, slotId) {
  const c = db.courses.find(x => x.id === courseId);
  const sl = c?.scheduleSlots?.find(s => s.id === slotId);
  if (!c || !sl) return;
  const form = document.getElementById('scheduleSlotForm');
  if (form) form.classList.remove('hidden');
  document.getElementById('schEditSlotId').value = `${courseId}::${slotId}`;
  document.getElementById('schCourseSelect').value = courseId;
  document.getElementById('schTypeSelect').value = sl.kind || 'Teoría';
  document.getElementById('schStartInput').value = sl.start || '18:00';
  document.getElementById('schEndInput').value = sl.end || '20:00';
  document.getElementById('schRoomInput').value = sl.room || '';
  document.querySelectorAll('input[name="schDays"]').forEach(el => { el.checked = el.value === sl.day; });
  renderScheduleTab();
}

function addScheduleSlot() {
  const editToken = document.getElementById('schEditSlotId')?.value || '';
  const cId = document.getElementById('schCourseSelect')?.value;
  const kind = document.getElementById('schTypeSelect')?.value || 'Teoría';
  const days = Array.from(document.querySelectorAll('input[name="schDays"]:checked')).map(el => el.value);
  const start = document.getElementById('schStartInput')?.value;
  const end = document.getElementById('schEndInput')?.value;
  const room = document.getElementById('schRoomInput')?.value.trim();
  const c = db.courses.find(x => x.id === cId);
  if (!c) { showMitagiToast('Selecciona un curso válido.'); return; }
  if (!days.length) { showMitagiToast('Selecciona al menos un día de la semana.'); return; }
  if (!start || !end || start >= end) { showMitagiToast('La hora de fin debe ser mayor a la hora de inicio.'); return; }
  if (!room) { showMitagiToast('Ingresa el aula o ambiente.'); return; }

  if (editToken.includes('::')) {
    const [oldCid, oldSid] = editToken.split('::');
    const oldC = db.courses.find(x => x.id === oldCid);
    if (oldC) {
      oldC.scheduleSlots = (oldC.scheduleSlots || []).filter(s => s.id !== oldSid);
      syncCourseHorarioText(oldC);
    }
  }

  let hasConflict = false;
  if (!c.scheduleSlots) c.scheduleSlots = [];
  days.forEach(day => {
    const conflict = db.courses.some(other =>
      (other.scheduleSlots || []).some(s => s.day === day && !(end <= s.start || start >= s.end))
    );
    if (conflict) hasConflict = true;
    c.scheduleSlots.push({ id: makeId('sl'), day, kind, start, end, room });
  });
  syncCourseHorarioText(c);

  if (hasConflict) showMitagiToast('Aviso: cruce de horario detectado con otra cátedra.');
  else showMitagiToast(editToken ? 'Horario actualizado.' : `${days.length} bloque(s) de horario guardados (${kind}).`);

  if (document.getElementById('schEditSlotId')) document.getElementById('schEditSlotId').value = '';
  document.querySelectorAll('input[name="schDays"]:checked').forEach(el => { el.checked = false; });
  if (document.getElementById('schRoomInput')) document.getElementById('schRoomInput').value = '';
  saveAcademyState();
  document.getElementById('scheduleSlotForm')?.classList.add('hidden');
  renderScheduleTab();
}

function removeScheduleSlot(courseId, slotId) {
  const c = db.courses.find(x => x.id === courseId);
  if (!c) return;
  c.scheduleSlots = (c.scheduleSlots || []).filter(s => s.id !== slotId);
  syncCourseHorarioText(c);
  saveAcademyState();
  renderScheduleTab();
}

// ==================== TAB 4: SISTEMA DE NOTAS (40/30/30 + SUSTITUTORIO) ====================
function renderGradesTab() {
  const staff = isStaffRole();
  document.getElementById('teacherGradesPanel')?.classList.toggle('hidden', !staff);
  document.getElementById('studentGradesPanel')?.classList.toggle('hidden', staff);
  if (staff) renderTeacherGradesPanel();
  else renderStudentGradesBoleta();
}

function renderTeacherGradesPanel() {
  const courses = getFilteredCourses();
  const picker = document.getElementById('gradePickerView');
  const workspace = document.getElementById('gradeWorkspaceView');
  if (!courses.length) {
    picker?.classList.remove('hidden');
    workspace?.classList.add('hidden');
    renderEmptyCoursesState('gradeGroupedCards', uiState.uniFilter);
    return;
  }
  if (!courses.some(c => c.id === uiState.gradeCourseId)) uiState.gradeCourseId = courses[0]?.id || '';

  if (!uiState.gradeSelected) {
    picker?.classList.remove('hidden');
    workspace?.classList.add('hidden');
    renderGroupedCourseCards('gradeGroupedCards', 'selectGradeCourseCard', 'grades');
    return;
  }

  picker?.classList.add('hidden');
  workspace?.classList.remove('hidden');

  const course = courses.find(c => c.id === uiState.gradeCourseId);
  const titleEl = document.getElementById('gradeActiveCourseTitle');
  if (titleEl && course) titleEl.textContent = `[${course.university}] ${course.code} — ${course.name}`;
  const isUcv = course?.evalSystem === 'ucv' || course?.university === 'UCV';
  document.getElementById('stdGradeActions')?.classList.toggle('hidden', isUcv);
  document.getElementById('ucvGradeActions')?.classList.toggle('hidden', !isUcv);

  const roster = getCourseRosterStudents(course.id);
  let sumAvg = 0, gradedCnt = 0, passedCnt = 0, sustCnt = 0;

  if (isUcv) {
    if (!Array.isArray(course.ucvColumns) || !course.ucvColumns.length) {
      course.ucvColumns = defaultUcvColumns();
    }
    const cols = course.ucvColumns;
    document.getElementById('gradeTableHead').innerHTML = `
      <tr class="bg-[#0a1628] text-white uppercase tracking-wider">
        <th class="py-2.5 px-3">#</th>
        <th class="py-2.5 px-3">Estudiante</th>
        ${cols.map(col => `<th class="py-2.5 px-2 text-center">${esc(col.label)}</th>`).join('')}
        <th class="py-2.5 px-3 text-center">Prom. Final</th>
        <th class="py-2.5 px-3 text-center">Estado</th>
      </tr>`;

    document.getElementById('gradeTableBody').innerHTML = roster.map((stu, i) => {
      const entry = ((db.grades[course.id] || {})[stu.id]) || { ucvScores: {}, note: '' };
      const sum = computeUniversityGrade(course, stu.id);
      if (sum.average !== null) { sumAvg += sum.average; gradedCnt++; if (sum.status === 'Aprobado') passedCnt++; }
      const badge = sum.status === 'Aprobado' ? 'bg-emerald-100 text-emerald-800'
        : sum.status === 'En riesgo' ? 'bg-amber-100 text-amber-800'
        : sum.status === 'Desaprobado' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700';

      return `
        <tr>
          <td class="py-2 px-3 font-mono-tech text-slate-500">${i + 1}</td>
          <td class="py-2 px-3 font-bold">${esc(stu.name)}<span class="block text-xs font-normal text-slate-500">${esc(stu.code)}</span></td>
          ${cols.map(col => `
            <td class="py-1.5 px-1.5 text-center">
              <input type="number" min="0" max="20" step="0.5" value="${entry.ucvScores?.[col.key] ?? ''}"
                onchange="setUcvScore('${esc(stu.id)}', '${esc(col.key)}', this.value)"
                class="w-16 rounded-lg border border-slate-300 px-1.5 py-1 text-xs font-mono text-center">
            </td>`).join('')}
          <td class="py-2 px-3 text-center font-mono-tech font-bold text-sm">${sum.average ?? '—'}</td>
          <td class="py-2 px-3 text-center"><span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${badge}">${esc(sum.status)}</span></td>
        </tr>`;
    }).join('') || '<tr><td colspan="12" class="py-6 text-center text-slate-500">Sin estudiantes inscritos.</td></tr>';

    document.getElementById('gradeCourseKpis').innerHTML = `
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200"><span class="block text-xs text-slate-600">Alumnos UCV</span><strong class="font-mono-tech text-lg">${roster.length}</strong></div>
      <div class="p-3 rounded-xl bg-blue-50 border border-blue-200"><span class="block text-xs text-blue-800">Promedio Salón</span><strong class="font-mono-tech text-lg text-blue-900">${gradedCnt ? (sumAvg / gradedCnt).toFixed(2) : '—'}</strong></div>
      <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><span class="block text-xs text-emerald-800">Aprobados</span><strong class="font-mono-tech text-lg text-emerald-900">${passedCnt} (${gradedCnt ? Math.round((passedCnt / gradedCnt) * 100) : 0}%)</strong></div>
      <div class="p-3 rounded-xl bg-amber-50 border border-amber-200"><span class="block text-xs text-amber-800">Evaluaciones</span><strong class="font-mono-tech text-lg text-amber-900">${cols.length} columnas</strong></div>
    `;
    return;
  }

  const practices = course.practices || defaultPractices();
  const hasSusti = course.university !== 'UNFV';
  const minAp = Number(course.notaMinAprob ?? 10.5);
  const gradeColorCls = (val) => (val === null || val === undefined || val === '' || Number.isNaN(Number(val)))
    ? '' : (Number(val) >= minAp ? 'grade-pass' : 'grade-fail');

  document.getElementById('gradeTableHead').innerHTML = `
    <tr class="bg-[#0a1628] text-white uppercase tracking-wider">
      <th class="py-2.5 px-3">#</th>
      <th class="py-2.5 px-3 sticky-stu-col">Estudiante</th>
      ${practices.map(p => p.kind === 'expo'
        ? `<th class="py-2.5 px-2 text-center bg-[#c2410c]/90">
             <span>${esc(p.name)}</span>
             <button type="button" onclick="openExpoRubricPanel('${esc(p.id)}')" class="block mx-auto mt-0.5 px-2 py-0.5 rounded bg-white/20 hover:bg-white/30 text-[10px] font-bold">Rúbrica C1–C7</button>
           </th>`
        : `<th class="py-2.5 px-2 text-center">${esc(p.name)}</th>`).join('')}
      <th class="py-2.5 px-2 text-center bg-blue-950">Prom. Práct.</th>
      <th class="py-2.5 px-2 text-center">PA</th>
      <th class="py-2.5 px-2 text-center">EP</th>
      <th class="py-2.5 px-2 text-center">EF</th>
      ${hasSusti ? '<th class="py-2.5 px-2 text-center bg-amber-950">Susti</th>' : ''}
      <th class="py-2.5 px-2 text-center">Promedio</th>
      <th class="py-2.5 px-2 text-center">Aplaz.</th>
      <th class="py-2.5 px-2 text-center bg-slate-800">Nota Final</th>
      <th class="py-2.5 px-2 text-center">En Letras</th>
      <th class="py-2.5 px-3 text-center">Condición</th>
    </tr>`;

  document.getElementById('gradeTableBody').innerHTML = roster.map((stu, i) => {
    const entry = ((db.grades[course.id] || {})[stu.id]) || { practices: {}, pa: '', ep: '', ef: '', sust: '', aplazados: '', note: '' };
    const sum = computeUniversityGrade(course, stu.id);
    if (sum.average !== null) { sumAvg += sum.average; gradedCnt++; if (sum.status === 'APROBADO') passedCnt++; }
    if (sum.sustReplaced) sustCnt++;

    const badge = sum.status === 'APROBADO' ? 'bg-emerald-100 text-emerald-800'
      : sum.status === 'INHABILITADO' ? 'bg-rose-200 text-rose-900'
      : sum.status === 'DESAPROBADO' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700';

    const flash = uiState.lastSustStudentId === stu.id && sum.sustReplaced ? 'subst-flash' : '';
    const epTag = sum.sustReplaced === 'ep' ? `<span class="block text-[10px] font-bold text-emerald-700">→ ${sum.epEff}</span>` : '';
    const efTag = sum.sustReplaced === 'ef' ? `<span class="block text-[10px] font-bold text-emerald-700">→ ${sum.efEff}</span>` : '';

    return `
      <tr>
        <td class="py-2 px-3 font-mono-tech text-slate-500">${i + 1}</td>
        <td class="py-2 px-3 font-bold">${esc(stu.name)}<span class="block text-xs font-normal text-slate-500">${esc(stu.code)}</span></td>
        ${practices.map(p => `
          <td class="py-1.5 px-1 text-center">
            <input type="number" min="0" max="20" step="0.5" value="${entry.practices?.[p.id] ?? ''}"
              onchange="setPracticeScore('${esc(stu.id)}', '${esc(p.id)}', this.value)"
              class="w-12 rounded-lg border border-slate-300 px-1 py-1 text-xs font-mono text-center ${gradeColorCls(entry.practices?.[p.id])}">
          </td>`).join('')}
        <td class="py-2 px-2 text-center font-mono-tech bg-blue-50/60 ${gradeColorCls(sum.pp)}">${sum.pp ?? '—'}</td>
        <td class="py-1.5 px-1 text-center">
          <input type="number" min="0" max="20" step="0.5" value="${entry.pa ?? ''}"
            onchange="setExamScore('${esc(stu.id)}', 'pa', this.value)"
            class="w-12 rounded-lg border border-slate-300 px-1 py-1 text-xs font-mono text-center ${gradeColorCls(entry.pa)}">
        </td>
        <td class="py-1.5 px-1 text-center">
          <input type="number" min="0" max="20" step="0.5" value="${entry.ep ?? ''}"
            onchange="setExamScore('${esc(stu.id)}', 'ep', this.value)"
            class="w-12 rounded-lg border border-slate-300 px-1 py-1 text-xs font-mono text-center ${sum.sustReplaced === 'ep' ? 'line-through text-slate-400' : gradeColorCls(entry.ep)}">
          ${epTag}
        </td>
        <td class="py-1.5 px-1 text-center">
          <input type="number" min="0" max="20" step="0.5" value="${entry.ef ?? ''}"
            onchange="setExamScore('${esc(stu.id)}', 'ef', this.value)"
            class="w-12 rounded-lg border border-slate-300 px-1 py-1 text-xs font-mono text-center ${sum.sustReplaced === 'ef' ? 'line-through text-slate-400' : gradeColorCls(entry.ef)}">
          ${efTag}
        </td>
        ${hasSusti ? `<td class="py-1.5 px-1 text-center bg-amber-50/50">
          <input type="number" min="0" max="20" step="0.5" value="${entry.sust ?? ''}" placeholder="—"
            onchange="setExamScore('${esc(stu.id)}', 'sust', this.value)"
            class="w-12 rounded-lg border border-amber-300 px-1 py-1 text-xs font-mono text-center font-bold ${gradeColorCls(entry.sust)}">
          ${sum.sustReplaced ? `<span class="block text-[10px] font-bold text-amber-800 ${flash}">Reempl. ${sum.sustReplaced.toUpperCase()}</span>` : ''}
        </td>` : ''}
        <td class="py-2 px-2 text-center font-mono-tech font-bold ${gradeColorCls(sum.average)}">${sum.average ?? '—'}</td>
        <td class="py-1.5 px-1 text-center">
          <input type="number" min="0" max="20" step="0.5" value="${entry.aplazados ?? ''}" placeholder="—"
            onchange="setExamScore('${esc(stu.id)}', 'aplazados', this.value)"
            class="w-12 rounded-lg border border-slate-300 px-1 py-1 text-xs font-mono text-center ${gradeColorCls(entry.aplazados)}">
        </td>
        <td class="py-2 px-2 text-center font-mono-tech font-bold text-sm bg-slate-50 ${flash} ${gradeColorCls(sum.notaFinal)}">${sum.notaFinal ?? '—'}</td>
        <td class="py-2 px-2 text-center text-[11px] font-semibold text-slate-700">${esc(sum.enLetras || '—')}</td>
        <td class="py-2 px-3 text-center"><span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${badge}">${esc(sum.status)}</span></td>
      </tr>`;
  }).join('') || '<tr><td colspan="16" class="py-6 text-center text-slate-500">Sin estudiantes inscritos.</td></tr>';

  document.getElementById('gradeCourseKpis').innerHTML = `
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200"><span class="block text-xs text-slate-600">Alumnos</span><strong class="font-mono-tech text-lg">${roster.length}</strong></div>
    <div class="p-3 rounded-xl bg-blue-50 border border-blue-200"><span class="block text-xs text-blue-800">Promedio Salón</span><strong class="font-mono-tech text-lg text-blue-900">${gradedCnt ? (sumAvg / gradedCnt).toFixed(2) : '—'}</strong></div>
    <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><span class="block text-xs text-emerald-800">Aprobados</span><strong class="font-mono-tech text-lg text-emerald-900">${passedCnt} (${gradedCnt ? Math.round((passedCnt / gradedCnt) * 100) : 0}%)</strong></div>
    ${hasSusti
      ? `<div class="p-3 rounded-xl bg-amber-50 border border-amber-200"><span class="block text-xs text-amber-800">Con Sustitutorio</span><strong class="font-mono-tech text-lg text-amber-900">${sustCnt}</strong></div>`
      : `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200"><span class="block text-xs text-rose-800">Desaprobados</span><strong class="font-mono-tech text-lg text-rose-900">${Math.max(0, gradedCnt - passedCnt)}</strong></div>`}
  `;
  document.getElementById('btnExportGradeUnfv')?.classList.toggle('hidden', !(isStaffRole() && course.university === 'UNFV'));
  document.getElementById('btnAddExpoPractice')?.classList.toggle('hidden', !(isStaffRole() && course.university === 'UNFV'));
  if (course.university === 'UNFV' && !uiState.activeExpoPracticeId) {
    const firstExpo = (course.practices || []).find(p => p.kind === 'expo');
    if (firstExpo) uiState.activeExpoPracticeId = firstExpo.id;
  }
  if (typeof renderExpoRubricPanel === 'function') renderExpoRubricPanel();
  if (typeof applyUniversityAtmosphere === 'function') applyUniversityAtmosphere(course.university);
  document.getElementById('btnAulaAddExpoPractice')?.classList.toggle('hidden', c.university !== 'UNFV');
  if (c.university === 'UNFV') {
    if (!uiState.activeExpoPracticeId) {
      const firstExpo = (c.practices || []).find(p => p.kind === 'expo');
      if (firstExpo) uiState.activeExpoPracticeId = firstExpo.id;
    }
    if (typeof renderExpoRubricPanel === 'function') renderExpoRubricPanel();
  } else {
    document.getElementById('aulaExpoRubricPanel')?.classList.add('hidden');
  }
  safeIcons();
}

function selectGradeCourseCard(id) {
  uiState.gradeCourseId = id;
  uiState.gradeSelected = true;
  renderTeacherGradesPanel();
  triggerCardReveal('gradeWorkspaceView');
}
function backToGradePicker() {
  uiState.gradeSelected = false;
  renderTeacherGradesPanel();
}
function onGradeCourseChange(id) { uiState.gradeCourseId = id; renderTeacherGradesPanel(); }

function ensureGradeEntry(cId, stuId) {
  if (!db.grades[cId]) db.grades[cId] = {};
  if (!db.grades[cId][stuId]) db.grades[cId][stuId] = { practices: {}, ep: null, ef: null, sust: null, note: '' };
  return db.grades[cId][stuId];
}

function setPracticeScore(stuId, pId, val) {
  const entry = ensureGradeEntry(uiState.gradeCourseId, stuId);
  if (val === '') delete entry.practices[pId];
  else entry.practices[pId] = Math.max(0, Math.min(20, Number(val)));
  saveAcademyState();
  renderTeacherGradesPanel();
}

function setExamScore(stuId, field, val) {
  const entry = ensureGradeEntry(uiState.gradeCourseId, stuId);
  entry[field] = val === '' ? null : Math.max(0, Math.min(20, Number(val)));
  uiState.lastSustStudentId = field === 'sust' ? stuId : null;
  saveAcademyState();
  renderTeacherGradesPanel();
}

function addPracticeColumn() {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  if (!c) return;
  if (!c.practices) c.practices = defaultPractices();
  const n = c.practices.length + 1;
  c.practices.push({ id: `pc${n}`, name: `PC ${n}` });
  saveAcademyState();
  renderTeacherGradesPanel();
}

function removePracticeColumn() {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  if (!c || !c.practices || c.practices.length <= 1) return;
  c.practices.pop();
  saveAcademyState();
  renderTeacherGradesPanel();
}

function setUcvScore(stuId, colKey, val) {
  const entry = ensureGradeEntry(uiState.gradeCourseId, stuId);
  if (!entry.ucvScores) entry.ucvScores = {};
  if (val === '') delete entry.ucvScores[colKey];
  else entry.ucvScores[colKey] = Math.max(0, Math.min(20, Number(val)));
  saveAcademyState();
  renderTeacherGradesPanel();
}

function addUcvColumn() {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  if (!c) return;
  if (!Array.isArray(c.ucvColumns)) c.ucvColumns = defaultUcvColumns();
  const nextNum = c.ucvColumns.length + 1;
  const label = prompt('Nombre de la nueva evaluación UCV (ej. T4, PC2, Exposición):', `T${nextNum - 2}`);
  if (!label || !label.trim()) return;
  c.ucvColumns.push({ key: makeId('ucv'), label: label.trim() });
  saveAcademyState();
  renderTeacherGradesPanel();
  showMitagiToast(`Evaluación "${label.trim()}" añadida.`);
}

function renameUcvColumn() {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  if (!c || !Array.isArray(c.ucvColumns) || !c.ucvColumns.length) return;
  const listStr = c.ucvColumns.map((col, idx) => `${idx + 1}. ${col.label}`).join('\n');
  const idxStr = prompt(`¿Qué número de columna deseas renombrar?\n${listStr}`, String(c.ucvColumns.length));
  const idx = Number(idxStr) - 1;
  if (Number.isNaN(idx) || idx < 0 || idx >= c.ucvColumns.length) return;
  const newName = prompt('Nuevo nombre para la columna:', c.ucvColumns[idx].label);
  if (!newName || !newName.trim()) return;
  c.ucvColumns[idx].label = newName.trim();
  saveAcademyState();
  renderTeacherGradesPanel();
}

function removeUcvColumn() {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  if (!c || !Array.isArray(c.ucvColumns) || c.ucvColumns.length <= 1) return;
  c.ucvColumns.pop();
  saveAcademyState();
  renderTeacherGradesPanel();
}

function renderStudentGradesBoleta() {
  const box = document.getElementById('studentGradesBoleta');
  if (!box) return;
  const sess = uiState.session || {};
  const stu = getCurrentStudentRecord();
  if (!stu) {
    box.innerHTML = `
      <div class="p-6 rounded-xl border border-slate-200 text-center space-y-2">
        <i class="fa-solid fa-user-graduate text-3xl text-slate-400"></i>
        <h3 class="font-display text-lg font-bold text-slate-900">Aún no estás matriculado en ningún aula</h3>
        <p class="text-xs text-slate-600">Cuando tu docente registre tu código <strong>${esc(sess.studentCode || sess.username || '')}</strong> en un curso, verás aquí tus notas y asistencia.</p>
      </div>`;
    return;
  }

  const uniCode = stu.uni || sess.uni || 'UNFV';
  const enrolled = db.courses.filter(c => (stu.courses || []).includes(c.id) && (!uniCode || uniCode === 'TODAS' || c.university === uniCode));
  const initials = String(stu.name || 'AL').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const avatarHtml = sess.avatarUrl
    ? `<img src="${esc(sess.avatarUrl)}" alt="" class="w-14 h-14 rounded-2xl object-cover border-2 border-white shadow">`
    : `<div class="w-14 h-14 rounded-2xl bg-slate-900 text-white font-display font-bold text-lg flex items-center justify-center shadow">${esc(initials)}</div>`;

  const faculty = sess.faculty || (enrolled[0] ? normalizeCourseMetadata(enrolled[0]).facultad : '');
  const school = sess.school || (enrolled[0] ? normalizeCourseMetadata(enrolled[0]).escuela : '');
  const cycle = sess.cycle || (enrolled[0] ? normalizeCourseMetadata(enrolled[0]).ciclo : '');

  box.innerHTML = `
    <div class="rounded-2xl p-5 bg-gradient-to-r from-[#0a1628] via-[#13294b] to-[#1e3a5f] text-white shadow-lg space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3.5">
          ${avatarHtml}
          <div>
            <span class="font-mono-tech text-[10px] font-bold tracking-wider uppercase text-sky-300">CARNÉ UNIVERSITARIO DIGITAL · ${esc(UNIVERSITIES[uniCode]?.fullName || uniCode)}</span>
            <h3 class="font-display text-xl font-bold text-white leading-tight">${esc(stu.name)}</h3>
            <p class="text-xs text-slate-200 font-mono-tech">Código: <strong>${esc(stu.code)}</strong> · ${esc(stu.email || sess.email || '')}</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          ${getUniLogoSvg(uniCode, 40)}
          <button type="button" onclick="window.print()" class="no-print px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5">
            <i class="fa-solid fa-print"></i><span>Imprimir / PDF</span>
          </button>
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3 border-t border-white/15 text-[11px]">
        <div><span class="block text-slate-300">Facultad</span><strong>${esc(faculty || '—')}</strong></div>
        <div><span class="block text-slate-300">Escuela</span><strong>${esc(school || '—')}</strong></div>
        <div><span class="block text-slate-300">Ciclo / Docente</span><strong>${esc(cycle || '—')} · ${esc(CONFIG.docentePrincipal)}</strong></div>
      </div>
    </div>

    ${enrolled.map(rawCourse => {
      const c = normalizeCourseMetadata(rawCourse);
      const entry = ((db.grades[c.id] || {})[stu.id]) || { practices: {}, pa: null, ep: null, ef: null, sust: null };
      const sum = computeUniversityGrade(c, stu.id);
      const stUpper = String(sum.status || '').toUpperCase();
      const badge = stUpper === 'APROBADO' ? 'bg-emerald-100 text-emerald-800'
        : stUpper === 'EN RIESGO' ? 'bg-amber-100 text-amber-800'
        : (stUpper === 'DESAPROBADO' || stUpper === 'INHABILITADO') ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700';

      let simHtml = '';
      if (sum.evalSystem !== 'ucv' && (sum.ef === null || sum.ef === undefined)) {
        const wPp = Number(c.pesos?.pp ?? 0.3);
        const wPa = Number(c.pesos?.pa ?? 0.1);
        const wEp = Number(c.pesos?.ep ?? 0.3);
        const wEf = Number(c.pesos?.ef ?? 0.3);
        const minAp = Number(c.notaMinAprob ?? 10.5);
        const accumulated = (Number(sum.pp ?? 0) * wPp) + (Number(sum.pa ?? 0) * wPa) + (Number(sum.epEff ?? 0) * wEp);
        if (wEf > 0) {
          const need = Number(((minAp - accumulated) / wEf).toFixed(1));
          if (need <= 0) {
            simHtml = `<div class="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">¡Ya alcanzaste el puntaje mínimo aprobatorio (${minAp})!</div>`;
          } else if (need <= 20) {
            simHtml = `<div class="px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold">Simulador: necesitas sacar <strong>${need.toFixed(1)}</strong> en el Examen Final para aprobar con ${minAp}.</div>`;
          } else {
            const sustNote = c.university !== 'UNFV' ? ' (puedes apoyarte en el Sustitutorio)' : '';
            simHtml = `<div class="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">Con las notas actuales necesitarías ${need.toFixed(1)} en el Final${sustNote}.</div>`;
          }
        }
      }

      const practicesRow = (sum.evalSystem !== 'ucv' && Array.isArray(c.practices) && c.practices.length)
        ? `<div class="flex flex-wrap gap-1.5 text-[11px]">${c.practices.map(p => `<span class="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono-tech"><strong>${esc(p.name)}:</strong> ${esc(entry.practices?.[p.id] ?? '—')}</span>`).join('')}</div>`
        : '';

      const detailGrid = sum.evalSystem === 'ucv'
        ? `<div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            ${(c.ucvColumns || defaultUcvColumns()).map(col => `
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <span class="block text-slate-600">${esc(col.label)}</span>
                <strong class="font-mono-tech text-base">${sum.ucvScores?.[col.key] ?? '—'}</strong>
              </div>`).join('')}
          </div>`
        : (c.university === 'UNFV'
          ? `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200"><span class="block text-slate-600">Prácticas</span><strong class="font-mono-tech text-base">${sum.pp ?? '—'}</strong></div>
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200"><span class="block text-slate-600">PA</span><strong class="font-mono-tech text-base">${sum.pa ?? '—'}</strong></div>
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200"><span class="block text-slate-600">Parcial</span><strong class="font-mono-tech text-base">${sum.epEff ?? '—'}</strong></div>
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200"><span class="block text-slate-600">Final</span><strong class="font-mono-tech text-base">${sum.efEff ?? '—'}</strong></div>
            </div>`
          : `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200"><span class="block text-slate-600">Prácticas (40%)</span><strong class="font-mono-tech text-base">${sum.pp ?? '—'}</strong></div>
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200"><span class="block text-slate-600">Parcial (30%)</span><strong class="font-mono-tech text-base">${sum.epEff ?? '—'}</strong>${sum.sustReplaced === 'ep' ? '<span class="block text-xs font-bold text-amber-700">Sustituido</span>' : ''}</div>
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200"><span class="block text-slate-600">Final (30%)</span><strong class="font-mono-tech text-base">${sum.efEff ?? '—'}</strong>${sum.sustReplaced === 'ef' ? '<span class="block text-xs font-bold text-amber-700">Sustituido</span>' : ''}</div>
              <div class="p-2.5 rounded-lg bg-amber-50 border border-amber-200"><span class="block text-amber-800">Sustitutorio</span><strong class="font-mono-tech text-base">${sum.sust ?? '—'}</strong></div>
            </div>`);

      return `
        <div class="p-4 rounded-xl border border-slate-200 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div><span class="font-mono-tech text-xs font-bold text-[#1d4ed8]">${esc(c.university)} · ${esc(c.code)}</span><h4 class="font-display font-bold text-base">${esc(c.name)}</h4></div>
            <div class="flex items-center gap-2">
              <strong class="font-mono-tech text-xl">${sum.average ?? '—'}</strong>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${badge}">${esc(sum.status)}</span>
            </div>
          </div>
          ${practicesRow}
          ${detailGrid}
          ${simHtml}
        </div>`;
    }).join('') || '<div class="p-4 rounded-xl border border-slate-200 text-xs text-slate-500 text-center">No tienes cursos registrados todavía.</div>'}`;
}

// ==================== TAB 5: ASISTENCIA + EXCEL + REPORTE ====================
function renderAttendanceTab() {
  const staff = isStaffRole();
  document.getElementById('teacherAttendancePanel')?.classList.toggle('hidden', !staff);
  document.getElementById('studentAttendancePanel')?.classList.toggle('hidden', staff);
  if (staff) renderTeacherAttendancePanel();
  else renderStudentAttendancePanel();
}

function renderTeacherAttendancePanel() {
  const courses = getFilteredCourses();
  const wSel = document.getElementById('attWeekSelect');
  const picker = document.getElementById('attPickerView');
  const workspace = document.getElementById('attWorkspaceView');
  if (!courses.length) {
    picker?.classList.remove('hidden');
    workspace?.classList.add('hidden');
    renderEmptyCoursesState('attGroupedCards', uiState.uniFilter);
    return;
  }
  if (!wSel) return;
  if (!courses.some(c => c.id === uiState.attCourseId)) uiState.attCourseId = courses[0]?.id || '';

  if (!uiState.attSelected) {
    picker?.classList.remove('hidden');
    workspace?.classList.add('hidden');
    renderGroupedCourseCards('attGroupedCards', 'selectAttCourseCard', 'attendance');
    return;
  }

  picker?.classList.add('hidden');
  workspace?.classList.remove('hidden');

  const course = courses.find(c => c.id === uiState.attCourseId);
  const titleEl = document.getElementById('attActiveCourseTitle');
  if (titleEl && course) titleEl.textContent = `[${course.university}] ${course.code} — ${course.name}`;
  const slots = getCourseSessionSlots(course);
  if (uiState.attWeekIdx >= slots.length) uiState.attWeekIdx = Math.max(0, slots.length - 1);
  wSel.innerHTML = slots.map((sl, idx) => `<option value="${idx}">${esc(sl.label)} — ${esc(sl.title)}</option>`).join('');
  wSel.value = String(uiState.attWeekIdx);

  const activeSlot = slots[uiState.attWeekIdx];
  const dInp = document.getElementById('attDateInput');
  if (dInp && activeSlot) dInp.value = (db.sessionDates || {})[`${course.id}:${activeSlot.key}`] || '';

  const weeks = course.weeks || [];
  const fromSel = document.getElementById('repWeekFrom');
  const toSel = document.getElementById('repWeekTo');
  if (fromSel && toSel && weeks.length) {
    const opts = weeks.map((w, idx) => `<option value="${idx}">${esc(w.label)}</option>`).join('');
    fromSel.innerHTML = opts;
    toSel.innerHTML = opts;
    toSel.value = String(weeks.length - 1);
  }

  syncReportConfigInputs();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
}

function syncReportConfigInputs() {
  const cfg = db.reportConfig || {};
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
  setVal('repWeightP', cfg.weights?.P ?? 100);
  setVal('repWeightT', cfg.weights?.T ?? 75);
  setVal('repWeightJ', cfg.weights?.J ?? 100);
  setVal('repWeightF', cfg.weights?.F ?? 0);
  setVal('repMinPercent', cfg.minPercent ?? 70);
  setVal('repTitleInput', cfg.title || 'Reporte Oficial de Asistencia');
  setVal('repCycleInput', cfg.cycle || '');
  setVal('repSignerInput', cfg.signer || CONFIG.docentePrincipal);
  setChk('repColCode', cfg.cols?.code ?? true);
  setChk('repColUni', cfg.cols?.uni ?? true);
  setChk('repColWeekly', cfg.cols?.weekly ?? true);
  setChk('repColTotals', cfg.cols?.totals ?? true);
  setChk('repColPercent', cfg.cols?.percent ?? true);
  setChk('repColStatus', cfg.cols?.status ?? true);
}

function updateReportConfigFromUI() {
  const num = (id, def) => { const v = Number(document.getElementById(id)?.value); return Number.isNaN(v) ? def : Math.max(0, Math.min(100, v)); };
  db.reportConfig = {
    weights: { P: num('repWeightP', 100), T: num('repWeightT', 75), J: num('repWeightJ', 100), F: num('repWeightF', 0) },
    minPercent: num('repMinPercent', 70),
    title: document.getElementById('repTitleInput')?.value || 'Reporte Oficial de Asistencia',
    cycle: document.getElementById('repCycleInput')?.value || '',
    signer: document.getElementById('repSignerInput')?.value || CONFIG.docentePrincipal,
    footerNote: db.reportConfig?.footerNote || 'Generado desde Intranet MITAGI.',
    cols: {
      code: Boolean(document.getElementById('repColCode')?.checked),
      uni: Boolean(document.getElementById('repColUni')?.checked),
      weekly: Boolean(document.getElementById('repColWeekly')?.checked),
      totals: Boolean(document.getElementById('repColTotals')?.checked),
      percent: Boolean(document.getElementById('repColPercent')?.checked),
      status: Boolean(document.getElementById('repColStatus')?.checked)
    }
  };
  saveAcademyState();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
}

function selectAttCourseCard(id) {
  uiState.attCourseId = id;
  uiState.attWeekIdx = 0;
  uiState.attSelected = true;
  renderTeacherAttendancePanel();
  triggerCardReveal('attWorkspaceView');
}
function backToAttPicker() {
  uiState.attSelected = false;
  renderTeacherAttendancePanel();
}
function onAttendanceFilterChange() {
  uiState.attWeekIdx = Number(document.getElementById('attWeekSelect').value || 0);
  renderTeacherAttendancePanel();
}

function saveAttendanceSessionDate() {
  const c = db.courses.find(x => x.id === uiState.attCourseId);
  const slots = c ? getCourseSessionSlots(c) : [];
  const sl = slots[uiState.attWeekIdx];
  if (c && sl) { db.sessionDates[`${c.id}:${sl.key}`] = document.getElementById('attDateInput').value; saveAcademyState(); }
}

function renderAttendanceRosterTable() {
  const c = db.courses.find(x => x.id === uiState.attCourseId);
  const slots = c ? getCourseSessionSlots(c) : [];
  const sl = slots[uiState.attWeekIdx];
  if (!c || !sl) return;
  const roster = getCourseRosterStudents(c.id);
  let cntP = 0, cntT = 0, cntJ = 0, cntF = 0;

  document.getElementById('attendanceTableBody').innerHTML = roster.map((stu, idx) => {
    const cur = getAttendanceSlotValue(c, sl, stu.id);
    if (cur === 'P') cntP++; else if (cur === 'T') cntT++; else if (cur === 'J') cntJ++; else if (cur === 'F') cntF++;
    const metrics = computeUnfvAttendanceMetrics(c, stu.id);
    return `
      <tr>
        <td class="py-2.5 px-3 font-mono-tech text-slate-500">${idx + 1}</td>
        <td class="py-2.5 px-3 font-bold">${esc(stu.name)}</td>
        <td class="py-2.5 px-3 font-mono-tech text-slate-600">${esc(stu.code)} · ${esc(stu.uni)}</td>
        <td class="py-2 px-3 text-center"><div class="inline-flex gap-1">${['P', 'T', 'J', 'F'].map(s => `<button type="button" onclick="setStudentAttendance('${esc(stu.id)}','${s}')" class="att-pill ${cur === s ? `active-${s}` : ''}">${s}</button>`).join('')}</div></td>
        <td class="py-2.5 px-3 text-center font-mono-tech font-bold">
          <span>${metrics.pctAsist}%</span>
          <span class="block text-[10px] text-slate-500">F.Eq: ${metrics.faltasEquiv}/${metrics.totalSes}</span>
          ${metrics.inhabilitado ? '<span class="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">INHABILITADO</span>' : ''}
        </td>
        <td class="py-2.5 px-3 text-right space-x-2">
          <button type="button" onclick="editStudentInline('${esc(stu.id)}')" class="text-[#1d4ed8] font-bold">Editar</button>
          <button type="button" onclick="removeStudentFromCourse('${esc(stu.id)}')" class="text-rose-600 font-bold">Quitar</button>
        </td>
      </tr>`;
  }).join('') || '<tr><td colspan="6" class="py-6 text-center text-slate-500">Sin estudiantes inscritos.</td></tr>';

  document.getElementById('attSummaryKpis').innerHTML = `
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200"><span class="block text-xs text-slate-600">Total</span><strong class="font-mono-tech text-base">${roster.length}</strong></div>
    <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><span class="block text-xs text-emerald-800">Presentes</span><strong class="font-mono-tech text-base text-emerald-800">${cntP}</strong></div>
    <div class="p-3 rounded-xl bg-amber-50 border border-amber-200"><span class="block text-xs text-amber-800">Tardanzas</span><strong class="font-mono-tech text-base text-amber-800">${cntT}</strong></div>
    <div class="p-3 rounded-xl bg-sky-50 border border-sky-200"><span class="block text-xs text-sky-800">Justificados</span><strong class="font-mono-tech text-base text-sky-800">${cntJ}</strong></div>
    <div class="p-3 rounded-xl bg-rose-50 border border-rose-200"><span class="block text-xs text-rose-800">Faltas</span><strong class="font-mono-tech text-base text-rose-800">${cntF}</strong></div>
  `;
  document.getElementById('btnAulaAddExpoPractice')?.classList.toggle('hidden', c.university !== 'UNFV');
  if (c.university === 'UNFV') {
    if (!uiState.activeExpoPracticeId) {
      const firstExpo = (c.practices || []).find(p => p.kind === 'expo');
      if (firstExpo) uiState.activeExpoPracticeId = firstExpo.id;
    }
    if (typeof renderExpoRubricPanel === 'function') renderExpoRubricPanel();
  } else {
    document.getElementById('aulaExpoRubricPanel')?.classList.add('hidden');
  }
  safeIcons();
}

function setStudentAttendance(stuId, status) {
  const c = db.courses.find(x => x.id === uiState.attCourseId);
  const slots = c ? getCourseSessionSlots(c) : [];
  const sl = slots[uiState.attWeekIdx];
  if (!c || !sl) return;
  setAttendanceSlotValue(c, sl, stuId, status);
  saveAcademyState();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
}

function editStudentInline(stuId) {
  const stu = db.students.find(s => s.id === stuId);
  if (!stu) return;
  const newName = prompt('Apellidos y Nombres:', stu.name);
  if (newName === null) return;
  const newCode = prompt('Código del estudiante:', stu.code || '');
  if (newCode === null) return;
  if (newName.trim()) stu.name = newName.trim();
  if (newCode.trim()) stu.code = newCode.trim();
  saveAcademyState();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
  showMitagiToast('Datos del estudiante actualizados.');
}

function sortCourseRosterAZ() {
  db.students.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es'));
  saveAcademyState();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
  showMitagiToast('Lista ordenada alfabéticamente (A-Z).');
}

function markAllStudentsAttendance(status) {
  const c = db.courses.find(x => x.id === uiState.attCourseId);
  const slots = c ? getCourseSessionSlots(c) : [];
  const sl = slots[uiState.attWeekIdx];
  if (!c || !sl) return;
  getCourseRosterStudents(c.id).forEach(s => { setAttendanceSlotValue(c, sl, s.id, status); });
  saveAcademyState();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
  showMitagiToast(`Todos marcados como ${status} en ${sl.label}.`);
}

function toggleAddStudentBox() { document.getElementById('addStudentInlineForm')?.classList.toggle('hidden'); }

function submitNewStudentRoster() {
  const name = document.getElementById('nsName').value.trim();
  const code = document.getElementById('nsCode').value.trim() || String(Math.floor(20260000 + Math.random() * 8999));
  const uni = document.getElementById('nsUni').value || 'UNMSM';
  if (!name) return;
  db.students.unshift({ id: makeId('st'), name, code, uni, email: `${code}@${UNIVERSITIES[uni]?.domain || 'mitagi.edu.pe'}`, provider: 'local', courses: [uiState.attCourseId] });
  document.getElementById('nsName').value = '';
  document.getElementById('nsCode').value = '';
  saveAcademyState();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
}

function removeStudentFromCourse(stuId) {
  const s = db.students.find(x => x.id === stuId);
  if (!s) return;
  s.courses = (s.courses || []).filter(c => c !== uiState.attCourseId);
  saveAcademyState();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
}

function renderStudentAttendancePanel() {
  const box = document.getElementById('studentAttendanceCards');
  if (!box) return;
  const stu = getCurrentStudentRecord();
  if (!stu) {
    box.innerHTML = '<div class="mitagi-card p-6 text-center text-xs text-slate-500">Aún no estás matriculado en ningún aula.</div>';
    return;
  }
  const enrolled = db.courses.filter(c => (stu.courses || []).includes(c.id));
  box.innerHTML = enrolled.map(rawCourse => {
    const c = normalizeCourseMetadata(rawCourse);
    const m = computeUnfvAttendanceMetrics(c, stu.id);
    const slots = getCourseSessionSlots(c);
    const inRisk = !m.inhabilitado && m.totalSes > 0 && (m.faltasEquiv / m.totalSes) >= 0.20;
    const statusLabel = m.inhabilitado ? 'INHABILITADO' : (inRisk ? 'EN RIESGO' : 'HABILITADO');
    const badge = m.inhabilitado ? 'bg-rose-100 text-rose-800' : (inRisk ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800');
    const barColor = m.inhabilitado ? 'bg-rose-600' : (inRisk ? 'bg-amber-500' : 'bg-emerald-600');
    const pills = slots.map(sl => {
      const val = getAttendanceSlotValue(c, sl, stu.id);
      const cls = val === 'P' ? 'bg-emerald-600 text-white'
        : val === 'T' ? 'bg-amber-600 text-white'
        : val === 'J' ? 'bg-sky-600 text-white'
        : val === 'F' ? 'bg-rose-600 text-white'
        : 'bg-slate-200 text-slate-600';
      return `<span class="px-2.5 py-1 rounded-lg text-xs font-mono-tech font-bold ${cls}">${esc(sl.label)}: ${esc(val || '—')}</span>`;
    }).join('');
    return `
      <div class="mitagi-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">${getUniLogoSvg(c.university, 36)}<div><span class="font-mono-tech text-xs font-bold text-[#1d4ed8]">${esc(c.university)} · ${esc(c.code)}</span><h3 class="font-display font-bold text-base">${esc(c.name)}</h3><p class="text-[11px] text-slate-500">${esc(c.horario || 'Horario por definir')}</p></div></div>
          <div class="flex items-center gap-2"><strong class="font-mono-tech text-lg">${m.pctAsist}%</strong><span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${badge}">${statusLabel}</span></div>
        </div>
        <div class="space-y-1.5">
          <div class="flex justify-between text-[11px] text-slate-500 font-mono-tech"><span>Asistencia oficial (mín. 70%)</span><span>F.Eq: ${m.faltasEquiv} / ${m.totalSes}</span></div>
          <div class="relative w-full h-2.5 rounded-full bg-slate-200 overflow-visible" role="progressbar" aria-valuenow="${Math.max(0, Math.min(100, Number(m.pctAsist) || 0))}" aria-valuemin="0" aria-valuemax="100" aria-label="Asistencia oficial">
            <div class="h-full rounded-full ${barColor} transition-all" style="width:${Math.max(0, Math.min(100, Number(m.pctAsist) || 0))}%"></div>
            <span class="absolute top-[-3px] bottom-[-3px] w-[2px] bg-slate-900/70 rounded-full" style="left:70%" title="Límite mínimo 70%"></span>
          </div>
          <div class="flex justify-between text-[10px] font-medium ${m.inhabilitado ? 'text-rose-700' : (inRisk ? 'text-amber-700' : 'text-emerald-700')}">
            <span>${m.inhabilitado ? 'Límite superado (menos del 70%)' : (inRisk ? 'En zona de riesgo — cuida tus faltas' : 'Margen disponible sobre el mínimo')}</span>
            <span class="font-mono-tech text-slate-500">Meta ≥ 70%</span>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5">${pills}</div>
      </div>`;
  }).join('') || '<div class="mitagi-card p-6 text-center text-xs text-slate-500">Sin cursos matriculados.</div>';
  if (typeof renderScheduleGeneralTable === 'function') renderScheduleGeneralTable(enrolled);
}

// ==================== TAB 6: SOPORTE ADMIN (DC CORP) ====================
function switchSupportSubTab(sub) {
  const isAdmin = uiState.session?.role === 'admin';
  const target = (sub === 'server' && !isAdmin) ? 'users' : (sub || (isAdmin ? 'server' : 'users'));
  uiState.supportSubTab = target;
  const panes = { server: 'supPaneServer', users: 'supPaneUsers', audit: 'supPaneAudit', tools: 'supPaneTools' };
  Object.entries(panes).forEach(([k, id]) => document.getElementById(id)?.classList.toggle('hidden', k !== target));
  document.querySelectorAll('#supportSubTabs .sup-subtab-btn').forEach(btn => {
    const key = btn.getAttribute('data-suptab');
    if (key === 'server') btn.classList.toggle('hidden', !isAdmin);
    const active = key === target;
    btn.classList.toggle('bg-[#0a1628]', active);
    btn.classList.toggle('text-white', active);
    btn.classList.toggle('text-slate-700', !active);
  });
}

function openCreateUserModal() { document.getElementById('createUserModal')?.classList.remove('hidden'); }
function closeCreateUserModal() { document.getElementById('createUserModal')?.classList.add('hidden'); }
function openBulkUsersModal() { document.getElementById('bulkUsersModal')?.classList.remove('hidden'); }
function closeBulkUsersModal() { document.getElementById('bulkUsersModal')?.classList.add('hidden'); }

function renderSupportTab() {
  const isAdmin = uiState.session?.role === 'admin';
  switchSupportSubTab(uiState.supportSubTab || (isAdmin ? 'server' : 'users'));
  if (isAdmin) loadAdminMetrics();
  loadManagedUsers();
  loadAuditLog();
}

function addAdminNotice() {
  const university = document.getElementById('noticeUniInput').value || 'TODAS';
  const title = document.getElementById('noticeTitleInput').value.trim();
  const body = document.getElementById('noticeBodyInput').value.trim();
  if (!title || !body) return;
  db.notices.unshift({ id: makeId('nt'), university, title, date: new Date().toISOString().slice(0, 10), body });
  document.getElementById('noticeTitleInput').value = '';
  document.getElementById('noticeBodyInput').value = '';
  saveAcademyState();
  showMitagiToast('Aviso publicado.');
}

let lastBulkCredentials = [];
let cachedManagedUsers = [];
let cachedAuditLogs = [];
const adminMetricsHistory = [];

function fmtBytes(b) {
  const n = Number(b || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1073741824) return `${(n / 1048576).toFixed(1)} MB`;
  return `${(n / 1073741824).toFixed(2)} GB`;
}

function fmtUptime(sec) {
  const s = Number(sec || 0);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : `${h}h ${m}m`;
}

function renderAdminSparkline() {
  const box = document.getElementById('adminSparkline');
  if (!box || !adminMetricsHistory.length) return;
  const w = 260, h = 56, pts = adminMetricsHistory;
  const line = (key, color) => {
    if (pts.length === 1) return `<circle cx="10" cy="${h - (pts[0][key] / 100) * (h - 8) - 4}" r="3" fill="${color}"/>`;
    const d = pts.map((p, i) => `${(i / (pts.length - 1)) * (w - 8) + 4},${h - (p[key] / 100) * (h - 8) - 4}`).join(' ');
    return `<polyline fill="none" stroke="${color}" stroke-width="2" points="${d}"/>`;
  };
  const last = pts[pts.length - 1];
  box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" class="w-full h-14">${line('ram', '#1d4ed8')}${line('cpu', '#059669')}</svg><span class="ml-2 text-[11px] font-mono-tech text-slate-600 whitespace-nowrap">RAM ${last.ram}% · CPU ${last.cpu}%</span>`;
}

let adminLiveTimer = null;

function healthBar(pct) {
  const cls = pct > 85 ? 'bg-rose-500' : (pct >= 65 ? 'bg-amber-500' : 'bg-emerald-500');
  return `<div class="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden mt-1.5"><div class="h-full ${cls} transition-all duration-500" style="width:${Math.min(100, Math.max(0, pct))}%"></div></div>`;
}

function toggleAdminLiveMonitor() {
  const btn = document.getElementById('adminLiveToggle');
  if (adminLiveTimer) {
    clearInterval(adminLiveTimer);
    adminLiveTimer = null;
    if (btn) btn.innerHTML = '<span class="w-2 h-2 rounded-full bg-slate-400"></span><span>En vivo (10s)</span>';
    return;
  }
  loadAdminMetrics();
  adminLiveTimer = setInterval(() => {
    const tab = document.getElementById('tabSupport');
    if (!tab || tab.classList.contains('hidden')) {
      clearInterval(adminLiveTimer);
      adminLiveTimer = null;
      if (btn) btn.innerHTML = '<span class="w-2 h-2 rounded-full bg-slate-400"></span><span>En vivo (10s)</span>';
      return;
    }
    loadAdminMetrics();
  }, 10000);
  if (btn) btn.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span><span>En vivo (ON)</span>';
}

async function loadAdminMetrics(btn) {
  const sec = document.getElementById('adminMetricsSection');
  if (!sec) return;
  if (uiState.session?.role !== 'admin') { sec.classList.add('hidden'); return; }
  sec.classList.remove('hidden');
  const icon = btn?.querySelector('i');
  if (icon) icon.classList.add('fa-spin');
  try {
    const res = await apiFetch('/api/admin/metrics');
    if (!res.ok) return;
    const m = await res.json();
    document.getElementById('kpiCpu').innerHTML = `${m.loadPct}% <span class="text-xs font-normal text-slate-500">(${m.cpus} núcleos · ${m.loadavg[0].toFixed(2)})</span>${healthBar(m.loadPct)}`;
    document.getElementById('kpiRam').innerHTML = `${m.usedPct}% <span class="text-xs font-normal text-slate-500">(${fmtBytes(m.usedBytes)} / ${fmtBytes(m.totalBytes)} · Node ${fmtBytes(m.nodeRssBytes)})</span>${healthBar(m.usedPct)}`;
    document.getElementById('kpiDb').innerHTML = `${fmtBytes(m.db.fileBytes)} <span class="text-xs font-normal text-slate-500">(${m.db.counts.users} cuentas · ${(db.courses || []).length} cursos)</span>`;
    document.getElementById('kpiUptime').innerHTML = `${fmtUptime(m.uptimeSec)} <span class="text-xs font-normal text-slate-500">(Node ${m.nodeVersion})</span>`;

    adminMetricsHistory.push({ ram: m.usedPct, cpu: m.loadPct });
    if (adminMetricsHistory.length > 20) adminMetricsHistory.shift();
    renderAdminSparkline();

    const c = m.db.counts;
    const tblEl = document.getElementById('adminDbTables');
    if (tblEl) tblEl.textContent = `Modo: ${m.db.journalMode} · Usuarios: ${c.users} (Admin ${c.admins} · Docente ${c.docentes} · Est. ${c.estudiantes}) · Auditoría: ${c.auditLogs} · Estado: ${fmtBytes(c.appStateBytes)}`;

    const bEl = document.getElementById('adminBackupsList');
    if (bEl) {
      bEl.innerHTML = (m.db.backups || []).map(b => `
        <div class="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
          <span class="font-mono-tech">${esc(b.name)} (${fmtBytes(b.bytes)})</span>
          <a href="/api/admin/backups/${encodeURIComponent(b.name)}" class="px-2.5 py-0.5 rounded-full bg-[#b91c3c] hover:bg-[#9f1239] text-white font-bold">Descargar</a>
        </div>`).join('') || '<p class="text-slate-500">Sin backups aún.</p>';
    }
  } catch {} finally {
    if (icon) icon.classList.remove('fa-spin');
  }
}

async function triggerAdminBackup(btn) {
  const orig = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'Creando...'; }
  try {
    const res = await apiFetch('/api/admin/backup', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { showMitagiToast(data.error || 'Error al crear backup.'); return; }
    showMitagiToast(`Backup creado y descargando: ${data.file}`);
    loadAdminMetrics();
    const a = document.createElement('a');
    a.href = `/api/admin/backups/${encodeURIComponent(data.file)}`;
    a.download = data.file;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch { showMitagiToast('Error de conexión.'); } finally {
    if (btn) { btn.disabled = false; btn.textContent = orig; }
  }
}

window.downloadInstantSqliteBackup = triggerAdminBackup;

async function triggerAdminVacuum(btn) {
  const orig = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'Optimizando...'; }
  try {
    const res = await apiFetch('/api/admin/db/vacuum', { method: 'POST' });
    if (!res.ok) { showMitagiToast('No se pudo optimizar la BD.'); return; }
    showMitagiToast('Base de datos optimizada (VACUUM).');
    loadAdminMetrics();
  } catch { showMitagiToast('Error de conexión.'); } finally {
    if (btn) { btn.disabled = false; btn.textContent = orig; }
  }
}

function copyStudentWaMsg(username, pass) {
  const msg = `Hola, tus credenciales para la Intranet MITAGI son:\nUsuario: ${username}\nContraseña temporal: ${pass}\nAl ingresar te pedirá cambiarla por una personal.`;
  navigator.clipboard?.writeText(msg).then(() => showMitagiToast('Mensaje para WhatsApp copiado.')).catch(() => showMitagiToast(msg));
}

function renderFilteredManagedUsers() {
  const tbody = document.getElementById('managedUsersTableBody');
  const box = document.getElementById('managedUsersList');
  if (!tbody && !box) return;
  const q = (document.getElementById('managedUsersSearch')?.value || '').trim().toLowerCase();
  const roleF = document.getElementById('managedUsersRoleFilter')?.value || 'ALL';
  const now = Date.now();
  const isAdmin = uiState.session?.role === 'admin';
  const list = cachedManagedUsers.filter(u => {
    if (roleF !== 'ALL' && u.role !== roleF) return false;
    if (q && !`${u.username} ${u.full_name} ${u.email || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const roleCls = {
    admin: 'bg-slate-900 text-white',
    docente: 'bg-blue-100 text-blue-800',
    estudiante: 'bg-slate-100 text-slate-700'
  };
  if (tbody) {
    tbody.innerHTML = list.map(u => {
      const locked = Number(u.locked_until || 0) > now;
      const ini = String(u.full_name || u.username || 'U').trim().split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase();
      const statusHtml = locked
        ? '<span class="inline-flex items-center gap-1.5 text-rose-700 font-semibold"><span class="w-2 h-2 rounded-full bg-rose-500"></span>Bloqueada</span>'
        : (u.active
          ? '<span class="inline-flex items-center gap-1.5 text-emerald-700 font-semibold"><span class="w-2 h-2 rounded-full bg-emerald-500"></span>Activo</span>'
          : '<span class="inline-flex items-center gap-1.5 text-slate-500 font-semibold"><span class="w-2 h-2 rounded-full bg-slate-400"></span>Inactivo</span>');
      const credCell = u.role === 'estudiante'
        ? (u.temp_password_hint
          ? `<div class="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 font-mono-tech text-[11px]">
              <span>${esc(u.temp_password_hint)}</span>
              <button type="button" title="Copiar clave" onclick="copyTempCredential('${esc(u.temp_password_hint)}')" class="text-amber-800 hover:text-amber-950"><i class="fa-regular fa-copy"></i></button>
              <button type="button" title="Copiar mensaje WhatsApp" onclick="copyStudentWaMsg('${esc(u.username)}','${esc(u.temp_password_hint)}')" class="text-emerald-700 hover:text-emerald-900"><i class="fa-brands fa-whatsapp"></i></button>
            </div>`
          : `<div class="inline-flex items-center gap-2"><span class="text-slate-500 text-[11px]">Clave personal</span><button type="button" onclick="resetManagedPassword(${Number(u.id)})" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] inline-flex items-center gap-1"><i class="fa-solid fa-key text-[10px]"></i><span>Nueva clave temp.</span></button></div>`)
        : `<button type="button" onclick="resetManagedPassword(${Number(u.id)})" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] inline-flex items-center gap-1"><i class="fa-solid fa-key text-[10px]"></i><span>Reset clave</span></button>`;
      return `
        <tr class="hover:bg-slate-50/80 transition">
          <td class="py-3 px-4">
            <div class="flex items-center gap-2.5">
              <span class="w-8 h-8 rounded-full bg-slate-800 text-white text-[11px] font-bold flex items-center justify-center shrink-0">${esc(ini)}</span>
              <div class="min-w-0">
                <p class="font-bold text-slate-900 truncate">${esc(u.full_name)}</p>
                <p class="text-[11px] font-mono-tech text-slate-500 truncate">${esc(u.username)}${u.email ? ` · ${esc(u.email)}` : ''}</p>
              </div>
            </div>
          </td>
          <td class="py-3 px-3"><span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${roleCls[u.role] || roleCls.estudiante}">${esc(u.role)}</span></td>
          <td class="py-3 px-3">${statusHtml}</td>
          <td class="py-3 px-3">${credCell}</td>
          <td class="py-3 px-4 text-right whitespace-nowrap">
            <div class="inline-flex items-center gap-1">
              ${locked ? `<button type="button" title="Desbloquear" onclick="unlockManagedUser(${Number(u.id)})" class="w-8 h-8 rounded-lg hover:bg-emerald-50 text-emerald-700"><i class="fa-solid fa-lock-open"></i></button>` : ''}
              ${isAdmin ? `<button type="button" title="Cambiar usuario" onclick="renameManagedUser(${Number(u.id)}, '${esc(u.username)}')" class="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-700"><i class="fa-solid fa-pen"></i></button>` : ''}
              <button type="button" title="Nueva clave temporal" onclick="resetManagedPassword(${Number(u.id)})" class="w-8 h-8 rounded-lg hover:bg-amber-50 text-amber-700"><i class="fa-solid fa-key"></i></button>
              <button type="button" title="${u.active ? 'Desactivar' : 'Activar'}" onclick="toggleManagedUser(${Number(u.id)}, ${u.active ? 0 : 1})" class="w-8 h-8 rounded-lg ${u.active ? 'hover:bg-rose-50 text-rose-700' : 'hover:bg-emerald-50 text-emerald-700'}"><i class="fa-solid fa-power-off"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('') || '<tr><td colspan="5" class="py-8 text-center text-slate-500">Sin usuarios que coincidan.</td></tr>';
  }
}

function copyTempCredential(text) {
  navigator.clipboard?.writeText(text).then(() => showMitagiToast('Clave copiada.')).catch(() => showMitagiToast(text));
}

async function renameManagedUser(id, currentUsername) {
  const next = prompt(`Nuevo nombre de usuario para "${currentUsername}" (3–40 caracteres):`, currentUsername);
  if (!next || next.trim() === currentUsername) return;
  try {
    const res = await apiFetch(`/api/auth/users/${id}`, { method: 'PATCH', body: JSON.stringify({ username: next.trim() }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { showMitagiToast(data.error || 'No se pudo cambiar el usuario.'); return; }
    if (uiState.session && Number(uiState.session.id) === Number(id)) {
      saveSession({ ...uiState.session, email: data.user.email || data.user.username });
    }
    showMitagiToast(`Usuario actualizado a "${data.user.username}".`);
    loadManagedUsers();
  } catch { showMitagiToast('Error de conexión.'); }
}

function exportAllStudentCredentialsCsv() {
  const students = (cachedManagedUsers || []).filter(u => u.role === 'estudiante');
  if (!students.length) { showMitagiToast('No hay alumnos registrados.'); return; }
  const escCsv = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = ['usuario,nombre,correo,clave_temporal,estado']
    .concat(students.map(u => [u.username, u.full_name, u.email || '', u.temp_password_hint || '(clave personal)', u.active ? 'activo' : 'inactivo'].map(escCsv).join(',')))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'credenciales_alumnos_mitagi.csv';
  a.click();
}

async function unlockManagedUser(id) {
  try {
    const res = await apiFetch(`/api/auth/users/${id}/unlock`, { method: 'POST' });
    if (!res.ok) { showMitagiToast('No se pudo desbloquear.'); return; }
    showMitagiToast('Cuenta desbloqueada.');
    loadManagedUsers();
  } catch { showMitagiToast('Error de conexión.'); }
}

async function loadManagedUsers() {
  const box = document.getElementById('managedUsersList');
  if (!box) return;
  try {
    const res = await apiFetch('/api/auth/users');
    if (!res.ok) {
      box.innerHTML = '<p class="text-slate-500">Solo docente o administrador pueden gestionar cuentas.</p>';
      return;
    }
    const data = await res.json();
    cachedManagedUsers = data.users || [];
    renderFilteredManagedUsers();
  } catch {
    box.innerHTML = '<p class="text-rose-600">Error al cargar cuentas.</p>';
  }
}

function showAccountResult(text) {
  const el = document.getElementById('newAccResult');
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('hidden', !text);
}

async function createManagedUser() {
  const username = document.getElementById('newAccUsername')?.value.trim();
  const full_name = document.getElementById('newAccFullName')?.value.trim();
  const role = document.getElementById('newAccRole')?.value || 'estudiante';
  const password = document.getElementById('newAccPassword')?.value || '';
  const email = document.getElementById('newAccEmail')?.value.trim() || '';
  if (!username || !full_name) {
    showMitagiToast('Completa usuario y nombre.');
    return;
  }
  const body = { username, full_name, role, email };
  if (password) body.password = password;
  try {
    const res = await apiFetch('/api/auth/users', { method: 'POST', body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showMitagiToast(data.error || 'No se pudo crear la cuenta.');
      return;
    }
    ['newAccUsername', 'newAccFullName', 'newAccPassword', 'newAccEmail'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    showAccountResult(`Cuenta ${data.user.username} creada. Contraseña temporal (se muestra una sola vez): ${data.temp_password || '(la que definiste)'}`);
    closeCreateUserModal();
    loadManagedUsers();
  } catch {
    showMitagiToast('Error de conexión al crear cuenta.');
  }
}

async function resetManagedPassword(id) {
  if (!confirm('¿Generar una contraseña temporal nueva para esta cuenta?')) return;
  try {
    const res = await apiFetch(`/api/auth/users/${id}/reset-password`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { showMitagiToast(data.error || 'No se pudo resetear.'); return; }
    showAccountResult(`Nueva contraseña temporal generada: ${data.temp_password}`);
    loadManagedUsers();
  } catch { showMitagiToast('Error de conexión.'); }
}

async function toggleManagedUser(id, active) {
  try {
    const res = await apiFetch(`/api/auth/users/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { showMitagiToast(data.error || 'No se pudo actualizar.'); return; }
    loadManagedUsers();
  } catch { showMitagiToast('Error de conexión.'); }
}

async function bulkCreateStudents() {
  const raw = document.getElementById('bulkStudentsText')?.value || '';
  const students = raw.split(/\r?\n/).map(l => l.split(/[,;\t]/).map(x => x.trim())).filter(p => p[0] && p[1])
    .map(p => ({ code: p[0], name: p[1], email: p[2] || '' }));
  if (!students.length) { showMitagiToast('Pega al menos una línea: código, nombre.'); return; }
  try {
    const res = await apiFetch('/api/auth/users/bulk', { method: 'POST', body: JSON.stringify({ students }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { showMitagiToast(data.error || 'No se pudo crear.'); return; }
    lastBulkCredentials = data.created || [];
    document.getElementById('bulkStudentsText').value = '';
    document.getElementById('bulkDownloadBtn')?.classList.toggle('hidden', !lastBulkCredentials.length);
    showAccountResult(`${lastBulkCredentials.length} cuentas creadas, ${(data.skipped || []).length} omitidas (ya existían). Descarga el CSV ahora: las contraseñas no se vuelven a mostrar.`);
    loadManagedUsers();
  } catch { showMitagiToast('Error de conexión.'); }
}

function downloadBulkCredentials() {
  if (!lastBulkCredentials.length) return;
  const csv = ['codigo,nombre,usuario,contrasena_temporal']
    .concat(lastBulkCredentials.map(r => [r.code, `"${String(r.name).replace(/"/g, '""')}"`, r.username, r.password].join(',')))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'credenciales_alumnos.csv';
  a.click();
  lastBulkCredentials = [];
  document.getElementById('bulkDownloadBtn')?.classList.add('hidden');
  showAccountResult('');
}

async function clearAcademicState() {
  if (!confirm('¿Vaciar todos los cursos, alumnos, notas y asistencia guardados? (Los usuarios y auditoría no se borran)')) return;
  db.courses = [];
  db.students = [];
  db.grades = {};
  db.attendance = {};
  db.notices = [];
  uiState.classroomCourseId = '';
  uiState.gradeCourseId = '';
  uiState.attCourseId = '';
  uiState.classroomSelected = false;
  uiState.gradeSelected = false;
  uiState.attSelected = false;
  saveAcademyState();
  try {
    await apiFetch('/api/academic/state', { method: 'PUT', body: JSON.stringify({ state: db }) });
    setSyncStatus('Guardado en servidor');
  } catch {}
  renderAuthenticatedShell();
  showMitagiToast('Cursos y alumnos vaciados. Plantillas listas.');
}

async function createAccountsForActiveCourse() {
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  if (!c) return;
  const roster = getCourseRosterStudents(c.id);
  if (!roster.length) {
    showMitagiToast('No hay alumnos inscritos en este curso.');
    return;
  }
  const students = roster.map(s => ({ code: s.code, name: s.name, email: s.email || '' }));
  try {
    const res = await apiFetch('/api/auth/users/bulk', { method: 'POST', body: JSON.stringify({ students }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showMitagiToast(data.error || 'No se pudieron crear las cuentas.');
      return;
    }
    lastBulkCredentials = data.created || [];
    if (lastBulkCredentials.length) {
      downloadBulkCredentials();
      showMitagiToast(`${lastBulkCredentials.length} cuentas creadas y CSV descargado.`);
    } else {
      showMitagiToast(`Todos los alumnos (${(data.skipped || []).length}) ya tenían cuenta.`);
    }
  } catch {
    showMitagiToast('Error de conexión al crear cuentas.');
  }
}

function renderFilteredAuditLogs() {
  const box = document.getElementById('auditLogList');
  if (!box) return;
  const f = document.getElementById('auditFilterSelect')?.value || 'ALL';
  const list = cachedAuditLogs.filter(l => {
    const a = String(l.action || '');
    if (f === 'FAILS') return /FAIL|LOCKED|UNLOCKED/.test(a);
    if (f === '2FA') return /2FA|TOTP/.test(a);
    if (f === 'USERS') return /USER_|BULK_|PASSWORD_|CREDENTIALS/.test(a);
    return true;
  });
  box.innerHTML = list.map(l => {
    const a = String(l.action || '');
    const evCls = /FAIL|LOCKED/.test(a) ? 'bg-rose-100 text-rose-800' : (/OK|UNLOCKED|CREATED/.test(a) ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700');
    return `
      <tr class="hover:bg-slate-50/80">
        <td class="py-2.5 px-4 text-slate-500 whitespace-nowrap">${esc(l.created_at || '')}</td>
        <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${evCls}">${esc(a)}</span></td>
        <td class="py-2.5 px-3 font-bold text-slate-800">${esc(l.username || '—')}</td>
        <td class="py-2.5 px-3 text-slate-600">${esc(l.details || '—')}</td>
        <td class="py-2.5 px-4 text-right text-slate-500 whitespace-nowrap">${esc(l.ip || '—')}</td>
      </tr>`;
  }).join('') || '<tr><td colspan="5" class="py-6 text-center text-slate-500">Sin registros.</td></tr>';
}

function exportAuditCsv() {
  const f = document.getElementById('auditFilterSelect')?.value || 'ALL';
  const list = cachedAuditLogs.filter(l => {
    const a = String(l.action || '');
    if (f === 'FAILS') return /FAIL|LOCKED|UNLOCKED/.test(a);
    if (f === '2FA') return /2FA|TOTP/.test(a);
    if (f === 'USERS') return /USER_|BULK_|PASSWORD_|CREDENTIALS/.test(a);
    return true;
  });
  if (!list.length) { showMitagiToast('Sin registros para exportar.'); return; }
  const escCsv = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = ['fecha,accion,usuario,detalles,ip']
    .concat(list.map(l => [l.created_at, l.action, l.username || '', l.details || '', l.ip || ''].map(escCsv).join(',')))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `auditoria_mitagi_${f.toLowerCase()}.csv`;
  a.click();
}

async function loadAuditLog() {
  const box = document.getElementById('auditLogList');
  if (!box) return;
  try {
    const res = await apiFetch('/api/auth/audit?limit=100');
    if (!res.ok) { box.innerHTML = ''; return; }
    const data = await res.json();
    cachedAuditLogs = data.logs || data.audit || [];
    renderFilteredAuditLogs();
  } catch {}
}

// ==================== VIÑETAS FLIP (⌘K) Y ATAJOS ====================
const MITAGI_RECENTS_KEY = 'mitagi_recents_v3';
let lastVignetteTrigger = null;
let vignetteCloseTimer = null;

function pushMitagiRecent(courseId, weekIdx, label) {
  let list = [];
  try { list = JSON.parse(localStorage.getItem(MITAGI_RECENTS_KEY) || '[]'); } catch {}
  if (!Array.isArray(list)) list = [];
  list = list.filter(r => !(r.courseId === courseId && Number(r.weekIdx) === Number(weekIdx)));
  list.unshift({ courseId, weekIdx: Number(weekIdx) || 0, label: String(label).slice(0, 75) });
  try { localStorage.setItem(MITAGI_RECENTS_KEY, JSON.stringify(list.slice(0, 4))); } catch {}
}

function applyPortalClip(portal, triggerEl) {
  const el = triggerEl && triggerEl.getBoundingClientRect ? triggerEl : null;
  if (!el) {
    portal.style.setProperty('--clip-top', '16px'); portal.style.setProperty('--clip-right', '16px');
    portal.style.setProperty('--clip-bottom', '84%'); portal.style.setProperty('--clip-left', '16px');
    return;
  }
  const rect = el.getBoundingClientRect();
  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  portal.style.setProperty('--clip-top', `${Math.max(0, Math.round(rect.top))}px`);
  portal.style.setProperty('--clip-right', `${Math.max(0, Math.round(vw - rect.right))}px`);
  portal.style.setProperty('--clip-bottom', `${Math.max(0, Math.round(vh - rect.bottom))}px`);
  portal.style.setProperty('--clip-left', `${Math.max(0, Math.round(rect.left))}px`);
}

function openMitagiVignettes(triggerEl) {
  const portal = document.getElementById('mitagiVignettePortal');
  if (!portal) return;
  if (vignetteCloseTimer) { clearTimeout(vignetteCloseTimer); vignetteCloseTimer = null; }
  lastVignetteTrigger = triggerEl || lastVignetteTrigger;

  const uniBar = document.getElementById('vignetteUniBar');
  if (uniBar) {
    const isStu = uiState.session?.role === 'student';
    uniBar.parentElement?.classList.toggle('hidden', isStu);
    if (!isStu) {
      uniBar.innerHTML = ['TODAS', 'UNMSM', 'UNFV', 'UCV'].map(code => `
        <button type="button" onclick="${code === 'TODAS' ? `vignetteSelectUni('TODAS')` : `closeMitagiVignettes(); openUniFlipPortal('${code}', this)`}"
          class="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold flex items-center gap-2">
          ${code === 'TODAS' ? '<i class="fa-solid fa-layer-group text-sky-300"></i>' : getUniLogoSvg(code, 22)}
          <span>${code === 'TODAS' ? 'Todas' : code}</span>
        </button>`).join('');
    }
  }

  let recents = [];
  try { recents = JSON.parse(localStorage.getItem(MITAGI_RECENTS_KEY) || '[]'); } catch {}
  const rWrap = document.getElementById('mitagiVignetteRecents');
  const rGrid = document.getElementById('mitagiVignetteRecentsGrid');
  if (rWrap && rGrid) {
    if (recents.length) {
      rGrid.innerHTML = recents.map(r => `<button type="button" onclick="jumpCourseWeek('${esc(r.courseId)}',${Number(r.weekIdx)})" class="dc-recent-chip"><span class="text-xs font-semibold truncate">${esc(r.label)}</span><i class="fa-solid fa-clock-rotate-left text-xs text-sky-300"></i></button>`).join('');
      rWrap.classList.remove('hidden');
    } else rWrap.classList.add('hidden');
  }

  document.getElementById('vigCountHub').textContent = 'UNFV · UNMSM · UCV';
  document.getElementById('vigCountCourses').textContent = `${getFilteredCourses().length} curso(s) activos`;
  document.getElementById('vigCountSchedule').textContent = 'Lunes a Sábado';
  document.getElementById('vigCountGrades').textContent = '40/30/30 + Sust.';
  document.getElementById('vigCountAtt').textContent = `${db.students.length} alumnos`;
  document.getElementById('vigCountSupport').textContent = `${(db.authLogs || []).length} accesos`;

  const search = document.getElementById('mitagiVignetteSearch');
  if (search) search.value = '';
  filterMitagiVignettes('');
  applyPortalClip(portal, lastVignetteTrigger);
  portal.classList.remove('is-hidden', 'is-open');
  document.body.style.overflow = 'hidden';
  void portal.offsetWidth;
  requestAnimationFrame(() => portal.classList.add('is-open'));
  if (window.innerWidth >= 768 && search) setTimeout(() => search.focus(), 180);
  document.querySelectorAll('#mitagiVignetteTilesGrid .dc-flip-tile').forEach((tile, idx) => {
    tile.classList.remove('vignette-card-anim');
    tile.style.setProperty('--stagger-i', String(idx));
    void tile.offsetWidth;
    tile.classList.add('vignette-card-anim');
  });
}

function closeMitagiVignettes() {
  const portal = document.getElementById('mitagiVignettePortal');
  if (!portal || portal.classList.contains('is-hidden')) return;
  applyPortalClip(portal, lastVignetteTrigger);
  portal.classList.remove('is-open');
  document.body.style.overflow = '';
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  vignetteCloseTimer = setTimeout(() => { portal.classList.add('is-hidden'); vignetteCloseTimer = null; }, reduced ? 0 : 360);
}

function filterMitagiVignettes(rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  document.querySelectorAll('#mitagiVignetteTilesGrid .dc-flip-tile').forEach(tile => {
    if (!q) { tile.style.display = ''; return; }
    const hay = `${tile.getAttribute('data-vlabel') || ''} ${tile.textContent || ''}`.toLowerCase();
    tile.style.display = hay.includes(q) ? '' : 'none';
  });
  const wrap = document.getElementById('mitagiVignetteQuickResults');
  const grid = document.getElementById('mitagiVignetteQuickGrid');
  if (!wrap || !grid) return;
  if (q.length < 2) { wrap.classList.add('hidden'); grid.innerHTML = ''; return; }
  const hits = getFilteredCourses().filter(c => `${c.name} ${c.code} ${c.university}`.toLowerCase().includes(q)).slice(0, 6);
  if (!hits.length) { wrap.classList.add('hidden'); grid.innerHTML = ''; return; }
  grid.innerHTML = hits.map(c => `<button type="button" onclick="jumpCourseWeek('${esc(c.id)}',0)" class="text-left px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold">${esc(c.university)} · ${esc(c.code)} — ${esc(c.name)}</button>`).join('');
  wrap.classList.remove('hidden');
}

function vignetteJumpTab(tab) { closeMitagiVignettes(); switchWorkspaceTab(tab); }
function vignetteSelectUni(code) { closeMitagiVignettes(); setGlobalUniFilter(code); }
function jumpCourseWeek(cId, wIdx) {
  closeMitagiVignettes();
  uiState.classroomCourseId = cId;
  uiState.classroomWeekIdx = wIdx;
  uiState.classroomSelected = true;
  switchWorkspaceTab('classroom');
}

// ==================== PORTAL FLIP POR UNIVERSIDAD (UNMSM / UNFV / UCV) ====================
let activeUniFlipCode = 'UNMSM';
let lastUniFlipTrigger = null;
let uniFlipTimer = null;

function openUniFlipPortal(uniCode, triggerEl) {
  if (uiState.session?.role === 'student') return;
  const portal = document.getElementById('uniFlipPortal');
  const u = UNIVERSITIES[uniCode];
  if (!portal || !u) return;
  if (uniFlipTimer) { clearTimeout(uniFlipTimer); uniFlipTimer = null; }

  activeUniFlipCode = uniCode;
  lastUniFlipTrigger = triggerEl || lastUniFlipTrigger;
  portal.setAttribute('data-uni', uniCode);
  if (typeof applyUniversityAtmosphere === 'function') applyUniversityAtmosphere(uniCode);

  document.getElementById('uniFlipLogo').innerHTML = getUniLogoSvg(uniCode, 44);
  document.getElementById('uniFlipTitle').textContent = `${u.code} — ${u.fullName}`;
  document.getElementById('uniFlipSub').textContent = `${u.founded} · Cátedras de ${CONFIG.docentePrincipal}`;

  const uCourses = db.courses.filter(c => c.university === uniCode);
  const uStudents = db.students.filter(s => s.uni === uniCode);
  const totalWeeks = uCourses.reduce((s, c) => s + (c.weeks?.length || 0), 0);

  document.getElementById('uniFlipKpis').innerHTML = `
    <div class="p-3.5 rounded-2xl bg-white/10 border border-white/15"><span class="text-xs text-white/80 block">Cátedras</span><strong class="font-display text-2xl font-bold text-white">${uCourses.length}</strong></div>
    <div class="p-3.5 rounded-2xl bg-white/10 border border-white/15"><span class="text-xs text-white/80 block">Semanas</span><strong class="font-display text-2xl font-bold text-sky-300">${totalWeeks}</strong></div>
    <div class="p-3.5 rounded-2xl bg-white/10 border border-white/15"><span class="text-xs text-white/80 block">Estudiantes</span><strong class="font-display text-2xl font-bold text-emerald-300">${uStudents.length}</strong></div>
    <div class="p-3.5 rounded-2xl bg-white/10 border border-white/15"><span class="text-xs text-white/80 block">Evaluación</span><strong class="font-display text-2xl font-bold text-amber-300">40/30/30</strong></div>
  `;

  document.getElementById('uniFlipCoursesGrid').innerHTML = uCourses.map(c => {
    const roster = getCourseRosterStudents(c.id);
    return `
      <div class="p-5 rounded-2xl bg-white/10 border border-white/15 flex flex-col justify-between gap-4">
        <div class="space-y-1">
          <div class="flex items-center justify-between">
            <span class="font-mono-tech text-xs font-bold text-sky-300">${esc(c.code)} · ${esc(c.section || '')}</span>
            <span class="text-xs text-white/80">${roster.length} alumnos</span>
          </div>
          <h3 class="font-display font-bold text-lg text-white">${esc(c.name)}</h3>
          <p class="text-xs text-white/80">${esc(c.description)}</p>
        </div>
        <div class="flex flex-wrap gap-2 pt-2 border-t border-white/10 text-xs font-bold">
          <button type="button" onclick="uniFlipJump('${esc(c.id)}','classroom')" class="px-3.5 py-1.5 rounded-full bg-white text-slate-900">Aulas (${c.weeks?.length || 0})</button>
          <button type="button" onclick="uniFlipJump('${esc(c.id)}','grades')" class="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white">Notas</button>
          <button type="button" onclick="uniFlipJump('${esc(c.id)}','attendance')" class="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white">Asistencia</button>
          <button type="button" onclick="uniFlipJump('${esc(c.id)}','library')" class="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white">Biblioteca</button>
        </div>
      </div>`;
  }).join('');

  applyPortalClip(portal, lastUniFlipTrigger);
  portal.classList.remove('is-hidden', 'is-open');
  document.body.style.overflow = 'hidden';
  void portal.offsetWidth;
  requestAnimationFrame(() => portal.classList.add('is-open'));
}

function closeUniFlipPortal() {
  const portal = document.getElementById('uniFlipPortal');
  if (!portal || portal.classList.contains('is-hidden')) return;
  applyPortalClip(portal, lastUniFlipTrigger);
  portal.classList.remove('is-open');
  document.body.style.overflow = '';
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  uniFlipTimer = setTimeout(() => { portal.classList.add('is-hidden'); uniFlipTimer = null; }, reduced ? 0 : 360);
}

function applyUniFilterFromPortal() {
  closeUniFlipPortal();
  setGlobalUniFilter(activeUniFlipCode);
}

function uniFlipJump(courseId, tab) {
  closeUniFlipPortal();
  const c = db.courses.find(x => x.id === courseId);
  if (c && uiState.session?.role !== 'student') uiState.uniFilter = c.university;
  if (tab === 'classroom') { uiState.classroomCourseId = courseId; uiState.classroomWeekIdx = 0; uiState.classroomSelected = true; }
  if (tab === 'grades') { uiState.gradeCourseId = courseId; uiState.gradeSelected = true; }
  if (tab === 'attendance') { uiState.attCourseId = courseId; uiState.attWeekIdx = 0; uiState.attSelected = true; }
  uiState.tab = tab;
  renderAuthenticatedShell();
}

let awaitingG = false;
let gTimer = null;
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    if (!uiState.session) return;
    e.preventDefault();
    const p = document.getElementById('mitagiVignettePortal');
    if (p && !p.classList.contains('is-hidden')) closeMitagiVignettes();
    else openMitagiVignettes(document.querySelector('header button[onclick*="openMitagiVignettes"]'));
    return;
  }
  if (e.key === 'Escape') { closeMitagiVignettes(); closeUniFlipPortal(); closeOAuthModal(); return; }
  if (!uiState.session || e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
  const k = (e.key || '').toLowerCase();
  if (!awaitingG) {
    if (k === 'g') { awaitingG = true; clearTimeout(gTimer); gTimer = setTimeout(() => { awaitingG = false; }, 900); }
    return;
  }
  awaitingG = false; clearTimeout(gTimer);
  const map = { h: 'hub', a: 'classroom', o: 'schedule', n: 'grades', s: 'attendance', b: 'library', d: 'support' };
  if (map[k]) { e.preventDefault(); switchWorkspaceTab(map[k]); }
});

// ==================== TAB 5B: BIBLIOTECA VIRTUAL (DRIVE / MEGA / BOX LATEX) ====================
function toggleLibraryForm(formId) {
  document.getElementById(formId)?.classList.toggle('hidden');
}

function renderLibraryTab() {
  const staff = isStaffRole();
  document.getElementById('btnToggleGeneralLibForm')?.classList.toggle('hidden', !staff);
  document.getElementById('btnToggleUniLibForm')?.classList.toggle('hidden', !staff);
  document.getElementById('uniLibSelector')?.classList.toggle('hidden', !staff);
  document.getElementById('teacherBoxLatexSection')?.classList.toggle('hidden', !staff);

  const generalList = Array.isArray(db.generalLibrary) ? db.generalLibrary : [];
  const lastUpdEl = document.getElementById('libraryLastUpdatedBadge');
  if (lastUpdEl) {
    const dates = generalList.map(x => x.updatedAt || x.date || '').filter(Boolean).sort();
    lastUpdEl.textContent = dates.length
      ? `Última actualización: ${dates[dates.length - 1]}`
      : 'Actualizado: Dic 2026';
  }
  const genGrid = document.getElementById('generalLibraryGrid');
  if (genGrid) {
    genGrid.innerHTML = generalList.map(item => `
      <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
        <div class="space-y-1">
          <div class="flex items-start justify-between gap-2">
            <h4 class="font-display font-bold text-sm text-slate-900">${esc(item.topic)}</h4>
            ${staff ? `<button type="button" onclick="deleteGeneralLibraryItem('${esc(item.id)}')" class="text-xs text-rose-600 font-bold" title="Quitar">✕</button>` : ''}
          </div>
          <p class="text-xs text-slate-600">${esc(item.description || '')}</p>
        </div>
        <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-200 text-xs font-bold">
          ${item.driveUrl ? `<a href="${esc(item.driveUrl)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-[#18141a] hover:bg-[#c81e3a] text-white inline-flex items-center gap-1.5 transition"><i class="fa-brands fa-google-drive"></i><span>Drive</span></a>` : ''}
          ${item.megaUrl ? `<a href="${esc(item.megaUrl)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-[#c81e3a] hover:bg-[#9f1239] text-white inline-flex items-center gap-1.5 transition"><i class="fa-solid fa-cloud-arrow-down"></i><span>MEGA</span></a>` : ''}
        </div>
      </div>`).join('') || '<p class="col-span-full text-xs text-slate-500">Sin temas en Biblioteca General.</p>';
  }

  const stu = db.students.find(x => x.id === uiState.session?.studentId);
  const activeUni = staff
    ? (document.getElementById('uniLibSelector')?.value || 'UNFV')
    : (stu?.uni || uiState.session?.uni || 'UNMSM');

  const ulCourseEl = document.getElementById('ulCourse');
  if (ulCourseEl) {
    const uniCourses = (db.courses || []).filter(c => c.university === activeUni);
    ulCourseEl.innerHTML = `<option value="">Toda la universidad (${esc(activeUni)})</option>` +
      uniCourses.map(c => `<option value="${esc(c.code)}">${esc(c.code)} — ${esc(c.name)}</option>`).join('');
  }

  const uniItems = (db.uniLibrary && Array.isArray(db.uniLibrary[activeUni])) ? db.uniLibrary[activeUni] : [];
  const uniGrid = document.getElementById('uniLibraryGrid');
  if (uniGrid) {
    uniGrid.innerHTML = uniItems.map(item => `
      <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
        <div class="space-y-1">
          <div class="flex items-start justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${UNIVERSITIES[activeUni]?.badgeClass || 'bg-slate-800 text-white'}">${esc(activeUni)}</span>
              ${item.courseCode ? `<span class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 text-[10px] font-bold">${esc(item.courseCode)}</span>` : ''}
              ${item.kind ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">${esc(item.kind)}</span>` : ''}
            </div>
            ${staff ? `<button type="button" onclick="deleteUniLibraryItem('${esc(activeUni)}', '${esc(item.id)}')" class="text-xs text-rose-600 font-bold" title="Quitar">✕</button>` : ''}
          </div>
          <h4 class="font-display font-bold text-sm text-slate-900 pt-1">${esc(item.topic)}</h4>
          <p class="text-xs text-slate-600">${esc(item.description || '')}</p>
        </div>
        <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-200 text-xs font-bold">
          ${item.driveUrl ? `<a href="${esc(item.driveUrl)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-[#18141a] hover:bg-[#c81e3a] text-white inline-flex items-center gap-1.5 transition"><i class="fa-brands fa-google-drive"></i><span>Drive</span></a>` : ''}
          ${item.megaUrl ? `<a href="${esc(item.megaUrl)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-[#c81e3a] hover:bg-[#9f1239] text-white inline-flex items-center gap-1.5 transition"><i class="fa-solid fa-cloud-arrow-down"></i><span>MEGA</span></a>` : ''}
        </div>
      </div>`).join('') || `<p class="col-span-full text-xs text-slate-500">Sin recursos cargados para ${esc(activeUni)}.</p>`;
  }

  if (staff) {
    const boxList = Array.isArray(db.teacherBoxLatex) ? db.teacherBoxLatex : [];
    const boxGrid = document.getElementById('teacherBoxLatexGrid');
    if (boxGrid) {
      boxGrid.innerHTML = boxList.map(item => `
        <div class="p-4 rounded-xl bg-white/10 border border-white/15 flex flex-col justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-bold">${esc(item.university)} · ${esc(item.fileType || '.tex')}</span>
              <button type="button" onclick="deleteTeacherBoxItem('${esc(item.id)}')" class="text-xs text-rose-300 hover:text-rose-200 font-bold">✕</button>
            </div>
            <h4 class="font-display font-bold text-sm text-white pt-1">${esc(item.title)}</h4>
            <p class="text-xs text-slate-300">${esc(item.notes || '')}</p>
          </div>
          <a href="${esc(item.boxUrl)}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5">
            <i class="fa-solid fa-box-archive"></i><span>Abrir en Box ↗</span>
          </a>
        </div>`).join('') || '<p class="col-span-full text-xs text-slate-300">Sin archivos LaTeX en Box.</p>';
    }
  }
}

function addGeneralLibraryItem() {
  const topic = document.getElementById('glTopic').value.trim();
  const description = document.getElementById('glDesc').value.trim();
  const driveUrl = document.getElementById('glDrive').value.trim();
  const megaUrl = document.getElementById('glMega').value.trim();
  if (!topic) return;
  if (!Array.isArray(db.generalLibrary)) db.generalLibrary = [];
  db.generalLibrary.unshift({ id: makeId('glib'), topic, description, driveUrl, megaUrl });
  saveAcademyState();
  document.getElementById('generalLibForm').reset();
  document.getElementById('generalLibForm').classList.add('hidden');
  renderLibraryTab();
  showMitagiToast('Tema agregado a Biblioteca General.');
}

function deleteGeneralLibraryItem(id) {
  db.generalLibrary = (db.generalLibrary || []).filter(x => x.id !== id);
  saveAcademyState();
  renderLibraryTab();
}

function addUniLibraryItem() {
  const uni = document.getElementById('uniLibSelector')?.value || 'UNFV';
  const topic = document.getElementById('ulTopic').value.trim();
  const courseCode = document.getElementById('ulCourse')?.value || '';
  const kind = document.getElementById('ulKind')?.value || 'Libro PDF';
  const description = document.getElementById('ulDesc').value.trim();
  const driveUrl = document.getElementById('ulDrive').value.trim();
  const megaUrl = document.getElementById('ulMega').value.trim();
  if (!topic) return;
  if (!db.uniLibrary) db.uniLibrary = {};
  if (!Array.isArray(db.uniLibrary[uni])) db.uniLibrary[uni] = [];
  db.uniLibrary[uni].unshift({ id: makeId('ulib'), topic, courseCode, kind, description, driveUrl, megaUrl });
  saveAcademyState();
  document.getElementById('uniLibForm').reset();
  document.getElementById('uniLibForm').classList.add('hidden');
  renderLibraryTab();
  showMitagiToast(`Recurso agregado a Biblioteca ${uni}.`);
}

function deleteUniLibraryItem(uni, id) {
  if (!db.uniLibrary || !Array.isArray(db.uniLibrary[uni])) return;
  db.uniLibrary[uni] = db.uniLibrary[uni].filter(x => x.id !== id);
  saveAcademyState();
  renderLibraryTab();
}

function addTeacherBoxItem() {
  if (!isStaffRole()) return;
  const university = document.getElementById('bxUni').value;
  const title = document.getElementById('bxTitle').value.trim();
  const fileType = document.getElementById('bxType').value.trim() || '.tex';
  const boxUrl = document.getElementById('bxUrl').value.trim();
  const notes = document.getElementById('bxNotes').value.trim();
  if (!title || !boxUrl) return;
  if (!Array.isArray(db.teacherBoxLatex)) db.teacherBoxLatex = [];
  db.teacherBoxLatex.unshift({ id: makeId('box'), university, title, fileType, boxUrl, notes });
  saveAcademyState();
  document.getElementById('boxLatexForm').reset();
  document.getElementById('boxLatexForm').classList.add('hidden');
  renderLibraryTab();
  showMitagiToast('Archivo LaTeX guardado en Box.');
}

function deleteTeacherBoxItem(id) {
  if (!isStaffRole()) return;
  db.teacherBoxLatex = (db.teacherBoxLatex || []).filter(x => x.id !== id);
  saveAcademyState();
  renderLibraryTab();
}

// ==================== GUÍA FLOTANTE CONTEXTUAL (CONTROLADA POR SHOWROOM) ====================
const MITAGI_GUIDE_COPY = {
  landing: ['Portada Pública MITAGI', 'Explora las 3 universidades (UNMSM, UNFV, UCV) o pulsa "Ingresar a la Intranet" para probar la plataforma.'],
  auth: ['Acceso Google / Outlook / Pruebas', 'Usa Google, Outlook o los botones de 1 clic (Docente Tarazona, Estudiante Random o Admin Soporte).'],
  hub: ['Hub Universitario', 'Filtra arriba por UNFV, UNMSM o UCV, o abre Viñetas (⌘K) para navegar a toda pantalla.'],
  classroom: ['Aulas & Temas por Universidad', 'Como docente/admin alterna entre UNFV (Semanas/Temas), UNMSM (Temas) y UCV (Temas), crea cursos y edita enlaces de YouTube y fórmulas.'],
  schedule: ['Horarios Semanales', 'Visualiza las clases de Lunes a Sábado por universidad y agrega nuevos bloques horarios sin cruces.'],
  grades: ['Notas (40/30/30 y UCV T1–T3)', 'UNMSM/UNFV usan 40/30/30 + Sustitutorio; UCV usa Práctica Calificada, Examen y T1–T3 modificables y agregables.'],
  attendance: ['Asistencia & Importación Excel', 'Descarga la plantilla o sube tu Excel (.xlsx/.csv), marca P/T/J/F y exporta reportes con escudo universitario.'],
  library: ['Biblioteca Virtual (Drive, MEGA & Box)', 'Accede a la Biblioteca General para todos los alumnos, recursos MEGA/Drive por universidad y Box LaTeX exclusivo del docente.'],
  support: ['Admin & Soporte DC CORP', 'Audita accesos de Google/Outlook, publica avisos por universidad y exporta o restaura el respaldo JSON.']
};

function updateMitagiGuide() {}

function minimizeMitagiGuide() {}

window.addEventListener('message', () => {});

// ==================== INICIALIZACIÓN ====================
try {
  if (localStorage.getItem('dc_mitagi_sidebar_collapsed') === '1') document.body.classList.add('sidebar-collapsed');
  const params = new URLSearchParams(window.location.search);
  uiState.guideEnabled = false;
} catch {
  uiState.guideEnabled = false;
}
applyMitagiTheme();
syncMitagiFocusBtns();
renderAppMode();

// ============================================================================
// REDISEÑO: KPIs INTERACTIVOS (NIVEL 1 & 2) + AULA UNIFICADA
// ============================================================================
function renderTeacherGlobalKpis() {
  const grid = document.getElementById('teacherGlobalKpisGrid');
  if (!grid) return;
  if (!isStaffRole()) { grid.classList.add('hidden'); return; }
  grid.classList.remove('hidden');

  const uni = uiState.teacherUniTab || 'UNFV';
  const courses = (db.courses || []).filter(c => c.university === uni).map(normalizeCourseMetadata);
  const stuIds = new Set();
  let attPctSum = 0, attCnt = 0, inhabCnt = 0;
  let gradeSum = 0, gradeCnt = 0, passCnt = 0, aplazCnt = 0;

  courses.forEach(c => {
    const roster = getCourseRosterStudents(c.id);
    roster.forEach(s => {
      stuIds.add(s.id);
      const am = computeUnfvAttendanceMetrics(c, s.id);
      attPctSum += am.pctAsist;
      attCnt++;
      if (am.inhabilitado) inhabCnt++;

      const gm = computeUniversityGrade(c, s.id);
      if (gm.average !== null) {
        gradeSum += gm.average;
        gradeCnt++;
        if (gm.status === 'APROBADO' || gm.status === 'Aprobado') passCnt++;
        if (gm.average >= Number(c.minAplazados ?? 7) && gm.average < Number(c.notaMinAprob ?? 10.5)) aplazCnt++;
      }
    });
  });

  const ses16 = courses.filter(c => c.frecuenciaSemanal === 1).length;
  const ses32 = courses.filter(c => c.frecuenciaSemanal === 2).length;
  const avgAtt = attCnt ? Math.round(attPctSum / attCnt) : 100;
  const avgGrade = gradeCnt ? (gradeSum / gradeCnt).toFixed(2) : '—';
  const passPct = gradeCnt ? Math.round((passCnt / gradeCnt) * 100) : 0;
  const act = uiState.activeGlobalKpi;

  const tiles = [
    { key: 'aulas', label: `AULAS ${uni}`, val: `${courses.length}`, sub: `${ses16} de 16 ses. · ${ses32} de 32 ses.`, color: 'text-[#1d4ed8]' },
    { key: 'alumnos', label: 'ESTUDIANTES', val: `${stuIds.size}`, sub: `Matriculados en ${uni}`, color: 'text-slate-900' },
    { key: 'asistencia', label: 'ASISTENCIA GLOBAL', val: `${avgAtt}%`, sub: `${inhabCnt} alerta(s) INHABILITADO`, color: inhabCnt > 0 ? 'text-rose-700' : 'text-emerald-700' },
    { key: 'notas', label: 'RENDIMIENTO', val: `${avgGrade}`, sub: `${passPct}% aprob. · ${aplazCnt} aplaz.`, color: 'text-amber-700' }
  ];

  grid.innerHTML = tiles.map((t, idx) => `
    <button type="button" onclick="toggleTeacherGlobalKpi('${t.key}')"
      class="stagger-item kpi-tile-btn mitagi-card p-4 text-left ${act === t.key ? 'is-kpi-active' : ''}" style="--stagger-i:${idx}">
      <span class="font-mono-tech text-[10px] font-bold text-slate-500 block">${t.label}</span>
      <strong class="font-display text-2xl font-bold ${t.color} block mt-0.5">${t.val}</strong>
      <span class="text-[11px] text-slate-600 block mt-0.5">${t.sub}</span>
    </button>
  `).join('');
}

function toggleTeacherGlobalKpi(key) {
  uiState.activeGlobalKpi = uiState.activeGlobalKpi === key ? null : key;
  renderTeacherGlobalKpis();
  const box = document.getElementById('teacherGlobalKpiDetail');
  if (!box) return;
  if (!uiState.activeGlobalKpi) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }

  const uni = uiState.teacherUniTab || 'UNFV';
  const courses = (db.courses || []).filter(c => c.university === uni).map(normalizeCourseMetadata);
  let rowsHtml = '';

  if (key === 'aulas' || key === 'alumnos') {
    rowsHtml = courses.map(c => {
      const r = getCourseRosterStudents(c.id);
      return `<div class="flex items-center justify-between py-2 border-b border-slate-100 last:border-0 text-xs">
        <div><strong class="text-slate-900">${esc(c.code)} — ${esc(c.name)}</strong><span class="block text-[11px] text-slate-500">${esc(c.facultad)} · ${esc(c.semestre)}</span></div>
        <div class="flex items-center gap-2"><span class="font-mono-tech font-bold text-slate-700">${r.length} alumnos</span><button type="button" onclick="openAulaFromKpi('${esc(c.id)}','asistencia')" class="px-3 py-1 rounded-full bg-[#b91c3c] hover:bg-[#9f1239] text-white font-bold">Abrir</button></div>
      </div>`;
    }).join('') || '<p class="text-xs text-slate-500">Sin aulas registradas.</p>';
  } else if (key === 'asistencia') {
    const alerts = [];
    courses.forEach(c => {
      getCourseRosterStudents(c.id).forEach(s => {
        const am = computeUnfvAttendanceMetrics(c, s.id);
        if (am.inhabilitado) alerts.push({ c, s, am });
      });
    });
    rowsHtml = alerts.length ? alerts.map(a => `
      <div class="flex items-center justify-between py-2 border-b border-slate-100 last:border-0 text-xs">
        <div><strong class="text-rose-800">${esc(a.s.name)}</strong><span class="block text-[11px] text-slate-600">${esc(a.c.code)} ${esc(a.c.name)} · F.Eq: ${a.am.faltasEquiv}/${a.am.totalSes}</span></div>
        <button type="button" onclick="openAulaFromKpi('${esc(a.c.id)}','asistencia')" class="px-3 py-1 rounded-full bg-rose-700 text-white font-bold">Ver Asistencia</button>
      </div>`).join('') : '<p class="text-xs text-emerald-700 font-semibold">✓ Ningún alumno supera el 30% de inasistencias.</p>';
  } else if (key === 'notas') {
    rowsHtml = courses.map(c => {
      const r = getCourseRosterStudents(c.id);
      let s = 0, cnt = 0;
      r.forEach(st => { const g = computeUniversityGrade(c, st.id); if (g.average !== null) { s += g.average; cnt++; } });
      return `<div class="flex items-center justify-between py-2 border-b border-slate-100 last:border-0 text-xs">
        <div><strong class="text-slate-900">${esc(c.code)} — ${esc(c.name)}</strong><span class="block text-[11px] text-slate-500">${cnt}/${r.length} calificados</span></div>
        <div class="flex items-center gap-2"><span class="font-mono-tech font-bold text-[#1d4ed8]">Prom: ${cnt ? (s / cnt).toFixed(2) : '—'}</span><button type="button" onclick="openAulaFromKpi('${esc(c.id)}','notas')" class="px-3 py-1 rounded-full bg-[#0a1628] text-white font-bold">Ver Notas</button></div>
      </div>`;
    }).join('');
  }

  box.classList.remove('hidden');
  box.innerHTML = `<div class="mitagi-card p-4 kpi-drawer-anim border-l-4 border-l-[#1d4ed8]">${rowsHtml}</div>`;
}

function openAulaFromKpi(courseId, innerTab) {
  uiState.activeGlobalKpi = null;
  document.getElementById('teacherGlobalKpiDetail')?.classList.add('hidden');
  selectClassroomCourse(courseId, innerTab || 'asistencia');
}

function renderAulaHeaderAndKpis() {
  const c = normalizeCourseMetadata(db.courses.find(x => x.id === uiState.classroomCourseId));
  if (!c) return;
  const logoEl = document.getElementById('aulaHeaderLogo');
  const titleEl = document.getElementById('aulaHeaderTitle');
  const metaEl = document.getElementById('aulaHeaderMeta');
  if (logoEl) logoEl.innerHTML = getUniLogoSvg(c.university, 36);
  if (titleEl) titleEl.textContent = `[${c.university}] ${c.code} — ${c.name} (${c.section})`;
  if (metaEl) metaEl.textContent = `${c.facultad} · ${c.escuela} · Semestre ${c.semestre} · ${c.frecuenciaSemanal === 2 ? '32 sesiones' : '16 sesiones'}`;

  const kpisEl = document.getElementById('aulaLiveKpisBar');
  if (!kpisEl) return;
  const roster = getCourseRosterStudents(c.id);
  const slots = getCourseSessionSlots(c);
  let attSum = 0, inhab = 0, gSum = 0, gCnt = 0, pass = 0, sesReg = 0;
  slots.forEach(sl => {
    if (roster.some(s => getAttendanceSlotValue(c, sl, s.id))) sesReg++;
  });
  roster.forEach(s => {
    const am = computeUnfvAttendanceMetrics(c, s.id);
    attSum += am.pctAsist;
    if (am.inhabilitado) inhab++;
    const gm = computeUniversityGrade(c, s.id);
    if (gm.average !== null) {
      gSum += gm.average;
      gCnt++;
      if (gm.status === 'APROBADO' || gm.status === 'Aprobado') pass++;
    }
  });
  const avgAtt = roster.length ? Math.round(attSum / roster.length) : 100;
  const avgG = gCnt ? (gSum / gCnt).toFixed(2) : '—';
  const passPct = gCnt ? Math.round((pass / gCnt) * 100) : 0;

  kpisEl.innerHTML = `
    <div class="mitagi-card p-3.5"><span class="font-mono-tech text-[10px] font-bold text-slate-500 block">MATRICULADOS</span><strong class="font-display text-xl font-bold text-slate-900">${roster.length}</strong><span class="text-[11px] text-slate-500 block">alumnos en aula</span></div>
    <div class="mitagi-card p-3.5"><span class="font-mono-tech text-[10px] font-bold text-slate-500 block">ASISTENCIA AULA</span><strong class="font-display text-xl font-bold ${inhab > 0 ? 'text-rose-700' : 'text-emerald-700'}">${avgAtt}%</strong><span class="text-[11px] text-slate-500 block">${inhab} inhabilitado(s)</span></div>
    <div class="mitagi-card p-3.5"><span class="font-mono-tech text-[10px] font-bold text-slate-500 block">PROMEDIO SALÓN</span><strong class="font-display text-xl font-bold text-[#1d4ed8]">${avgG}</strong><span class="text-[11px] text-slate-500 block">${passPct}% aprobados</span></div>
    <div class="mitagi-card p-3.5"><span class="font-mono-tech text-[10px] font-bold text-slate-500 block">SESIONES</span><strong class="font-display text-xl font-bold text-slate-900">${sesReg} / ${slots.length}</strong><span class="text-[11px] text-slate-500 block">registradas</span></div>
  `;
}

function switchAulaInnerTab(subTab, idx = 0) {
  uiState.aulaInnerTab = subTab;
  const staff = isStaffRole();
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  const isUnfv = Boolean(c && c.university === 'UNFV');
  document.getElementById('btnEditActiveCourse')?.classList.toggle('hidden', !staff);
  document.getElementById('btnExportAulaUnfv')?.classList.toggle('hidden', !(staff && isUnfv));
  document.getElementById('btnExportAllUnfv')?.classList.toggle('hidden', !(staff && (uiState.teacherUniTab || 'UNFV') === 'UNFV'));
  document.getElementById('aulaInnerTabsBar')?.classList.toggle('hidden', !staff);
  document.getElementById('aulaLiveKpisBar')?.classList.toggle('hidden', !staff);
  if (!staff) {
    subTab = 'temas';
    idx = 2;
  }
  uiState.attCourseId = uiState.classroomCourseId;
  uiState.gradeCourseId = uiState.classroomCourseId;

  const bar = document.getElementById('aulaInnerTabsBar');
  if (bar) {
    bar.setAttribute('data-active-idx', String(idx));
    bar.querySelectorAll('.aula-subtab-btn').forEach(b => {
      b.classList.toggle('is-active', b.getAttribute('data-aulatab') === subTab);
    });
  }
  const map = {
    asistencia: 'aulaSubAsistencia',
    notas: 'aulaSubNotas',
    temas: 'aulaSubTemas',
    config: 'aulaSubConfig'
  };
  Object.keys(map).forEach(k => {
    document.getElementById(map[k])?.classList.toggle('hidden', k !== subTab);
  });

  renderAulaHeaderAndKpis();
  if (subTab === 'asistencia') renderAulaAsistenciaSub();
  if (subTab === 'notas') renderAulaNotasSub();
  if (subTab === 'config') renderAulaConfigSub();
}

function renderAulaAsistenciaSub() {
  const c = normalizeCourseMetadata(db.courses.find(x => x.id === uiState.classroomCourseId));
  if (!c) return;
  const slots = getCourseSessionSlots(c);
  if (uiState.attWeekIdx >= slots.length) uiState.attWeekIdx = 0;
  const wSel = document.getElementById('aulaAttWeekSelect');
  if (wSel) {
    wSel.classList.add('hidden');
    wSel.innerHTML = slots.map((sl, i) => {
      const fullTitle = String(sl.title || '');
      const shortTitle = fullTitle.length > 58 ? `${fullTitle.slice(0, 55)}…` : fullTitle;
      return `<option value="${i}">${esc(sl.label)} — ${esc(shortTitle)}</option>`;
    }).join('');
    wSel.value = String(uiState.attWeekIdx);

    let pillsBar = document.getElementById('aulaAttSessionPills');
    if (!pillsBar && wSel.parentElement && wSel.parentElement.parentElement) {
      pillsBar = document.createElement('div');
      pillsBar.id = 'aulaAttSessionPills';
      pillsBar.className = 'w-full mb-3 space-y-2';
      wSel.parentElement.parentElement.insertBefore(pillsBar, wSel.parentElement);
    }
    if (pillsBar) {
      const activeSlotObj = slots[uiState.attWeekIdx];
      const pillsHtml = slots.map((sl, i) => {
        const isActive = i === uiState.attWeekIdx;
        const hasData = Object.keys(db.attendance || {}).some((k) => k.startsWith(`${c.id}:${sl.key}:`));
        return `<button type="button" onclick="uiState.attWeekIdx=${i}; renderAulaAsistenciaSub();" class="mitagi-session-pill px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${isActive ? 'is-active' : ''}"><span>${esc(sl.label)}</span>${hasData ? '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>' : ''}</button>`;
      }).join('');
      pillsBar.innerHTML = `
        <div class="flex flex-wrap gap-1.5">${pillsHtml}</div>
        ${activeSlotObj ? `<div class="mitagi-session-title text-xs font-semibold truncate" title="${esc(activeSlotObj.title)}">${esc(activeSlotObj.label)} — ${esc(activeSlotObj.title)}</div>` : ''}
      `;
    }
  }
  const activeSlot = slots[uiState.attWeekIdx];
  const dInp = document.getElementById('aulaAttDateInput');
  if (dInp && activeSlot) dInp.value = (db.sessionDates || {})[`${c.id}:${activeSlot.key}`] || '';

  const roster = getCourseRosterStudents(c.id);
  let cntP = 0, cntT = 0, cntJ = 0, cntF = 0;
  const tbody = document.getElementById('aulaAttTableBody');
  if (tbody && activeSlot) {
    tbody.innerHTML = roster.map((stu, idx) => {
      const cur = getAttendanceSlotValue(c, activeSlot, stu.id);
      if (cur === 'P') cntP++; else if (cur === 'T') cntT++; else if (cur === 'J') cntJ++; else if (cur === 'F') cntF++;
      const m = computeUnfvAttendanceMetrics(c, stu.id);
      const riskWarning = !m.inhabilitado && m.totalSes > 0 && (m.faltasEquiv / m.totalSes) >= 0.20;
      return `
        <tr>
          <td class="py-2.5 px-3 font-mono-tech text-slate-500">${idx + 1}</td>
          <td class="py-2.5 px-3 font-bold"><button type="button" onclick="openStudentHistoryModal('${esc(stu.id)}')" class="text-left hover:underline">${esc(stu.name)}</button></td>
          <td class="py-2.5 px-3 font-mono-tech text-slate-600">${esc(stu.code)}</td>
          <td class="py-2 px-3 text-center"><div class="inline-flex gap-1">${['P', 'T', 'J', 'F'].map(s => `<button type="button" onclick="setAulaStudentAttendance('${esc(stu.id)}','${s}'); if(typeof notifyLastSaved==='function') notifyLastSaved('Asistencia guardada');" class="att-pill ${cur === s ? `active-${s}` : ''}">${s}</button>`).join('')}</div></td>
          <td class="py-2.5 px-3 text-center font-mono-tech font-bold">
            <span>${m.pctAsist}%</span>
            <span class="block text-[10px] text-slate-500">F.Eq: ${m.faltasEquiv}/${m.totalSes}</span>
            ${m.inhabilitado ? '<span class="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">INHABILITADO</span>' : (riskWarning ? '<span class="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">EN RIESGO</span>' : '')}
          </td>
          <td class="py-2.5 px-3 text-right space-x-2">
            <button type="button" onclick="sendStudentCredentialsWhatsApp('${esc(stu.code)}','${esc(stu.name)}')" title="Enviar credenciales por WhatsApp" class="text-emerald-600 font-bold"><i class="fa-brands fa-whatsapp"></i></button>
            <button type="button" onclick="editStudentInline('${esc(stu.id)}'); renderAulaAsistenciaSub();" class="text-[#1d4ed8] font-bold">Editar</button>
            <button type="button" onclick="removeStudentFromCourse('${esc(stu.id)}'); renderAulaAsistenciaSub(); renderAulaHeaderAndKpis();" class="text-rose-600 font-bold">Quitar</button>
          </td>
        </tr>`;
    }).join('') || '<tr><td colspan="6" class="py-6 text-center text-slate-500">Sin estudiantes inscritos.</td></tr>';
  }

  const kBox = document.getElementById('aulaAttQuickKpis');
  if (kBox) {
    kBox.innerHTML = `
      <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200"><span class="block text-[11px] text-slate-600">Total</span><strong class="font-mono-tech text-base">${roster.length}</strong></div>
      <div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200"><span class="block text-[11px] text-emerald-800">Presentes</span><strong class="font-mono-tech text-base text-emerald-800">${cntP}</strong></div>
      <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200"><span class="block text-[11px] text-amber-800">Tardanzas</span><strong class="font-mono-tech text-base text-amber-800">${cntT}</strong></div>
      <div class="p-2.5 rounded-xl bg-sky-50 border border-sky-200"><span class="block text-[11px] text-sky-800">Justificados</span><strong class="font-mono-tech text-base text-sky-800">${cntJ}</strong></div>
      <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200"><span class="block text-[11px] text-rose-800">Faltas</span><strong class="font-mono-tech text-base text-rose-800">${cntF}</strong></div>
    `;
  }

  const mobBox = document.getElementById('aulaAttMobileCards');
  if (mobBox && activeSlot) {
    mobBox.innerHTML = roster.map((stu, idx) => {
      const cur = getAttendanceSlotValue(c, activeSlot, stu.id);
      const m = computeUnfvAttendanceMetrics(c, stu.id);
      return `
        <div class="stagger-item rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5" style="--stagger-i:${idx}">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-bold text-sm text-slate-900 truncate">${idx + 1}. ${esc(stu.name)}</p>
              <p class="font-mono-tech text-xs text-slate-500">${esc(stu.code)} · ${m.pctAsist}% (F.Eq: ${m.faltasEquiv}/${m.totalSes})</p>
              ${m.inhabilitado ? '<span class="inline-block mt-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">INHABILITADO</span>' : ''}
            </div>
            <div class="flex items-center gap-2 shrink-0 text-xs font-bold">
              <button type="button" onclick="editStudentInline('${esc(stu.id)}'); renderAulaAsistenciaSub();" class="p-1.5 rounded-lg bg-slate-100 text-[#1d4ed8]" aria-label="Editar"><i class="fa-solid fa-pen"></i></button>
              <button type="button" onclick="removeStudentFromCourse('${esc(stu.id)}'); renderAulaAsistenciaSub(); renderAulaHeaderAndKpis();" class="p-1.5 rounded-lg bg-rose-50 text-rose-600" aria-label="Quitar"><i class="fa-solid fa-trash"></i></button>
            </div>
          </div>
          <div class="grid grid-cols-4 gap-2">
            ${['P', 'T', 'J', 'F'].map(s => `<button type="button" onclick="setAulaStudentAttendance('${esc(stu.id)}','${s}')" class="att-pill-mobile ${cur === s ? `active-${s}` : ''}">${s}</button>`).join('')}
          </div>
        </div>`;
    }).join('') || '<p class="text-xs text-slate-500 text-center py-4">Sin estudiantes inscritos.</p>';
  }
}

function onAulaAttFilterChange() {
  uiState.attWeekIdx = Number(document.getElementById('aulaAttWeekSelect')?.value || 0);
  renderAulaAsistenciaSub();
}

function saveAulaAttSessionDate() {
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  const slots = c ? getCourseSessionSlots(c) : [];
  const sl = slots[uiState.attWeekIdx];
  if (c && sl) {
    db.sessionDates[`${c.id}:${sl.key}`] = document.getElementById('aulaAttDateInput')?.value || '';
    saveAcademyState();
  }
}

function setAulaStudentAttendance(stuId, status) {
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  const slots = c ? getCourseSessionSlots(c) : [];
  const sl = slots[uiState.attWeekIdx];
  if (!c || !sl) return;
  setAttendanceSlotValue(c, sl, stuId, status);
  saveAcademyState();
  renderAulaAsistenciaSub();
  renderAulaHeaderAndKpis();
}

function markAllAulaAttendance(status) {
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  const slots = c ? getCourseSessionSlots(c) : [];
  const sl = slots[uiState.attWeekIdx];
  if (!c || !sl) return;
  getCourseRosterStudents(c.id).forEach(s => setAttendanceSlotValue(c, sl, s.id, status));
  saveAcademyState();
  renderAulaAsistenciaSub();
  renderAulaHeaderAndKpis();
  showMitagiToast(`Todos marcados como ${status} en ${sl.label}.`);
}

function renderAulaNotasSub() {
  const c = normalizeCourseMetadata(db.courses.find(x => x.id === uiState.classroomCourseId));
  if (!c) return;
  uiState.gradeCourseId = c.id;
  const roster = getCourseRosterStudents(c.id);
  const practices = c.practices || defaultPractices();
  const hasSusti = c.university !== 'UNFV';
  const minAp = Number(c.notaMinAprob ?? 10.5);
  const gCls = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v))) ? '' : (Number(v) >= minAp ? 'grade-pass' : 'grade-fail');

  const thead = document.getElementById('aulaGradeTableHead');
  const tbody = document.getElementById('aulaGradeTableBody');
  if (!thead || !tbody) return;

  thead.innerHTML = `
    <tr class="bg-[#0a1628] text-white uppercase tracking-wider">
      <th class="py-2.5 px-3">#</th>
      <th class="py-2.5 px-3 sticky-stu-col">Estudiante</th>
      ${practices.map(p => p.kind === 'expo'
        ? `<th class="py-2.5 px-2 text-center bg-[#c2410c]/90">
             <span>${esc(p.name)}</span>
             <button type="button" onclick="openExpoRubricPanel('${esc(p.id)}')" class="block mx-auto mt-0.5 px-2 py-0.5 rounded bg-white/20 hover:bg-white/30 text-[10px] font-bold">Rúbrica C1–C7</button>
           </th>`
        : `<th class="py-2.5 px-2 text-center">${esc(p.name)}</th>`).join('')}
      <th class="py-2.5 px-2 text-center bg-blue-950">Prom. Práct.</th>
      <th class="py-2.5 px-2 text-center">PA</th>
      <th class="py-2.5 px-2 text-center">EP</th>
      <th class="py-2.5 px-2 text-center">EF</th>
      ${hasSusti ? '<th class="py-2.5 px-2 text-center bg-amber-950">Susti</th>' : ''}
      <th class="py-2.5 px-2 text-center">Promedio</th>
      <th class="py-2.5 px-2 text-center">Aplaz.</th>
      <th class="py-2.5 px-2 text-center bg-slate-800">Nota Final</th>
      <th class="py-2.5 px-2 text-center">En Letras</th>
      <th class="py-2.5 px-3 text-center">Condición</th>
    </tr>`;

  tbody.innerHTML = roster.map((stu, i) => {
    const entry = ((db.grades[c.id] || {})[stu.id]) || { practices: {}, pa: '', ep: '', ef: '', sust: '', aplazados: '' };
    const sum = computeUniversityGrade(c, stu.id);
    const badge = sum.status === 'APROBADO' ? 'bg-emerald-100 text-emerald-800'
      : sum.status === 'INHABILITADO' ? 'bg-rose-200 text-rose-900'
      : sum.status === 'DESAPROBADO' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700';
    return `
      <tr>
        <td class="py-2 px-3 font-mono-tech text-slate-500">${i + 1}</td>
        <td class="py-2 px-3 font-bold sticky-stu-col min-w-[150px]">${esc(stu.name)}<span class="block text-xs font-normal text-slate-500">${esc(stu.code)}</span></td>
        ${practices.map(p => `<td class="py-1.5 px-1 text-center"><input type="number" inputmode="decimal" min="0" max="20" step="0.5" value="${entry.practices?.[p.id] ?? ''}" onchange="setPracticeScore('${esc(stu.id)}','${esc(p.id)}',this.value); renderAulaNotasSub(); renderAulaHeaderAndKpis();" class="w-12 rounded-lg border border-slate-300 px-1 py-1 text-xs font-mono text-center ${gCls(entry.practices?.[p.id])}"></td>`).join('')}
        <td class="py-2 px-2 text-center font-mono-tech bg-blue-50/60 ${gCls(sum.pp)}">${sum.pp ?? '—'}</td>
        <td class="py-1.5 px-1 text-center"><input type="number" min="0" max="20" step="0.5" value="${entry.pa ?? ''}" onchange="setExamScore('${esc(stu.id)}','pa',this.value); renderAulaNotasSub(); renderAulaHeaderAndKpis();" class="w-12 rounded-lg border border-slate-300 px-1 py-1 text-xs font-mono text-center ${gCls(entry.pa)}"></td>
        <td class="py-1.5 px-1 text-center"><input type="number" min="0" max="20" step="0.5" value="${entry.ep ?? ''}" onchange="setExamScore('${esc(stu.id)}','ep',this.value); renderAulaNotasSub(); renderAulaHeaderAndKpis();" class="w-12 rounded-lg border border-slate-300 px-1 py-1 text-xs font-mono text-center ${gCls(entry.ep)}"></td>
        <td class="py-1.5 px-1 text-center"><input type="number" min="0" max="20" step="0.5" value="${entry.ef ?? ''}" onchange="setExamScore('${esc(stu.id)}','ef',this.value); renderAulaNotasSub(); renderAulaHeaderAndKpis();" class="w-12 rounded-lg border border-slate-300 px-1 py-1 text-xs font-mono text-center ${gCls(entry.ef)}"></td>
        ${hasSusti ? `<td class="py-1.5 px-1 text-center bg-amber-50/50"><input type="number" min="0" max="20" step="0.5" value="${entry.sust ?? ''}" placeholder="—" onchange="setExamScore('${esc(stu.id)}','sust',this.value); renderAulaNotasSub(); renderAulaHeaderAndKpis();" class="w-12 rounded-lg border border-amber-300 px-1 py-1 text-xs font-mono text-center font-bold ${gCls(entry.sust)}"></td>` : ''}
        <td class="py-2 px-2 text-center font-mono-tech font-bold ${gCls(sum.average)}">${sum.average ?? '—'}</td>
        <td class="py-1.5 px-1 text-center"><input type="number" min="0" max="20" step="0.5" value="${entry.aplazados ?? ''}" placeholder="—" onchange="setExamScore('${esc(stu.id)}','aplazados',this.value); renderAulaNotasSub(); renderAulaHeaderAndKpis();" class="w-12 rounded-lg border border-slate-300 px-1 py-1 text-xs font-mono text-center ${gCls(entry.aplazados)}"></td>
        <td class="py-2 px-2 text-center font-mono-tech font-bold text-sm bg-slate-50 ${gCls(sum.notaFinal)}">${sum.notaFinal ?? '—'}</td>
        <td class="py-2 px-2 text-center text-[11px] font-semibold text-slate-700">${esc(sum.enLetras || '—')}</td>
        <td class="py-2 px-3 text-center"><span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${badge}">${esc(sum.status)}</span></td>
      </tr>`;
  }).join('') || '<tr><td colspan="16" class="py-6 text-center text-slate-500">Sin estudiantes inscritos.</td></tr>';
}

function renderAulaConfigSub() {
  const c = normalizeCourseMetadata(db.courses.find(x => x.id === uiState.classroomCourseId));
  const box = document.getElementById('aulaConfigMetaSummary');
  if (!c || !box) return;
  box.innerHTML = `
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div><span class="text-slate-500 block">Universidad</span><strong>${esc(c.university)}</strong></div>
      <div><span class="text-slate-500 block">Facultad</span><strong>${esc(c.facultad)}</strong></div>
      <div><span class="text-slate-500 block">Escuela Profesional</span><strong>${esc(c.escuela)}</strong></div>
      <div><span class="text-slate-500 block">Semestre / Ciclo</span><strong>${esc(c.semestre)} · Ciclo ${esc(c.ciclo)}</strong></div>
      <div><span class="text-slate-500 block">Horario</span><strong>${esc(c.horario)}</strong></div>
      <div><span class="text-slate-500 block">Plantilla Excel</span><strong>${c.customTemplateB64 ? esc(c.customTemplateName) : (c.frecuenciaSemanal === 2 ? 'Oficial UNFV 32 sesiones' : 'Oficial UNFV 16 sesiones')}</strong></div>
    </div>
    <div class="mt-3 pt-3 border-t border-slate-200 flex justify-end">
      <button type="button" onclick="cloneActiveCourseForNextSemester()" class="px-4 py-2 rounded-full bg-slate-700 hover:bg-slate-800 text-white font-bold">Clonar aula para nuevo ciclo</button>
      <button type="button" onclick="openCourseCreatorDrawer('${esc(c.id)}')" class="px-4 py-2 rounded-full bg-[#1d4ed8] text-white font-bold">Editar Datos, Pesos y Plantilla</button>
    </div>
  `;
}

function toggleAddStudentAulaBox() {
  document.getElementById('addStudentAulaForm')?.classList.toggle('hidden');
}

function submitNewStudentFromAulaConfig() {
  const name = document.getElementById('aulaNsName')?.value.trim();
  const code = document.getElementById('aulaNsCode')?.value.trim() || String(Math.floor(20261000 + Math.random() * 8999));
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  if (!name || !c) return;
  db.students.unshift({
    id: makeId('st'),
    name,
    code,
    uni: c.university,
    email: `${code}@${UNIVERSITIES[c.university]?.domain || 'mitagi.edu.pe'}`,
    provider: 'local',
    courses: [c.id]
  });
  saveAcademyState();
  document.getElementById('addStudentAulaForm')?.reset();
  toggleAddStudentAulaBox();
  renderAulaHeaderAndKpis();
  renderAulaAsistenciaSub();
  showMitagiToast(`${name} agregado al aula.`);
}

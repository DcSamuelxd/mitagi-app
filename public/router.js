// ============================================================================
// MITAGI — Enrutador SPA (URLs limpias), Breadcrumbs, Barra de Progreso,
// Menú de Usuario, Drawer Móvil, Atajos y Diálogo Modal Propio
// ============================================================================

let pendingReturnPath = null;
let suppressingPushState = false;

const TAB_TO_PATH = {
  hub: '/intranet',
  classroom: '/intranet/aulas',
  schedule: '/intranet/horarios',
  grades: '/intranet/notas',
  attendance: '/intranet/asistencia',
  library: '/intranet/biblioteca',
  support: '/intranet/admin'
};

const SUPPORT_SUB_TO_PATH = {
  server: '/intranet/admin/servidor',
  users: '/intranet/admin/cuentas',
  audit: '/intranet/admin/auditoria',
  tools: '/intranet/admin/avisos'
};

const TAB_TITLES = {
  hub: 'Dashboard',
  classroom: 'Mis Aulas',
  schedule: 'Horarios',
  grades: 'Notas & Registro',
  attendance: 'Asistencia & Excel',
  library: 'Biblioteca Virtual',
  support: 'Administración'
};

function pushMitagiUrl(path) {
  if (suppressingPushState) return;
  if (window.location.pathname === path) return;
  try { window.history.pushState({}, '', path); } catch {}
}

function copyCurrentRouteUrl() {
  const url = window.location.href;
  navigator.clipboard?.writeText(url).then(() => showMitagiToast('Enlace copiado al portapapeles.')).catch(() => showMitagiToast(url));
}

function updateDocumentTitleAndBreadcrumbs(tab, sub = '') {
  const parts = [{ label: 'Intranet', path: '/intranet' }];
  if (tab && tab !== 'hub') {
    parts.push({ label: TAB_TITLES[tab] || tab, path: TAB_TO_PATH[tab] || '/intranet' });
  }
  if (tab === 'classroom' && uiState.classroomSelected && uiState.classroomCourseId) {
    const c = (db.courses || []).find(x => x.id === uiState.classroomCourseId);
    if (c) parts.push({ label: `${c.code} · ${c.name}`, path: `/intranet/aulas/${encodeURIComponent(c.id)}` });
  }
  if (tab === 'support' && sub) {
    const subLabels = { server: 'Servidor & BD', users: 'Cuentas & Credenciales', audit: 'Auditoría', tools: 'Avisos & Respaldo' };
    parts.push({ label: subLabels[sub] || sub, path: SUPPORT_SUB_TO_PATH[sub] || '/intranet/admin' });
  }
  const pageName = parts[parts.length - 1]?.label || 'MITAGI';
  document.title = `${pageName} · MITAGI`;

  const bc = document.getElementById('mitagiBreadcrumbs');
  if (!bc) return;
  bc.innerHTML = parts.map((p, idx) => {
    const isLast = idx === parts.length - 1;
    return isLast
      ? `<span class="font-bold text-slate-800">${esc(p.label)}</span>`
      : `<a href="${esc(p.path)}" onclick="event.preventDefault(); navigateMitagi('${esc(p.path)}')" class="hover:text-[#1d4ed8] transition">${esc(p.label)}</a><span class="opacity-50">›</span>`;
  }).join('') + ' <button type="button" onclick="copyCurrentRouteUrl()" title="Copiar enlace de esta sección" class="ml-auto px-2 py-0.5 rounded-full bg-slate-200/70 hover:bg-slate-300/80 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1"><i class="fa-solid fa-link text-[10px]"></i><span>Copiar enlace</span></button>';
}

function navigateMitagi(path) {
  try { window.history.pushState({}, '', path); } catch {}
  applyCurrentRoute();
}

function applyCurrentRoute() {
  const p = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
  const hasSess = Boolean(uiState.session);
  suppressingPushState = true;
  try {
    if (p === '/') {
      document.title = 'MITAGI — Intranet Universitaria';
      if (typeof _origGoToLanding === 'function') _origGoToLanding();
      return;
    }
    if (p === '/login') {
      document.title = 'Iniciar Sesión · MITAGI';
      if (hasSess) {
        suppressingPushState = false;
        pushMitagiUrl(uiState.session.role === 'admin' ? '/intranet/admin' : '/intranet');
        suppressingPushState = true;
        if (typeof renderAppMode === 'function') renderAppMode();
        return;
      }
      if (typeof _origOpenAuthView === 'function') _origOpenAuthView();
      return;
    }
    if (p.startsWith('/intranet')) {
      if (!hasSess) {
        pendingReturnPath = p;
        suppressingPushState = false;
        pushMitagiUrl('/login');
        suppressingPushState = true;
        if (typeof _origOpenAuthView === 'function') _origOpenAuthView();
        return;
      }
      if (p.startsWith('/intranet/aulas/')) {
        const cid = decodeURIComponent(p.slice('/intranet/aulas/'.length));
        if (typeof _origSwitchTab === 'function') _origSwitchTab('classroom');
        if (cid && (db.courses || []).some(c => c.id === cid) && typeof _origSelectCourse === 'function') {
          _origSelectCourse(cid, uiState.aulaInnerTab || 'asistencia');
        }
        updateDocumentTitleAndBreadcrumbs('classroom');
        return;
      }
      const matchTab = Object.entries(TAB_TO_PATH).find(([, tp]) => tp === p);
      if (matchTab) {
        if (typeof _origSwitchTab === 'function') _origSwitchTab(matchTab[0]);
        updateDocumentTitleAndBreadcrumbs(matchTab[0], uiState.supportSubTab || '');
        return;
      }
      const matchSub = Object.entries(SUPPORT_SUB_TO_PATH).find(([, sp]) => sp === p);
      if (matchSub) {
        if (typeof _origSwitchTab === 'function') _origSwitchTab('support');
        if (typeof _origSwitchSupSub === 'function') _origSwitchSupSub(matchSub[0]);
        updateDocumentTitleAndBreadcrumbs('support', matchSub[0]);
        return;
      }
      if (typeof _origSwitchTab === 'function') _origSwitchTab('hub');
      updateDocumentTitleAndBreadcrumbs('hub');
      return;
    }
    // Fallback para rutas desconocidas
    try { window.history.replaceState({}, '', '/'); } catch {}
    document.title = 'MITAGI — Intranet Universitaria';
    if (typeof _origGoToLanding === 'function') _origGoToLanding();
    if (typeof showMitagiToast === 'function') showMitagiToast('Ruta no encontrada; redirigido al inicio.');
  } finally {
    suppressingPushState = false;
    document.body.classList.remove('mobile-sidebar-open');
  }
}

// ---- Barra de progreso superior ----
let topProgCount = 0;
function startTopProgress() {
  topProgCount++;
  const el = document.getElementById('mitagiTopProgress');
  if (el) el.classList.add('is-loading');
}
function doneTopProgress() {
  topProgCount = Math.max(0, topProgCount - 1);
  if (topProgCount === 0) {
    const el = document.getElementById('mitagiTopProgress');
    if (el) el.classList.remove('is-loading');
  }
}

// ---- Menú desplegable de usuario, drawer móvil y ayuda de atajos ----
function toggleHeaderUserMenu() {
  document.getElementById('headerUserMenuDropdown')?.classList.toggle('hidden');
}

function toggleMobileSidebarDrawer() {
  document.body.classList.toggle('mobile-sidebar-open');
}

function openShortcutsHelpModal() {
  document.getElementById('shortcutsHelpModal')?.classList.remove('hidden');
}
function closeShortcutsHelpModal() {
  document.getElementById('shortcutsHelpModal')?.classList.add('hidden');
}

// ---- Diálogo modal propio (confirm / prompt) ----
function mitagiDialog({ title = 'Confirmar', message = '', withInput = false, defaultValue = '' } = {}) {
  return new Promise((resolve) => {
    const modal = document.getElementById('mitagiDialogModal');
    const tEl = document.getElementById('mitagiDialogTitle');
    const mEl = document.getElementById('mitagiDialogMessage');
    const iEl = document.getElementById('mitagiDialogInput');
    const okBtn = document.getElementById('mitagiDialogOk');
    const caBtn = document.getElementById('mitagiDialogCancel');
    if (!modal) { resolve(withInput ? prompt(message, defaultValue) : confirm(message)); return; }
    tEl.textContent = title;
    mEl.textContent = message;
    iEl.classList.toggle('hidden', !withInput);
    iEl.value = defaultValue || '';
    modal.classList.remove('hidden');
    if (withInput) setTimeout(() => iEl.focus(), 50);
    const done = (val) => { modal.classList.add('hidden'); okBtn.onclick = null; caBtn.onclick = null; resolve(val); };
    okBtn.onclick = () => done(withInput ? iEl.value : true);
    caBtn.onclick = () => done(withInput ? null : false);
  });
}

// ---- Contadores en tablas de Cuentas y Auditoría ----
function updateAdminTableCounters() {
  const uBody = document.getElementById('managedUsersTableBody');
  const uCnt = document.getElementById('managedUsersCount');
  if (uBody && uCnt && typeof cachedManagedUsers !== 'undefined') {
    const shown = uBody.querySelectorAll('tr').length;
    const total = cachedManagedUsers.length;
    uCnt.textContent = total ? `Mostrando ${Math.min(shown, total)} de ${total} cuentas` : 'Sin cuentas registradas';
  }
  const aBody = document.getElementById('auditLogList');
  const aCnt = document.getElementById('auditLogsCount');
  if (aBody && aCnt && typeof cachedAuditLogs !== 'undefined') {
    const shown = aBody.querySelectorAll('tr').length;
    const total = cachedAuditLogs.length;
    aCnt.textContent = total ? `Mostrando ${Math.min(shown, total)} de ${total} eventos` : 'Sin eventos';
  }
}

// ---- Hooks globales limpios ----
const _origGoToLanding = window.goToPublicLanding;
const _origOpenAuthView = window.openAuthView;
const _origSwitchTab = window.switchWorkspaceTab;
const _origSelectCourse = window.selectClassroomCourse;
const _origBackPicker = window.backToClassroomPicker;
const _origSwitchSupSub = window.switchSupportSubTab;
const _origCompleteSignIn = window.completeSignIn;
const _origLogout = window.logoutMitagi;
const _origApiFetch = window.apiFetch;
const _origRenderUsers = window.renderFilteredManagedUsers;
const _origRenderAudit = window.renderFilteredAuditLogs;

window.goToPublicLanding = function () {
  if (typeof _origGoToLanding === 'function') _origGoToLanding();
  pushMitagiUrl('/');
  document.title = 'MITAGI — Consultorio Matemático';
};
window.openAuthView = function (uni) {
  if (typeof _origOpenAuthView === 'function') _origOpenAuthView(uni);
  if (!uiState.session) {
    pushMitagiUrl('/login');
    document.title = 'Iniciar Sesión · MITAGI';
  }
};
window.switchWorkspaceTab = function (tab) {
  if (typeof _origSwitchTab === 'function') _origSwitchTab(tab);
  pushMitagiUrl(TAB_TO_PATH[tab] || '/intranet');
  updateDocumentTitleAndBreadcrumbs(tab, uiState.supportSubTab || '');
  document.body.classList.remove('mobile-sidebar-open');
};
window.selectClassroomCourse = function (id, initialInnerTab) {
  if (typeof _origSelectCourse === 'function') _origSelectCourse(id, initialInnerTab);
  pushMitagiUrl(`/intranet/aulas/${encodeURIComponent(id)}`);
  updateDocumentTitleAndBreadcrumbs('classroom');
};
window.backToClassroomPicker = function () {
  if (typeof _origBackPicker === 'function') _origBackPicker();
  pushMitagiUrl('/intranet/aulas');
  updateDocumentTitleAndBreadcrumbs('classroom');
};
window.switchSupportSubTab = function (sub) {
  if (typeof _origSwitchSupSub === 'function') _origSwitchSupSub(sub);
  pushMitagiUrl(SUPPORT_SUB_TO_PATH[sub] || '/intranet/admin');
  updateDocumentTitleAndBreadcrumbs('support', sub);
};
window.completeSignIn = function (sess) {
  if (typeof _origCompleteSignIn === 'function') _origCompleteSignIn(sess);
  const dest = pendingReturnPath || (sess.role === 'admin' ? '/intranet/admin' : '/intranet');
  pendingReturnPath = null;
  pushMitagiUrl(dest);
  applyCurrentRoute();
};
window.logoutMitagi = async function () {
  if (typeof _origLogout === 'function') await _origLogout();
  pushMitagiUrl('/login');
  document.title = 'Iniciar Sesión · MITAGI';
};
if (typeof _origApiFetch === 'function') {
  window.apiFetch = async function (url, opts) {
    startTopProgress();
    try { return await _origApiFetch(url, opts); }
    finally { doneTopProgress(); }
  };
}
if (typeof _origRenderUsers === 'function') {
  window.renderFilteredManagedUsers = function () { _origRenderUsers(); updateAdminTableCounters(); };
}
if (typeof _origRenderAudit === 'function') {
  window.renderFilteredAuditLogs = function () { _origRenderAudit(); updateAdminTableCounters(); };
}

// Cierre global con Esc (cierra solo el modal superior sin cerrar menús detrás) + atajo '?' + clic fuera
document.addEventListener('keydown', (e) => {
  const tag = (e.target?.tagName || '').toLowerCase();
  if (e.key === 'Escape') {
    const modals = [
      'mitagiDialogModal', 'semesterManagerModal', 'profileModal',
      'teacherProfileEditorModal', 'publicSyllabusModal', 'createUserModal',
      'bulkUsersModal', 'shortcutsHelpModal', 'changePassModal'
    ];
    for (const id of modals) {
      const m = document.getElementById(id);
      if (m && !m.classList.contains('hidden')) {
        m.classList.add('hidden');
        return; // No cerrar el sidebar ni los menús que estaban detrás
      }
    }
    const dd = document.getElementById('headerUserMenuDropdown');
    if (dd && !dd.classList.contains('hidden')) { dd.classList.add('hidden'); return; }
    const dr = document.getElementById('noticesDrawer');
    if (dr && !dr.classList.contains('hidden')) { dr.classList.add('hidden'); return; }
    document.body.classList.remove('mobile-sidebar-open');
  } else if (e.key === '?' && !['input', 'textarea', 'select'].includes(tag)) {
    e.preventDefault();
    openShortcutsHelpModal();
  }
});
document.addEventListener('click', (e) => {
  const dd = document.getElementById('headerUserMenuDropdown');
  const btn = document.getElementById('headerUserMenuBtn');
  if (dd && !dd.classList.contains('hidden') && !dd.contains(e.target) && btn && !btn.contains(e.target)) {
    dd.classList.add('hidden');
  }
  const dr = document.getElementById('noticesDrawer');
  if (dr && !dr.classList.contains('hidden') && !dr.contains(e.target) && !e.target.closest('[onclick*="toggleNoticesDrawer"]')) {
    dr.classList.add('hidden');
  }
});

window.addEventListener('scroll', () => {
  const btn = document.getElementById('btnScrollTop');
  const onLanding = !document.getElementById('viewLanding')?.classList.contains('hidden');
  if (btn) btn.classList.toggle('hidden', !(onLanding && window.scrollY > 400));
});
window.addEventListener('popstate', applyCurrentRoute);
window.addEventListener('DOMContentLoaded', () => setTimeout(applyCurrentRoute, 80));

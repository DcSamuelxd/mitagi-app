// ============================================================================
// MITAGI — Módulo Modularizado: Campana de Avisos, Papelera de Cursos &
// Mejoras del Portal Estudiante (mantiene funciones globales para index.html)
// ============================================================================

const READ_NOTICES_KEY = 'mitagi_read_notices_v1';

function getReadNoticeIds() {
  try { return new Set(JSON.parse(localStorage.getItem(READ_NOTICES_KEY) || '[]')); } catch { return new Set(); }
}

function getVisibleNotices() {
  const uni = uiState.session?.role === 'student' ? (uiState.session.uni || 'TODAS') : 'TODAS';
  const list = (db.notices || []).filter(n => uni === 'TODAS' || n.university === 'TODAS' || n.university === uni);
  return list.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.date || '').localeCompare(String(a.date || '')));
}

function updateNoticesBadge() {
  const badge = document.getElementById('noticesUnreadCount');
  if (!badge) return;
  const read = getReadNoticeIds();
  const unread = getVisibleNotices().filter(n => !read.has(n.id)).length;
  badge.textContent = String(unread);
  badge.classList.toggle('hidden', unread === 0);
}

function renderNoticesDrawer() {
  const box = document.getElementById('noticesDrawerList');
  if (!box) return;
  const list = getVisibleNotices();
  box.innerHTML = list.map(n => `
    <div class="p-2.5 rounded-xl border ${n.pinned ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'} space-y-1">
      <div class="flex items-center justify-between gap-2">
        <span class="font-bold text-slate-900">${n.pinned ? '📌 ' : ''}${esc(n.title)}</span>
        <span class="text-[10px] font-mono-tech text-slate-500">${esc(n.university)} · ${esc(n.date)}</span>
      </div>
      <p class="text-slate-700 leading-relaxed">${esc(n.body)}</p>
    </div>`).join('') || '<p class="text-slate-500 text-center py-3">Sin avisos publicados.</p>';
}

function toggleNoticesDrawer() {
  const dr = document.getElementById('noticesDrawer');
  if (!dr) return;
  const opening = dr.classList.contains('hidden');
  dr.classList.toggle('hidden');
  if (opening) {
    renderNoticesDrawer();
    const read = getReadNoticeIds();
    getVisibleNotices().forEach(n => read.add(n.id));
    try { localStorage.setItem(READ_NOTICES_KEY, JSON.stringify(Array.from(read))); } catch {}
    updateNoticesBadge();
  }
}

function addAdminNotice() {
  const university = document.getElementById('noticeUniInput').value || 'TODAS';
  const title = document.getElementById('noticeTitleInput').value.trim();
  const body = document.getElementById('noticeBodyInput').value.trim();
  const pinned = Boolean(document.getElementById('noticePinnedInput')?.checked);
  if (!title || !body) return;
  db.notices.unshift({ id: makeId('nt'), university, title, date: new Date().toISOString().slice(0, 10), body, pinned });
  document.getElementById('noticeTitleInput').value = '';
  document.getElementById('noticeBodyInput').value = '';
  if (document.getElementById('noticePinnedInput')) document.getElementById('noticePinnedInput').checked = false;
  saveAcademyState();
  updateNoticesBadge();
  showMitagiToast('Aviso publicado.');
}

// ---- Papelera de Cursos (30 días) ----
function renderTrashCourses() {
  const box = document.getElementById('trashCoursesBox');
  if (!box) return;
  const cutoff = Date.now() - 30 * 86400 * 1000;
  db.trashCourses = (db.trashCourses || []).filter(c => new Date(c.deletedAt || 0).getTime() >= cutoff);
  box.innerHTML = db.trashCourses.map(c => `
    <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
      <span class="truncate font-semibold text-slate-800">[${esc(c.university)}] ${esc(c.code)} — ${esc(c.name)}</span>
      <span class="flex items-center gap-1.5 shrink-0">
        <button type="button" onclick="restoreCourseFromTrash('${esc(c.id)}')" class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">Restaurar</button>
        <button type="button" onclick="purgeCourseFromTrash('${esc(c.id)}')" class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">✕</button>
      </span>
    </div>`).join('') || '<p class="text-slate-500">Papelera vacía.</p>';
}

function restoreCourseFromTrash(courseId) {
  const idx = (db.trashCourses || []).findIndex(c => c.id === courseId);
  if (idx === -1) return;
  const [course] = db.trashCourses.splice(idx, 1);
  delete course.deletedAt;
  db.courses.push(normalizeCourseMetadata(course));
  saveAcademyState();
  renderTrashCourses();
  renderAuthenticatedShell();
  showMitagiToast(`Curso "${course.name}" restaurado.`);
}

function purgeCourseFromTrash(courseId) {
  db.trashCourses = (db.trashCourses || []).filter(c => c.id !== courseId);
  saveAcademyState();
  renderTrashCourses();
}

(function patchDeleteAndShellHooks() {
  const origDelete = window.deleteCourse;
  window.deleteCourse = function (courseId) {
    const src = db.courses.find(c => c.id === courseId);
    if (!src) return;
    if (!confirm(`¿Mover el aula "${src.name}" a la papelera (recuperable 30 días)?`)) return;
    if (!Array.isArray(db.trashCourses)) db.trashCourses = [];
    db.trashCourses.unshift({ ...JSON.parse(JSON.stringify(src)), deletedAt: new Date().toISOString() });
    db.courses = db.courses.filter(c => c.id !== courseId);
    if (uiState.classroomCourseId === courseId) uiState.classroomCourseId = db.courses[0]?.id || '';
    if (uiState.gradeCourseId === courseId) uiState.gradeCourseId = db.courses[0]?.id || '';
    if (uiState.attCourseId === courseId) uiState.attCourseId = db.courses[0]?.id || '';
    saveAcademyState();
    renderAuthenticatedShell();
    showMitagiToast(`"${src.name}" movido a la papelera.`);
  };

  const origSupport = window.renderSupportTab;
  window.renderSupportTab = function () {
    if (typeof origSupport === 'function') origSupport();
    renderTrashCourses();
  };

  const origShell = window.renderAuthenticatedShell;
  window.renderAuthenticatedShell = function () {
    if (typeof origShell === 'function') origShell();
    updateNoticesBadge();
  };
})();


async function openAuditLogsModal() {
  let modal = document.getElementById('auditLogsModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'auditLogsModal';
    modal.className = 'fixed inset-0 z-50 hidden items-center justify-center bg-slate-900/65 backdrop-blur-sm p-4';
    modal.addEventListener('click', (e) => {
      if (e.target === modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    });
    document.body.appendChild(modal);
  }
  modal.innerHTML = '<div class="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-4xl w-full p-6 border border-slate-200 dark:border-slate-700 text-xs text-slate-500">Cargando registro de auditoría...</div>';
  modal.classList.remove('hidden');
  modal.classList.add('flex');

  try {
    const res = await fetch('/api/admin/audit-logs', { credentials: 'same-origin' });
    const data = await res.json();
    const rows = (data.logs || []).map((l) => `
      <tr class="border-b border-slate-200 dark:border-slate-700/60">
        <td class="px-3 py-2 font-mono-tech text-[11px]">${esc(l.created_at || '')}</td>
        <td class="px-3 py-2 font-bold">${esc(l.username || 'Sistema')}</td>
        <td class="px-3 py-2"><span class="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-700 dark:text-sky-300 font-bold text-[10px]">${esc(l.action || '')}</span></td>
        <td class="px-3 py-2 font-mono-tech text-[11px] truncate max-w-xs" title="${esc(l.details || '')}">${esc(l.details || '')}</td>
        <td class="px-3 py-2 font-mono-tech text-[11px]">${esc(l.ip || '')}</td>
      </tr>
    `).join('');

    modal.innerHTML = `
      <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-4xl w-full p-6 space-y-4 border border-slate-200 dark:border-slate-700 max-h-[85vh] flex flex-col">
        <div class="flex items-center justify-between">
          <h3 class="font-display text-lg font-bold text-slate-900 dark:text-white">Registro de Auditoría (Últimos 100 eventos)</h3>
          <button type="button" onclick="document.getElementById('auditLogsModal').classList.add('hidden'); document.getElementById('auditLogsModal').classList.remove('flex');" class="text-slate-400 hover:text-slate-700 dark:hover:text-white text-xl font-bold px-2">&times;</button>
        </div>
        <div class="overflow-auto flex-1 border border-slate-200 dark:border-slate-700 rounded-xl">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 sticky top-0">
              <tr><th class="px-3 py-2">Fecha</th><th class="px-3 py-2">Usuario</th><th class="px-3 py-2">Acción</th><th class="px-3 py-2">Detalle</th><th class="px-3 py-2">IP</th></tr>
            </thead>
            <tbody class="text-slate-800 dark:text-slate-200">${rows || '<tr><td colspan="5" class="p-4 text-center">Sin eventos registrados.</td></tr>'}</tbody>
          </table>
        </div>
      </div>
    `;
  } catch {
    modal.innerHTML = '<div class="bg-white dark:bg-slate-900 rounded-2xl p-6 text-rose-600 font-bold">Error cargando auditoría.</div>';
  }
}

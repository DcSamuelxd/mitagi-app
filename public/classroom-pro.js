// ============================================================================
// MITAGI — Classroom Pro Features (Atajos, Guardado, WhatsApp, Historial, Clonar)
// ============================================================================
let proAttRowIdx = -1;

function notifyLastSaved(label) {
  let badge = document.getElementById('mitagiLastSavedBadge');
  if (!badge) {
    badge = document.createElement('div');
    badge.id = 'mitagiLastSavedBadge';
    badge.className = 'fixed bottom-4 right-4 z-40 px-3 py-1.5 rounded-full bg-emerald-700 text-white text-[11px] font-bold shadow-lg opacity-0 transition-opacity duration-300 pointer-events-none';
    document.body.appendChild(badge);
  }
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  badge.textContent = `${label || 'Guardado'} · ${hh}:${mm}:${ss}`;
  badge.classList.remove('opacity-0');
  badge.classList.add('opacity-100');
  clearTimeout(badge._hideTimer);
  badge._hideTimer = setTimeout(() => {
    badge.classList.remove('opacity-100');
    badge.classList.add('opacity-0');
  }, 3000);
}

function sendStudentCredentialsWhatsApp(studentCode, studentName) {
  const code = String(studentCode || '').trim();
  if (!code) return;
  const tempPass = `MTG-${code}`;
  const url = window.location.origin;
  const msg = `Hola ${studentName || ''}, tus credenciales de acceso a MITAGI son:\nUsuario: ${code}\nContraseña temporal: ${tempPass}\nIngresa aquí: ${url}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
}

function openStudentHistoryModal(studentId) {
  const c = (typeof normalizeCourseMetadata === 'function' && typeof db !== 'undefined')
    ? normalizeCourseMetadata(db.courses.find((x) => x.id === uiState.classroomCourseId))
    : null;
  const stu = (typeof db !== 'undefined' && Array.isArray(db.students))
    ? db.students.find((s) => s.id === studentId)
    : null;
  if (!c || !stu) return;

  const slots = typeof getCourseSessionSlots === 'function' ? getCourseSessionSlots(c) : [];
  const metrics = typeof computeUnfvAttendanceMetrics === 'function' ? computeUnfvAttendanceMetrics(c, stu.id) : { pctAsist: 100, faltasEquiv: 0, totalSes: slots.length };

  const gridHtml = slots.map((sl) => {
    const val = typeof getAttendanceSlotValue === 'function' ? getAttendanceSlotValue(c, sl, stu.id) : '';
    const badgeCls = val === 'P'
      ? 'bg-emerald-600 text-white'
      : val === 'T'
        ? 'bg-amber-600 text-white'
        : val === 'J'
          ? 'bg-sky-600 text-white'
          : val === 'F'
            ? 'bg-rose-600 text-white'
            : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300';
    return `
      <div class="p-2 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
        <span class="font-bold text-slate-700 dark:text-slate-200">${esc(sl.label)}</span>
        <span class="px-2 py-0.5 rounded-full font-bold text-[10px] ${badgeCls}">${esc(val || '—')}</span>
      </div>
    `;
  }).join('');

  let modal = document.getElementById('studentHistoryModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'studentHistoryModal';
    modal.className = 'fixed inset-0 z-50 hidden items-center justify-center bg-slate-900/65 backdrop-blur-sm p-4';
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    });
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-2xl w-full p-6 space-y-4 border border-slate-200 dark:border-slate-700 max-h-[85vh] overflow-y-auto">
      <div class="flex items-start justify-between gap-3">
        <div>
          <span class="font-mono-tech text-[11px] font-bold text-blue-600 dark:text-sky-400">HISTORIAL DEL ALUMNO</span>
          <h3 class="font-display text-lg font-bold text-slate-900 dark:text-white">${esc(stu.name)}</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 font-mono-tech">Código: ${esc(stu.code)} · Asistencia: ${metrics.pctAsist}% (F.Eq: ${metrics.faltasEquiv}/${metrics.totalSes})</p>
        </div>
        <button type="button" onclick="document.getElementById('studentHistoryModal').classList.add('hidden'); document.getElementById('studentHistoryModal').classList.remove('flex');" class="text-slate-400 hover:text-slate-700 dark:hover:text-white text-xl font-bold px-2">&times;</button>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">${gridHtml}</div>
    </div>
  `;
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function cloneActiveCourseForNextSemester() {
  if (typeof db === 'undefined' || !Array.isArray(db.courses)) return;
  const orig = db.courses.find((x) => x.id === uiState.classroomCourseId);
  if (!orig) return;
  const newSem = prompt('Ingresa el nuevo semestre/ciclo para el aula clonada:', '2027-2');
  if (!newSem || !newSem.trim()) return;

  const cloned = JSON.parse(JSON.stringify(orig));
  cloned.id = typeof makeId === 'function' ? makeId('crs') : `crs_${Date.now()}`;
  cloned.semestre = newSem.trim();
  cloned.semester = newSem.trim();
  db.courses.unshift(cloned);
  if (typeof saveDb === 'function') saveDb();
  if (typeof showMitagiToast === 'function') showMitagiToast(`Aula clonada para ${newSem.trim()} (sin alumnos).`);
  if (typeof openCourseClassroom === 'function') {
    openCourseClassroom(cloned.id);
  } else if (typeof renderCourses === 'function') {
    renderCourses();
  }
}

document.addEventListener('keydown', (e) => {
  const sub = document.getElementById('aulaSubAsistencia');
  if (!sub || sub.classList.contains('hidden')) return;
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  if (['input', 'textarea', 'select'].includes(tag)) return;

  const tbody = document.getElementById('aulaAttTableBody');
  if (!tbody) return;
  const rows = Array.from(tbody.querySelectorAll('tr'));
  if (!rows.length) return;

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    proAttRowIdx = Math.min(rows.length - 1, proAttRowIdx + 1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    proAttRowIdx = Math.max(0, proAttRowIdx - 1);
  } else if (['p', 't', 'j', 'f', 'P', 'T', 'J', 'F'].includes(e.key)) {
    if (proAttRowIdx < 0 || proAttRowIdx >= rows.length) proAttRowIdx = 0;
    const status = e.key.toUpperCase();
    const row = rows[proAttRowIdx];
    const btn = row?.querySelector(`button[onclick*="'${status}'"]`);
    if (btn) {
      e.preventDefault();
      btn.click();
      proAttRowIdx = Math.min(rows.length - 1, proAttRowIdx + 1);
    }
  } else {
    return;
  }

  rows.forEach((r, idx) => {
    r.style.borderLeft = idx === proAttRowIdx ? '4px solid #ea580c' : '';
  });
  rows[proAttRowIdx]?.scrollIntoView({ block: 'nearest' });
});

// ============================================================================
// MITAGI v3.2 — Componentes Glass Animados, Atmósfera por Universidad & Calendario
// ============================================================================

function applyUniversityAtmosphere(uni) {
  const target = ['UNFV', 'UNMSM', 'UCV'].includes(uni) ? uni : 'TODAS';
  document.body.setAttribute('data-uni-theme', target);
}

function closeAllGlassDropdowns() {
  document.querySelectorAll('.glass-dropdown-menu').forEach(el => el.classList.add('hidden'));
}

function createGlassDropdown(containerId, opts = {}) {
  const host = document.getElementById(containerId);
  if (!host) return;

  const options = Array.isArray(opts.options) ? opts.options : [];
  const currentVal = opts.value ?? (options[0]?.value || '');
  const selected = options.find(o => String(o.value) === String(currentVal)) || options[0] || { value: '', label: opts.placeholder || 'Seleccionar' };
  const searchable = Boolean(opts.searchable);

  host.innerHTML = `
    <div class="glass-dropdown">
      <button type="button" class="glass-dropdown-trigger" aria-expanded="false">
        <span class="truncate flex items-center gap-1.5">
          ${selected.badge ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${esc(selected.badgeClass || 'bg-slate-200 text-slate-800')}">${esc(selected.badge)}</span>` : ''}
          <span class="truncate">${esc(selected.label)}</span>
        </span>
        <i class="fa-solid fa-chevron-down text-[10px] text-slate-500 shrink-0"></i>
      </button>
      <div class="glass-dropdown-menu hidden">
        ${searchable ? `<input type="text" placeholder="Buscar..." class="glass-dd-search w-full mb-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white/90 focus:outline-none focus:border-[#1d4ed8]">` : ''}
        <div class="glass-dd-list space-y-0.5">
          ${options.map((o, idx) => `
            <button type="button" data-val="${esc(o.value)}" style="--stagger-i:${Math.min(idx, 12)}"
              class="glass-dropdown-opt ${String(o.value) === String(selected.value) ? 'is-selected' : ''}">
              <span class="flex items-center gap-1.5 min-w-0">
                ${o.badge ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${esc(o.badgeClass || 'bg-slate-200 text-slate-800')}">${esc(o.badge)}</span>` : ''}
                <span class="truncate">${esc(o.label)}</span>
              </span>
              ${String(o.value) === String(selected.value) ? '<i class="fa-solid fa-check text-[#1d4ed8] text-[10px] shrink-0"></i>' : ''}
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  const trigger = host.querySelector('.glass-dropdown-trigger');
  const menu = host.querySelector('.glass-dropdown-menu');
  const searchInp = host.querySelector('.glass-dd-search');

  trigger?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = !menu.classList.contains('hidden');
    closeAllGlassDropdowns();
    if (!isOpen) {
      menu.classList.remove('hidden');
      trigger.setAttribute('aria-expanded', 'true');
      if (searchInp) setTimeout(() => searchInp.focus(), 20);
    }
  });

  if (searchInp) {
    searchInp.addEventListener('click', (e) => e.stopPropagation());
    searchInp.addEventListener('input', () => {
      const q = searchInp.value.toLowerCase().trim();
      host.querySelectorAll('.glass-dropdown-opt').forEach(btn => {
        btn.style.display = btn.textContent.toLowerCase().includes(q) ? 'flex' : 'none';
      });
    });
  }

  host.querySelectorAll('.glass-dropdown-opt').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const val = btn.getAttribute('data-val');
      closeAllGlassDropdowns();
      if (typeof opts.onChange === 'function') opts.onChange(val);
      createGlassDropdown(containerId, { ...opts, value: val });
    });
  });
}

document.addEventListener('click', () => {
  closeAllGlassDropdowns();
  document.getElementById('floatingRubricPicker')?.remove();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeAllGlassDropdowns();
    document.getElementById('floatingRubricPicker')?.remove();
  }
});

function renderScheduleCalendarGrid(courses, dayFilter = 'ALL') {
  const allDays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const days = dayFilter && dayFilter !== 'ALL' && allDays.includes(dayFilter) ? [dayFilter] : allDays;
  const startHour = 7;
  const endHour = 22;
  const pxPerHour = 42;
  const totalHeight = (endHour - startHour) * pxPerHour;
  const todayName = typeof getTodayDayName === 'function' ? getTodayDayName() : '';
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const showNowLine = nowMin >= startHour * 60 && nowMin <= endHour * 60;
  const nowTop = ((nowMin - startHour * 60) / 60) * pxPerHour;
  const staff = typeof isStaffRole === 'function' && isStaffRole();

  const toMinutes = (hhmm) => {
    const [h, m] = String(hhmm || '08:00').split(':').map(Number);
    return (h || 8) * 60 + (m || 0);
  };

  const uniColors = {
    UNFV: 'bg-orange-500/15 border-orange-500/50 text-orange-950',
    UNMSM: 'bg-red-900/15 border-red-800/50 text-red-950',
    UCV: 'bg-blue-600/15 border-blue-600/50 text-blue-950'
  };

  const colsStyle = `grid-template-columns: 64px repeat(${days.length}, minmax(0, 1fr));`;

  return `
    <div class="mitagi-card p-4 overflow-x-auto dash-panel-enter">
      <div class="${days.length === 1 ? 'min-w-[340px]' : 'min-w-[780px]'}">
        <div class="grid border-b border-slate-200 pb-2 mb-2 text-xs font-bold text-slate-700" style="${colsStyle}">
          <div class="font-mono-tech text-center">Hora</div>
          ${days.map(d => `<div class="text-center ${d === todayName ? 'text-emerald-700' : ''}">${d}${d === todayName ? ' <span class="ml-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px]">HOY</span>' : ''}</div>`).join('')}
        </div>
        <div class="grid relative" style="${colsStyle}height:${totalHeight}px;">
          <div class="relative border-r border-slate-200">
            ${Array.from({ length: endHour - startHour }, (_, i) => {
              const hr = startHour + i;
              return `<div class="absolute left-0 right-1 text-right font-mono-tech text-[10px] text-slate-500" style="top:${i * pxPerHour - 6}px">${String(hr).padStart(2, '0')}:00</div>`;
            }).join('')}
          </div>
          ${days.map((day) => {
            const blocks = [];
            courses.forEach(c => {
              (c.scheduleSlots || []).forEach(sl => {
                if (sl.day === day) blocks.push({ course: c, slot: sl });
              });
            });
            const isToday = day === todayName;
            return `
              <div class="relative border-r border-slate-200/70 ${isToday ? 'sch-today-col bg-emerald-50/45' : ''}">
                ${Array.from({ length: endHour - startHour }, (_, i) => `<div class="absolute left-0 right-0 border-t border-slate-200/50" style="top:${i * pxPerHour}px"></div>`).join('')}
                ${isToday && showNowLine ? `<div class="absolute left-0 right-0 border-t-2 border-emerald-500 z-20 pointer-events-none" style="top:${nowTop}px"></div>` : ''}
                ${blocks.map(({ course, slot }, bIdx) => {
                  const sMin = Math.max(startHour * 60, toMinutes(slot.start));
                  const eMin = Math.min(endHour * 60, Math.max(sMin + 45, toMinutes(slot.end)));
                  const top = ((sMin - startHour * 60) / 60) * pxPerHour;
                  const height = ((eMin - sMin) / 60) * pxPerHour;
                  const cls = uniColors[course.university] || uniColors.UNFV;
                  return `
                    <div onclick="openCourseFromSchedule('${esc(course.id)}')" class="sch-cal-block absolute left-1 right-1 rounded-xl border p-1.5 text-[11px] overflow-hidden backdrop-blur-sm vignette-stagger cursor-pointer hover:ring-2 hover:ring-[#1d4ed8]/40 ${cls}"
                      style="top:${top}px;height:${height}px;--stagger-i:${bIdx};">
                      <div class="flex items-center justify-between gap-1">
                        <span class="font-bold truncate">${esc(course.code)} · ${esc(slot.kind || 'Teoría')}</span>
                        ${staff ? `<span class="flex items-center gap-1 shrink-0"><button type="button" onclick="event.stopPropagation(); editScheduleSlot('${esc(course.id)}','${esc(slot.id)}')" title="Editar" class="px-1 rounded bg-white/70 text-[#1d4ed8] font-bold">✎</button><button type="button" onclick="event.stopPropagation(); removeScheduleSlot('${esc(course.id)}','${esc(slot.id)}')" title="Eliminar" class="px-1 rounded bg-white/70 text-rose-600 font-bold">✕</button></span>` : ''}
                      </div>
                      <div class="truncate text-[10px] opacity-85">${esc(course.name)}</div>
                      <div class="font-mono-tech text-[10px] opacity-75">${esc(slot.start)}-${esc(slot.end)} · ${esc(slot.room)}</div>
                    </div>`;
                }).join('')}
              </div>`;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

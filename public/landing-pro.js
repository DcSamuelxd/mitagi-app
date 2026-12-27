// ============================================================================
// MITAGI — Landing Pública Pro & Editor "Sobre el Docente"
// ============================================================================

let publicLandingData = null;
let pendingTeacherPhotoUrl = null;
let deferredPwaPrompt = null;

const LANDING_FORMULA_NAMES = [
  'Teorema Fundamental del Cálculo',
  'Integración por Partes',
  'Integral Gaussiana',
  'Transformada de Laplace',
  'Propiedad de Linealidad de la Integral',
  'Identidad de Euler',
  'Serie de Taylor',
  'Desigualdad de Cauchy–Schwarz'
];

function updateFormulaCaption(idx) {
  const el = document.getElementById('landingFormulaName');
  if (el) el.textContent = LANDING_FORMULA_NAMES[idx % LANDING_FORMULA_NAMES.length];
}

// #19 Instalador PWA
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPwaPrompt = e;
  document.getElementById('landingPwaInstallBtn')?.classList.remove('hidden');
});

async function promptMitagiPwaInstall() {
  if (!deferredPwaPrompt) return;
  deferredPwaPrompt.prompt();
  await deferredPwaPrompt.userChoice.catch(() => {});
  deferredPwaPrompt = null;
  document.getElementById('landingPwaInstallBtn')?.classList.add('hidden');
}

// #8 Scroll reveal suave + revelado inmediato de secciones visibles
function initLandingRevealObserver() {
  const items = document.querySelectorAll('.landing-reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach(el => el.classList.add('is-visible'));
    return;
  }
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.05, rootMargin: '0px 0px -24px 0px' });
  items.forEach(el => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.95) {
      el.classList.add('is-visible');
    } else {
      obs.observe(el);
    }
  });
}

// #11 Cargar datos públicos desde SQLite
async function fetchPublicLandingData() {
  try {
    const res = await fetch('/api/public/landing');
    if (!res.ok) return;
    publicLandingData = await res.json();
    applyTeacherProfileToLanding(publicLandingData.teacherProfile);
    renderLandingPinnedNotices(publicLandingData.notices || []);
    renderPublicLandingKpis(publicLandingData.stats);
    renderPublicLandingCourses();
  } catch {}
}

// #3 & #12 Renderizar "Sobre el Docente" + #18 botón flotante
function applyTeacherProfileToLanding(p) {
  if (!p) return;
  const photoBox = document.getElementById('docPhotoBox');
  if (photoBox) {
    if (p.photoUrl) {
      photoBox.innerHTML = `<img src="${esc(p.photoUrl)}" alt="${esc(p.fullName)}" class="w-full h-full object-cover">`;
    } else {
      const ini = String(p.fullName || 'MT').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || 'MT';
      photoBox.textContent = ini;
    }
  }
  const hl = document.getElementById('docHeadline');
  if (hl) hl.textContent = p.headline || 'DOCENTE TITULAR';
  const cn = document.getElementById('docCardName');
  if (cn) cn.textContent = p.fullName || '';
  const fn = document.getElementById('docFullName');
  if (fn) fn.textContent = p.fullName || '';
  const bio = document.getElementById('docBio');
  if (bio) bio.textContent = p.bio || '';

  const spec = document.getElementById('docSpecialties');
  if (spec) {
    spec.innerHTML = (p.specialties || []).map(s => `<span class="px-3 py-1 rounded-full mitagi-surface-subtle border text-xs font-semibold">${esc(s)}</span>`).join('');
  }
  const unis = document.getElementById('docUniversities');
  if (unis && Array.isArray(p.universities) && p.universities.length) {
    unis.innerHTML = p.universities.map(u => `<span class="px-3 py-1.5 rounded-full mitagi-surface-subtle border text-xs font-semibold">${esc(u)}</span>`).join('');
  }
  const links = document.getElementById('docLinks');
  if (links) {
    const items = [];
    if (p.email) items.push(`<a href="mailto:${esc(p.email)}" title="Correo" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"><i class="fa-solid fa-envelope"></i></a>`);
    if (p.whatsapp) items.push(`<a href="https://wa.me/${encodeURIComponent(p.whatsapp.replace(/[^\d]/g, ''))}" target="_blank" rel="noopener noreferrer" title="WhatsApp" class="w-8 h-8 rounded-full bg-emerald-600/80 hover:bg-emerald-600 text-white flex items-center justify-center"><i class="fa-brands fa-whatsapp"></i></a>`);
    if (p.orcidUrl) items.push(`<a href="${esc(p.orcidUrl)}" target="_blank" rel="noopener noreferrer" title="ORCID / Scholar" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"><i class="fa-solid fa-graduation-cap"></i></a>`);
    if (p.linkedinUrl) items.push(`<a href="${esc(p.linkedinUrl)}" target="_blank" rel="noopener noreferrer" title="LinkedIn" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"><i class="fa-brands fa-linkedin-in"></i></a>`);
    links.innerHTML = items.join('');
  }
  const fab = document.getElementById('landingContactFab');
  if (fab) {
    const onLanding = !document.getElementById('viewLanding')?.classList.contains('hidden');
    if (p.whatsapp && onLanding) {
      fab.href = `https://wa.me/${encodeURIComponent(p.whatsapp.replace(/[^\d]/g, ''))}`;
      fab.classList.remove('hidden');
    } else {
      fab.classList.add('hidden');
    }
  }
}

// #4 KPIs reales en el Hero
function renderPublicLandingKpis(stats) {
  const box = document.getElementById('landingKpis');
  if (!box || !stats) return;
  box.innerHTML = `
    <div class="mitagi-kpi-card p-3.5 rounded-2xl border"><span class="font-display font-bold text-2xl block mitagi-ink">${stats.courses}</span><span class="text-[11px] mitagi-muted">Cátedras</span></div>
    <div class="mitagi-kpi-card p-3.5 rounded-2xl border"><span class="font-display font-bold text-2xl block mitagi-ink">${stats.universities}</span><span class="text-[11px] mitagi-muted">Universidades</span></div>
    <div class="mitagi-kpi-card p-3.5 rounded-2xl border"><span class="font-display font-bold text-2xl block mitagi-ink">${stats.weeks}</span><span class="text-[11px] mitagi-muted">Semanas / Ciclo</span></div>
    <div class="mitagi-kpi-card p-3.5 rounded-2xl border"><span class="font-display font-bold text-2xl block mitagi-ink">${stats.notices}</span><span class="text-[11px] mitagi-muted">Avisos Fijados</span></div>`;
}

// #13 Comunicados públicos fijados
function renderLandingPinnedNotices(notices) {
  const wrap = document.getElementById('landingPinnedNoticesWrap');
  if (!wrap) return;
  if (!notices.length) { wrap.classList.add('hidden'); return; }
  wrap.classList.remove('hidden');
  wrap.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
      ${notices.map(n => `
        <div class="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-1">
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold text-amber-950">📌 ${esc(n.title)}</span>
            <span class="font-mono-tech text-[10px] text-amber-800">${esc(n.university)} · ${esc(n.date)}</span>
          </div>
          <p class="text-amber-900 leading-relaxed">${esc(n.body)}</p>
        </div>`).join('')}
    </div>`;
}

// #7 Menú hamburguesa móvil en Landing
function toggleLandingMobileMenu(force) {
  const menu = document.getElementById('landingMobileMenu');
  const btn = document.getElementById('landingMobileMenuBtn');
  if (!menu) return;
  const shouldOpen = typeof force === 'boolean' ? force : menu.classList.contains('hidden');
  menu.classList.toggle('hidden', !shouldOpen);
  if (btn) {
    btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    const ic = btn.querySelector('i');
    if (ic) ic.className = shouldOpen ? 'fa-solid fa-xmark text-sm' : 'fa-solid fa-bars text-sm';
  }
}

// #5 Tarjetas con acento + #14 Buscador por curso/tema + #15 Clic → Temario público
function renderPublicLandingCourses() {
  const grid = document.getElementById('landingCoursesGrid');
  if (!grid || !publicLandingData) return;
  const filter = uiState.landingFilter || 'TODAS';
  const q = (document.getElementById('landingCourseSearch')?.value || '').trim().toLowerCase();
  const list = (publicLandingData.courses || []).filter(c => {
    if (filter !== 'TODAS' && c.university !== filter) return false;
    if (!q) return true;
    const topicsText = (c.weeks || []).map(w => `${w.label || ''} ${w.title || ''}`).join(' ');
    return `${c.code} ${c.name} ${c.university} ${c.description || ''} ${topicsText}`.toLowerCase().includes(q);
  });
  grid.innerHTML = list.map(c => {
    const u = UNIVERSITIES[c.university] || UNIVERSITIES.UNFV;
    const matchedWeeks = q
      ? (c.weeks || []).filter(w => `${w.label || ''} ${w.title || ''}`.toLowerCase().includes(q)).length
      : 0;
    return `
      <article onclick="openPublicSyllabusModal('${esc(c.id)}')" class="mitagi-card uni-accent-${esc(c.university)} p-5 flex flex-col justify-between gap-4 cursor-pointer">
        <div class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${u.badgeClass}">${esc(c.university)} · ${esc(c.code)}</span>
            <span class="font-mono-tech text-[11px] text-slate-500">${esc(c.semestre || '')}</span>
          </div>
          <h3 class="font-display font-bold text-base text-slate-900">${esc(c.name)}</h3>
          <p class="text-xs text-slate-600 line-clamp-2">${esc(c.description || '')}</p>
          ${matchedWeeks > 0 ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-[#b91c3c] text-[11px] font-semibold">${matchedWeeks} tema${matchedWeeks > 1 ? 's' : ''} coincide${matchedWeeks > 1 ? 'n' : ''}</span>` : ''}
        </div>
        <div class="flex items-center justify-between pt-3 border-t border-slate-200 text-xs">
          <span class="font-mono-tech text-slate-600 truncate">${esc(c.horario || 'Por definir')}</span>
          <span class="font-bold text-[#b91c3c] shrink-0">Ver temario →</span>
        </div>
      </article>`;
  }).join('') || '<div class="col-span-full mitagi-card p-6 text-center text-xs text-slate-500">No hay cátedras ni temas que coincidan con la búsqueda.</div>';
}

function openPublicSyllabusModal(courseId) {
  const c = (publicLandingData?.courses || []).find(x => x.id === courseId);
  if (!c) return;
  document.getElementById('pubSylBadge').textContent = `${c.university} · ${c.code}`;
  document.getElementById('pubSylTitle').textContent = c.name;
  document.getElementById('pubSylMeta').textContent = `Sección ${c.section || 'A'} · ${c.semestre || ''} · ${c.horario || 'Horario por definir'}`;
  const wBox = document.getElementById('pubSylWeeks');
  wBox.innerHTML = (c.weeks || []).map(w => `
    <div class="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2">
      <span class="font-mono-tech font-bold text-[#c81e3a] shrink-0">${esc(w.label)}</span>
      <span class="text-slate-800">${esc(w.title)}</span>
    </div>`).join('') || '<p class="text-slate-500">Temario en actualización.</p>';
  document.getElementById('publicSyllabusModal')?.classList.remove('hidden');
}

function closePublicSyllabusModal() {
  document.getElementById('publicSyllabusModal')?.classList.add('hidden');
}

// #12 Editor "Sobre el Docente"
function renderTeacherPhotoPreview(url) {
  const prev = document.getElementById('tpePhotoPreview');
  if (!prev) return;
  prev.innerHTML = url ? `<img src="${esc(url)}" alt="Foto" class="w-full h-full object-cover">` : 'MT';
}

async function openTeacherProfileEditor() {
  if (!publicLandingData) await fetchPublicLandingData();
  const p = publicLandingData?.teacherProfile || {};
  pendingTeacherPhotoUrl = p.photoUrl || '';
  renderTeacherPhotoPreview(pendingTeacherPhotoUrl);
  document.getElementById('tpeFullName').value = p.fullName || 'Mg. Miguel Ángel Tarazona Giraldo';
  document.getElementById('tpeHeadline').value = p.headline || 'DOCENTE TITULAR';
  document.getElementById('tpeBio').value = p.bio || '';
  document.getElementById('tpeSpecialties').value = (p.specialties || []).join(', ');
  document.getElementById('tpeUniversities').value = (p.universities || []).join(', ');
  document.getElementById('tpeEmail').value = p.email || '';
  document.getElementById('tpeWhatsapp').value = p.whatsapp || '';
  document.getElementById('tpeOrcid').value = p.orcidUrl || '';
  document.getElementById('tpeLinkedin').value = p.linkedinUrl || '';
  document.getElementById('teacherProfileEditorModal')?.classList.remove('hidden');
}

function closeTeacherProfileEditor() {
  document.getElementById('teacherProfileEditorModal')?.classList.add('hidden');
}

function clearTeacherPhoto() {
  pendingTeacherPhotoUrl = '';
  renderTeacherPhotoPreview('');
}

function handleTeacherPhotoFile(ev) {
  const file = ev.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const size = 360;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const min = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - min) / 2, (img.height - min) / 2, min, min, 0, 0, size, size);
      pendingTeacherPhotoUrl = canvas.toDataURL('image/jpeg', 0.82);
      renderTeacherPhotoPreview(pendingTeacherPhotoUrl);
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

async function saveTeacherProfileEditor() {
  const payload = {
    fullName: document.getElementById('tpeFullName').value.trim(),
    headline: document.getElementById('tpeHeadline').value.trim(),
    bio: document.getElementById('tpeBio').value.trim(),
    photoUrl: pendingTeacherPhotoUrl ?? '',
    specialties: document.getElementById('tpeSpecialties').value,
    universities: document.getElementById('tpeUniversities').value,
    email: document.getElementById('tpeEmail').value.trim(),
    whatsapp: document.getElementById('tpeWhatsapp').value.trim(),
    orcidUrl: document.getElementById('tpeOrcid').value.trim(),
    linkedinUrl: document.getElementById('tpeLinkedin').value.trim()
  };
  try {
    const res = await apiFetch('/api/public/teacher-profile', { method: 'PUT', body: JSON.stringify(payload) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.teacherProfile) {
      showMitagiToast(data.error || 'No se pudo guardar el perfil público.');
      return;
    }
    if (!publicLandingData) publicLandingData = {};
    publicLandingData.teacherProfile = data.teacherProfile;
    applyTeacherProfileToLanding(data.teacherProfile);
    closeTeacherProfileEditor();
    showMitagiToast('Sección "Sobre el Docente" actualizada en la Landing.');
  } catch {
    showMitagiToast('Error de conexión al guardar.');
  }
}

// Hooks limpios
(function initLandingPro() {
  initLandingRevealObserver();
  fetchPublicLandingData();

  const origCycle = window.cycleLandingFormula;
  let fIdx = 0;
  window.cycleLandingFormula = function () {
    if (typeof origCycle === 'function') origCycle();
    fIdx = (fIdx + 1) % LANDING_FORMULA_NAMES.length;
    updateFormulaCaption(fIdx);
  };

  const origFilter = window.setLandingCourseFilter;
  window.setLandingCourseFilter = function (code) {
    if (typeof origFilter === 'function') origFilter(code);
    renderPublicLandingCourses();
  };

  const origShell = window.renderAuthenticatedShell;
  window.renderAuthenticatedShell = function () {
    if (typeof origShell === 'function') origShell();
    const btn = document.getElementById('btnEditLandingTeacher');
    if (btn) btn.classList.toggle('hidden', !isStaffRole());
    document.getElementById('landingContactFab')?.classList.add('hidden');
  };
})();

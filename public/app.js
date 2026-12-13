(function () {
'use strict';

var university = 'UNMSM';
var courses = [];
var activeCourseId = null;
var activeView = 'overview';
var universities = ['UNMSM', 'UNFV', 'UCV'];
var state = { user: null };
var installEvent = null;

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/[&<>"']/g, function (c) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    }[c];
  });
}

function safeIcons() {
  try {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  } catch (e) {}
}

function el(id) {
  return document.getElementById(id);
}

function esc(v) {
  return escapeHtml(v);
}

function qs(sel) {
  return Array.prototype.slice.call(document.querySelectorAll(sel));
}

function addEvent(target, type, fn) {
  if (!target) return;
  target.addEventListener(type, fn);
}

function openModal(id) {
  var m = el(id);
  if (m) m.style.display = 'flex';
}

function closeModal(id) {
  var m = el(id);
  if (m) m.style.display = 'none';
}

function updateAuthUI() {
  var user = state.user;
  var loginBtn = el('btn-login');
  var logoutBtn = el('btn-logout');
  if (loginBtn) loginBtn.style.display = user ? 'none' : 'inline-flex';
  if (logoutBtn) logoutBtn.style.display = user ? 'inline-flex' : 'none';
}

async function fetchJson(path, options) {
  options = options || {};
  options.credentials = 'include';
  if (!options.headers) options.headers = {};
  var res = await fetch(path, options);
  if (!res.ok) {
    var msg = 'Error';
    try {
      var j = await res.json();
      if (j && j.message) msg = j.message;
    } catch (e) {}
    throw new Error(msg);
  }
  return res.json();
}

async function checkAuth() {
  try {
    var data = await fetchJson('/api/auth/me');
    state.user = data && (data.user || data);
  } catch (e) {
    state.user = null;
  }
  updateAuthUI();
}

async function loginUser(username, password) {
  var data = await fetchJson('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username, password: password })
  });
  state.user = data && (data.user || data);
  localStorage.setItem('mitagi_token', JSON.stringify(data && (data.token || data.accessToken) || null));
  updateAuthUI();
  return data;
}

async function logoutUser() {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
  } catch (e) {}
  state.user = null;
  localStorage.removeItem('mitagi_token');
  updateAuthUI();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').catch(function () {});
  });
}

window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  var btn = document.querySelector('#btn-install-pwa');
  if (btn) {
    btn.style.display = 'inline-flex';
    btn.onclick = function (ev) {
      ev.preventDefault();
      if (installEvent) {
        installEvent.prompt();
        installEvent = null;
      }
    };
  }
});

function getOfflineQueue() {
  try {
    return JSON.parse(localStorage.getItem('mitagi_offline_queue') || '[]');
  } catch (e) {
    return [];
  }
}

function setOfflineQueue(arr) {
  localStorage.setItem('mitagi_offline_queue', JSON.stringify(arr));
}

function enqueueOffline(item) {
  var q = getOfflineQueue();
  q.push(item);
  setOfflineQueue(q);
}

async function syncOfflineQueue() {
  var q = getOfflineQueue();
  if (!q.length) return;
  try {
    var res = await fetch('/api/academic/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: q }),
      credentials: 'include'
    });
    if (res.ok) {
      setOfflineQueue([]);
    }
  } catch (e) {}
}

window.addEventListener('online', function () {
  syncOfflineQueue();
});

function setUniversity(u) {
  university = u;
  if (el('university-select')) el('university-select').value = u;
  loadCourses();
}

function setView(v) {
  activeView = v;
  renderNav();
  renderActiveView();
}

function selectCourse(id) {
  activeCourseId = id;
  renderSidebar();
  renderActiveView();
}

async function loadUniversities() {
  try {
    var d = await fetchJson('/api/academic/universities');
    if (Array.isArray(d) && d.length) universities = d;
  } catch (e) {}
  if (el('university-select')) {
    el('university-select').innerHTML = '';
    universities.forEach(function (u) {
      var o = new Option(u, u);
      el('university-select').appendChild(o);
    });
  }
}

async function loadCourses() {
  try {
    var d = await fetchJson('/api/academic/courses?university=' + encodeURIComponent(university));
    if (d && d.courses) courses = d.courses;
    else if (Array.isArray(d)) courses = d;
  } catch (e) {}
  if (!courses.length) {
    courses = [
      { id: 'c1', code: 'A', name: 'Ingeniería' },
      { id: 'c2', code: 'B', name: 'Administración' }
    ];
  }
  if (!activeCourseId && courses[0]) activeCourseId = courses[0].id;
  renderSidebar();
  renderActiveView();
  loadViewData(activeView, activeCourseId);
}

function normalizeAttendance(s) {
  if ((s.T || 0) >= 3) {
    s.F = (s.F || 0) + 1;
  }
  var total = (s.P || 0) + (s.T || 0) + (s.F || 0) + (s.J || 0);
  if (total > 0) {
    s.pct = Math.round(((s.P || 0) / total) * 100);
  }
  s.inhabilitado = total > 0 && (s.pct || 0) > 30;
  return s;
}

function sampleOverview() {
  return {
    kpis: [
      { label: 'Total Alumnos', value: 120 },
      { label: 'Tasa Aprobados', value: 65 },
      { label: 'Tasa Proceso', value: 20 },
      { label: 'Tasa Riesgo', value: 15 }
    ],
    segment: { aprobados: 78, proceso: 24, riesgo: 18 },
    top5: [
      { name: 'Ana Torres', value: 95 },
      { name: 'Luis Méndez', value: 91 },
      { name: 'Sofía Ramírez', value: 88 },
      { name: 'Pedro Vargas', value: 84 },
      { name: 'Marta Ríos', value: 80 }
    ]
  };
}

function sampleAttendance() {
  return {
    students: [
      { id: 's1', name: 'Ana Torres', P: 5, T: 2, F: 1, J: 0 },
      { id: 's2', name: 'Luis Méndez', P: 4, T: 1, F: 0, J: 1 },
      { id: 's3', name: 'Sofía Ramírez', P: 3, T: 0, F: 1, J: 1 }
    ]
  };
}

function sampleGrades() {
  return {
    students: [
      { id: 's1', name: 'Ana Torres', practices: [{ id: 'p1', name: 'Practica 1', value: 85 }], sustituto: false, aplazados: 0, notaFinal: 85 },
      { id: 's2', name: 'Luis Méndez', practices: [{ id: 'p1', name: 'Practica 1', value: 70 }], sustituto: false, aplazados: 0, notaFinal: 70 }
    ]
  };
}

function sampleRanking() {
  return {
    students: [
      { id: 's1', name: 'Ana Torres', rank: 1, score: 95 },
      { id: 's2', name: 'Luis Méndez', rank: 2, score: 91 }
    ],
    distribution: { '1-3': 1, '4-5': 1 }
  };
}

function sampleMaterials() {
  return {
    items: [
      { id: 'm1', title: 'Álgebra', content: '\\int x dx' },
      { id: 'm2', title: 'Cálculo', content: '\\lim x' }
    ]
  };
}

async function fetchData(view, courseId) {
  var path = '';
  if (view === 'overview') path = '/api/academic/overview?courseId=' + encodeURIComponent(courseId);
  else if (view === 'attendance') path = '/api/academic/attendance?courseId=' + encodeURIComponent(courseId);
  else if (view === 'grades') path = '/api/academic/grades?courseId=' + encodeURIComponent(courseId);
  else if (view === 'ranking') path = '/api/academic/ranking?courseId=' + encodeURIComponent(courseId);
  else if (view === 'materials') path = '/api/academic/materials?courseId=' + encodeURIComponent(courseId);
  if (!path) return null;
  try {
    return await fetchJson(path);
  } catch (e) {
    if (view === 'overview') return sampleOverview();
    if (view === 'attendance') return sampleAttendance();
    if (view === 'grades') return sampleGrades();
    if (view === 'ranking') return sampleRanking();
    if (view === 'materials') return sampleMaterials();
  }
}

var currentData = {};

async function loadViewData(view, courseId) {
  if (!view || !courseId) return;
  var data = await fetchData(view, courseId);
  currentData[view] = data || {};
  renderView(view);
}

function renderNav() {
  var views = ['overview', 'attendance', 'grades', 'ranking', 'materials', 'portal'];
  var items = qs('#nav-menu a, .nav-item');
  items.forEach(function (it) {
    if (views.indexOf(it.dataset.view) !== -1) {
      it.classList.toggle('active', it.dataset.view === activeView);
    }
  });
}

function renderSidebar() {
  if (el('course-list')) {
    el('course-list').innerHTML = '';
    courses.forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'course-item';
      b.dataset.courseId = c.id;
      b.textContent = c.code + ' - ' + c.name;
      if (c.id === activeCourseId) b.classList.add('active');
      b.onclick = function () { selectCourse(c.id); };
      el('course-list').appendChild(b);
    });
  }
}

function renderActiveView() {
  if (activeView === 'overview') renderOverview();
  else if (activeView === 'attendance') renderAttendance();
  else if (activeView === 'grades') renderGrades();
  else if (activeView === 'ranking') renderRanking();
  else if (activeView === 'materials') renderMaterials();
  else if (activeView === 'portal') renderPortal();
}

function renderOverview() {
  var data = currentData.overview || sampleOverview();
  var kpiBox = el('overview-kpi');
  if (kpiBox) {
    kpiBox.innerHTML = '<table><thead><tr><th>Indicador</th><th>Valor</th></tr></thead><tbody>' +
      data.kpis.map(function (k) {
        return '<tr><td>' + esc(k.label) + '</td><td>' + esc(k.value) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  var seg = el('overview-segment');
  if (seg) {
    var ap = data.segment ? data.segment.aprobados : 0;
    var pr = data.segment ? data.segment.proceso : 0;
    var ri = data.segment ? data.segment.riesgo : 0;
    var total = ap + pr + ri || 1;
    seg.innerHTML = '<div class="bar">' +
      '<div class="seg aprobados" style="width:' + (100 * ap / total) + '%"></div>' +
      '<div class="seg proceso" style="width:' + (100 * pr / total) + '%"></div>' +
      '<div class="seg riesgo" style="width:' + (100 * ri / total) + '%"></div>' +
      '</div>';
  }
  var top = el('overview-top5');
  if (top) {
    top.innerHTML = (data.top5 || []).map(function (t, i) {
      return '<div class="top-item"><span>' + (i + 1) + '</span><span>' + esc(t.name) + '</span><span>' + esc(t.value) + '</span></div>';
    }).join('');
  }
}

function renderAttendance() {
  var data = currentData.attendance || sampleAttendance();
  var table = el('attendance-table');
  if (table) {
    var rows = (data.students || []).map(function (s) {
      normalizeAttendance(s);
      return '<tr><td>' + esc(s.name) + '</td><td>' + esc(s.P || 0) + '</td><td>' + esc(s.T || 0) + '</td><td>' + esc(s.F || 0) + '</td><td>' + esc(s.J || 0) + '</td><td>' + esc((s.P || 0) + (s.T || 0) + (s.F || 0) + (s.J || 0)) + '</td><td>' + esc(s.pct || 0) + '%</td><td>' + esc(s.inhabilitado ? 'Inhabilitado' : 'Regular') + '</td></tr>';
    }).join('');
    table.innerHTML = '<table><thead><tr><th>Alumno</th><th>P</th><th>T</th><th>F</th><th>J</th><th>Total</th><th>Tasa</th><th>Estado</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }
  var btn = el('btn-marcar-todos-p');
  if (btn) btn.onclick = function () {
    (data.students || []).forEach(function (s) {
      s.P = (s.P || 0) + 1;
      s.T = 0;
      s.F = 0;
      s.J = 0;
      normalizeAttendance(s);
    });
    renderAttendance();
  };
}

function renderGrades() {
  var data = currentData.grades || sampleGrades();
  var table = el('grades-table');
  if (table) {
    var head = '<tr><th>Alumno</th>';
    if (data.students && data.students[0] && data.students[0].practices) {
      data.students[0].practices.forEach(function (p) { head += '<th>' + esc(p.name) + '</th>'; });
    }
    head += '<th>Nota Final</th></tr>';
    var rows = (data.students || []).map(function (s) {
      var line = '<tr><td>' + esc(s.name) + '</td>';
      var prac = s.practices && s.practices.length ? s.practices : [{ id: 'p1', name: 'Practica 1', value: 80 }];
      prac.forEach(function (p) {
        line += '<td><input type="number" data-grade="' + esc(p.id) + '" value="' + esc(p.value || 0) + '"></td>';
      });
      line += '<td>' + esc(s.notaFinal || 0) + '</td></tr>';
      return line;
    }).join('');
    table.innerHTML = '<table><thead>' + head + '</thead><tbody>' + rows + '</tbody></table>';
    table.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === 'Tab' || e.key.indexOf('Arrow') === 0) {
        e.preventDefault();
        var inputs = table.querySelectorAll('input[data-grade]');
        if (!inputs.length) return;
        var idx = Array.prototype.indexOf.call(inputs, e.target);
      }
    });
  }
  var subst = el('grades-sustituto');
  if (subst) subst.textContent = 'Sustitutorio: ' + ((data.students && data.students[0] && data.students[0].sustituto) ? 'SI' : 'NO');
  var apl = el('grades-aplazados');
  if (apl) apl.textContent = 'Aplazados: ' + ((data.students && data.students[0] && data.students[0].aplazados) || 0);
  var nota = el('grades-nota');
  if (nota) nota.textContent = 'Nota en letras: ' + letterGrade((data.students && data.students[0] && data.students[0].notaFinal) || 0);
}

function letterGrade(n) {
  if (n >= 90) return 'Excelente';
  if (n >= 80) return 'Muy bueno';
  if (n >= 70) return 'Bueno';
  if (n >= 60) return 'Aprobado';
  return 'Reprobado';
}

function renderRanking() {
  var data = currentData.ranking || sampleRanking();
  var podium = el('ranking-podium');
  if (podium) {
    var top3 = (data.students || []).slice(0, 3);
    podium.innerHTML = top3.map(function (s, i) {
      return '<div class="podium-item rank' + (i + 1) + '"><span>' + esc(s.name) + '</span><span>' + esc(s.rank) + '</span></div>';
    }).join('');
  }
  var dist = el('ranking-distribution');
  if (dist) {
    dist.innerHTML = Object.keys(data.distribution || {}).map(function (k) {
      return '<div>' + esc(k) + ': ' + esc(data.distribution[k]) + '</div>';
    }).join('');
  }
}

function renderMaterials() {
  var data = currentData.materials || sampleMaterials();
  var list = el('materials-list');
  if (list) {
    list.innerHTML = (data.items || []).map(function (m) {
      return '<div class="material-item"><span>' + esc(m.title) + '</span><span>' + esc(m.content) + '</div>';
    }).join('');
  }
  var form = el('material-form');
  if (form) form.onsubmit = function (e) {
    e.preventDefault();
    var title = el('material-title').value;
    var content = el('material-content').value;
    var id = 'm' + Date.now();
    var d = currentData.materials || { items: [] };
    d.items.push({ id: id, title: title, content: content });
    currentData.materials = d;
    renderMaterials();
  };
  var del = el('material-delete');
  if (del) del.onclick = function () {
    var id = el('material-delete').value;
    var d = currentData.materials || { items: [] };
    d.items = (d.items || []).filter(function (m) { return m.id !== id; });
    currentData.materials = d;
    renderMaterials();
  };
}

function renderPortal() {
  var code = el('portal-code');
  if (code) code.value = '';
  var uni = el('portal-university');
  if (uni) uni.value = university;
  var btn = el('portal-search');
  if (btn) btn.onclick = function () {
    var c = el('portal-code').value;
    var u = el('portal-university').value;
    fetch('/api/academic/portal?code=' + encodeURIComponent(c) + '&university=' + encodeURIComponent(u))
      .then(function (r) { return r.json(); })
      .then(function (d) { el('portal-result').textContent = d && d.name ? d.name : 'No encontrado'; })
      .catch(function () { el('portal-result').textContent = 'Error'; });
  };
}

function loadViewDataWrapper() {}

var currentData = {};

async function init() {
  safeIcons();
  await loadUniversities();
  await loadCourses();
  await checkAuth();
  window.addEventListener('hashchange', function () {
    var v = (location.hash || '#overview').replace('#', '');
    setView(v);
  });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openModal('modal-search');
    }
  });
}

document.addEventListener('DOMContentLoaded', init);

if (el('form-new-course')) {
  el('form-new-course').addEventListener('submit', function (e) {
    e.preventDefault();
    var code = el('new-course-code').value;
    var name = el('new-course-name').value;
    if (!code || !name) return;
    var c = { id: 'c' + Date.now(), code: code, name: name };
    courses.push(c);
    if (!activeCourseId) activeCourseId = c.id;
    closeModal('modal-new-course');
    loadCourses();
  });
}

if (el('btn-open-new-course')) {
  el('btn-open-new-course').onclick = function () { openModal('modal-new-course'); };
}

if (el('btn-open-import')) {
  el('btn-open-import').onclick = function () { openModal('modal-import'); };
}

if (window.MitagiImport) {
  if (el('import-paste')) {
    el('import-paste').addEventListener('change', function (e) {
      var files = e.target.files;
      if (files && files[0]) {
        var reader = new FileReader();
        reader.onload = function (ev) {
          var text = ev.target.result;
          if (window.MitagiImport) window.MitagiImport.parse(text);
        };
        reader.readAsText(files[0]);
      }
    });
  }
}

if (el('btn-search-open')) {
  el('btn-search-open').onclick = function () { openModal('modal-search'); };
}

window.mitagi = {
  safeIcons: safeIcons,
  escapeHtml: escapeHtml,
  setUniversity: setUniversity,
  setView: setView,
  selectCourse: selectCourse,
  login: loginUser,
  logout: logoutUser
};
})();


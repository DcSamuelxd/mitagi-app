const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const sec = require('../security');

const DEFAULT_TEACHER_PROFILE = {
  fullName: 'Mg. Miguel Ángel Tarazona Giraldo',
  headline: 'DOCENTE TITULAR',
  bio: 'Magíster y catedrático universitario especializado en Matemática Aplicada, Cálculo Diferencial e Integral, Álgebra Lineal, Ecuaciones Diferenciales y Estadística. Ejerce la docencia en la UNMSM, UNFV y UCV, combinando rigor teórico con seguimiento académico personalizado.',
  photoUrl: '',
  specialties: ['Cálculo Diferencial e Integral', 'Álgebra Lineal', 'Ecuaciones Diferenciales', 'Estadística Aplicada'],
  universities: ['UNMSM · San Marcos', 'UNFV · Villarreal', 'UCV · César Vallejo'],
  email: '',
  whatsapp: '',
  orcidUrl: '',
  linkedinUrl: ''
};

function getTeacherProfile() {
  try {
    const row = db.prepare("SELECT value_json FROM site_settings WHERE key = 'teacher_profile'").get();
    if (row && row.value_json) {
      return { ...DEFAULT_TEACHER_PROFILE, ...JSON.parse(row.value_json) };
    }
  } catch {}
  return { ...DEFAULT_TEACHER_PROFILE };
}

function cleanUrl(u) {
  const s = String(u || '').trim();
  if (!s) return '';
  return /^https?:\/\//i.test(s) ? s.slice(0, 300) : '';
}

router.get('/landing', (req, res) => {
  try {
    const teacherProfile = getTeacherProfile();
    const row = db.prepare('SELECT state_json FROM app_state WHERE id = 1').get();
    const state = row ? JSON.parse(row.state_json) : null;
    const rawCourses = Array.isArray(state?.courses) ? state.courses : [];
    const courses = rawCourses.map(c => ({
      id: c.id,
      university: c.university,
      code: c.code || '',
      name: c.name || '',
      section: c.section || '',
      semestre: c.semestre || '',
      horario: c.horario || '',
      description: c.description || '',
      weeks: Array.isArray(c.weeks) ? c.weeks.map(w => ({ label: w.label || '', title: w.title || '' })) : []
    }));
    const notices = (Array.isArray(state?.notices) ? state.notices : [])
      .filter(n => n && n.pinned)
      .slice(0, 6)
      .map(n => ({
        id: n.id,
        university: n.university || 'TODAS',
        title: n.title || '',
        date: n.date || '',
        body: n.body || '',
        pinned: true
      }));
    const stats = {
      courses: courses.length,
      universities: new Set(courses.map(c => c.university).filter(Boolean)).size || 3,
      weeks: courses.length ? Math.max(...courses.map(c => c.weeks.length), 16) : 16,
      notices: notices.length
    };
    res.json({ teacherProfile, courses, notices, stats });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al cargar datos públicos' });
  }
});

router.put('/teacher-profile', requireAuth, requireRole('docente', 'admin'), (req, res) => {
  const b = req.body || {};
  const photoUrl = typeof b.photoUrl === 'string' ? b.photoUrl.trim() : '';
  if (photoUrl && (!/^data:image\/(jpeg|png|webp);base64,/.test(photoUrl) || photoUrl.length > 360000)) {
    return res.status(400).json({ error: 'Fotografía inválida o demasiado grande (máx. 250 KB)' });
  }
  const toList = (val, max) => {
    if (Array.isArray(val)) return val.map(x => String(x || '').trim()).filter(Boolean).slice(0, max);
    if (typeof val === 'string') return val.split(',').map(x => x.trim()).filter(Boolean).slice(0, max);
    return [];
  };
  const current = getTeacherProfile();
  const updated = {
    fullName: String(b.fullName || current.fullName).trim().slice(0, 120),
    headline: String(b.headline || current.headline).trim().slice(0, 60),
    bio: String(b.bio ?? current.bio).trim().slice(0, 1200),
    photoUrl: b.photoUrl !== undefined ? photoUrl : current.photoUrl,
    specialties: b.specialties !== undefined ? toList(b.specialties, 12) : current.specialties,
    universities: b.universities !== undefined ? toList(b.universities, 6) : current.universities,
    email: String(b.email ?? current.email).trim().slice(0, 120),
    whatsapp: String(b.whatsapp ?? current.whatsapp).replace(/[^\d+]/g, '').slice(0, 20),
    orcidUrl: b.orcidUrl !== undefined ? cleanUrl(b.orcidUrl) : current.orcidUrl,
    linkedinUrl: b.linkedinUrl !== undefined ? cleanUrl(b.linkedinUrl) : current.linkedinUrl
  };
  try {
    db.prepare(
      "INSERT INTO site_settings (key, value_json, updated_at) VALUES ('teacher_profile', ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = CURRENT_TIMESTAMP"
    ).run(JSON.stringify(updated));
    sec.audit(db, req.user.id, 'TEACHER_PROFILE_UPDATED', updated.fullName, sec.clientIp(req));
    res.json({ teacherProfile: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al guardar el perfil del docente' });
  }
});

module.exports = router;

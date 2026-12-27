const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const path = require('path');
require('dotenv').config();

const { db, initSchema } = require('./db');
const security = require('./security');
initSchema();
security.migrate(db);

const app = express();
app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'https:'],
      'script-src-attr': ["'unsafe-inline'"],
      'style-src': ["'self'", "'unsafe-inline'", 'https:'],
      'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      'font-src': ["'self'", 'data:', 'https:'],
      'connect-src': ["'self'", 'https://accounts.google.com'],
      'frame-src': ["'self'", 'https://accounts.google.com', 'https://www.youtube.com', 'https://www.youtube-nocookie.com', 'https://drive.google.com'],
      'object-src': ["'none'"],
      'frame-ancestors': ["'self'"],
      'upgrade-insecure-requests': null
    }
  },
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }
}));
app.use(cookieParser());
app.use(express.json({ limit: "2mb" }));

// Defensa CSRF: toda mutación de /api exige cabecera personalizada (no enviable desde formularios cross-site)
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-Requested-With') !== 'mitagi') {
    return res.status(403).json({ error: 'Solicitud no permitida' });
  }
  next();
});

app.use(express.static(path.join(__dirname, '../public')));

const { requireAuth, requireRole } = require('./middleware/auth');
const staffOnly = [requireAuth, requireRole('docente', 'admin')];
app.use('/api/auth', require('./routes/auth'));
app.use('/api/public', require('./routes/public'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/courses', staffOnly, require('./routes/student-import'));
app.use('/api/courses', staffOnly, require('./routes/courses'));
app.use('/api/academic', (req, res, next) => (req.method === 'GET' ? next() : staffOnly[0](req, res, (e) => (e ? next(e) : staffOnly[1](req, res, next)))), require('./routes/academic'));
app.use('/api/export', staffOnly, require('./routes/export'));

app.post('/api/sync', staffOnly[0], staffOnly[1], (req, res) => {
  res.redirect('/api/academic/sync');
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Endpoint no encontrado' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido en la solicitud' });
  }
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

const port = process.env.PORT || 3002;
app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});

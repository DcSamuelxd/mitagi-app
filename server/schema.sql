CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('docente', 'admin', 'estudiante')),
  password_hash TEXT NOT NULL,
  university TEXT DEFAULT '',
  faculty TEXT DEFAULT '',
  school TEXT DEFAULT '',
  cycle TEXT DEFAULT '',
  student_code TEXT DEFAULT '',
  must_change_password INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  university TEXT NOT NULL CHECK(university IN ('UNMSM', 'UNFV', 'UCV')),
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  faculty TEXT DEFAULT '',
  school TEXT DEFAULT '',
  semester TEXT DEFAULT '',
  section TEXT DEFAULT 'A',
  weekly_sessions INTEGER DEFAULT 1 CHECK(weekly_sessions IN (1, 2)),
  drop_lowest_practice INTEGER DEFAULT 1 CHECK(drop_lowest_practice IN (0, 1)),
  schedule TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS enrollments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT DEFAULT '',
  university TEXT DEFAULT '',
  faculty TEXT DEFAULT '',
  school TEXT DEFAULT '',
  cycle TEXT DEFAULT '',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(course_id, student_code)
);

CREATE TABLE IF NOT EXISTS student_credentials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  batch_id TEXT DEFAULT '',
  temp_password_enc TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pendiente_cambio' CHECK(status IN ('pendiente_cambio', 'activa', 'restablecida')),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_student_credentials_course ON student_credentials(course_id);

CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  enrollment_id INTEGER NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  session_number INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('P', 'T', 'F', 'J')),
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(enrollment_id, session_number)
);

CREATE TABLE IF NOT EXISTS grades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  enrollment_id INTEGER NOT NULL UNIQUE REFERENCES enrollments(id) ON DELETE CASCADE,
  p1 REAL,
  p2 REAL,
  p3 REAL,
  p4 REAL,
  ep REAL,
  ef REAL,
  expo REAL,
  susti REAL,
  aplazado REAL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  topic TEXT DEFAULT '',
  latex_content TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  action TEXT NOT NULL,
  details TEXT DEFAULT '',
  ip TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_courses_university ON courses(university);
CREATE INDEX IF NOT EXISTS idx_enrollments_course ON enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_attendance_course ON attendance(course_id);
CREATE INDEX IF NOT EXISTS idx_grades_course ON grades(course_id);
CREATE INDEX IF NOT EXISTS idx_materials_course ON materials(course_id);

CREATE TABLE IF NOT EXISTS app_state (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  state_json TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

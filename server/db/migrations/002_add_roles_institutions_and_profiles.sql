-- Migration: 002_add_roles_institutions_and_profiles.sql
-- Description: Additive migration for role-based access control, institutions/departments, and persistent student profiles/skills/roadmaps.
-- Preserves all existing users and assigns them the STUDENT role by default.

-- 1. Institutions and Departments
CREATE TABLE IF NOT EXISTS institutions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  code TEXT UNIQUE,
  location TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(institution_id, name)
);

CREATE INDEX IF NOT EXISTS idx_departments_institution ON departments(institution_id);

-- 2. Extend users table additively (existing users automatically receive role = 'STUDENT' and is_active = 1)
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'STUDENT';
ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN institution_id TEXT REFERENCES institutions(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN department_id TEXT REFERENCES departments(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN last_login_at DATETIME;

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active);
CREATE INDEX IF NOT EXISTS idx_users_institution ON users(institution_id);
CREATE INDEX IF NOT EXISTS idx_users_department ON users(department_id);

-- 3. Persistent Student Profiles & Privacy Consent
CREATE TABLE IF NOT EXISTS student_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  target_career_id TEXT NOT NULL DEFAULT 'frontend-developer',
  graduation_year TEXT DEFAULT '2026',
  degree TEXT DEFAULT 'B.Tech Computer Science',
  college_name TEXT,
  bio TEXT,
  readiness_score INTEGER NOT NULL DEFAULT 10,
  share_with_recruiters INTEGER NOT NULL DEFAULT 0,
  consent_updated_at DATETIME,
  placement_status TEXT NOT NULL DEFAULT 'NOT_STARTED',
  training_required INTEGER NOT NULL DEFAULT 0,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Ensure every existing user has a student_profiles record
INSERT OR IGNORE INTO student_profiles (user_id)
SELECT id FROM users WHERE role = 'STUDENT';

-- 4. Student Technical Skills
CREATE TABLE IF NOT EXISTS student_skills (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'intermediate',
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, skill_id)
);

CREATE INDEX IF NOT EXISTS idx_student_skills_user ON student_skills(user_id);
CREATE INDEX IF NOT EXISTS idx_student_skills_skill ON student_skills(skill_id);

-- 5. Student Learning Roadmap Checkpoints
CREATE TABLE IF NOT EXISTS student_roadmap_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  career_id TEXT,
  completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_student_roadmap_user ON student_roadmap_progress(user_id);

-- 6. Student Assessment History Snapshots
CREATE TABLE IF NOT EXISTS student_assessments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skills_count INTEGER NOT NULL DEFAULT 0,
  readiness_score INTEGER NOT NULL DEFAULT 0,
  top_career_id TEXT,
  top_match_percentage INTEGER NOT NULL DEFAULT 0,
  skills_snapshot TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_student_assessments_user ON student_assessments(user_id);

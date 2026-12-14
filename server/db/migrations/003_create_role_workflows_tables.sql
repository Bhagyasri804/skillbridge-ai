-- Migration: 003_create_role_workflows_tables.sql
-- Description: Tables for Mentor assignments & feedback, Recruiter shortlists, Placement records, Activity logs, and Role invitations.

-- 1. Mentor-Student Assignments
CREATE TABLE IF NOT EXISTS mentor_student_assignments (
  id TEXT PRIMARY KEY,
  mentor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  assigned_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(mentor_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_msa_mentor ON mentor_student_assignments(mentor_id);
CREATE INDEX IF NOT EXISTS idx_msa_student ON mentor_student_assignments(student_id);

-- 2. Mentor Feedback & Progress Reviews
CREATE TABLE IF NOT EXISTS mentor_feedback (
  id TEXT PRIMARY KEY,
  mentor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'GENERAL',
  rating INTEGER,
  feedback_text TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'REVIEWED',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_mentor_feedback_mentor ON mentor_feedback(mentor_id);
CREATE INDEX IF NOT EXISTS idx_mentor_feedback_student ON mentor_feedback(student_id);

-- 3. Recruiter Shortlists
CREATE TABLE IF NOT EXISTS recruiter_shortlists (
  id TEXT PRIMARY KEY,
  recruiter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'SHORTLISTED',
  target_role TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(recruiter_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_shortlists_recruiter ON recruiter_shortlists(recruiter_id);
CREATE INDEX IF NOT EXISTS idx_shortlists_student ON recruiter_shortlists(student_id);

-- 4. Placement Officer Tracking Records
CREATE TABLE IF NOT EXISTS placement_records (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  institution_id TEXT REFERENCES institutions(id) ON DELETE SET NULL,
  department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
  preparation_status TEXT NOT NULL DEFAULT 'NOT_STARTED',
  training_required INTEGER NOT NULL DEFAULT 0,
  aptitude_score INTEGER,
  mock_interview_score INTEGER,
  remarks TEXT,
  updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_placement_institution ON placement_records(institution_id);
CREATE INDEX IF NOT EXISTS idx_placement_department ON placement_records(department_id);

-- 5. Platform Activity Logs
CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  details TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_activity_action ON activity_logs(action);

-- 6. Secure Role Invitations (for privileged role onboarding without public self-selection)
CREATE TABLE IF NOT EXISTS role_invitations (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE,
  role TEXT NOT NULL,
  institution_id TEXT REFERENCES institutions(id) ON DELETE SET NULL,
  department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
  token_hash TEXT NOT NULL UNIQUE,
  invited_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  expires_at DATETIME NOT NULL,
  accepted_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_role_invitations_email ON role_invitations(email);

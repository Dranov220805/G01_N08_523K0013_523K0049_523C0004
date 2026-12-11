-- ============================================================================
-- University Records System (URS) — Secure Database Schema
-- Enforces:
--   1. Argon2id password hash format constraint (never plaintext)
--   2. Referential integrity & domain range constraints (grades 0..10)
--   3. Least-privilege runtime role (`urs_app`) via explicit GRANT / REVOKE
--   4. Append-only `audit_logs` via both DB privileges AND immutability triggers
-- ============================================================================

-- 1. Create least-privilege runtime role (password injected from .env by init script)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'urs_app') THEN
    CREATE ROLE urs_app LOGIN;
  END IF;
END
$$;

-- 2. Drop existing objects cleanly when re-initializing in dev/test
DROP TABLE IF EXISTS grades CASCADE;
DROP TABLE IF EXISTS enrollments CASCADE;
DROP TABLE IF EXISTS course_lecturers CASCADE;
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS student_profiles CASCADE;
DROP TABLE IF EXISTS sessions CASCADE;
DROP TABLE IF EXISTS user_roles CASCADE;
DROP TABLE IF EXISTS roles CASCADE;
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- 3. Core Authentication & RBAC Tables
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL CHECK (password_hash LIKE '$argon2id$%'),
  full_name VARCHAR(120) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(40) NOT NULL UNIQUE CHECK (
    name IN ('STUDENT', 'LECTURER', 'REGISTRAR', 'SECURITY_AUDITOR', 'SYSTEM_ADMIN')
  ),
  description TEXT NOT NULL
);

CREATE TABLE user_roles (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token CHAR(64) NOT NULL,
  ip_address VARCHAR(64),
  user_agent VARCHAR(255),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);

-- 4. Academic Domain Tables
CREATE TABLE student_profiles (
  id SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  student_code VARCHAR(20) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  major VARCHAR(120) NOT NULL,
  cohort VARCHAR(20) NOT NULL DEFAULT '2026',
  email VARCHAR(120) NOT NULL,
  phone VARCHAR(30) NOT NULL DEFAULT '',
  address VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE courses (
  id SERIAL PRIMARY KEY,
  course_code VARCHAR(20) NOT NULL UNIQUE,
  title VARCHAR(150) NOT NULL,
  credits INTEGER NOT NULL CHECK (credits BETWEEN 1 AND 10),
  semester VARCHAR(30) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE course_lecturers (
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  lecturer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (course_id, lecturer_user_id)
);

CREATE TABLE enrollments (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  enrolled_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, course_id)
);

CREATE TABLE grades (
  id SERIAL PRIMARY KEY,
  enrollment_id INTEGER NOT NULL UNIQUE REFERENCES enrollments(id) ON DELETE RESTRICT,
  midterm_score NUMERIC(4,2) NOT NULL CHECK (midterm_score >= 0 AND midterm_score <= 10),
  final_score NUMERIC(4,2) NOT NULL CHECK (final_score >= 0 AND final_score <= 10),
  total_score NUMERIC(4,2) GENERATED ALWAYS AS (ROUND(midterm_score * 0.40 + final_score * 0.60, 2)) STORED,
  letter_grade VARCHAR(2) NOT NULL CHECK (letter_grade IN ('A', 'B+', 'B', 'C+', 'C', 'D+', 'D', 'F')),
  updated_by INTEGER NOT NULL REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Append-Only Security Audit Log (decoupled from FK cascades to preserve forensic history)
CREATE TABLE audit_logs (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_user_id INTEGER,
  actor_username VARCHAR(64) NOT NULL,
  event_type VARCHAR(64) NOT NULL,
  target_resource VARCHAR(160) NOT NULL,
  result VARCHAR(16) NOT NULL CHECK (result IN ('SUCCESS', 'FAILURE', 'DENIED')),
  details JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_event_type ON audit_logs(event_type);

-- Defense-in-depth immutability triggers on audit_logs
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'AUDIT_LOG_IMMUTABLE: % operation on audit_logs is strictly prohibited', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_no_row_mutation
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

CREATE TRIGGER trg_audit_logs_no_truncate
BEFORE TRUNCATE ON audit_logs
FOR EACH STATEMENT EXECUTE FUNCTION prevent_audit_log_mutation();

-- 6. Least-Privilege Permissions for Application Runtime Role (`urs_app`)
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO urs_app;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM urs_app;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM urs_app;

-- Operational DML permissions (no DDL, no DROP, no TRUNCATE)
GRANT SELECT, INSERT, UPDATE ON users, student_profiles, courses, grades TO urs_app;
GRANT SELECT ON roles TO urs_app;
GRANT SELECT, INSERT, DELETE ON user_roles, course_lecturers, enrollments, sessions TO urs_app;

-- Append-only audit log permissions: SELECT and INSERT ONLY
GRANT SELECT, INSERT ON audit_logs TO urs_app;
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM urs_app;

-- Sequence usage for serial primary keys
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO urs_app;

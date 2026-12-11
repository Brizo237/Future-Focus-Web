CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TYPE user_role AS ENUM ('STUDENT','TEACHER','ADMIN');
CREATE TYPE account_status AS ENUM ('PENDING','ACTIVE','SUSPENDED','DISMISSED');
CREATE TABLE users(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),public_id TEXT UNIQUE NOT NULL,full_name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,role user_role NOT NULL DEFAULT 'STUDENT',status account_status NOT NULL DEFAULT 'PENDING',phone TEXT,academic_level TEXT,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX users_role_status_idx ON users(role,status);
CREATE TABLE subjects(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),name TEXT NOT NULL,level TEXT NOT NULL CHECK(level IN ('OL','AL','TVEE_INTERMEDIATE','TVEE_ADVANCED','ACADEMY')),specialty TEXT,active BOOLEAN NOT NULL DEFAULT true,UNIQUE(name,level,specialty));
CREATE TABLE teacher_subjects(teacher_id UUID REFERENCES users(id),subject_id UUID REFERENCES subjects(id),PRIMARY KEY(teacher_id,subject_id));
CREATE TABLE enrollments(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),student_id UUID NOT NULL REFERENCES users(id),subject_id UUID NOT NULL REFERENCES subjects(id),teacher_id UUID REFERENCES users(id),created_at TIMESTAMPTZ DEFAULT now(),UNIQUE(student_id,subject_id));
CREATE TABLE courses(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),title TEXT NOT NULL,description TEXT,level TEXT NOT NULL,created_by UUID NOT NULL REFERENCES users(id),published BOOLEAN DEFAULT false,created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE modules(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,title TEXT NOT NULL,position INT DEFAULT 0);
CREATE TABLE lessons(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),module_id UUID NOT NULL REFERENCES modules(id) ON DELETE CASCADE,title TEXT NOT NULL,content TEXT,lesson_type TEXT DEFAULT 'TEXT',resource_key TEXT,position INT DEFAULT 0);
CREATE TABLE learning_progress(student_id UUID REFERENCES users(id),lesson_id UUID REFERENCES lessons(id) ON DELETE CASCADE,completed_at TIMESTAMPTZ,updated_at TIMESTAMPTZ DEFAULT now(),PRIMARY KEY(student_id,lesson_id));
CREATE TABLE learning_resources(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),title TEXT NOT NULL,level TEXT NOT NULL,subject_id UUID REFERENCES subjects(id),resource_type TEXT NOT NULL,storage_key TEXT NOT NULL,is_paid BOOLEAN DEFAULT false,price_minor BIGINT DEFAULT 0 CHECK(price_minor>=0),published BOOLEAN DEFAULT false,uploaded_by UUID NOT NULL REFERENCES users(id),created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE past_questions(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),level TEXT NOT NULL,subject_id UUID REFERENCES subjects(id),exam_year INT NOT NULL,paper TEXT NOT NULL,topic TEXT,question_storage_key TEXT NOT NULL,solution_storage_key TEXT,published BOOLEAN DEFAULT false);
CREATE INDEX past_questions_filter_idx ON past_questions(level,subject_id,exam_year,paper);
CREATE TABLE live_classes(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),title TEXT NOT NULL,subject_id UUID REFERENCES subjects(id),teacher_id UUID NOT NULL REFERENCES users(id),meeting_provider TEXT NOT NULL,meeting_url TEXT NOT NULL,starts_at TIMESTAMPTZ NOT NULL,ends_at TIMESTAMPTZ NOT NULL,room_code TEXT UNIQUE NOT NULL,CHECK(ends_at>starts_at));
CREATE TABLE assessments(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),title TEXT NOT NULL,subject_id UUID REFERENCES subjects(id),created_by UUID NOT NULL REFERENCES users(id),assessment_type TEXT NOT NULL CHECK(assessment_type IN ('QUIZ','EXAM')),duration_minutes INT NOT NULL CHECK(duration_minutes>0),opens_at TIMESTAMPTZ,closes_at TIMESTAMPTZ,published BOOLEAN DEFAULT false);
CREATE TABLE assessment_attempts(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),assessment_id UUID REFERENCES assessments(id),student_id UUID REFERENCES users(id),answers JSONB DEFAULT '{}'::jsonb,flagged_questions JSONB DEFAULT '[]'::jsonb,started_at TIMESTAMPTZ DEFAULT now(),submitted_at TIMESTAMPTZ,score NUMERIC(7,2),UNIQUE(assessment_id,student_id));
CREATE TABLE assignments(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),title TEXT NOT NULL,instructions TEXT,subject_id UUID REFERENCES subjects(id),teacher_id UUID NOT NULL REFERENCES users(id),due_at TIMESTAMPTZ);
CREATE TABLE assignment_submissions(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),assignment_id UUID REFERENCES assignments(id),student_id UUID REFERENCES users(id),storage_key TEXT NOT NULL,submitted_at TIMESTAMPTZ DEFAULT now(),feedback TEXT,score NUMERIC(7,2),UNIQUE(assignment_id,student_id));
CREATE TABLE payment_transactions(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),student_id UUID NOT NULL REFERENCES users(id),resource_id UUID NOT NULL REFERENCES learning_resources(id),provider TEXT NOT NULL CHECK(provider IN ('MTN_MOMO','ORANGE_MONEY','CARD')),provider_reference TEXT UNIQUE NOT NULL,amount_minor BIGINT NOT NULL CHECK(amount_minor>0),currency CHAR(3) DEFAULT 'XAF',status TEXT NOT NULL CHECK(status IN ('PENDING','VERIFIED','FAILED','REFUNDED')),verified_at TIMESTAMPTZ,created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE notifications(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id UUID REFERENCES users(id),title TEXT NOT NULL,body TEXT NOT NULL,read_at TIMESTAMPTZ,created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE audit_logs(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),actor_id UUID REFERENCES users(id),action TEXT NOT NULL,entity_type TEXT NOT NULL,entity_id TEXT,metadata JSONB DEFAULT '{}'::jsonb,created_at TIMESTAMPTZ DEFAULT now());

-- Phase 2-6 operational tables
CREATE TABLE IF NOT EXISTS timetable_entries(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), student_id UUID REFERENCES users(id) ON DELETE CASCADE,
 teacher_id UUID REFERENCES users(id), subject_id UUID REFERENCES subjects(id), title TEXT NOT NULL,
 starts_at TIMESTAMPTZ NOT NULL, ends_at TIMESTAMPTZ NOT NULL, room TEXT, CHECK(ends_at>starts_at));
CREATE INDEX IF NOT EXISTS timetable_student_start_idx ON timetable_entries(student_id,starts_at);
CREATE INDEX IF NOT EXISTS timetable_teacher_start_idx ON timetable_entries(teacher_id,starts_at);
CREATE TABLE IF NOT EXISTS assessment_questions(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), assessment_id UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
 prompt TEXT NOT NULL, question_type TEXT NOT NULL CHECK(question_type IN ('MCQ','MULTI_SELECT','TRUE_FALSE','SHORT_ANSWER','ESSAY')),
 options JSONB, answer_key JSONB, points NUMERIC(7,2) NOT NULL DEFAULT 1 CHECK(points>0), position INT NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS assessment_responses(
 attempt_id UUID NOT NULL REFERENCES assessment_attempts(id) ON DELETE CASCADE,
 question_id UUID NOT NULL REFERENCES assessment_questions(id) ON DELETE CASCADE,
 answer JSONB, flagged BOOLEAN NOT NULL DEFAULT false, marked_points NUMERIC(7,2), feedback TEXT,
 PRIMARY KEY(attempt_id,question_id));
CREATE TABLE IF NOT EXISTS material_entitlements(
 student_id UUID NOT NULL REFERENCES users(id), resource_id UUID NOT NULL REFERENCES learning_resources(id),
 payment_id UUID REFERENCES payment_transactions(id), granted_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY(student_id,resource_id));
CREATE TABLE IF NOT EXISTS messages(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), sender_id UUID NOT NULL REFERENCES users(id),
 recipient_id UUID NOT NULL REFERENCES users(id), body TEXT NOT NULL CHECK(length(body)<=5000), sent_at TIMESTAMPTZ DEFAULT now(), read_at TIMESTAMPTZ);
CREATE INDEX IF NOT EXISTS messages_inbox_idx ON messages(recipient_id,sent_at DESC);
CREATE TABLE IF NOT EXISTS attendance(
 live_class_id UUID NOT NULL REFERENCES live_classes(id), student_id UUID NOT NULL REFERENCES users(id),
 joined_at TIMESTAMPTZ, left_at TIMESTAMPTZ, attendance_status TEXT DEFAULT 'REGISTERED', PRIMARY KEY(live_class_id,student_id));
CREATE TABLE IF NOT EXISTS bookmarks(
 student_id UUID NOT NULL REFERENCES users(id), resource_id UUID NOT NULL REFERENCES learning_resources(id),
 created_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY(student_id,resource_id));
CREATE TABLE IF NOT EXISTS study_plans(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), student_id UUID NOT NULL REFERENCES users(id),
 title TEXT NOT NULL, scheduled_for TIMESTAMPTZ NOT NULL, completed_at TIMESTAMPTZ);
CREATE INDEX IF NOT EXISTS study_plan_student_idx ON study_plans(student_id,scheduled_for);

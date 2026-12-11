-- Engagement layer: tutors, quiz bank, tournaments, XP/streaks/badges, premium courses.
ALTER TABLE users ADD COLUMN IF NOT EXISTS tutor_id UUID REFERENCES users(id);
ALTER TABLE users ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('en','fr'));
ALTER TABLE courses ADD COLUMN IF NOT EXISTS is_premium BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS users_tutor_idx ON users(tutor_id);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS quiz_questions(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 subject_id UUID NOT NULL REFERENCES subjects(id),
 level TEXT NOT NULL CHECK(level IN ('OL','AL','TVEE_INTERMEDIATE','TVEE_ADVANCED','ACADEMY')),
 topic TEXT, prompt TEXT NOT NULL, options JSONB NOT NULL, correct_index INT NOT NULL CHECK(correct_index>=0),
 explanation TEXT, difficulty INT NOT NULL DEFAULT 1 CHECK(difficulty BETWEEN 1 AND 3),
 published BOOLEAN NOT NULL DEFAULT true, created_by UUID REFERENCES users(id), created_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX IF NOT EXISTS quiz_questions_filter_idx ON quiz_questions(level,subject_id) WHERE published;

CREATE TABLE IF NOT EXISTS practice_answers(
 student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 question_id UUID NOT NULL REFERENCES quiz_questions(id) ON DELETE CASCADE,
 correct BOOLEAN NOT NULL, answered_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY(student_id,question_id));

CREATE TABLE IF NOT EXISTS tournaments(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), title TEXT NOT NULL, description TEXT,
 level TEXT NOT NULL, subject_id UUID REFERENCES subjects(id),
 starts_at TIMESTAMPTZ NOT NULL, ends_at TIMESTAMPTZ NOT NULL, duration_minutes INT NOT NULL DEFAULT 20 CHECK(duration_minutes BETWEEN 1 AND 180),
 prize_title TEXT, prize_course_id UUID REFERENCES courses(id), prize_xp INT NOT NULL DEFAULT 500,
 status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PUBLISHED','FINISHED')),
 winner_id UUID REFERENCES users(id), created_by UUID NOT NULL REFERENCES users(id), created_at TIMESTAMPTZ DEFAULT now(),
 CHECK(ends_at>starts_at));
CREATE TABLE IF NOT EXISTS tournament_questions(
 tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
 question_id UUID NOT NULL REFERENCES quiz_questions(id), position INT NOT NULL DEFAULT 0, PRIMARY KEY(tournament_id,question_id));
CREATE TABLE IF NOT EXISTS tournament_entries(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
 student_id UUID NOT NULL REFERENCES users(id), started_at TIMESTAMPTZ NOT NULL DEFAULT now(), submitted_at TIMESTAMPTZ,
 correct_count INT, total_questions INT, score INT, time_taken_ms INT, UNIQUE(tournament_id,student_id));
CREATE INDEX IF NOT EXISTS tournament_rank_idx ON tournament_entries(tournament_id,score DESC,time_taken_ms ASC);

CREATE TABLE IF NOT EXISTS course_access(
 student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 source TEXT NOT NULL DEFAULT 'ADMIN', granted_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY(student_id,course_id));

CREATE TABLE IF NOT EXISTS student_stats(
 student_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, xp INT NOT NULL DEFAULT 0,
 streak_days INT NOT NULL DEFAULT 0, best_streak INT NOT NULL DEFAULT 0, last_active_on DATE);
CREATE TABLE IF NOT EXISTS xp_events(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 points INT NOT NULL, reason TEXT NOT NULL, ref TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ DEFAULT now(),
 UNIQUE(student_id,reason,ref));
CREATE INDEX IF NOT EXISTS xp_events_recent_idx ON xp_events(created_at, student_id);
CREATE TABLE IF NOT EXISTS badges(code TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, icon TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS student_badges(
 student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, code TEXT NOT NULL REFERENCES badges(code),
 earned_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY(student_id,code));
INSERT INTO badges(code,name,description,icon) VALUES
('FIRST_STEPS','First steps','Earned your first XP','🌱'),
('STREAK_3','On a roll','3 study days in a row','🔥'),
('STREAK_7','Unstoppable','7 study days in a row','⚡'),
('XP_500','Rising star','Reached 500 XP','⭐'),
('XP_2000','Scholar','Reached 2000 XP','🎓'),
('SHARP_MIND','Sharp mind','50 practice questions answered correctly','🧠'),
('PERFECT_ROUND','Perfect round','Scored 100% in a round of 5+ questions','💯'),
('TOURNAMENT_WINNER','Champion','Won a tournament','🏆') ON CONFLICT(code) DO NOTHING;

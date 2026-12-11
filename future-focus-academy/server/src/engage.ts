import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { pool } from './db.js';
import { allow, requireAuth } from './auth.js';

const LEVELS = ['OL', 'AL', 'TVEE_INTERMEDIATE', 'TVEE_ADVANCED', 'ACADEMY'] as const;
const TODAY = "(now() AT TIME ZONE 'Africa/Douala')::date";
// Public leaderboard name: first name + initial of second name.
const NAME = (a: string) => `concat(split_part(${a}.full_name,' ',1), CASE WHEN position(' ' in ${a}.full_name)>0 THEN ' '||left(split_part(${a}.full_name,' ',2),1)||'.' ELSE '' END)`;
const wrap = (fn: (q: Request, r: Response) => Promise<unknown>) => (q: Request, r: Response, n: NextFunction) => { fn(q, r).catch(n); };
const uuid = z.string().uuid();

/* ---------- helpers used by index.ts too ---------- */
export async function notifyUser(userId: string, title: string, body: string) {
  try { await pool.query('INSERT INTO notifications(user_id,title,body) VALUES($1,$2,$3)', [userId, title, body]); } catch (e) { console.error('notify failed', e); }
}
export async function notifyAdmins(title: string, body: string) {
  try { await pool.query("INSERT INTO notifications(user_id,title,body) SELECT id,$1,$2 FROM users WHERE role='ADMIN' AND status='ACTIVE'", [title, body]); } catch (e) { console.error('notifyAdmins failed', e); }
}

async function giveBadge(studentId: string, code: string) {
  const x = await pool.query('INSERT INTO student_badges(student_id,code) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING code', [studentId, code]);
  if (x.rowCount) {
    const b = await pool.query('SELECT name,icon FROM badges WHERE code=$1', [code]);
    if (b.rowCount) await notifyUser(studentId, `New badge: ${b.rows[0].name}`, `${b.rows[0].icon} You earned the "${b.rows[0].name}" badge. Keep going!`);
  }
}

/** Idempotent per (student, reason, ref). Returns true when XP was newly granted. */
export async function awardXp(studentId: string, points: number, reason: string, ref = ''): Promise<boolean> {
  try {
    const ins = await pool.query('INSERT INTO xp_events(student_id,points,reason,ref) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id', [studentId, points, reason, ref]);
    if (!ins.rowCount) return false;
    await pool.query(
      `INSERT INTO student_stats(student_id,xp,streak_days,best_streak,last_active_on) VALUES($1,$2,1,1,${TODAY})
       ON CONFLICT(student_id) DO UPDATE SET xp=student_stats.xp+$2,
         streak_days=CASE WHEN student_stats.last_active_on=${TODAY} THEN student_stats.streak_days
                          WHEN student_stats.last_active_on=${TODAY}-1 THEN student_stats.streak_days+1 ELSE 1 END,
         last_active_on=${TODAY}`, [studentId, points]);
    const s = (await pool.query('UPDATE student_stats SET best_streak=GREATEST(best_streak,streak_days) WHERE student_id=$1 RETURNING xp,streak_days', [studentId])).rows[0];
    await giveBadge(studentId, 'FIRST_STEPS');
    if (s.streak_days >= 3) await giveBadge(studentId, 'STREAK_3');
    if (s.streak_days >= 7) await giveBadge(studentId, 'STREAK_7');
    if (s.xp >= 500) await giveBadge(studentId, 'XP_500');
    if (s.xp >= 2000) await giveBadge(studentId, 'XP_2000');
    const pc = await pool.query('SELECT count(*)::int n FROM practice_answers WHERE student_id=$1 AND correct', [studentId]);
    if (pc.rows[0].n >= 50) await giveBadge(studentId, 'SHARP_MIND');
    return true;
  } catch (e) { console.error('awardXp failed', e); return false; }
}

/** Least-loaded active tutor, preferring tutors who teach the student's level. */
export async function assignTutor(studentId: string) {
  try {
    const s = await pool.query("SELECT full_name,academic_level,tutor_id FROM users WHERE id=$1 AND role='STUDENT'", [studentId]);
    if (!s.rowCount || s.rows[0].tutor_id) return null;
    const t = await pool.query(
      `SELECT u.id,u.full_name,
         EXISTS(SELECT 1 FROM teacher_subjects ts JOIN subjects sb ON sb.id=ts.subject_id WHERE ts.teacher_id=u.id AND sb.level=$1) level_match,
         (SELECT count(*) FROM users st WHERE st.tutor_id=u.id AND st.status='ACTIVE') load
       FROM users u WHERE u.role='TEACHER' AND u.status='ACTIVE' ORDER BY level_match DESC, load ASC, u.created_at ASC LIMIT 1`, [s.rows[0].academic_level]);
    if (!t.rowCount) { await notifyAdmins('Tutor needed', `No active tutor is available for ${s.rows[0].full_name}. Create a teacher account, then assign one.`); return null; }
    const u = await pool.query('UPDATE users SET tutor_id=$1 WHERE id=$2 AND tutor_id IS NULL RETURNING id', [t.rows[0].id, studentId]);
    if (!u.rowCount) return null;
    await notifyUser(studentId, 'Your tutor is ready', `${t.rows[0].full_name} is your tutor. Send a message to introduce yourself.`);
    await notifyUser(t.rows[0].id, 'New student assigned', `${s.rows[0].full_name} (${s.rows[0].academic_level}) is now your student. Please say hello.`);
    return { id: t.rows[0].id, fullName: t.rows[0].full_name };
  } catch (e) { console.error('assignTutor failed', e); return null; }
}

export const engage = Router();
const level = (xp: number) => Math.floor(Math.sqrt(xp / 100)) + 1;

/* ---------- notifications ---------- */
engage.get('/notifications/unread-count', requireAuth, wrap(async (q, r) => {
  const x = await pool.query('SELECT count(*)::int n FROM notifications WHERE user_id=$1 AND read_at IS NULL', [q.user!.id]);
  r.json({ unread: x.rows[0].n });
}));
engage.post('/notifications/read-all', requireAuth, wrap(async (q, r) => {
  await pool.query('UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL', [q.user!.id]);
  r.json({ ok: true });
}));
engage.patch('/notifications/:id/read', requireAuth, wrap(async (q, r) => {
  if (!uuid.safeParse(q.params.id).success) return void r.status(400).json({ error: 'Invalid id' });
  await pool.query('UPDATE notifications SET read_at=now() WHERE id=$1 AND user_id=$2', [q.params.id, q.user!.id]);
  r.json({ ok: true });
}));

/* ---------- language preference (EN / FR) ---------- */
engage.patch('/me/language', requireAuth, wrap(async (q, r) => {
  const p = z.object({ language: z.enum(['en', 'fr']) }).safeParse(q.body);
  if (!p.success) return void r.status(400).json({ error: 'Invalid language' });
  await pool.query('UPDATE users SET language=$1 WHERE id=$2', [p.data.language, q.user!.id]);
  r.json({ language: p.data.language });
}));

/* ---------- XP, streaks, badges, leaderboard ---------- */
engage.get('/me/stats', requireAuth, allow('STUDENT'), wrap(async (q, r) => {
  const id = q.user!.id;
  const s = (await pool.query(`SELECT COALESCE(xp,0) xp,COALESCE(streak_days,0) streak,COALESCE(best_streak,0) best,last_active_on=${TODAY} active_today FROM users u LEFT JOIN student_stats ss ON ss.student_id=u.id WHERE u.id=$1`, [id])).rows[0];
  const badges = await pool.query('SELECT b.code,b.name,b.description,b.icon,sb.earned_at FROM student_badges sb JOIN badges b ON b.code=sb.code WHERE sb.student_id=$1 ORDER BY sb.earned_at', [id]);
  const rank = await pool.query("SELECT count(*)::int+1 rank FROM student_stats ss JOIN users u ON u.id=ss.student_id WHERE u.status='ACTIVE' AND ss.xp>$1", [s.xp]);
  const lv = level(s.xp), floor = (lv - 1) ** 2 * 100, ceil = lv ** 2 * 100;
  const checked = await pool.query("SELECT 1 FROM xp_events WHERE student_id=$1 AND reason='CHECKIN' AND ref=" + TODAY + '::text', [id]);
  r.json({ xp: s.xp, level: lv, levelFloor: floor, nextLevelXp: ceil, streak: s.streak, bestStreak: s.best, rank: rank.rows[0].rank, checkedInToday: !!checked.rowCount, badges: badges.rows });
}));
engage.post('/me/checkin', requireAuth, allow('STUDENT'), wrap(async (q, r) => {
  const d = (await pool.query(`SELECT ${TODAY}::text d`)).rows[0].d;
  const gained = await awardXp(q.user!.id, 5, 'CHECKIN', d);
  r.json({ xpGained: gained ? 5 : 0 });
}));
engage.get('/leaderboard', requireAuth, wrap(async (q, r) => {
  const week = q.query.scope === 'week';
  const x = week
    ? await pool.query(`SELECT ${NAME('u')} name,u.public_id IS NOT NULL AND u.id=$1 me,sum(e.points)::int xp FROM xp_events e JOIN users u ON u.id=e.student_id WHERE u.status='ACTIVE' AND e.created_at>now()-interval '7 days' GROUP BY u.id ORDER BY xp DESC LIMIT 25`, [q.user!.id])
    : await pool.query(`SELECT ${NAME('u')} name,u.id=$1 me,ss.xp,ss.streak_days streak FROM student_stats ss JOIN users u ON u.id=ss.student_id WHERE u.status='ACTIVE' ORDER BY ss.xp DESC LIMIT 25`, [q.user!.id]);
  r.json({ leaderboard: x.rows.map((row, i) => ({ rank: i + 1, ...row })) });
}));

/* ---------- tutors ---------- */
engage.get('/me/tutor', requireAuth, allow('STUDENT'), wrap(async (q, r) => {
  const x = await pool.query('SELECT t.id,t.full_name,t.email FROM users u JOIN users t ON t.id=u.tutor_id WHERE u.id=$1', [q.user!.id]);
  r.json({ tutor: x.rows[0] || null });
}));
engage.get('/teacher/students', requireAuth, allow('TEACHER', 'ADMIN'), wrap(async (q, r) => {
  const x = await pool.query("SELECT id,public_id,full_name,email,phone,academic_level FROM users WHERE tutor_id=$1 AND status='ACTIVE' ORDER BY full_name", [q.user!.id]);
  r.json({ students: x.rows });
}));
engage.get('/admin/students/unassigned', requireAuth, allow('ADMIN'), wrap(async (_q, r) => {
  const x = await pool.query("SELECT id,public_id,full_name,email,academic_level,created_at FROM users WHERE role='STUDENT' AND status='ACTIVE' AND tutor_id IS NULL ORDER BY created_at");
  r.json({ students: x.rows });
}));
engage.patch('/admin/students/:id/tutor', requireAuth, allow('ADMIN'), wrap(async (q, r) => {
  const p = z.object({ teacherId: uuid }).safeParse(q.body);
  if (!p.success || !uuid.safeParse(q.params.id).success) return void r.status(400).json({ error: 'Invalid tutor assignment' });
  const t = await pool.query("SELECT full_name FROM users WHERE id=$1 AND role='TEACHER' AND status='ACTIVE'", [p.data.teacherId]);
  const u = await pool.query("UPDATE users SET tutor_id=$1 WHERE id=$2 AND role='STUDENT' RETURNING full_name", [p.data.teacherId, q.params.id]);
  if (!t.rowCount || !u.rowCount) return void r.status(404).json({ error: 'Active teacher or student not found' });
  await notifyUser(q.params.id, 'Your tutor is ready', `${t.rows[0].full_name} is your tutor.`);
  await notifyUser(p.data.teacherId, 'New student assigned', `${u.rows[0].full_name} is now your student.`);
  r.json({ ok: true });
}));
engage.post('/admin/students/auto-assign', requireAuth, allow('ADMIN'), wrap(async (_q, r) => {
  const x = await pool.query("SELECT id FROM users WHERE role='STUDENT' AND status='ACTIVE' AND tutor_id IS NULL ORDER BY created_at LIMIT 200");
  let assigned = 0;
  for (const row of x.rows) if (await assignTutor(row.id)) assigned++;
  r.json({ assigned, remaining: x.rowCount! - assigned });
}));

/* ---------- premium courses ---------- */
engage.patch('/admin/courses/:id/premium', requireAuth, allow('ADMIN'), wrap(async (q, r) => {
  const p = z.object({ isPremium: z.boolean() }).safeParse(q.body);
  if (!p.success) return void r.status(400).json({ error: 'Invalid value' });
  const x = await pool.query('UPDATE courses SET is_premium=$1 WHERE id=$2 RETURNING id,is_premium', [p.data.isPremium, q.params.id]);
  if (!x.rowCount) return void r.status(404).json({ error: 'Course not found' });
  r.json({ course: x.rows[0] });
}));
engage.get('/me/prizes', requireAuth, allow('STUDENT'), wrap(async (q, r) => {
  const x = await pool.query('SELECT c.id,c.title,ca.source,ca.granted_at FROM course_access ca JOIN courses c ON c.id=ca.course_id WHERE ca.student_id=$1 ORDER BY ca.granted_at DESC', [q.user!.id]);
  r.json({ courses: x.rows });
}));

/* ---------- question bank ---------- */
const qSchema = z.object({
  subjectId: uuid, level: z.enum(LEVELS), topic: z.string().max(120).optional(), prompt: z.string().min(5).max(2000),
  options: z.array(z.string().min(1).max(300)).min(2).max(6), correctIndex: z.number().int().min(0),
  explanation: z.string().max(2000).optional(), difficulty: z.number().int().min(1).max(3).default(1),
}).refine((d) => d.correctIndex < d.options.length, { message: 'correctIndex out of range' });
engage.post('/quiz-bank', requireAuth, allow('ADMIN', 'TEACHER'), wrap(async (q, r) => {
  const p = qSchema.safeParse(q.body);
  if (!p.success) return void r.status(400).json({ error: 'Check the question: 2-6 options and a valid correct answer' });
  const d = p.data;
  const x = await pool.query('INSERT INTO quiz_questions(subject_id,level,topic,prompt,options,correct_index,explanation,difficulty,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id', [d.subjectId, d.level, d.topic || null, d.prompt, JSON.stringify(d.options), d.correctIndex, d.explanation || null, d.difficulty, q.user!.id]);
  r.status(201).json({ id: x.rows[0].id });
}));
engage.get('/quiz-bank', requireAuth, allow('ADMIN', 'TEACHER'), wrap(async (q, r) => {
  const x = await pool.query("SELECT qq.id,qq.level,qq.topic,qq.prompt,qq.options,qq.correct_index,qq.difficulty,qq.published,s.name subject FROM quiz_questions qq JOIN subjects s ON s.id=qq.subject_id WHERE ($1='' OR qq.level=$1) AND ($2='' OR qq.subject_id::text=$2) ORDER BY qq.created_at DESC LIMIT 200", [String(q.query.level || ''), String(q.query.subjectId || '')]);
  r.json({ questions: x.rows });
}));
engage.patch('/admin/quiz-bank/:id', requireAuth, allow('ADMIN'), wrap(async (q, r) => {
  const p = z.object({ published: z.boolean() }).safeParse(q.body);
  if (!p.success) return void r.status(400).json({ error: 'Invalid value' });
  await pool.query('UPDATE quiz_questions SET published=$1 WHERE id=$2', [p.data.published, q.params.id]);
  r.json({ ok: true });
}));

/* ---------- daily practice ---------- */
engage.get('/practice/questions', requireAuth, allow('STUDENT'), wrap(async (q, r) => {
  const me = (await pool.query('SELECT academic_level FROM users WHERE id=$1', [q.user!.id])).rows[0];
  const lvl = LEVELS.includes(String(q.query.level) as any) ? String(q.query.level) : me.academic_level;
  const n = Math.min(20, Math.max(3, Number(q.query.count) || 10));
  const x = await pool.query(
    `SELECT qq.id,qq.topic,qq.prompt,qq.options,qq.difficulty,s.name subject FROM quiz_questions qq JOIN subjects s ON s.id=qq.subject_id
     LEFT JOIN practice_answers pa ON pa.question_id=qq.id AND pa.student_id=$1
     WHERE qq.published AND qq.level=$2 AND ($3='' OR qq.subject_id::text=$3)
     ORDER BY (pa.question_id IS NOT NULL), random() LIMIT $4`, [q.user!.id, lvl, String(q.query.subjectId || ''), n]);
  r.json({ questions: x.rows });
}));
engage.post('/practice/submit', requireAuth, allow('STUDENT'), wrap(async (q, r) => {
  const p = z.object({ answers: z.record(uuid, z.number().int().min(0).max(5)) }).safeParse(q.body);
  const ids = p.success ? Object.keys(p.data.answers) : [];
  if (!p.success || ids.length < 1 || ids.length > 30) return void r.status(400).json({ error: 'Send 1-30 answers' });
  const qs = await pool.query('SELECT id,correct_index,explanation FROM quiz_questions WHERE id=ANY($1::uuid[]) AND published', [ids]);
  let correct = 0, xpGained = 0;
  const results = [];
  for (const row of qs.rows) {
    const ok = p.data.answers[row.id] === row.correct_index;
    await pool.query('INSERT INTO practice_answers(student_id,question_id,correct) VALUES($1,$2,$3) ON CONFLICT(student_id,question_id) DO UPDATE SET correct=practice_answers.correct OR EXCLUDED.correct, answered_at=now()', [q.user!.id, row.id, ok]);
    if (ok) { correct++; if (await awardXp(q.user!.id, 5, 'PRACTICE_CORRECT', row.id)) xpGained += 5; }
    results.push({ id: row.id, correct: ok, correctIndex: row.correct_index, explanation: row.explanation });
  }
  if (qs.rowCount! >= 5 && correct === qs.rowCount) await giveBadge(q.user!.id, 'PERFECT_ROUND');
  r.json({ correct, total: qs.rowCount, xpGained, results });
}));

/* ---------- tournaments: admin ---------- */
const tSchema = z.object({
  title: z.string().min(3).max(160), description: z.string().max(2000).optional(), level: z.enum(LEVELS), subjectId: uuid.optional(),
  startsAt: z.string().datetime(), endsAt: z.string().datetime(), durationMinutes: z.number().int().min(1).max(180).default(20),
  prizeTitle: z.string().max(160).optional(), prizeCourseId: uuid.optional(), prizeXp: z.number().int().min(0).max(10000).default(500),
});
engage.post('/admin/tournaments', requireAuth, allow('ADMIN'), wrap(async (q, r) => {
  const p = tSchema.safeParse(q.body);
  if (!p.success || new Date(p.data.endsAt) <= new Date(p.data.startsAt)) return void r.status(400).json({ error: 'Check the tournament details; it must end after it starts' });
  const d = p.data;
  const x = await pool.query('INSERT INTO tournaments(title,description,level,subject_id,starts_at,ends_at,duration_minutes,prize_title,prize_course_id,prize_xp,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id', [d.title, d.description || null, d.level, d.subjectId || null, d.startsAt, d.endsAt, d.durationMinutes, d.prizeTitle || null, d.prizeCourseId || null, d.prizeXp, q.user!.id]);
  r.status(201).json({ id: x.rows[0].id });
}));
engage.get('/admin/tournaments', requireAuth, allow('ADMIN'), wrap(async (_q, r) => {
  const x = await pool.query("SELECT t.id,t.title,t.level,t.status,t.starts_at,t.ends_at,t.duration_minutes,t.prize_title,(SELECT count(*)::int FROM tournament_questions tq WHERE tq.tournament_id=t.id) question_count,(SELECT count(*)::int FROM tournament_entries te WHERE te.tournament_id=t.id AND te.submitted_at IS NOT NULL) participants FROM tournaments t ORDER BY t.starts_at DESC LIMIT 100");
  r.json({ tournaments: x.rows });
}));
engage.post('/admin/tournaments/:id/questions', requireAuth, allow('ADMIN'), wrap(async (q, r) => {
  const p = z.object({ count: z.number().int().min(1).max(50).optional(), questionIds: z.array(uuid).max(50).optional() }).safeParse(q.body);
  if (!p.success || (!p.data.count && !p.data.questionIds)) return void r.status(400).json({ error: 'Send a count or a list of question ids' });
  const t = (await pool.query("SELECT level,subject_id FROM tournaments WHERE id=$1 AND status='DRAFT'", [q.params.id])).rows[0];
  if (!t) return void r.status(404).json({ error: 'Draft tournament not found (published tournaments cannot change)' });
  const pick = p.data.questionIds
    ? await pool.query('SELECT id FROM quiz_questions WHERE id=ANY($1::uuid[]) AND published', [p.data.questionIds])
    : await pool.query('SELECT id FROM quiz_questions WHERE published AND level=$1 AND ($2::uuid IS NULL OR subject_id=$2) AND id NOT IN (SELECT question_id FROM tournament_questions WHERE tournament_id=$3) ORDER BY random() LIMIT $4', [t.level, t.subject_id, q.params.id, p.data.count]);
  const base = (await pool.query('SELECT COALESCE(max(position),0) m FROM tournament_questions WHERE tournament_id=$1', [q.params.id])).rows[0].m;
  let i = 0;
  for (const row of pick.rows) await pool.query('INSERT INTO tournament_questions(tournament_id,question_id,position) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [q.params.id, row.id, base + ++i]);
  const n = (await pool.query('SELECT count(*)::int n FROM tournament_questions WHERE tournament_id=$1', [q.params.id])).rows[0].n;
  r.json({ questionCount: n });
}));
engage.patch('/admin/tournaments/:id/publish', requireAuth, allow('ADMIN'), wrap(async (q, r) => {
  const t = (await pool.query("SELECT title,level,starts_at,(SELECT count(*)::int FROM tournament_questions WHERE tournament_id=tournaments.id) n FROM tournaments WHERE id=$1 AND status='DRAFT'", [q.params.id])).rows[0];
  if (!t) return void r.status(404).json({ error: 'Draft tournament not found' });
  if (t.n < 5) return void r.status(400).json({ error: 'Add at least 5 questions before publishing' });
  await pool.query("UPDATE tournaments SET status='PUBLISHED' WHERE id=$1", [q.params.id]);
  await pool.query("INSERT INTO notifications(user_id,title,body) SELECT id,$1,$2 FROM users WHERE role='STUDENT' AND status='ACTIVE' AND academic_level=$3", [`New tournament: ${t.title}`, `Opens ${new Date(t.starts_at).toUTCString()}. Join from the Tournaments page and compete for the prize.`, t.level]);
  r.json({ ok: true });
}));
engage.post('/admin/tournaments/:id/finish', requireAuth, allow('ADMIN'), wrap(async (q, r) => {
  const t = (await pool.query("UPDATE tournaments SET status='FINISHED' WHERE id=$1 AND status='PUBLISHED' AND ends_at<=now() RETURNING id,title,prize_title,prize_course_id,prize_xp", [q.params.id])).rows[0];
  if (!t) return void r.status(400).json({ error: 'Tournament must be published and past its end time' });
  const top = await pool.query('SELECT student_id FROM tournament_entries WHERE tournament_id=$1 AND submitted_at IS NOT NULL AND score>0 ORDER BY score DESC, time_taken_ms ASC LIMIT 3', [t.id]);
  const everyone = await pool.query('SELECT student_id FROM tournament_entries WHERE tournament_id=$1 AND submitted_at IS NOT NULL', [t.id]);
  for (const e of everyone.rows) await notifyUser(e.student_id, `Results: ${t.title}`, 'The final results are in. Open Tournaments to see the leaderboard.');
  const winner = top.rows[0]?.student_id || null;
  if (winner) {
    await pool.query('UPDATE tournaments SET winner_id=$1 WHERE id=$2', [winner, t.id]);
    if (t.prize_course_id) await pool.query("INSERT INTO course_access(student_id,course_id,source) VALUES($1,$2,'TOURNAMENT') ON CONFLICT DO NOTHING", [winner, t.prize_course_id]);
    await awardXp(winner, t.prize_xp, 'TOURNAMENT_WIN', t.id);
    await giveBadge(winner, 'TOURNAMENT_WINNER');
    await notifyUser(winner, `You won ${t.title}!`, `Congratulations, champion! ${t.prize_title ? 'Your prize: ' + t.prize_title + '.' : ''} ${t.prize_course_id ? 'Your free course is now unlocked in My learning.' : ''}`.trim());
    const bonus = [0, 200, 100];
    for (let i = 1; i < top.rows.length; i++) { await awardXp(top.rows[i].student_id, bonus[i], 'TOURNAMENT_PODIUM', t.id); await notifyUser(top.rows[i].student_id, `You placed ${i + 1} in ${t.title}`, `Great result! You earned ${bonus[i]} bonus XP.`); }
  }
  r.json({ finished: true, winnerId: winner });
}));

/* ---------- tournaments: students ---------- */
engage.get('/tournaments', requireAuth, wrap(async (q, r) => {
  const me = (await pool.query('SELECT academic_level,role FROM users WHERE id=$1', [q.user!.id])).rows[0];
  const x = await pool.query(
    `SELECT t.id,t.title,t.description,t.level,t.status,t.starts_at,t.ends_at,t.duration_minutes,t.prize_title,c.title prize_course,
       (SELECT count(*)::int FROM tournament_questions tq WHERE tq.tournament_id=t.id) question_count,
       (SELECT count(*)::int FROM tournament_entries te WHERE te.tournament_id=t.id AND te.submitted_at IS NOT NULL) participants,
       s.name subject, te.submitted_at IS NOT NULL joined_done, te.score my_score, te.correct_count my_correct, te.total_questions my_total,
       CASE WHEN now()<t.starts_at THEN 'UPCOMING' WHEN now()>t.ends_at THEN 'ENDED' ELSE 'LIVE' END phase,
       (SELECT ${NAME('w')} FROM users w WHERE w.id=t.winner_id) winner
     FROM tournaments t LEFT JOIN courses c ON c.id=t.prize_course_id LEFT JOIN subjects s ON s.id=t.subject_id
     LEFT JOIN tournament_entries te ON te.tournament_id=t.id AND te.student_id=$1
     WHERE t.status<>'DRAFT' AND ($2='ADMIN' OR t.level=$3) ORDER BY t.starts_at DESC LIMIT 50`, [q.user!.id, me.role, me.academic_level]);
  r.json({ tournaments: x.rows });
}));
engage.post('/tournaments/:id/join', requireAuth, allow('STUDENT'), wrap(async (q, r) => {
  if (!uuid.safeParse(q.params.id).success) return void r.status(400).json({ error: 'Invalid id' });
  const me = (await pool.query('SELECT academic_level FROM users WHERE id=$1', [q.user!.id])).rows[0];
  const t = (await pool.query("SELECT id,duration_minutes,ends_at FROM tournaments WHERE id=$1 AND status='PUBLISHED' AND level=$2 AND starts_at<=now() AND ends_at>now()", [q.params.id, me.academic_level])).rows[0];
  if (!t) return void r.status(404).json({ error: 'This tournament is not open for you right now' });
  const e = (await pool.query('INSERT INTO tournament_entries(tournament_id,student_id) VALUES($1,$2) ON CONFLICT(tournament_id,student_id) DO UPDATE SET tournament_id=EXCLUDED.tournament_id RETURNING id,started_at,submitted_at', [t.id, q.user!.id])).rows[0];
  if (e.submitted_at) return void r.status(409).json({ error: 'You have already played this tournament' });
  const deadline = Math.min(new Date(e.started_at).getTime() + t.duration_minutes * 60000, new Date(t.ends_at).getTime());
  if (deadline <= Date.now()) return void r.status(410).json({ error: 'Your time for this tournament is over' });
  const qs = await pool.query('SELECT qq.id,qq.prompt,qq.options FROM tournament_questions tq JOIN quiz_questions qq ON qq.id=tq.question_id WHERE tq.tournament_id=$1 ORDER BY tq.position', [t.id]);
  r.json({ entryId: e.id, deadline: new Date(deadline).toISOString(), questions: qs.rows });
}));
engage.post('/tournaments/:id/submit', requireAuth, allow('STUDENT'), wrap(async (q, r) => {
  const p = z.object({ answers: z.record(uuid, z.number().int().min(0).max(5)) }).safeParse(q.body);
  if (!p.success) return void r.status(400).json({ error: 'Invalid answers' });
  const e = (await pool.query('SELECT te.id,te.started_at,te.submitted_at,t.duration_minutes,t.ends_at FROM tournament_entries te JOIN tournaments t ON t.id=te.tournament_id WHERE te.tournament_id=$1 AND te.student_id=$2', [q.params.id, q.user!.id])).rows[0];
  if (!e || e.submitted_at) return void r.status(409).json({ error: 'No open entry to submit' });
  const elapsed = Date.now() - new Date(e.started_at).getTime();
  const late = elapsed > e.duration_minutes * 60000 + 30000 || Date.now() > new Date(e.ends_at).getTime() + 30000;
  const keys = await pool.query('SELECT qq.id,qq.correct_index FROM tournament_questions tq JOIN quiz_questions qq ON qq.id=tq.question_id WHERE tq.tournament_id=$1', [q.params.id]);
  const correct = late ? 0 : keys.rows.filter((k) => p.data.answers[k.id] === k.correct_index).length;
  const taken = Math.min(elapsed, e.duration_minutes * 60000);
  const up = await pool.query('UPDATE tournament_entries SET submitted_at=now(),correct_count=$1,total_questions=$2,score=$3,time_taken_ms=$4 WHERE id=$5 AND submitted_at IS NULL RETURNING id', [correct, keys.rowCount, correct * 100, taken, e.id]);
  if (!up.rowCount) return void r.status(409).json({ error: 'Already submitted' });
  if (!late) {
    await awardXp(q.user!.id, 30 + 10 * correct, 'TOURNAMENT_PLAY', q.params.id);
    if (keys.rowCount! >= 5 && correct === keys.rowCount) await giveBadge(q.user!.id, 'PERFECT_ROUND');
  }
  r.json({ correct, total: keys.rowCount, timeTakenMs: taken, late });
}));
engage.get('/tournaments/:id/leaderboard', requireAuth, wrap(async (q, r) => {
  if (!uuid.safeParse(q.params.id).success) return void r.status(400).json({ error: 'Invalid id' });
  const x = await pool.query(`SELECT ${NAME('u')} name,te.student_id=$2 me,te.score,te.correct_count,te.time_taken_ms FROM tournament_entries te JOIN users u ON u.id=te.student_id WHERE te.tournament_id=$1 AND te.submitted_at IS NOT NULL ORDER BY te.score DESC, te.time_taken_ms ASC LIMIT 50`, [q.params.id, q.user!.id]);
  r.json({ leaderboard: x.rows.map((row, i) => ({ rank: i + 1, ...row })) });
}));

/* ---------- course publishing ---------- */
engage.patch('/admin/courses/:id/publish', requireAuth, allow('ADMIN'), wrap(async (q, r) => {
  const p = z.object({ published: z.boolean() }).safeParse(q.body);
  if (!p.success || !uuid.safeParse(q.params.id).success) return void r.status(400).json({ error: 'Invalid value' });
  const x = await pool.query('UPDATE courses SET published=$1 WHERE id=$2 RETURNING id,title,level,created_by', [p.data.published, q.params.id]);
  if (!x.rowCount) return void r.status(404).json({ error: 'Course not found' });
  if (p.data.published) {
    await notifyUser(x.rows[0].created_by, 'Course published', `"${x.rows[0].title}" is now visible to students.`);
    await pool.query("INSERT INTO notifications(user_id,title,body) SELECT id,$1,$2 FROM users WHERE role='STUDENT' AND status='ACTIVE' AND academic_level=$3 AND $4::boolean = false", ['New course available', `"${x.rows[0].title}" was just added to My learning.`, x.rows[0].level, (await pool.query('SELECT is_premium FROM courses WHERE id=$1', [q.params.id])).rows[0].is_premium]);
  }
  r.json({ course: x.rows[0] });
}));

/* ---------- exams: student side ---------- */
engage.get('/me/exams', requireAuth, allow('STUDENT'), wrap(async (q, r) => {
  const x = await pool.query(
    `SELECT a.id,a.title,a.assessment_type,a.duration_minutes,a.opens_at,a.closes_at,
       (SELECT count(*)::int FROM assessment_questions k WHERE k.assessment_id=a.id) question_count,
       (SELECT COALESCE(sum(points),0)::float FROM assessment_questions k WHERE k.assessment_id=a.id) total_points,
       att.id attempt_id, att.submitted_at, att.score::float score,
       CASE WHEN a.opens_at IS NOT NULL AND a.opens_at>now() THEN 'UPCOMING' WHEN a.closes_at IS NOT NULL AND a.closes_at<=now() THEN 'CLOSED' ELSE 'OPEN' END phase
     FROM assessments a LEFT JOIN assessment_attempts att ON att.assessment_id=a.id AND att.student_id=$1
     WHERE a.published ORDER BY a.opens_at NULLS FIRST`, [q.user!.id]);
  r.json({ exams: x.rows });
}));
engage.get('/attempts/:id/saved', requireAuth, allow('STUDENT'), wrap(async (q, r) => {
  if (!uuid.safeParse(q.params.id).success) return void r.status(400).json({ error: 'Invalid id' });
  const a = await pool.query('SELECT id FROM assessment_attempts WHERE id=$1 AND student_id=$2', [q.params.id, q.user!.id]);
  if (!a.rowCount) return void r.status(404).json({ error: 'Attempt not found' });
  const x = await pool.query('SELECT question_id,answer FROM assessment_responses WHERE attempt_id=$1', [q.params.id]);
  r.json({ answers: Object.fromEntries(x.rows.map((row) => [row.question_id, row.answer])) });
}));

/* ---------- exams: staff side ---------- */
engage.get('/teacher/assessments', requireAuth, allow('ADMIN', 'TEACHER'), wrap(async (q, r) => {
  const x = await pool.query(
    `SELECT a.id,a.title,a.assessment_type,a.duration_minutes,a.published,a.opens_at,a.closes_at,
       (SELECT count(*)::int FROM assessment_questions k WHERE k.assessment_id=a.id) question_count,
       (SELECT count(*)::int FROM assessment_attempts t WHERE t.assessment_id=a.id AND t.submitted_at IS NOT NULL) submissions
     FROM assessments a WHERE a.created_by=$1 OR $2='ADMIN' ORDER BY a.opens_at DESC NULLS FIRST LIMIT 100`, [q.user!.id, q.user!.role]);
  r.json({ assessments: x.rows });
}));
engage.get('/teacher/assessments/:id/questions', requireAuth, allow('ADMIN', 'TEACHER'), wrap(async (q, r) => {
  if (!uuid.safeParse(q.params.id).success) return void r.status(400).json({ error: 'Invalid id' });
  const x = await pool.query("SELECT k.id,k.prompt,k.question_type,k.options,k.answer_key,k.points,k.position FROM assessment_questions k JOIN assessments a ON a.id=k.assessment_id WHERE k.assessment_id=$1 AND (a.created_by=$2 OR $3='ADMIN') ORDER BY k.position", [q.params.id, q.user!.id, q.user!.role]);
  r.json({ questions: x.rows });
}));

import { useEffect, useState } from 'react';
import { api, post, patch, fmt, LEVELS } from '../api';
import { t } from '../i18n';

export function Registrations({ toast }: { toast: (m: string) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const load = () => api('/admin/registrations').then((d) => setRows(d.registrations)).catch(() => {});
  useEffect(() => { load(); }, []);
  async function approve(x: any) {
    try { const d = await patch(`/admin/registrations/${x.id}/approve`); toast(d.tutor ? `Approved. Tutor assigned: ${d.tutor.fullName}` : 'Approved. No tutor available yet: create a teacher account.'); load(); } catch (e: any) { toast(e.message); }
  }
  return (<div className="panel p-6"><h1 className="text-2xl font-extrabold">Student registration requests</h1>
    {rows.map((x) => <div key={x.id} className="border rounded-xl p-4 mt-3 flex flex-wrap justify-between gap-3 items-center"><div><b>{x.full_name}</b><p className="text-sm muted">{x.email} · {x.academic_level} · {x.public_id}</p></div><button className="btn dark" onClick={() => approve(x)}>{t('approve')} and assign tutor</button></div>)}
    {!rows.length && <p className="muted mt-5">No pending requests.</p>}</div>);
}

export function Tutors({ toast }: { toast: (m: string) => void }) {
  const [un, setUn] = useState<any[]>([]); const [teachers, setT] = useState<any[]>([]); const [pick, setPick] = useState<Record<string, string>>({});
  const [nt, setNt] = useState({ fullName: '', email: '', password: '', phone: '' });
  const load = () => { api('/admin/students/unassigned').then((d) => setUn(d.students)); api('/admin/users?role=TEACHER').then((d) => setT(d.users.filter((x: any) => x.status === 'ACTIVE'))); };
  useEffect(() => { load(); }, []);
  async function addTeacher(e: React.FormEvent) { e.preventDefault(); try { await post('/admin/teachers', nt); toast('Teacher account created'); setNt({ fullName: '', email: '', password: '', phone: '' }); load(); } catch (x: any) { toast(x.message); } }
  return (<div className="space-y-5">
    <div className="panel p-6"><div className="flex flex-wrap justify-between gap-3 items-center"><h1 className="text-2xl font-extrabold">Students without a tutor</h1>
      <button className="btn primary" onClick={async () => { const d = await post('/admin/students/auto-assign'); toast(`${d.assigned} assigned, ${d.remaining} remaining`); load(); }}>Auto-assign all</button></div>
      {un.map((s) => <div key={s.id} className="border-t mt-3 pt-3 flex flex-wrap gap-3 justify-between items-center"><span><b>{s.full_name}</b> <span className="chip ml-1">{s.academic_level}</span></span>
        <span className="flex gap-2"><select className="field !mt-0" value={pick[s.id] || ''} onChange={(e) => setPick({ ...pick, [s.id]: e.target.value })}><option value="">Choose tutor</option>{teachers.map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}</select>
          <button className="btn dark" disabled={!pick[s.id]} onClick={async () => { await patch(`/admin/students/${s.id}/tutor`, { teacherId: pick[s.id] }); toast('Tutor assigned'); load(); }}>Assign</button></span></div>)}
      {!un.length && <p className="muted mt-4">Every active student has a tutor.</p>}</div>
    <form onSubmit={addTeacher} className="panel p-6 grid sm:grid-cols-2 gap-3"><h2 className="font-bold text-lg sm:col-span-2">Add a teacher or tutor</h2>
      {([['fullName', 'Full name', 'text'], ['email', 'Email', 'email'], ['password', 'Password (12+ characters)', 'password'], ['phone', 'Phone', 'text']] as const).map(([k, l, ty]) => <label key={k} className="text-sm font-semibold">{l}<input required={k !== 'phone'} type={ty} minLength={k === 'password' ? 12 : undefined} className="field" value={(nt as any)[k]} onChange={(e) => setNt({ ...nt, [k]: e.target.value })} /></label>)}
      <button className="btn dark sm:col-span-2">Create teacher</button></form></div>);
}

function useSubjects(level: string) { const [s, setS] = useState<any[]>([]); useEffect(() => { api('/subjects?level=' + level).then((d) => setS(d.subjects)).catch(() => {}); }, [level]); return s; }

export function QuestionBank({ toast, admin }: { toast: (m: string) => void; admin: boolean }) {
  const [level, setLevel] = useState('OL'); const subjects = useSubjects(level); const [rows, setRows] = useState<any[]>([]);
  const [f, setF] = useState({ subjectId: '', topic: '', prompt: '', options: ['', '', '', ''], correctIndex: 0, explanation: '', difficulty: 1 });
  const load = () => api('/quiz-bank?level=' + level).then((d) => setRows(d.questions)).catch(() => {});
  useEffect(() => { load(); }, [level]);
  async function save(e: React.FormEvent) { e.preventDefault(); try { await post('/quiz-bank', { ...f, level, subjectId: f.subjectId || subjects[0]?.id, options: f.options.filter(Boolean) }); toast('Question added'); setF({ ...f, prompt: '', options: ['', '', '', ''], explanation: '' }); load(); } catch (x: any) { toast(x.message); } }
  return (<div className="space-y-5"><form onSubmit={save} className="panel p-6 space-y-3"><h1 className="text-2xl font-extrabold">{t('questionbank')}</h1>
    <div className="grid sm:grid-cols-3 gap-3"><label className="text-sm font-semibold">Level<select className="field" value={level} onChange={(e) => setLevel(e.target.value)}>{LEVELS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
      <label className="text-sm font-semibold">Subject<select className="field" value={f.subjectId} onChange={(e) => setF({ ...f, subjectId: e.target.value })}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label className="text-sm font-semibold">Topic<input className="field" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} /></label></div>
    <label className="block text-sm font-semibold">Question<textarea required minLength={5} className="field" rows={2} value={f.prompt} onChange={(e) => setF({ ...f, prompt: e.target.value })} /></label>
    {f.options.map((o, i) => <div key={i} className="flex gap-2 items-center"><input type="radio" name="correct" aria-label={`Option ${i + 1} is correct`} checked={f.correctIndex === i} onChange={() => setF({ ...f, correctIndex: i })} /><input className="field !mt-0" placeholder={`Option ${i + 1}`} value={o} onChange={(e) => setF({ ...f, options: f.options.map((x, k) => (k === i ? e.target.value : x)) })} /></div>)}
    <p className="muted text-xs">Select the radio button beside the correct option.</p>
    <label className="block text-sm font-semibold">Explanation shown after marking<input className="field" value={f.explanation} onChange={(e) => setF({ ...f, explanation: e.target.value })} /></label>
    <button className="btn dark">Add question</button></form>
    <div className="panel p-6"><h2 className="font-bold text-lg">{rows.length} questions at this level</h2>{rows.map((q) => <div key={q.id} className="border-t mt-3 pt-3 flex justify-between gap-3"><div><b className="text-sm">{q.subject}</b> <span className="muted text-sm">{q.topic}</span><p className="text-sm">{q.prompt}</p></div>
      {admin && <button className="btn ghost" onClick={async () => { await patch(`/admin/quiz-bank/${q.id}`, { published: !q.published }); load(); }}>{q.published ? 'Hide' : 'Show'}</button>}</div>)}</div></div>);
}

export function ManageTournaments({ toast }: { toast: (m: string) => void }) {
  const [list, setList] = useState<any[]>([]); const [courses, setCourses] = useState<any[]>([]); const [lv, setLv] = useState('OL'); const subjects = useSubjects(lv);
  const [f, setF] = useState({ title: '', description: '', subjectId: '', startsAt: '', endsAt: '', durationMinutes: 20, prizeTitle: '', prizeCourseId: '', prizeXp: 500 });
  const load = () => api('/admin/tournaments').then((d) => setList(d.tournaments)).catch(() => {});
  useEffect(() => { load(); api('/courses').then((d) => setCourses(d.courses)).catch(() => {}); }, []);
  const act = (fn: () => Promise<any>, ok: string) => async () => { try { await fn(); toast(ok); load(); } catch (e: any) { toast(e.message); } };
  async function create(e: React.FormEvent) {
    e.preventDefault();
    try { await post('/admin/tournaments', { ...f, level: lv, subjectId: f.subjectId || undefined, prizeCourseId: f.prizeCourseId || undefined, startsAt: new Date(f.startsAt).toISOString(), endsAt: new Date(f.endsAt).toISOString() }); toast('Draft created. Now add questions, then publish.'); load(); } catch (x: any) { toast(x.message); }
  }
  return (<div className="space-y-5"><form onSubmit={create} className="panel p-6 grid sm:grid-cols-2 gap-3"><h1 className="text-2xl font-extrabold sm:col-span-2">{t('manageTournaments')}</h1>
    <label className="text-sm font-semibold sm:col-span-2">Title<input required minLength={3} className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
    <label className="text-sm font-semibold sm:col-span-2">Description<input className="field" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
    <label className="text-sm font-semibold">Level<select className="field" value={lv} onChange={(e) => setLv(e.target.value)}>{LEVELS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
    <label className="text-sm font-semibold">Subject (optional)<select className="field" value={f.subjectId} onChange={(e) => setF({ ...f, subjectId: e.target.value })}><option value="">Mixed subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    <label className="text-sm font-semibold">Opens<input required type="datetime-local" className="field" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} /></label>
    <label className="text-sm font-semibold">Closes<input required type="datetime-local" className="field" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} /></label>
    <label className="text-sm font-semibold">Minutes per student<input type="number" min={1} max={180} className="field" value={f.durationMinutes} onChange={(e) => setF({ ...f, durationMinutes: +e.target.value })} /></label>
    <label className="text-sm font-semibold">Winner bonus XP<input type="number" min={0} className="field" value={f.prizeXp} onChange={(e) => setF({ ...f, prizeXp: +e.target.value })} /></label>
    <label className="text-sm font-semibold">Prize description<input className="field" placeholder="Free Mathematics revision course" value={f.prizeTitle} onChange={(e) => setF({ ...f, prizeTitle: e.target.value })} /></label>
    <label className="text-sm font-semibold">Prize course (unlocks for winner)<select className="field" value={f.prizeCourseId} onChange={(e) => setF({ ...f, prizeCourseId: e.target.value })}><option value="">No course</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
    <button className="btn dark sm:col-span-2">Create draft</button></form>
    <div className="panel p-6"><h2 className="font-bold text-lg">All tournaments</h2>{list.map((x) => <div key={x.id} className="border-t mt-3 pt-3"><div className="flex flex-wrap justify-between gap-2"><span><b>{x.title}</b> <span className="chip ml-1">{x.status}</span><br /><span className="muted text-sm">{fmt(x.starts_at)} · {x.question_count} questions · {x.participants} played</span></span>
      <span className="flex flex-wrap gap-2">
        {x.status === 'DRAFT' && <><button className="btn ghost" onClick={act(() => post(`/admin/tournaments/${x.id}/questions`, { count: 10 }), 'Added up to 10 random questions')}>Add 10 random questions</button>
          <button className="btn dark" onClick={act(() => patch(`/admin/tournaments/${x.id}/publish`), 'Published. Students were notified.')}>Publish</button></>}
        {x.status === 'PUBLISHED' && <button className="btn primary" onClick={act(() => post(`/admin/tournaments/${x.id}/finish`), 'Finished. Winner rewarded.')}>Finish and award prize</button>}</span></div></div>)}
      {!list.length && <p className="muted mt-3">No tournaments yet.</p>}</div></div>);
}

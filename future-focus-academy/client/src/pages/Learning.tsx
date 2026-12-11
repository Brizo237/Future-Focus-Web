import { useEffect, useState } from 'react';
import { api, post, fmt } from '../api';

export function Courses({ u, toast }: { u: any; toast: (m: string) => void }) {
  const [courses, setC] = useState<any[]>([]); const [open, setOpen] = useState<any>(null); const [items, setItems] = useState<any[]>([]); const [prizes, setPrizes] = useState<any[]>([]);
  useEffect(() => { api('/courses').then((d) => setC(d.courses)).catch(() => {}); if (u.role === 'STUDENT') api('/me/prizes').then((d) => setPrizes(d.courses)).catch(() => {}); }, [u.role]);
  const load = (c: any) => { setOpen(c); api(`/courses/${c.id}/content`).then((d) => setItems(d.items)).catch(() => {}); };
  const locked = (c: any) => c.is_premium && u.role === 'STUDENT' && !prizes.some((p) => p.id === c.id);
  async function done(id: string) { const d = await post(`/lessons/${id}/complete`); toast(d.xpGained ? `Lesson complete: +${d.xpGained} XP` : 'Lesson complete'); load(open); }
  if (open) return (<div className="panel p-6"><button className="muted text-sm" onClick={() => setOpen(null)}>Back to courses</button><h1 className="text-2xl font-extrabold mt-3">{open.title}</h1>
    {items.length ? items.filter((x) => x.lesson_id).map((x) => <div key={x.lesson_id} className="border-t mt-3 pt-3"><p className="muted text-xs">{x.module_title}</p><b>{x.lesson_title}</b>{x.content && <p className="text-sm mt-1 whitespace-pre-wrap">{x.content}</p>}
      {u.role === 'STUDENT' && (x.completed_at ? <span className="chip live mt-2">Completed</span> : <button className="btn dark mt-2" onClick={() => done(x.lesson_id)}>Mark complete</button>)}</div>) : <p className="muted mt-4">No lessons available yet.</p>}</div>);
  return (<div><h1 className="text-3xl font-extrabold">My learning</h1><div className="grid md:grid-cols-2 gap-4 mt-6">{courses.map((c) => (
    <div className="panel p-5" key={c.id}><div className="flex justify-between"><h2 className="font-bold text-lg">{c.title}</h2><span className="chip">{c.level}</span></div><p className="muted text-sm mt-1">{c.description}</p>
      {c.is_premium && <span className="chip up mt-2">Premium</span>}
      {locked(c) ? <p className="text-sm mt-3">Locked. Win a tournament to unlock this course for free.</p> : <button className="btn dark mt-3" onClick={() => load(c)}>Open course</button>}</div>))}
    {!courses.length && <p className="muted">No published courses yet.</p>}</div></div>);
}

export function PastQuestions() {
  const [rows, setRows] = useState<any[]>([]); const [lvl, setLvl] = useState('');
  useEffect(() => { api('/past-questions?level=' + lvl).then((d) => setRows(d.questions)).catch(() => {}); }, [lvl]);
  return (<div className="panel p-6"><h1 className="text-3xl font-extrabold">Past questions</h1>
    <select className="field max-w-xs" value={lvl} onChange={(e) => setLvl(e.target.value)}><option value="">All levels</option><option value="OL">Ordinary Level</option><option value="AL">Advanced Level</option></select>
    {rows.map((r) => <div key={r.id} className="border-t mt-3 pt-3"><b>{r.subject}</b> <span className="chip ml-1">{r.level}</span><p className="text-sm muted">{r.year} · {r.paper}{r.topic ? ' · ' + r.topic : ''}{r.has_solution ? ' · solution available' : ''}</p></div>)}
    {!rows.length && <p className="muted mt-4">No past papers have been published yet.</p>}</div>);
}

export function LiveClasses({ u }: { u: any }) {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api('/live-classes').then((d) => setRows(d.classes)).catch(() => {}); }, []);
  async function join(c: any) { if (u.role === 'STUDENT') await post(`/live-classes/${c.id}/attendance`).catch(() => {}); window.open(c.meeting_url, '_blank', 'noopener'); }
  return (<div className="panel p-6"><h1 className="text-3xl font-extrabold">Live classes</h1>
    {rows.map((c) => <div key={c.id} className="border-t mt-3 pt-3 flex flex-wrap justify-between gap-2 items-center"><div><b>{c.title}</b><p className="text-sm muted">{c.subject || 'General'} · {c.teacher} · {fmt(c.starts_at)}</p></div><button className="btn dark" onClick={() => join(c)}>Join class</button></div>)}
    {!rows.length && <p className="muted mt-4">No classes scheduled.</p>}</div>);
}

export function Timetable() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api('/timetable/me').then((d) => setRows(d.entries)).catch(() => {}); }, []);
  return (<div className="panel p-6"><h1 className="text-3xl font-extrabold">Timetable</h1>
    {rows.map((e) => <div key={e.id} className="border-t mt-3 pt-3"><b>{e.title}</b><p className="text-sm muted">{fmt(e.starts_at)}{e.room ? ' · ' + e.room : ''}{e.teacher ? ' · ' + e.teacher : ''}</p></div>)}
    {!rows.length && <p className="muted mt-4">Nothing scheduled yet.</p>}</div>);
}

export function Progress() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api('/results/me').then((d) => setRows(d.results)).catch(() => {}); }, []);
  return (<div className="panel p-6"><h1 className="text-3xl font-extrabold">Progress</h1>
    {rows.map((e, i) => <div key={i} className="border-t mt-3 pt-3 flex justify-between"><span><b>{e.title}</b><br /><span className="muted text-sm">{fmt(e.submitted_at)}</span></span><b>{e.score}</b></div>)}
    {!rows.length && <p className="muted mt-4">Exam results will appear here. Earn XP in Daily practice and Tournaments in the meantime.</p>}</div>);
}

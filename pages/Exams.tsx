import { useCallback, useEffect, useRef, useState } from 'react';
import { Timer, ClipboardList } from 'lucide-react';
import { api, post, patch, fmt, LEVELS } from '../api';

function Take({ id, onDone }: { id: string; onDone: () => void }) {
  const [g, setG] = useState<any>(null); const [ans, setAns] = useState<Record<string, number>>({}); const [i, setI] = useState(0);
  const [left, setLeft] = useState(0); const [err, setErr] = useState(''); const [done, setDone] = useState(false);
  const ansRef = useRef(ans); ansRef.current = ans; const saveTimer = useRef<any>(null); const submitting = useRef(false);
  useEffect(() => {
    (async () => {
      try {
        const d = await post(`/assessments/${id}/start`);
        const s = await api(`/attempts/${d.attempt.id}/saved`);
        setAns(s.answers || {}); setG(d);
      } catch (e: any) { setErr(e.message); }
    })();
  }, [id]);
  const save = useCallback((a: Record<string, number>) => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { if (g) api(`/attempts/${g.attempt.id}/answers`, { method: 'PUT', body: JSON.stringify({ answers: a }) }).catch(() => {}); }, 700);
  }, [g]);
  const submit = useCallback(async () => {
    if (!g || submitting.current) return; submitting.current = true; clearTimeout(saveTimer.current);
    try { await api(`/attempts/${g.attempt.id}/answers`, { method: 'PUT', body: JSON.stringify({ answers: ansRef.current }) }).catch(() => {}); await post(`/attempts/${g.attempt.id}/submit`); setDone(true); }
    catch (e: any) { setErr(e.message); submitting.current = false; }
  }, [g]);
  useEffect(() => {
    if (!g || done) return;
    const end = new Date(g.attempt.started_at).getTime() + g.durationMinutes * 60000;
    const tick = () => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); setLeft(s); if (s === 0) submit(); };
    tick(); const h = setInterval(tick, 1000); return () => clearInterval(h);
  }, [g, done, submit]);
  if (err) return <div className="panel p-6"><p role="alert" className="text-red-600">{err}</p><button className="btn dark mt-4" onClick={onDone}>Back to exams</button></div>;
  if (done) return <div className="panel p-8 text-center"><ClipboardList className="mx-auto text-blue-800" size={40} /><h1 className="text-2xl font-extrabold mt-3">Submitted</h1><p className="muted mt-2">Your multiple-choice answers were marked automatically. You earned 20 XP.</p><button className="btn primary mt-5" onClick={onDone}>See my result</button></div>;
  if (!g) return <p className="muted">Loading exam…</p>;
  const q = g.questions[i]; const answered = Object.keys(ans).length;
  return (<div className="panel p-6">
    <div className="flex justify-between items-center"><span className="muted text-sm">Question {i + 1} of {g.questions.length} · {q.points} pt</span>
      <span className={'chip ' + (left < 120 ? 'up' : '')}><Timer size={13} className="inline mr-1" />{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></div>
    <div className="bar mt-2"><i style={{ width: (answered / g.questions.length) * 100 + '%' }} /></div>
    <h2 className="text-xl font-bold mt-5">{q.prompt}</h2>
    {(q.options || []).map((o: string, k: number) => <button key={k} className={'opt ' + (ans[q.id] === k ? 'sel' : '')} onClick={() => { const a = { ...ans, [q.id]: k }; setAns(a); save(a); }}>{o}</button>)}
    <div className="flex flex-wrap gap-1 mt-5">{g.questions.map((x: any, n: number) => <button key={x.id} aria-label={`Go to question ${n + 1}`} onClick={() => setI(n)} className={'w-8 h-8 rounded-lg text-xs font-bold border ' + (n === i ? 'bg-navy text-white' : ans[x.id] !== undefined ? 'bg-blue-100' : 'bg-white')}>{n + 1}</button>)}</div>
    <div className="flex justify-between mt-6"><button className="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
      {i < g.questions.length - 1 ? <button className="btn dark" onClick={() => setI(i + 1)}>Next</button>
        : <button className="btn primary" onClick={() => { if (answered === g.questions.length || confirm(`You answered ${answered} of ${g.questions.length}. Submit anyway?`)) submit(); }}>Submit exam</button>}</div></div>);
}

export function Exams() {
  const [rows, setRows] = useState<any[]>([]); const [take, setTake] = useState('');
  const load = () => api('/me/exams').then((d) => setRows(d.exams)).catch(() => {});
  useEffect(() => { load(); }, []);
  if (take) return <Take id={take} onDone={() => { setTake(''); load(); }} />;
  return (<div><h1 className="text-3xl font-extrabold">Exams and quizzes</h1><p className="muted mt-1">Your timer starts the moment you open an exam. Answers are saved as you go.</p>
    <div className="grid md:grid-cols-2 gap-4 mt-6">{rows.map((x) => (<div className="panel p-5" key={x.id}>
      <div className="flex justify-between gap-2"><h2 className="font-bold text-lg">{x.title}</h2><span className="chip">{x.assessment_type}</span></div>
      <p className="text-sm muted mt-2">{x.question_count} questions · {x.total_points} points · {x.duration_minutes} minutes{x.closes_at ? ' · closes ' + fmt(x.closes_at) : ''}</p>
      {x.submitted_at ? <p className="mt-3 text-sm"><span className="chip live">Submitted</span> Auto-marked score: <b>{x.score} / {x.total_points}</b></p>
        : x.phase === 'OPEN' && x.question_count > 0 ? <button className="btn primary mt-3" onClick={() => setTake(x.id)}>{x.attempt_id ? 'Resume exam' : 'Start exam'}</button>
        : <p className="text-sm mt-3 muted">{x.phase === 'UPCOMING' ? 'Opens ' + fmt(x.opens_at) : 'Closed'}</p>}</div>))}
      {!rows.length && <p className="muted">No exams have been published yet.</p>}</div></div>);
}

export function ExamBuilder({ toast, admin }: { toast: (m: string) => void; admin: boolean }) {
  const [list, setList] = useState<any[]>([]); const [sel, setSel] = useState<any>(null); const [qs, setQs] = useState<any[]>([]);
  const [lv, setLv] = useState('OL'); const [subjects, setSubjects] = useState<any[]>([]);
  const [f, setF] = useState({ title: '', type: 'QUIZ', durationMinutes: 30, subjectId: '', opensAt: '', closesAt: '' });
  const blank = { prompt: '', type: 'MCQ', options: ['', '', '', ''], correct: 0, points: 1 }; const [q, setQ] = useState<any>(blank);
  const load = () => api('/teacher/assessments').then((d) => setList(d.assessments)).catch(() => {});
  const loadQs = (id: string) => api(`/teacher/assessments/${id}/questions`).then((d) => setQs(d.questions)).catch(() => {});
  useEffect(() => { load(); }, []);
  useEffect(() => { api('/subjects?level=' + lv).then((d) => setSubjects(d.subjects)).catch(() => {}); }, [lv]);
  async function create(e: React.FormEvent) {
    e.preventDefault();
    try { await post('/assessments', { title: f.title, type: f.type, durationMinutes: f.durationMinutes, subjectId: f.subjectId || undefined, opensAt: f.opensAt ? new Date(f.opensAt).toISOString() : undefined, closesAt: f.closesAt ? new Date(f.closesAt).toISOString() : undefined }); toast('Exam created. Add questions next.'); setF({ ...f, title: '' }); load(); } catch (x: any) { toast(x.message); }
  }
  async function addQ(e: React.FormEvent) {
    e.preventDefault(); if (!sel) return;
    const options = q.type === 'TRUE_FALSE' ? ['True', 'False'] : q.options.filter(Boolean);
    if (options.length < 2 || q.correct >= options.length) { toast('Give at least two options and mark the correct one'); return; }
    try { await post(`/assessments/${sel.id}/questions`, { prompt: q.prompt, type: q.type, options, answerKey: q.correct, points: q.points, position: qs.length + 1 }); setQ({ ...blank, type: q.type }); loadQs(sel.id); load(); } catch (x: any) { toast(x.message); }
  }
  return (<div className="space-y-5">
    <form onSubmit={create} className="panel p-6 grid sm:grid-cols-2 gap-3"><h1 className="text-2xl font-extrabold sm:col-span-2">Exam builder</h1>
      <label className="text-sm font-semibold sm:col-span-2">Title<input required minLength={3} className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
      <label className="text-sm font-semibold">Type<select className="field" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="QUIZ">Quiz</option><option value="EXAM">Exam</option></select></label>
      <label className="text-sm font-semibold">Minutes allowed<input type="number" min={1} max={360} className="field" value={f.durationMinutes} onChange={(e) => setF({ ...f, durationMinutes: +e.target.value })} /></label>
      <label className="text-sm font-semibold">Level<select className="field" value={lv} onChange={(e) => setLv(e.target.value)}>{LEVELS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
      <label className="text-sm font-semibold">Subject<select className="field" value={f.subjectId} onChange={(e) => setF({ ...f, subjectId: e.target.value })}><option value="">General</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label className="text-sm font-semibold">Opens (optional)<input type="datetime-local" className="field" value={f.opensAt} onChange={(e) => setF({ ...f, opensAt: e.target.value })} /></label>
      <label className="text-sm font-semibold">Closes (optional)<input type="datetime-local" className="field" value={f.closesAt} onChange={(e) => setF({ ...f, closesAt: e.target.value })} /></label>
      <button className="btn dark sm:col-span-2">Create exam</button></form>
    <div className="panel p-6"><h2 className="font-bold text-lg">Your exams</h2>
      {list.map((a) => <div key={a.id} className="border-t mt-3 pt-3 flex flex-wrap justify-between gap-2 items-center"><span><b>{a.title}</b> <span className="chip ml-1">{a.published ? 'Published' : 'Draft'}</span><br /><span className="muted text-sm">{a.question_count} questions · {a.submissions} submitted</span></span>
        <span className="flex gap-2"><button className="btn ghost" onClick={() => { setSel(a); loadQs(a.id); }}>Questions</button>
          {admin ? <button className="btn dark" onClick={async () => { try { await patch(`/admin/assessments/${a.id}/publish`, { published: !a.published }); load(); } catch (x: any) { toast(x.message); } }}>{a.published ? 'Unpublish' : 'Publish'}</button> : !a.published && <span className="muted text-xs self-center">Ask an admin to publish</span>}</span></div>)}
      {!list.length && <p className="muted mt-3">No exams yet.</p>}</div>
    {sel && <div className="panel p-6"><h2 className="font-bold text-lg">{sel.title}: questions</h2>
      {qs.map((k, n) => <div key={k.id} className="border-t mt-3 pt-3 text-sm"><b>{n + 1}. {k.prompt}</b> <span className="muted">({k.points} pt)</span>{(k.options || []).map((o: string, x: number) => <p key={x} className={x === k.answer_key ? 'text-green-700 font-semibold' : 'muted'}>{x === k.answer_key ? '✓ ' : '• '}{o}</p>)}</div>)}
      <form onSubmit={addQ} className="mt-5 space-y-3 border-t pt-4"><h3 className="font-bold">Add a question</h3>
        <label className="block text-sm font-semibold">Question<textarea required className="field" rows={2} value={q.prompt} onChange={(e) => setQ({ ...q, prompt: e.target.value })} /></label>
        <div className="flex gap-3"><label className="text-sm font-semibold">Type<select className="field" value={q.type} onChange={(e) => setQ({ ...q, type: e.target.value, correct: 0 })}><option value="MCQ">Multiple choice</option><option value="TRUE_FALSE">True / False</option></select></label>
          <label className="text-sm font-semibold">Points<input type="number" min={1} className="field" value={q.points} onChange={(e) => setQ({ ...q, points: +e.target.value })} /></label></div>
        {(q.type === 'TRUE_FALSE' ? ['True', 'False'] : q.options).map((o: string, k: number) => <div key={k} className="flex gap-2 items-center"><input type="radio" name="ok" aria-label={`Option ${k + 1} is correct`} checked={q.correct === k} onChange={() => setQ({ ...q, correct: k })} />
          {q.type === 'TRUE_FALSE' ? <span>{o}</span> : <input className="field !mt-0" placeholder={`Option ${k + 1}`} value={o} onChange={(e) => setQ({ ...q, options: q.options.map((z: string, m: number) => (m === k ? e.target.value : z)) })} />}</div>)}
        <p className="muted text-xs">Select the radio button beside the correct answer. Essay and short-answer marking is not available yet.</p>
        <button className="btn dark">Add question</button></form></div>}</div>);
}

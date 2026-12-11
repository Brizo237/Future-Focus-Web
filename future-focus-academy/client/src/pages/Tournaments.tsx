import { useCallback, useEffect, useState } from 'react';
import { Trophy, Timer } from 'lucide-react';
import { api, post, fmt } from '../api';
import { t } from '../i18n';

export function Board({ rows }: { rows: any[] }) {
  if (!rows.length) return <p className="muted text-sm mt-3">No scores yet. Be the first.</p>;
  return <div className="mt-3 space-y-2">{rows.map((r) => (
    <div key={r.rank} className={'flex items-center justify-between rounded-xl px-4 py-2 ' + (r.me ? 'bg-yellow-50 border border-gold' : 'bg-blue-50')}>
      <span><b className="display">{r.rank}.</b> {r.name}{r.me ? ' (you)' : ''}</span>
      <span className="text-sm"><b>{r.score ?? r.xp} {r.score !== undefined ? 'pts' : 'XP'}</b>{r.time_taken_ms ? <span className="muted"> · {Math.round(r.time_taken_ms / 1000)}s</span> : null}</span></div>))}</div>;
}

function Play({ id, onDone }: { id: string; onDone: () => void }) {
  const [g, setG] = useState<any>(null); const [i, setI] = useState(0); const [ans, setAns] = useState<Record<string, number>>({});
  const [left, setLeft] = useState(0); const [out, setOut] = useState<any>(null); const [err, setErr] = useState('');
  useEffect(() => { post(`/tournaments/${id}/join`).then(setG).catch((e) => setErr(e.message)); }, [id]);
  const submit = useCallback(async () => { try { setOut(await post(`/tournaments/${id}/submit`, { answers: ans })); } catch (e: any) { setErr(e.message); } }, [id, ans]);
  useEffect(() => {
    if (!g || out) return;
    const tick = () => { const s = Math.max(0, Math.round((new Date(g.deadline).getTime() - Date.now()) / 1000)); setLeft(s); if (s === 0) submit(); };
    tick(); const h = setInterval(tick, 1000); return () => clearInterval(h);
  }, [g, out, submit]);
  if (err) return <div className="panel p-6"><p role="alert" className="text-red-600">{err}</p><button className="btn dark mt-4" onClick={onDone}>Back to tournaments</button></div>;
  if (out) return <div className="panel p-8 text-center"><Trophy className="mx-auto text-gold" size={44} /><h1 className="text-3xl font-extrabold mt-3">{out.correct} / {out.total}</h1>
    <p className="muted mt-2">{out.late ? 'Submitted after the deadline, so this attempt scored 0.' : `Finished in ${Math.round(out.timeTakenMs / 1000)} seconds. Check the leaderboard to see where you stand.`}</p><button className="btn primary mt-5" onClick={onDone}>See leaderboard</button></div>;
  if (!g) return <p className="muted">Loading tournament…</p>;
  const q = g.questions[i];
  return (<div className="panel p-6"><div className="flex justify-between items-center"><span className="muted text-sm">Question {i + 1} of {g.questions.length}</span>
    <span className={'chip ' + (left < 60 ? 'up' : '')}><Timer size={13} className="inline mr-1" />{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></div>
    <div className="bar mt-2"><i style={{ width: ((i + 1) / g.questions.length) * 100 + '%' }} /></div>
    <h2 className="text-xl font-bold mt-5">{q.prompt}</h2>
    {q.options.map((o: string, k: number) => <button key={k} className={'opt ' + (ans[q.id] === k ? 'sel' : '')} onClick={() => setAns({ ...ans, [q.id]: k })}>{o}</button>)}
    <div className="flex justify-between mt-6"><button className="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
      {i < g.questions.length - 1 ? <button className="btn dark" onClick={() => setI(i + 1)}>{t('next')}</button> : <button className="btn primary" onClick={submit}>Submit answers</button>}</div></div>);
}

export default function Tournaments({ u }: { u: any }) {
  const [list, setList] = useState<any[]>([]); const [play, setPlay] = useState(''); const [view, setView] = useState<any>(null); const [rows, setRows] = useState<any[]>([]);
  const load = () => api('/tournaments').then((d) => setList(d.tournaments)).catch(() => {});
  useEffect(() => { load(); }, []);
  async function open(tr: any) { setView(tr); setRows([]); const d = await api(`/tournaments/${tr.id}/leaderboard`); setRows(d.leaderboard); }
  if (play) return <Play id={play} onDone={() => { const tr = list.find((x) => x.id === play); setPlay(''); load(); if (tr) open(tr); }} />;
  return (<div><h1 className="text-3xl font-extrabold">{t('tournaments')}</h1><p className="muted mt-1">Compete with students at your level. The top scorer wins the prize; ties are broken by speed.</p>
    <div className="grid lg:grid-cols-2 gap-4 mt-6">{list.map((tr) => (<div className="panel p-5" key={tr.id}>
      <div className="flex justify-between gap-2"><h2 className="font-bold text-lg">{tr.title}</h2><span className={'chip ' + (tr.phase === 'LIVE' ? 'live' : tr.phase === 'UPCOMING' ? 'up' : 'end')}>{tr.phase === 'LIVE' ? 'Live now' : tr.phase === 'UPCOMING' ? 'Upcoming' : 'Ended'}</span></div>
      {tr.description && <p className="muted text-sm mt-1">{tr.description}</p>}
      <p className="text-sm mt-3">{fmt(tr.starts_at)} to {fmt(tr.ends_at)}<br />{tr.question_count} questions · {tr.duration_minutes} minutes · {tr.participants} played</p>
      {(tr.prize_title || tr.prize_course) && <p className="mt-3 text-sm"><Trophy size={15} className="inline text-gold mr-1" /><b>Prize:</b> {[tr.prize_title, tr.prize_course && 'free course: ' + tr.prize_course].filter(Boolean).join(' + ')}</p>}
      {tr.winner && <p className="text-sm mt-1"><b>Winner:</b> {tr.winner}</p>}
      {tr.joined_done && <p className="text-sm mt-1">Your score: <b>{tr.my_correct} / {tr.my_total}</b></p>}
      <div className="flex gap-2 mt-4">
        {u.role === 'STUDENT' && tr.phase === 'LIVE' && tr.status === 'PUBLISHED' && !tr.joined_done && <button className="btn primary" onClick={() => setPlay(tr.id)}>{t('join')}</button>}
        <button className="btn ghost" onClick={() => open(tr)}>Leaderboard</button></div></div>))}
      {!list.length && <p className="muted">No tournaments yet. Your teachers will announce the next one here and in your notifications.</p>}</div>
    {view && <div className="panel p-5 mt-5"><h2 className="font-bold text-lg">{view.title}: leaderboard</h2><Board rows={rows} /></div>}</div>);
}

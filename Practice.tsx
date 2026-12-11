import { useEffect, useState } from 'react';
import { api, post } from '../api';
import { t } from '../i18n';

export default function Practice({ u }: { u: any }) {
  const [subjects, setSubjects] = useState<any[]>([]); const [subject, setSubject] = useState('');
  const [qs, setQs] = useState<any[] | null>(null); const [i, setI] = useState(0); const [ans, setAns] = useState<Record<string, number>>({});
  const [res, setRes] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { api('/subjects?level=' + u.academic_level).then((d) => setSubjects(d.subjects)).catch(() => {}); }, [u.academic_level]);
  async function begin() {
    setErr(''); setRes(null); setAns({}); setI(0);
    try { const d = await api('/practice/questions?count=10&subjectId=' + subject); if (!d.questions.length) setErr('No questions available for this choice yet. Try another subject.'); else setQs(d.questions); }
    catch (e: any) { setErr(e.message); }
  }
  async function finish() { setBusy(true); try { setRes(await post('/practice/submit', { answers: ans })); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } }
  if (res && qs) return (<div className="panel p-6">
    <h1 className="text-2xl font-extrabold">{res.correct} / {res.total} correct</h1>
    <p className="muted mt-1">{res.xpGained > 0 ? `+${res.xpGained} XP earned. ` : 'No new XP: you had already answered these correctly. '}Keep your streak going tomorrow.</p>
    {qs.map((q, n) => { const r = res.results.find((x: any) => x.id === q.id); if (!r) return null; return (<div key={q.id} className="border-t mt-4 pt-4">
      <p className="font-semibold">{n + 1}. {q.prompt}</p>
      {q.options.map((o: string, k: number) => <div key={k} className={'opt ' + (k === r.correctIndex ? 'good' : k === ans[q.id] ? 'bad' : '')}>{o}</div>)}
      {r.explanation && <p className="muted text-sm mt-2">{r.explanation}</p>}</div>); })}
    <button className="btn primary mt-6" onClick={() => { setQs(null); setRes(null); }}>Practise again</button></div>);
  if (qs) { const q = qs[i]; return (<div className="panel p-6">
    <div className="flex justify-between text-sm muted"><span>{q.subject}{q.topic ? ' · ' + q.topic : ''}</span><span>{i + 1} / {qs.length}</span></div>
    <div className="bar mt-2"><i style={{ width: ((i + 1) / qs.length) * 100 + '%' }} /></div>
    <h2 className="text-xl font-bold mt-5">{q.prompt}</h2>
    {q.options.map((o: string, k: number) => <button key={k} className={'opt ' + (ans[q.id] === k ? 'sel' : '')} onClick={() => setAns({ ...ans, [q.id]: k })}>{o}</button>)}
    {err && <p role="alert" className="text-red-600 text-sm mt-3">{err}</p>}
    <div className="flex justify-between mt-6">
      <button className="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
      {i < qs.length - 1 ? <button className="btn dark" onClick={() => setI(i + 1)}>{t('next')}</button>
        : <button className="btn primary" disabled={busy || !Object.keys(ans).length} onClick={finish}>{busy ? 'Marking…' : t('finish')}</button>}</div></div>); }
  return (<div className="panel p-6 max-w-xl"><h1 className="text-2xl font-extrabold">{t('practice')}</h1>
    <p className="muted mt-2">10 questions, instant marking, and 5 XP for every new correct answer.</p>
    <label className="block text-sm font-semibold mt-5">Subject<select className="field" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    {err && <p role="alert" className="text-red-600 text-sm mt-3">{err}</p>}
    <button className="btn primary mt-5" onClick={begin}>{t('start')}</button></div>);
}

import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { api, post, LEVELS } from '../api';

export default function Auth({ mode, onLogin, back }: { mode: 'login' | 'register'; onLogin: (u: any) => void; back: () => void }) {
  const [f, setF] = useState({ fullName: '', email: '', phone: '', password: '', academicLevel: 'OL' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState<any>(null);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (mode === 'register') setDone(await post('/auth/register', f));
      else onLogin((await post('/auth/login', { email: f.email, password: f.password })).user);
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  }
  return (<div className="min-h-[75vh] grid place-items-center p-4"><div className="panel p-7 w-full max-w-lg">
    <button className="muted text-sm" onClick={back}>Back</button>
    {done ? <div className="text-center py-8"><CheckCircle2 className="text-green-600 mx-auto" size={45} /><h2 className="text-2xl font-bold mt-3">Registration received</h2>
      <p className="muted mt-2">Your student ID</p><b className="block bg-blue-50 p-4 rounded-xl mt-3 text-xl">{done.studentId}</b>
      <p className="muted text-sm mt-3">{done.message} Our team has been notified and will assign your tutor as soon as you are approved.</p><button className="btn dark mt-5" onClick={back}>Return home</button></div>
    : <><h2 className="text-3xl font-extrabold mt-5">{mode === 'register' ? 'Create student account' : 'Sign in'}</h2>
      <form onSubmit={submit} className="space-y-4 mt-6">
        {mode === 'register' && <>
          <label className="block text-sm font-semibold">Full name<input required minLength={3} className="field" value={f.fullName} onChange={set('fullName')} /></label>
          <label className="block text-sm font-semibold">Phone number<input className="field" value={f.phone} onChange={set('phone')} placeholder="+237" /></label>
          <label className="block text-sm font-semibold">Academic level<select className="field" value={f.academicLevel} onChange={set('academicLevel')}>{LEVELS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label></>}
        <label className="block text-sm font-semibold">Email<input required type="email" className="field" value={f.email} onChange={set('email')} /></label>
        <label className="block text-sm font-semibold">Password<input required minLength={mode === 'register' ? 10 : 1} type="password" className="field" value={f.password} onChange={set('password')} /></label>
        {mode === 'register' && <p className="muted text-xs">Use at least 10 characters.</p>}
        {err && <p role="alert" className="text-red-600 text-sm">{err}</p>}
        <button disabled={busy} className="btn primary w-full">{busy ? 'Please wait…' : mode === 'register' ? 'Submit registration' : 'Sign in'}</button>
      </form></>}
  </div></div>);
}

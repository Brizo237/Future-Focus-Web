import { useEffect, useState } from 'react';
import { Flame, Star, Medal, Users, GraduationCap, Clock3, BookOpen, CheckCircle2 } from 'lucide-react';
import { api, post } from '../api';
import { t } from '../i18n';

export default function Dashboard({ u, go, toast }: { u: any; go: (p: string) => void; toast: (m: string) => void }) {
  const [sum, setSum] = useState<any>(null); const [st, setSt] = useState<any>(null); const [tutor, setTutor] = useState<any>(null);
  const [kids, setKids] = useState<any[]>([]); const [unassigned, setUn] = useState<any[]>([]);
  const load = () => {
    api('/dashboard/summary').then((d) => setSum(d.summary)).catch(() => {});
    if (u.role === 'STUDENT') { api('/me/stats').then(setSt).catch(() => {}); api('/me/tutor').then((d) => setTutor(d.tutor)).catch(() => {}); }
    if (u.role === 'TEACHER') api('/teacher/students').then((d) => setKids(d.students)).catch(() => {});
    if (u.role === 'ADMIN') api('/admin/students/unassigned').then((d) => setUn(d.students)).catch(() => {});
  };
  useEffect(load, [u.role]);
  async function checkin() { const d = await post('/me/checkin'); toast(d.xpGained ? `+${d.xpGained} XP. See you tomorrow!` : 'Already checked in today'); load(); }
  const Card = ({ icon: I, label, value }: any) => <div className="panel p-5"><div className="flex justify-between muted text-sm">{label}<I size={18} /></div><b className="text-3xl block mt-3 display">{value ?? '—'}</b></div>;
  const first = (u.full_name || '').split(' ')[0];
  return (<div>
    <h1 className="text-3xl font-extrabold">{t('welcome')}, {first}.</h1>
    {u.role === 'STUDENT' && st && <>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-6">
        <Card icon={Star} label="XP" value={st.xp} />
        <Card icon={Flame} label={t('streak')} value={st.streak} />
        <Card icon={Medal} label={t('rank')} value={'#' + st.rank} />
        <Card icon={GraduationCap} label={t('level')} value={st.level} />
      </div>
      <div className="panel p-5 mt-4"><div className="flex justify-between text-sm"><b>{t('level')} {st.level}</b><span className="muted">{st.xp - st.levelFloor} / {st.nextLevelXp - st.levelFloor} XP</span></div>
        <div className="bar mt-2"><i style={{ width: Math.min(100, ((st.xp - st.levelFloor) / (st.nextLevelXp - st.levelFloor)) * 100) + '%' }} /></div>
        <div className="flex flex-wrap gap-3 mt-4">
          <button className="btn primary" disabled={st.checkedInToday} onClick={checkin}>{st.checkedInToday ? t('checkedin') : t('checkin')}</button>
          <button className="btn dark" onClick={() => go('practice')}>{t('practice')}</button>
          <button className="btn ghost" onClick={() => go('tournaments')}>{t('tournaments')}</button>
        </div></div>
      <div className="grid md:grid-cols-2 gap-4 mt-4">
        <div className="panel p-5"><h2 className="font-bold text-lg">{t('yourTutor')}</h2>{tutor ? <p className="mt-2"><b>{tutor.full_name}</b><br /><span className="muted text-sm">{tutor.email}</span></p> : <p className="muted text-sm mt-2">{t('noTutor')}</p>}</div>
        <div className="panel p-5"><h2 className="font-bold text-lg">{t('badges')}</h2>{st.badges.length ? <div className="flex flex-wrap gap-2 mt-3">{st.badges.map((b: any) => <span key={b.code} className="chip" title={b.description}>{b.icon} {b.name}</span>)}</div> : <p className="muted text-sm mt-2">Answer your first practice question to earn a badge.</p>}</div>
      </div></>}
    {u.role === 'ADMIN' && <>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-6">
        <Card icon={Users} label="Active students" value={sum?.students} /><Card icon={GraduationCap} label="Active teachers" value={sum?.teachers} />
        <Card icon={Clock3} label="Pending registrations" value={sum?.pending} /><Card icon={BookOpen} label="Active subjects" value={sum?.subjects} /></div>
      {(sum?.pending > 0 || unassigned.length > 0) && <div className="panel p-5 mt-4 border-gold">
        {sum?.pending > 0 && <p><b>{sum.pending}</b> registration(s) waiting. <button className="text-blue-800 font-bold" onClick={() => go('registrations')}>Review</button></p>}
        {unassigned.length > 0 && <p className="mt-1"><b>{unassigned.length}</b> student(s) without a tutor. <button className="text-blue-800 font-bold" onClick={() => go('tutors')}>Assign tutors</button></p>}</div>}</>}
    {u.role === 'TEACHER' && <>
      <div className="grid sm:grid-cols-2 gap-4 mt-6"><Card icon={Users} label="Your students" value={kids.length} /><Card icon={BookOpen} label="Assigned subjects" value={sum?.subjects} /></div>
      <div className="panel p-5 mt-4"><h2 className="font-bold text-lg">Students you tutor</h2>{kids.length ? kids.map((k) => <div key={k.id} className="border-t py-3 first:border-0 mt-2"><b>{k.full_name}</b> <span className="chip ml-2">{k.academic_level}</span><p className="muted text-sm">{k.email}{k.phone ? ' · ' + k.phone : ''}</p></div>) : <p className="muted text-sm mt-2">No students assigned yet.</p>}</div></>}
    {u.role === 'STUDENT' && !st && <p className="muted mt-4 flex gap-2"><CheckCircle2 size={18} /> Loading your progress…</p>}
  </div>);
}

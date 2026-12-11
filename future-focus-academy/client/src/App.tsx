import { useCallback, useEffect, useState } from 'react';
import { GraduationCap, LogOut, Bell, LayoutDashboard, BookOpen, Trophy, Target, Medal, BookMarked, Video, CalendarDays, ChartNoAxesCombined, Users, ClipboardList, Settings2 } from 'lucide-react';
import { api, post, patch } from './api';
import { t, getLang, setLang } from './i18n';
import Home from './pages/Home';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Practice from './pages/Practice';
import Tournaments from './pages/Tournaments';
import Leaderboard from './pages/Leaderboard';
import Notifications from './pages/Notifications';
import { Courses, PastQuestions, LiveClasses, Timetable, Progress } from './pages/Learning';
import { Exams, ExamBuilder } from './pages/Exams';
import CourseBuilder from './pages/CourseBuilder';
import { Registrations, Tutors, QuestionBank, ManageTournaments } from './pages/Admin';

export default function App() {
  const [u, setU] = useState<any>(null); const [page, setPage] = useState('home'); const [msg, setMsg] = useState(''); const [unread, setUnread] = useState(0); const [, bump] = useState(0);
  const toast = useCallback((m: string) => { setMsg(m); setTimeout(() => setMsg(''), 6000); }, []);
  const refreshUnread = useCallback(() => { api('/notifications/unread-count').then((d) => setUnread(d.unread)).catch(() => {}); }, []);
  useEffect(() => { api('/auth/me').then((d) => { setU(d.user); setPage('dashboard'); }).catch(() => {}); }, []);
  useEffect(() => { if (!u) return; refreshUnread(); const h = setInterval(refreshUnread, 30000); return () => clearInterval(h); }, [u, refreshUnread]);
  const signout = async () => { await post('/auth/logout').catch(() => {}); setU(null); setPage('home'); };
  const lang = (l: 'en' | 'fr') => { setLang(l); bump((n) => n + 1); if (u) patch('/me/language', { language: l }).catch(() => {}); };

  const nav: [string, string, any][] = u ? [['dashboard', t('dashboard'), LayoutDashboard],
    ...(u.role === 'STUDENT' ? [['practice', t('practice'), Target], ['tournaments', t('tournaments'), Trophy], ['leaderboard', t('leaderboard'), Medal], ['courses', t('learning'), BookOpen], ['exams', t('exams'), ClipboardList], ['past', t('past'), BookMarked], ['classes', t('classes'), Video], ['timetable', t('timetable'), CalendarDays], ['progress', t('progress'), ChartNoAxesCombined]] as any : []),
    ...(u.role === 'TEACHER' ? [['coursebuilder', t('courseBuilder'), BookOpen], ['examsmanage', t('examBuilder'), ClipboardList], ['questionbank', t('questionbank'), ClipboardList], ['tournaments', t('tournaments'), Trophy], ['classes', t('classes'), Video], ['timetable', t('timetable'), CalendarDays]] as any : []),
    ...(u.role === 'ADMIN' ? [['registrations', t('registrations'), Users], ['tutors', t('tutors'), Users], ['manage', t('manageTournaments'), Settings2], ['coursebuilder', t('courseBuilder'), BookOpen], ['examsmanage', t('examBuilder'), ClipboardList], ['questionbank', t('questionbank'), ClipboardList], ['tournaments', t('tournaments'), Trophy], ['leaderboard', t('leaderboard'), Medal]] as any : []),
    ['notifications', t('notifications'), Bell]] : [];

  function view() {
    switch (page) {
      case 'dashboard': return <Dashboard u={u} go={setPage} toast={toast} />;
      case 'practice': return <Practice u={u} />;
      case 'tournaments': return <Tournaments u={u} />;
      case 'leaderboard': return <Leaderboard />;
      case 'courses': return <Courses u={u} toast={toast} />;
      case 'exams': return <Exams />;
      case 'coursebuilder': return <CourseBuilder toast={toast} admin={u.role === 'ADMIN'} />;
      case 'examsmanage': return <ExamBuilder toast={toast} admin={u.role === 'ADMIN'} />;
      case 'past': return <PastQuestions />;
      case 'classes': return <LiveClasses u={u} />;
      case 'timetable': return <Timetable />;
      case 'progress': return <Progress />;
      case 'notifications': return <Notifications refresh={refreshUnread} />;
      case 'registrations': return <Registrations toast={toast} />;
      case 'tutors': return <Tutors toast={toast} />;
      case 'questionbank': return <QuestionBank toast={toast} admin={u.role === 'ADMIN'} />;
      case 'manage': return <ManageTournaments toast={toast} />;
      default: return null;
    }
  }

  return (<div className="min-h-screen">
    <header className="bg-navy text-white"><div className="max-w-7xl mx-auto px-5 h-[72px] flex items-center justify-between">
      <button onClick={() => setPage(u ? 'dashboard' : 'home')} className="flex items-center gap-3"><span className="bg-gold text-navy p-2 rounded-xl"><GraduationCap /></span>
        <span className="text-left"><b className="block tracking-wide display">FUTURE FOCUS</b><small className="tracking-[.3em] text-blue-200">ACADEMY</small></span></button>
      <div className="flex items-center gap-2">
        <div className="flex rounded-lg border border-white/30 overflow-hidden text-xs font-bold" role="group" aria-label="Language">{(['en', 'fr'] as const).map((l) => <button key={l} onClick={() => lang(l)} className={'px-2.5 py-1.5 ' + (getLang() === l ? 'bg-gold text-navy' : '')}>{l.toUpperCase()}</button>)}</div>
        {u ? <>
          <button aria-label={t('notifications')} onClick={() => setPage('notifications')} className="relative p-2"><Bell size={20} />{unread > 0 && <span className="absolute -top-0.5 -right-0.5 bg-gold text-navy text-[10px] font-black rounded-full min-w-[18px] h-[18px] grid place-items-center">{unread > 9 ? '9+' : unread}</span>}</button>
          <button className="btn primary" onClick={signout}><LogOut size={15} className="inline" /> <span className="hidden sm:inline">{t('signout')}</span></button></>
          : <><button className="btn" onClick={() => setPage('login')}>{t('login')}</button><button className="btn primary" onClick={() => setPage('register')}>{t('register')}</button></>}
      </div></div></header>
    {u ? <div className="max-w-7xl mx-auto p-4 md:p-7 grid md:grid-cols-[230px_1fr] gap-5">
      <aside className="panel p-3 h-fit"><nav className="flex md:block overflow-x-auto gap-1">{nav.map(([id, label, I]) => <button key={id} onClick={() => setPage(id)} className={'navbtn whitespace-nowrap ' + (page === id ? 'active' : '')}><I size={17} />{label}</button>)}</nav></aside>
      <main key={getLang() + page}>{view()}</main></div>
    : page === 'login' || page === 'register' ? <Auth mode={page} back={() => setPage('home')} onLogin={(x) => { setU(x); if (x.language) setLang(x.language); setPage('dashboard'); }} />
    : <Home onRegister={() => setPage('register')} />}
    <footer className="bg-[#071a31] text-blue-100 p-7 text-center text-sm">FUTURE FOCUS ACADEMY · Cameroon · © {new Date().getFullYear()}</footer>
    {msg && <div role="status" className="fixed bottom-5 right-5 bg-navy text-white p-4 rounded-xl shadow-xl max-w-sm" onClick={() => setMsg('')}>{msg}</div>}
  </div>);
}

import { BookOpen, Users, Video, ClipboardList, Trophy, Flame, GraduationCap } from 'lucide-react';
import { LEVELS } from '../api';
import { t } from '../i18n';

export default function Home({ onRegister }: { onRegister: () => void }) {
  return (<>
    <section className="bg-navy text-white"><div className="dots max-w-7xl mx-auto px-5 py-16 md:py-24 grid md:grid-cols-2 gap-12 items-center">
      <div>
        <h1 className="text-5xl md:text-7xl font-extrabold leading-[1.02]">{t('hero1')}<br /><span className="text-gold">{t('hero2')}</span></h1>
        <p className="text-blue-100 text-lg leading-8 mt-6 max-w-xl">{t('heroSub')}</p>
        <button className="btn primary mt-8" onClick={onRegister}>{t('startLearning')}</button>
      </div>
      <div className="bg-white text-navy rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center gap-3"><Trophy className="text-gold" size={30} /><div><b className="display text-xl block">Weekend GCE Challenge</b><span className="muted text-sm">Top scorer wins a free course</span></div></div>
        <div className="mt-5 space-y-2">{[['Amina T.', 900], ['Brice N.', 800], ['Sandra K.', 700]].map(([n, s], i) => (
          <div key={n as string} className="flex items-center justify-between bg-blue-50 rounded-xl px-4 py-3"><span><b>{i + 1}.</b> {n}</span><b>{s} pts</b></div>))}
        </div>
        <p className="muted text-xs mt-3">Sample leaderboard</p>
      </div>
    </div></section>
    <section className="max-w-7xl mx-auto px-5 py-14">
      <h2 className="text-3xl font-extrabold">Choose your pathway</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-8">{LEVELS.map(([k, name]) => (
        <div className="panel p-6" key={k}><GraduationCap className="text-blue-800" /><h3 className="font-bold text-xl mt-3">{name}</h3><button className="text-blue-800 font-bold text-sm mt-4" onClick={onRegister}>Choose pathway</button></div>))}
      </div>
    </section>
    <section className="bg-white py-14"><div className="max-w-7xl mx-auto px-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
      {([[Trophy, 'Tournaments with prizes', 'Compete against students at your level. Winners unlock free courses.'], [Flame, 'Streaks, XP and badges', 'Study a little every day and watch your level grow.'], [ClipboardList, 'GCE practice questions', 'Instant marking with a short explanation for every answer.'], [Users, 'A tutor for every student', 'You are matched with a tutor as soon as you are approved.'], [Video, 'Live classes', 'Join your teacher online and ask questions.'], [BookOpen, 'Courses and past papers', 'Lessons, notes and revision in one place.']] as any[]).map(([I, h, d]) => (
        <div key={h}><I className="text-blue-800" /><b className="block mt-3">{h}</b><p className="muted text-sm mt-1">{d}</p></div>))}
    </div></section>
  </>);
}

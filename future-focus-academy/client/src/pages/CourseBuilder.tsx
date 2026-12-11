import { useEffect, useState } from 'react';
import { api, post, patch, LEVELS } from '../api';

export default function CourseBuilder({ toast, admin }: { toast: (m: string) => void; admin: boolean }) {
  const [courses, setC] = useState<any[]>([]); const [sel, setSel] = useState<any>(null); const [items, setItems] = useState<any[]>([]);
  const [f, setF] = useState({ title: '', description: '', level: 'OL' }); const [mod, setMod] = useState(''); const [les, setLes] = useState<Record<string, { title: string; content: string }>>({});
  const loadC = () => api('/courses').then((d) => { setC(d.courses); if (sel) setSel(d.courses.find((c: any) => c.id === sel.id) || null); }).catch(() => {});
  const loadItems = (id: string) => api(`/courses/${id}/content`).then((d) => setItems(d.items)).catch(() => {});
  useEffect(() => { loadC(); }, []);
  const run = async (fn: () => Promise<any>, ok: string, after?: () => void) => { try { await fn(); toast(ok); after?.(); } catch (e: any) { toast(e.message); } };
  const modules = Array.from(new Map(items.map((x) => [x.module_id, x.module_title])).entries());
  async function create(e: React.FormEvent) { e.preventDefault(); await run(() => post('/courses', f), 'Course created. Open it to add modules and lessons.', () => { setF({ ...f, title: '', description: '' }); loadC(); }); }
  if (sel) return (<div className="space-y-5"><div className="panel p-6"><button className="muted text-sm" onClick={() => setSel(null)}>Back to courses</button>
    <div className="flex flex-wrap justify-between gap-3 mt-3"><div><h1 className="text-2xl font-extrabold">{sel.title}</h1><span className="chip">{sel.level}</span> <span className={'chip ' + (sel.published ? 'live' : 'up')}>{sel.published ? 'Published' : 'Draft'}</span>{sel.is_premium && <span className="chip up ml-1">Premium</span>}</div>
      {admin && <div className="flex gap-2"><button className="btn dark" onClick={() => run(() => patch(`/admin/courses/${sel.id}/publish`, { published: !sel.published }), sel.published ? 'Unpublished' : 'Published. Students were notified.', loadC)}>{sel.published ? 'Unpublish' : 'Publish'}</button>
        <button className="btn ghost" onClick={() => run(() => patch(`/admin/courses/${sel.id}/premium`, { isPremium: !sel.is_premium }), 'Updated', loadC)}>{sel.is_premium ? 'Make free' : 'Make premium (prize)'}</button></div>}
      {!admin && !sel.published && <p className="muted text-sm self-center">Ask an admin to publish this course when it is ready.</p>}</div></div>
    <div className="panel p-6"><h2 className="font-bold text-lg">Modules and lessons</h2>
      {modules.map(([mid, mt]) => <div key={mid} className="border-t mt-4 pt-4"><b>{mt}</b>
        {items.filter((x) => x.module_id === mid && x.lesson_id).map((x) => <p key={x.lesson_id} className="text-sm mt-1">• {x.lesson_title}</p>)}
        <div className="grid sm:grid-cols-[1fr_2fr_auto] gap-2 mt-3"><input className="field !mt-0" placeholder="Lesson title" value={les[mid]?.title || ''} onChange={(e) => setLes({ ...les, [mid]: { title: e.target.value, content: les[mid]?.content || '' } })} />
          <input className="field !mt-0" placeholder="Lesson notes" value={les[mid]?.content || ''} onChange={(e) => setLes({ ...les, [mid]: { title: les[mid]?.title || '', content: e.target.value } })} />
          <button className="btn dark" disabled={(les[mid]?.title || '').length < 2} onClick={() => run(() => post(`/modules/${mid}/lessons`, { title: les[mid].title, content: les[mid].content || undefined, position: items.filter((x) => x.module_id === mid && x.lesson_id).length + 1 }), 'Lesson added', () => { setLes({ ...les, [mid]: { title: '', content: '' } }); loadItems(sel.id); })}>Add lesson</button></div></div>)}
      {!modules.length && <p className="muted mt-3">No modules yet.</p>}
      <div className="flex gap-2 mt-5 border-t pt-4"><input className="field !mt-0" placeholder="New module title (for example: Algebra)" value={mod} onChange={(e) => setMod(e.target.value)} />
        <button className="btn primary" disabled={mod.length < 2} onClick={() => run(() => post(`/courses/${sel.id}/modules`, { title: mod, position: modules.length + 1 }), 'Module added', () => { setMod(''); loadItems(sel.id); })}>Add module</button></div></div></div>);
  return (<div className="space-y-5"><form onSubmit={create} className="panel p-6 grid sm:grid-cols-2 gap-3"><h1 className="text-2xl font-extrabold sm:col-span-2">Course builder</h1>
    <label className="text-sm font-semibold">Title<input required minLength={3} className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
    <label className="text-sm font-semibold">Level<select className="field" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>{LEVELS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
    <label className="text-sm font-semibold sm:col-span-2">Description<textarea className="field" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
    <button className="btn dark sm:col-span-2">Create course</button></form>
    <div className="grid md:grid-cols-2 gap-4">{courses.map((c) => <div key={c.id} className="panel p-5"><div className="flex justify-between"><b>{c.title}</b><span className="chip">{c.level}</span></div>
      <p className="muted text-sm mt-1">{c.description}</p><span className={'chip mt-2 ' + (c.published ? 'live' : 'up')}>{c.published ? 'Published' : 'Draft'}</span>
      <button className="btn dark block mt-3" onClick={() => { setSel(c); loadItems(c.id); }}>Edit</button></div>)}</div></div>);
}

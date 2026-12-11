import { useEffect, useState } from 'react';
import { api, post, fmt } from '../api';
import { t } from '../i18n';

export default function Notifications({ refresh }: { refresh: () => void }) {
  const [list, setList] = useState<any[]>([]);
  const load = () => api('/notifications').then((d) => setList(d.notifications)).catch(() => {});
  useEffect(() => { load(); }, []);
  return (<div className="panel p-6 max-w-2xl"><div className="flex justify-between items-center"><h1 className="text-3xl font-extrabold">{t('notifications')}</h1>
    <button className="btn ghost" onClick={async () => { await post('/notifications/read-all'); load(); refresh(); }}>{t('markAllRead')}</button></div>
    {list.length ? list.map((n) => <div key={n.id} className={'border-t mt-3 pt-3 ' + (n.read_at ? 'opacity-60' : '')}><b>{n.title}</b><p className="text-sm mt-1">{n.body}</p><p className="muted text-xs mt-1">{fmt(n.created_at)}</p></div>) : <p className="muted mt-4">{t('noNotifications')}</p>}</div>);
}

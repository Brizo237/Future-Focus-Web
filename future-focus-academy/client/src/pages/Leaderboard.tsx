import { useEffect, useState } from 'react';
import { api } from '../api';
import { Board } from './Tournaments';
import { t } from '../i18n';

export default function Leaderboard() {
  const [scope, setScope] = useState('week'); const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api('/leaderboard?scope=' + scope).then((d) => setRows(d.leaderboard)).catch(() => {}); }, [scope]);
  return (<div className="panel p-6 max-w-2xl"><h1 className="text-3xl font-extrabold">{t('leaderboard')}</h1>
    <div className="flex gap-2 mt-4">{[['week', 'This week'], ['all', 'All time']].map(([k, l]) => <button key={k} className={'btn ' + (scope === k ? 'dark' : 'ghost')} onClick={() => setScope(k)}>{l}</button>)}</div>
    <Board rows={rows} /></div>);
}

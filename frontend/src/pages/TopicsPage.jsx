import React, { useEffect, useState, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import AppLayout from '../components/layout/AppLayout';
import { NoDataset } from '../components/dashboard/Widgets';
import { useDataset } from '../contexts/DatasetContext';
import api from '../utils/api';

const PAL = ['#6C63FF','#8B85FF','#22C55E','#3B82F6','#F59E0B','#EF4444','#A78BFA','#06B6D4'];

export default function TopicsPage() {
  const { activeDataset } = useDataset();
  const [data, setData]   = useState(null);
  const [sel, setSel]     = useState(null);
  const id = activeDataset?.dataset_id;

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const r = await api.get(`/api/topics/${id}`);
      setData(r.data);
      if (r.data.topics?.length > 0) setSel(r.data.topics[0]);
    } catch(_) {}
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (!activeDataset) return <AppLayout title="Topic Analysis"><NoDataset /></AppLayout>;

  const topics = data?.topics || [];
  const pain   = data?.pain_points || [];

  return (
    <AppLayout title="Topic Analysis" subtitle="TF-IDF vectorization + KMeans clustering">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
        {/* Frequency bar */}
        <div className="card col-span-2">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Topic Frequency</h3>
          {topics.length > 0 ? (
            <ResponsiveContainer width="100%" height={Math.max(220, topics.length * 38)}>
              <BarChart data={topics} layout="vertical" margin={{left:10}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0EDFF"/>
                <XAxis type="number" tick={{fontSize:11}}/>
                <YAxis type="category" dataKey="label" tick={{fontSize:11}} width={140}/>
                <Tooltip formatter={v=>[v,'Reviews']}/>
                <Bar dataKey="count" radius={[0,6,6,0]}>
                  {topics.map((_,i)=><Cell key={i} fill={PAL[i%PAL.length]}/>)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <Empty/>}
        </div>

        {/* Pain points */}
        <div className="card">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Top Pain Points</h3>
          {pain.length > 0 ? (
            <div className="space-y-3">
              {pain.map((pp,i)=>(
                <div key={i} className="p-3 bg-bad-bg rounded-xl border border-bad/10">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="text-sm font-semibold text-bad leading-tight">{pp.label}</p>
                    <span className="text-[10px] font-bold text-bad shrink-0">{pp.pct}%</span>
                  </div>
                  <p className="text-xs text-bad/70 mb-2">{pp.count.toLocaleString()} reviews</p>
                  <div className="flex flex-wrap gap-1">
                    {pp.keywords.slice(0,4).map(kw=>(
                      <span key={kw} className="text-[10px] bg-white border border-bad/20 text-bad/80 px-2 py-0.5 rounded-full">{kw}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : <Empty/>}
        </div>
      </div>

      {/* Topic cards */}
      {topics.length > 0 && (
        <div className="card mb-5">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">{topics.length} Topic Clusters Detected</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {topics.map((t,i)=>(
              <div key={t.id} onClick={()=>setSel(sel?.id===t.id?null:t)}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${sel?.id===t.id?'border-primary bg-primary/5':'border-border hover:border-primary/30 hover:bg-surface-alt'}`}>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <p className="text-sm font-semibold text-tx-primary leading-snug">{t.label}</p>
                  <span className={t.sentiment==='Positive'?'badge-ok':t.sentiment==='Negative'?'badge-bad':'badge-neu'}>{t.sentiment}</span>
                </div>
                <p className="text-xs text-tx-muted mb-2">{t.count.toLocaleString()} reviews · {t.pct}%</p>
                <div className="flex flex-wrap gap-1 mb-2">
                  {t.keywords.slice(0,5).map(kw=>(
                    <span key={kw} className="text-[10px] bg-surface-alt border border-border text-tx-secondary px-2 py-0.5 rounded-full">{kw}</span>
                  ))}
                </div>
                {/* Sentiment mini-bar */}
                <div className="flex h-1.5 rounded-full overflow-hidden gap-px">
                  {[['positive','#22C55E'],['negative','#EF4444'],['neutral','#94A3B8']].map(([k,c])=>{
                    const tot = (t.sent_dist?.positive||0)+(t.sent_dist?.negative||0)+(t.sent_dist?.neutral||0)||1;
                    return <div key={k} style={{width:`${((t.sent_dist?.[k]||0)/tot*100).toFixed(0)}%`,background:c}} className="rounded-full"/>;
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Selected topic detail */}
      {sel && (
        <div className="card">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Topic Detail — {sel.label}</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-xs text-tx-muted uppercase tracking-wider mb-3">Key Signals</p>
              <div className="flex flex-wrap gap-2">
                {sel.keywords.map((kw,i)=>(
                  <span key={kw} className="text-xs font-medium px-3 py-1 rounded-lg border border-border text-tx-secondary" style={{opacity:1-i*0.07}}>{kw}</span>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs text-tx-muted uppercase tracking-wider mb-3">Sentiment Breakdown</p>
              <div className="space-y-2">
                {[['Positive',sel.sent_dist?.positive||0,'#22C55E'],['Negative',sel.sent_dist?.negative||0,'#EF4444'],['Neutral',sel.sent_dist?.neutral||0,'#94A3B8']].map(([l,v,c])=>{
                  const tot=(sel.sent_dist?.positive||0)+(sel.sent_dist?.negative||0)+(sel.sent_dist?.neutral||0)||1;
                  return (
                    <div key={l}>
                      <div className="flex justify-between text-xs mb-0.5">
                        <span className="text-tx-secondary">{l}</span>
                        <span className="font-semibold text-tx-primary">{v.toLocaleString()}</span>
                      </div>
                      <div className="h-1.5 bg-surface-alt rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{width:`${(v/tot*100).toFixed(0)}%`,background:c}}/>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div>
              <p className="text-xs text-tx-muted uppercase tracking-wider mb-3">Statistics</p>
              <div className="space-y-2 text-sm">
                {[['Reviews',sel.count.toLocaleString()],['% of Dataset',`${sel.pct}%`],['Dominant Sentiment',sel.sentiment],['Cluster ID',`#${sel.id}`]].map(([l,v])=>(
                  <div key={l} className="flex justify-between border-b border-border/50 pb-1.5">
                    <span className="text-tx-muted">{l}</span>
                    <span className="font-semibold text-tx-primary">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

function Empty() { return <div className="h-40 flex items-center justify-center text-sm text-tx-muted">No data yet.</div>; }

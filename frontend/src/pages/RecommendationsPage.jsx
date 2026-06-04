import React, { useEffect, useState, useCallback } from 'react';
import AppLayout from '../components/layout/AppLayout';
import { NoDataset } from '../components/dashboard/Widgets';
import { useDataset } from '../contexts/DatasetContext';
import api from '../utils/api';

const CFG = {
  High:   { badge:'badge-bad',  bar:'bg-bad',  border:'border-bad/20',  bg:'bg-bad-bg'  },
  Medium: { badge:'badge-warn', bar:'bg-warn', border:'border-warn/20', bg:'bg-warn-bg' },
  Low:    { badge:'badge-ok',   bar:'bg-ok',   border:'border-ok/20',   bg:'bg-ok-bg'   },
};

export default function RecommendationsPage() {
  const { activeDataset } = useDataset();
  const [recs, setRecs]       = useState([]);
  const [pFilter, setPFilter] = useState('All');
  const [cFilter, setCFilter] = useState('All');
  const id = activeDataset?.dataset_id;

  const load = useCallback(async () => {
    if (!id) return;
    try { const r = await api.get(`/api/recommendations/${id}`); setRecs(r.data.recommendations||[]); } catch(_) {}
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (!activeDataset) return <AppLayout title="AI Insights"><NoDataset /></AppLayout>;

  const cats     = ['All', ...Array.from(new Set(recs.map(r=>r.category)))];
  const filtered = recs.filter(r=>(pFilter==='All'||r.priority===pFilter)&&(cFilter==='All'||r.category===cFilter));
  const count    = p => recs.filter(r=>r.priority===p).length;

  return (
    <AppLayout title="AI Insights" subtitle="Automated recommendations from NLP analytics and ML predictions">
      <div className="grid grid-cols-3 gap-4 mb-5">
        {['High','Medium','Low'].map(p=>{
          const c = CFG[p];
          return (
            <div key={p} className={`card border ${c.border} ${c.bg}`}>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-tx-secondary uppercase tracking-wider">{p} Priority</p>
                <span className={c.badge}>{p}</span>
              </div>
              <p className="font-display font-extrabold text-3xl text-tx-primary">{count(p)}</p>
              <p className="text-xs text-tx-muted mt-1">recommendations</p>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 mb-5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-tx-muted font-medium">Priority:</span>
          {['All','High','Medium','Low'].map(p=>(
            <button key={p} onClick={()=>setPFilter(p)}
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors ${pFilter===p?'bg-primary text-white':'bg-surface-alt text-tx-secondary hover:bg-border'}`}>
              {p}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-tx-muted font-medium">Category:</span>
          {cats.map(c=>(
            <button key={c} onClick={()=>setCFilter(c)}
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors ${cFilter===c?'bg-primary text-white':'bg-surface-alt text-tx-secondary hover:bg-border'}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="space-y-4">
          {filtered.map(rec=>{
            const c = CFG[rec.priority] || CFG.Low;
            return (
              <div key={rec.id} className={`card border ${c.border}`}>
                <div className="flex items-start gap-4">
                  <div className={`w-1 min-h-20 rounded-full shrink-0 ${c.bar}`}/>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-semibold text-tx-muted uppercase tracking-wider">{rec.category}</span>
                          <span className="text-tx-muted/40">·</span>
                          <span className={c.badge}>{rec.priority} Priority</span>
                        </div>
                        <h3 className="font-display font-bold text-base text-tx-primary">{rec.title}</h3>
                      </div>
                      <span className="text-xs font-mono text-tx-muted bg-surface-alt px-2 py-1 rounded-lg shrink-0">#{rec.id}</span>
                    </div>
                    <p className="text-sm text-tx-secondary mb-3 leading-relaxed">{rec.detail}</p>
                    <div className="bg-surface-alt border border-border rounded-xl px-4 py-3">
                      <p className="text-xs font-semibold text-tx-muted uppercase tracking-wider mb-1">Recommended Action</p>
                      <p className="text-sm text-tx-primary">{rec.action}</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card text-center py-12">
          <p className="font-semibold text-tx-primary mb-1">{recs.length===0?'No recommendations generated yet':'No recommendations match the selected filters'}</p>
          <p className="text-sm text-tx-muted">{recs.length===0?'Ensure the dataset pipeline has completed.':''}</p>
        </div>
      )}
    </AppLayout>
  );
}

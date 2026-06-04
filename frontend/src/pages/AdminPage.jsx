import React, { useEffect, useState, useCallback } from 'react';
import AppLayout from '../components/layout/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { useDataset } from '../contexts/DatasetContext';
import api from '../utils/api';
import toast from 'react-hot-toast';

export default function AdminPage() {
  const { user }                         = useAuth();
  const { activeDataset, selectDataset } = useDataset();
  const [datasets, setDatasets]          = useState([]);
  const [me, setMe]                      = useState(null);

  const load = useCallback(async () => {
    try { const r = await api.get('/api/upload/datasets'); setDatasets(r.data); } catch(_) {}
    try { const r = await api.get('/api/auth/me');         setMe(r.data);       } catch(_) {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const del = async id => {
    if (!window.confirm('Delete this dataset and all results?')) return;
    try {
      await api.delete(`/api/upload/datasets/${id}`);
      toast.success('Deleted.');
      if (activeDataset?.dataset_id === id) selectDataset(null);
      load();
    } catch(_) { toast.error('Delete failed.'); }
  };

  const activate = ds => {
    selectDataset({ dataset_id: ds.dataset_id, filename: ds.filename, rows: ds.rows, status: ds.status });
    toast.success('Dataset activated.');
  };

  const stats = {
    total:      datasets.length,
    ready:      datasets.filter(d => d.status === 'ready').length,
    processing: datasets.filter(d => ['processing','queued'].includes(d.status)).length,
    rows:       datasets.reduce((s, d) => s + (d.rows || 0), 0),
  };

  return (
    <AppLayout title="Admin Panel" subtitle="System overview, dataset management, session information">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        {[['Total Datasets', stats.total], ['Ready', stats.ready],
          ['Processing', stats.processing], ['Total Rows', stats.rows.toLocaleString()]].map(([l,v])=>(
          <div key={l} className="card">
            <p className="text-xs text-tx-muted uppercase tracking-wider mb-1">{l}</p>
            <p className="font-display font-extrabold text-2xl text-tx-primary">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
        <div className="card">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Session User</h3>
          {me && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 pb-3 border-b border-border">
                <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white font-bold">
                  {me.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <div>
                  <p className="font-semibold text-tx-primary text-sm">{me.name}</p>
                  <p className="text-xs text-tx-muted capitalize">{me.role}</p>
                </div>
              </div>
              {[
                ['Email', me.email],
                ['Role',  me.role],
                ['ID',    String(me.id || '').slice(0, 16) || '—'],
              ].map(([l,v])=>(
                <div key={l} className="flex justify-between text-sm">
                  <span className="text-tx-muted">{l}</span>
                  <span className="font-medium text-tx-primary">{v}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card col-span-2">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Active Dataset</h3>
          {activeDataset ? (
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Dataset ID', String(activeDataset.dataset_id || '').slice(0, 20) + '…'],
                ['Filename',   activeDataset.filename],
                ['Rows',       (activeDataset.rows || 0).toLocaleString()],
                ['Status',     activeDataset.status],
              ].map(([l,v])=>(
                <div key={l} className="bg-surface-alt rounded-xl p-3">
                  <p className="text-xs text-tx-muted mb-1">{l}</p>
                  <p className="font-semibold text-tx-primary text-sm truncate">{v}</p>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-tx-muted">No dataset selected.</p>}
        </div>
      </div>

      <div className="card mb-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-bold text-sm text-tx-primary">All Datasets</h3>
          <button onClick={load} className="btn-ghost text-xs">Refresh</button>
        </div>
        {datasets.length === 0 ? (
          <p className="text-sm text-tx-muted text-center py-8">No datasets in the system.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border">
                {['Filename','Rows','Status','Progress','Uploaded By','Created','Actions'].map(h=>(
                  <th key={h} className="text-left text-xs font-semibold text-tx-muted uppercase tracking-wider pb-3 pr-4">{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {datasets.map(ds=>(
                  <tr key={ds.dataset_id} className={`border-b border-border/40 hover:bg-surface-muted ${activeDataset?.dataset_id===ds.dataset_id?'bg-primary/5':''}`}>
                    <td className="py-3 pr-4 font-medium text-tx-primary max-w-40 truncate">{ds.filename||'—'}</td>
                    <td className="py-3 pr-4 text-tx-secondary">{(ds.rows||0).toLocaleString()}</td>
                    <td className="py-3 pr-4">
                      {ds.status==='ready'      && <span className="badge-ok">Ready</span>}
                      {ds.status==='error'      && <span className="badge-bad">Error</span>}
                      {ds.status==='processing' && <span className="badge-warn">Processing</span>}
                      {ds.status==='queued'     && <span className="badge-neu">Queued</span>}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-surface-alt rounded-full overflow-hidden">
                          <div className="h-full bg-primary rounded-full" style={{width:`${ds.progress||0}%`}}/>
                        </div>
                        <span className="text-xs text-tx-muted">{ds.progress||0}%</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-tx-muted">{ds.uploaded_by||'—'}</td>
                    <td className="py-3 pr-4 text-xs text-tx-muted">{ds.created_at?new Date(ds.created_at).toLocaleDateString():'—'}</td>
                    <td className="py-3 pr-4">
                      <div className="flex gap-3">
                        {ds.status==='ready' && (
                          <button onClick={()=>activate(ds)} className="text-xs font-semibold text-primary hover:underline">
                            {activeDataset?.dataset_id===ds.dataset_id?'Active':'Activate'}
                          </button>
                        )}
                        <button onClick={()=>del(ds.dataset_id)} className="text-xs text-bad hover:underline">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3 className="font-display font-bold text-sm text-tx-primary mb-4">System Information</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            ['Platform','CXIP v2.0'],['Backend','FastAPI + Python'],
            ['Database','SQLite (built-in)'],['Sentiment','VADER + HuggingFace'],
            ['Topic Model','MiniBatchKMeans'],['Churn Model','GradientBoosting'],
            ['Auth','JWT (HS256)'],['Frontend','React + Tailwind + Recharts'],
          ].map(([l,v])=>(
            <div key={l} className="bg-surface-alt rounded-xl p-3">
              <p className="text-xs text-tx-muted mb-0.5">{l}</p>
              <p className="font-semibold text-tx-primary text-xs">{v}</p>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}

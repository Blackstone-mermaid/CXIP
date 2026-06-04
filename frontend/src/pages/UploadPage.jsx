import React, { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import AppLayout from '../components/layout/AppLayout';
import { useDataset } from '../contexts/DatasetContext';
import api from '../utils/api';
import toast from 'react-hot-toast';

const REQUIRED_COLS = [
  { name: 'Review Text',     type: 'Text',    example: 'Absolutely wonderful — silky and comfortable',  required: true  },
  { name: 'Rating',          type: 'Number',  example: '4',                                              required: true  },
  { name: 'Department Name', type: 'Text',    example: 'Tops',                                           required: false },
  { name: 'Division Name',   type: 'Text',    example: 'General',                                        required: false },
  { name: 'Class Name',      type: 'Text',    example: 'Blouses',                                        required: false },
  { name: 'Age',             type: 'Number',  example: '34',                                             required: false },
  { name: 'Title',           type: 'Text',    example: 'Great fit',                                      required: false },
];

export default function UploadPage() {
  const { activeDataset, selectDataset } = useDataset();
  const [uploading, setUploading] = useState(false);
  const [datasets,  setDatasets]  = useState([]);
  const [preview,   setPreview]   = useState(null);
  const [prevId,    setPrevId]    = useState(null);
  const [showGuide, setShowGuide] = useState(false);

  const load = useCallback(async () => {
    try { const r = await api.get('/api/upload/datasets'); setDatasets(r.data); } catch(_) {}
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const busy = datasets.some(d => !['ready','error'].includes(d.status));
    if (!busy) return;
    const t = setTimeout(load, 4000);
    return () => clearTimeout(t);
  }, [datasets, load]);

  const onDrop = useCallback(async (files) => {
    if (!files.length) return;
    const file = files[0];
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await api.post('/api/upload/csv', fd);
      toast.success('Uploaded. ML pipeline started.');
      selectDataset({ dataset_id: r.data.dataset_id, filename: r.data.filename,
                      rows: r.data.rows, status: 'queued', progress: 0 });
      load();
    } catch(e) {
      toast.error(e.response?.data?.detail || 'Upload failed.');
    }
    setUploading(false);
  }, [load, selectDataset]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { 'text/csv': ['.csv'] }, multiple: false,
  });

  const loadPreview = async (id) => {
    if (prevId === id) { setPreview(null); setPrevId(null); return; }
    try {
      const r = await api.get(`/api/upload/datasets/${id}/preview`);
      setPreview(r.data); setPrevId(id);
    } catch(_) { toast.error('Preview unavailable.'); }
  };

  const del = async (id) => {
    if (!window.confirm('Delete this dataset and all results?')) return;
    try {
      await api.delete(`/api/upload/datasets/${id}`);
      toast.success('Deleted.');
      if (activeDataset?.dataset_id === id) selectDataset(null);
      if (prevId === id) { setPreview(null); setPrevId(null); }
      load();
    } catch(_) { toast.error('Delete failed.'); }
  };

  return (
    <AppLayout title="Upload Center" subtitle="Upload customer review CSV datasets">

      {/* CSV Format Guide */}
      <div className="card mb-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-sm text-tx-primary">Expected CSV Format</h3>
            <p className="text-xs text-tx-muted mt-0.5">Your CSV must have at minimum a text review column and a numeric rating column (1–5).</p>
          </div>
          <button onClick={() => setShowGuide(g => !g)} className="btn-ghost text-xs">
            {showGuide ? 'Hide' : 'Show'} Format Guide
          </button>
        </div>

        {showGuide && (
          <div className="mt-4">
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-xs">
                <thead className="bg-surface-alt">
                  <tr>
                    {['Column Name','Type','Example Value','Required'].map(h=>(
                      <th key={h} className="text-left px-4 py-2.5 font-semibold text-tx-secondary uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {REQUIRED_COLS.map((col, i) => (
                    <tr key={col.name} className={`border-t border-border/50 ${i%2===0?'bg-white':'bg-surface-muted'}`}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-primary">{col.name}</td>
                      <td className="px-4 py-2.5 text-tx-secondary">{col.type}</td>
                      <td className="px-4 py-2.5 text-tx-muted italic">"{col.example}"</td>
                      <td className="px-4 py-2.5">
                        {col.required
                          ? <span className="badge-bad">Required</span>
                          : <span className="badge-neu">Optional</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-ok-bg border border-ok/20 rounded-xl p-3">
                <p className="text-xs font-semibold text-ok mb-1">Supported formats</p>
                <p className="text-xs text-tx-secondary">Standard CSV with comma separator. Column names are auto-detected — exact naming not required.</p>
              </div>
              <div className="bg-warn-bg border border-warn/20 rounded-xl p-3">
                <p className="text-xs font-semibold text-warn mb-1">Size limit</p>
                <p className="text-xs text-tx-secondary">Up to 50,000 rows. Datasets larger than 10,000 rows are automatically sampled for performance.</p>
              </div>
              <div className="bg-surface-alt border border-border rounded-xl p-3">
                <p className="text-xs font-semibold text-tx-secondary mb-1">Column detection</p>
                <p className="text-xs text-tx-secondary">The system auto-detects text, rating, date, department, and category columns from any naming convention.</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dropzone */}
      <div className="card mb-5">
        <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Upload CSV File</h3>
        <div {...getRootProps()}
          className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${
            isDragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40 hover:bg-surface-alt'
          }`}>
          <input {...getInputProps()} />
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 bg-surface-alt rounded-xl flex items-center justify-center">
              <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/>
              </svg>
            </div>
            {uploading
              ? <p className="text-sm font-semibold text-primary">Uploading and starting pipeline...</p>
              : isDragActive
                ? <p className="text-sm font-semibold text-primary">Release to upload</p>
                : <>
                    <p className="text-sm font-semibold text-tx-primary">Drag and drop a CSV file here, or click to select</p>
                    <p className="text-xs text-tx-muted">CSV only · Min: review text + rating columns · Max: 50,000 rows</p>
                  </>
            }
          </div>
        </div>
      </div>

      {/* Datasets table */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-bold text-sm text-tx-primary">Uploaded Datasets</h3>
          <span className="text-xs text-tx-muted">{datasets.length} total</span>
        </div>

        {datasets.length === 0 ? (
          <p className="text-sm text-tx-muted text-center py-10">No datasets uploaded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {['Filename','Rows','Status','Progress','Uploaded','Actions'].map(h=>(
                    <th key={h} className="text-left text-xs font-semibold text-tx-muted uppercase tracking-wider pb-3 pr-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {datasets.map(ds=>(
                  <React.Fragment key={ds.dataset_id}>
                    <tr className={`border-b border-border/40 hover:bg-surface-muted ${activeDataset?.dataset_id===ds.dataset_id?'bg-primary/5':''}`}>
                      <td className="py-3 pr-4 font-medium text-tx-primary max-w-48 truncate">{ds.filename||'—'}</td>
                      <td className="py-3 pr-4 text-tx-secondary">{(ds.rows||0).toLocaleString()}</td>
                      <td className="py-3 pr-4">
                        {ds.status==='ready'      && <span className="badge-ok">Ready</span>}
                        {ds.status==='error'      && <span className="badge-bad">Error</span>}
                        {ds.status==='processing' && <span className="badge-warn">Processing</span>}
                        {ds.status==='queued'     && <span className="badge-neu">Queued</span>}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-1.5 bg-surface-alt rounded-full overflow-hidden">
                            <div className="h-full bg-primary rounded-full transition-all" style={{width:`${ds.progress||0}%`}}/>
                          </div>
                          <span className="text-xs text-tx-muted">{ds.progress||0}%</span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-xs text-tx-muted">
                        {ds.created_at ? new Date(ds.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex gap-3 items-center">
                          {ds.status==='ready' && (
                            <button onClick={()=>{ selectDataset({ dataset_id:ds.dataset_id, filename:ds.filename, rows:ds.rows, status:ds.status }); toast.success('Dataset selected.'); }}
                              className="text-xs font-semibold text-primary hover:underline">
                              {activeDataset?.dataset_id===ds.dataset_id ? 'Active' : 'Select'}
                            </button>
                          )}
                          <button onClick={()=>loadPreview(ds.dataset_id)} className="text-xs text-tx-secondary hover:text-primary">Preview</button>
                          <button onClick={()=>del(ds.dataset_id)} className="text-xs text-bad hover:underline">Delete</button>
                        </div>
                      </td>
                    </tr>

                    {prevId===ds.dataset_id && preview && (
                      <tr><td colSpan={6} className="pb-4 pt-1">
                        <div className="overflow-x-auto max-h-52 border border-border rounded-xl">
                          <table className="text-xs w-full">
                            <thead className="bg-surface-alt sticky top-0">
                              <tr>{preview.columns.map(c=><th key={c} className="text-left px-3 py-2 font-semibold text-tx-secondary truncate max-w-32">{c}</th>)}</tr>
                            </thead>
                            <tbody>
                              {preview.rows.slice(0,15).map((row,i)=>(
                                <tr key={i} className="border-t border-border/30">
                                  {preview.columns.map(c=>(
                                    <td key={c} className="px-3 py-1.5 text-tx-secondary truncate max-w-40">
                                      {String(row[c]??'').slice(0,60)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </td></tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

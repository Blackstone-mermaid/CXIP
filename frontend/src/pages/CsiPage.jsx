import React, { useEffect, useState, useCallback } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';
import AppLayout from '../components/layout/AppLayout';
import { KpiCard, NoDataset } from '../components/dashboard/Widgets';
import { useDataset } from '../contexts/DatasetContext';
import api from '../utils/api';

function Gauge({ value }) {
  const pct   = Math.min((value||0) / 100, 1);
  const angle = pct * 180 - 90;
  const color = value >= 70 ? '#22C55E' : value >= 50 ? '#F59E0B' : '#EF4444';
  const r = 68, cx = 100, cy = 88;
  const toXY = deg => ({ x: cx + r * Math.cos(deg * Math.PI / 180), y: cy + r * Math.sin(deg * Math.PI / 180) });
  const s = toXY(180), e = toXY(0), n = toXY(angle);
  return (
    <svg viewBox="0 0 200 105" className="w-44">
      <path d={`M${s.x} ${s.y} A${r} ${r} 0 0 1 ${e.x} ${e.y}`} fill="none" stroke="#E8E6FF" strokeWidth="14" strokeLinecap="round"/>
      {value > 0 && <path d={`M${s.x} ${s.y} A${r} ${r} 0 0 1 ${n.x} ${n.y}`} fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"/>}
      <line x1={cx} y1={cy} x2={n.x} y2={n.y} stroke="#1A1A2E" strokeWidth="2.5" strokeLinecap="round"/>
      <circle cx={cx} cy={cy} r="5" fill="#1A1A2E"/>
      <text x={cx} y={cy+20} textAnchor="middle" fontSize="20" fontWeight="800" fill={color}>{value??'--'}</text>
      <text x={cx} y={cy+34} textAnchor="middle" fontSize="9" fill="#9E9EBD">out of 100</text>
    </svg>
  );
}

export default function CsiPage() {
  const { activeDataset } = useDataset();
  const [data, setData]   = useState(null);
  const id = activeDataset?.dataset_id;

  const load = useCallback(async () => {
    if (!id) return;
    try { const r = await api.get(`/api/csi/${id}`); setData(r.data); } catch(_) {}
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (!activeDataset) return <AppLayout title="CSI Tracker"><NoDataset /></AppLayout>;

  const dept    = data?.dept_csi    || [];
  const cat     = data?.cat_csi     || [];
  const monthly = data?.monthly_csi || [];

  return (
    <AppLayout title="CSI Tracker" subtitle="Customer Satisfaction Index — composite scoring engine">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 mb-5">
        <div className="card flex flex-col items-center justify-center">
          <p className="text-xs font-semibold text-tx-muted uppercase tracking-wider mb-3">Overall CSI</p>
          <Gauge value={data?.overall_csi}/>
          <p className="text-xs text-tx-muted mt-1">{data?.overall_csi>=70?'Satisfactory':data?.overall_csi>=50?'Needs Improvement':data?.overall_csi!=null?'Critical':''}</p>
        </div>
        <div className="col-span-3 grid grid-cols-3 gap-4">
          <KpiCard label="Avg Rating"    value={data?.avg_rating?`${data.avg_rating}/5`:'--'} sub="Weighted average"/>
          <KpiCard label="Avg Sentiment" value={data?.avg_sentiment!=null?data.avg_sentiment.toFixed(3):'--'} sub="VADER score (0–1)"/>
          <KpiCard label="Positivity"    value={data?.positivity_pct!=null?`${data.positivity_pct}%`:'--'} sub="Positive review share" trendType="up"/>
          <div className="col-span-3 bg-surface-alt rounded-xl p-4 border border-border">
            <p className="text-xs text-tx-muted mb-1.5">CSI Formula</p>
            <p className="font-mono text-xs text-tx-secondary">CSI = 0.5 × NormRating + 0.3 × SentimentScore + 0.2 × PositivityIndex → [0–100]</p>
          </div>
        </div>
      </div>

      {monthly.length > 1 && (
        <div className="card mb-5">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Monthly CSI Trend</h3>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={monthly.slice(-12)}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F0EDFF"/>
              <XAxis dataKey="month" tick={{fontSize:11}}/>
              <YAxis domain={[0,100]} tick={{fontSize:11}}/>
              <Tooltip formatter={v=>[`${v}/100`,'CSI']}/>
              <ReferenceLine y={70} stroke="#22C55E" strokeDasharray="4 4" label={{value:'Target 70',fontSize:10,fill:'#22C55E'}}/>
              <Line type="monotone" dataKey="csi" stroke="#6C63FF" strokeWidth={2.5} dot={{r:4,fill:'#6C63FF'}} activeDot={{r:6}}/>
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {dept.length > 0 && (
          <div className="card">
            <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Department CSI</h3>
            <ResponsiveContainer width="100%" height={Math.max(200, dept.length*42)}>
              <BarChart data={dept} layout="vertical" margin={{left:8}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0EDFF"/>
                <XAxis type="number" domain={[0,100]} tick={{fontSize:11}}/>
                <YAxis type="category" dataKey="name" tick={{fontSize:11}} width={90}/>
                <Tooltip formatter={v=>[`${v}/100`,'CSI']}/>
                <ReferenceLine x={70} stroke="#22C55E" strokeDasharray="4 4"/>
                <Bar dataKey="csi" radius={[0,6,6,0]}>
                  {dept.map((d,i)=><Cell key={i} fill={d.csi>=70?'#22C55E':d.csi>=50?'#F59E0B':'#EF4444'}/>)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {cat.length > 0 && (
          <div className="card">
            <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Category CSI Rankings</h3>
            <div className="overflow-y-auto max-h-80">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-border">
                  {['Rank','Category','CSI','Avg Rating','Reviews'].map(h=>(
                    <th key={h} className="text-left text-xs font-semibold text-tx-muted uppercase tracking-wider pb-3 pr-4">{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {cat.map((c,i)=>(
                    <tr key={c.name} className="border-b border-border/40 hover:bg-surface-muted">
                      <td className="py-2.5 pr-4 text-tx-muted text-xs">#{i+1}</td>
                      <td className="py-2.5 pr-4 font-medium text-tx-primary">{c.name}</td>
                      <td className="py-2.5 pr-4 font-bold text-sm" style={{color:c.csi>=70?'#22C55E':c.csi>=50?'#F59E0B':'#EF4444'}}>{c.csi}</td>
                      <td className="py-2.5 pr-4 text-tx-secondary">{c.avg_rating}</td>
                      <td className="py-2.5 pr-4 text-tx-muted">{c.review_count?.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import AppLayout from '../components/layout/AppLayout';
import { KpiCard, NoDataset } from '../components/dashboard/Widgets';
import { useDataset } from '../contexts/DatasetContext';
import api from '../utils/api';

const PC = ['#22C55E','#EF4444','#94A3B8'];

export default function DashboardPage() {
  const { activeDataset } = useDataset();
  const nav = useNavigate();
  const [ov, setOv]   = useState(null);
  const [sent, setSent] = useState(null);
  const [csi, setCsi]   = useState(null);

  const id = activeDataset?.dataset_id;

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [a,b,c] = await Promise.all([
        api.get(`/api/analytics/${id}/overview`),
        api.get(`/api/sentiment/${id}`),
        api.get(`/api/csi/${id}`),
      ]);
      setOv(a.data); setSent(b.data); setCsi(c.data);
    } catch(_) {}
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!id || ov?.status==='ready' || ov?.status==='error') return;
    const t = setTimeout(load, 4000); return () => clearTimeout(t);
  }, [id, ov, load]);

  if (!activeDataset) return <AppLayout title="Dashboard"><NoDataset /></AppLayout>;

  const vader = sent?.aggregate?.vader || {};
  const pie   = [
    { name:'Positive', value: vader.positive||0 },
    { name:'Negative', value: vader.negative||0 },
    { name:'Neutral',  value: vader.neutral ||0 },
  ];

  return (
    <AppLayout title="Dashboard" subtitle={`Data summary · ${activeDataset.filename||'Dataset'}`}>
      {ov?.status && ov.status !== 'ready' && ov.status !== 'error' && (
        <div className="mb-5 bg-warn-bg border border-warn/20 rounded-xl px-5 py-3 flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-warn animate-pulse"/>
          <p className="text-sm font-semibold text-warn">Pipeline running — {ov.progress||0}% complete. Dashboard will update automatically.</p>
        </div>
      )}
      {ov?.status === 'error' && (
        <div className="mb-5 bg-bad-bg border border-bad/20 rounded-xl px-5 py-3">
          <p className="text-sm font-semibold text-bad">Pipeline error. Please re-upload the dataset.</p>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-5">
        <KpiCard label="Total Reviews"    value={(ov?.total_reviews||0).toLocaleString()} sub="Processed" />
        <KpiCard label="Avg Rating"       value={ov?.avg_rating?`${ov.avg_rating}/5`:'--'} sub="Out of 5" />
        <KpiCard label="Overall CSI"      value={ov?.overall_csi||'--'} sub="Out of 100" trend={ov?.overall_csi?`${ov.overall_csi}`:undefined} trendType={ov?.overall_csi>=70?'up':'down'} />
        <KpiCard label="Positive"         value={vader.positive_pct?`${vader.positive_pct}%`:'--'} sub={`${vader.positive||0} reviews`} trend={vader.positive_pct?`${vader.positive_pct}%`:undefined} trendType="up" />
        <KpiCard label="Negative"         value={vader.negative_pct?`${vader.negative_pct}%`:'--'} sub={`${vader.negative||0} reviews`} trend={vader.negative_pct?`${vader.negative_pct}%`:undefined} trendType="down" />
        <KpiCard label="At-Risk Customers" value={(ov?.high_risk_customers||0).toLocaleString()} sub="High churn risk" trendType={ov?.high_risk_customers>0?'down':'up'} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
        <div className="card">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Sentiment Distribution</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={pie} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3} dataKey="value">
                {pie.map((_,i)=><Cell key={i} fill={PC[i]}/>)}
              </Pie>
              <Tooltip formatter={v=>[v.toLocaleString(),'Reviews']}/>
            </PieChart>
          </ResponsiveContainer>
          <div className="flex gap-4 justify-center mt-2">
            {pie.map((d,i)=>(
              <div key={d.name} className="flex items-center gap-1.5 text-xs text-tx-secondary">
                <div className="w-2 h-2 rounded-full" style={{background:PC[i]}}/>
                {d.name}
              </div>
            ))}
          </div>
        </div>

        <div className="card col-span-2">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Department CSI</h3>
          {csi?.dept_csi?.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={csi.dept_csi.slice(0,7)} layout="vertical" margin={{left:10}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0EDFF"/>
                <XAxis type="number" domain={[0,100]} tick={{fontSize:11}}/>
                <YAxis type="category" dataKey="name" tick={{fontSize:11}} width={80}/>
                <Tooltip formatter={v=>[`${v}/100`,'CSI']}/>
                <Bar dataKey="csi" fill="#6C63FF" radius={[0,6,6,0]}/>
              </BarChart>
            </ResponsiveContainer>
          ) : <Empty/>}
        </div>
      </div>

      {csi?.monthly_csi?.length > 1 && (
        <div className="card mb-5">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Monthly CSI Trend</h3>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={csi.monthly_csi.slice(-12)}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F0EDFF"/>
              <XAxis dataKey="month" tick={{fontSize:11}}/>
              <YAxis domain={[0,100]} tick={{fontSize:11}}/>
              <Tooltip/>
              <Line type="monotone" dataKey="csi" stroke="#6C63FF" strokeWidth={2.5} dot={{r:4,fill:'#6C63FF'}}/>
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[['Sentiment Analysis','/sentiment'],['Topic Analysis','/topics'],['Churn Prediction','/churn'],['AI Recommendations','/recommendations']].map(([l,p])=>(
          <button key={p} onClick={()=>nav(p)} className="card text-left hover:shadow-hover hover:border-primary/30 transition-all cursor-pointer">
            <p className="font-semibold text-sm text-tx-primary">{l}</p>
            <p className="text-xs text-tx-muted mt-1">View analytics</p>
          </button>
        ))}
      </div>
    </AppLayout>
  );
}

function Empty() {
  return <div className="h-48 flex items-center justify-center text-sm text-tx-muted">No data yet — waiting for pipeline to complete.</div>;
}

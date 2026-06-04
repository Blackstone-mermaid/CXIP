import React, { useEffect, useState, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import AppLayout from '../components/layout/AppLayout';
import { KpiCard, NoDataset } from '../components/dashboard/Widgets';
import { useDataset } from '../contexts/DatasetContext';
import api from '../utils/api';

const RC = { High:'#EF4444', Medium:'#F59E0B', Low:'#22C55E' };

export default function ChurnPage() {
  const { activeDataset } = useDataset();
  const [data, setData]   = useState(null);
  const [search, setSearch] = useState('');
  const id = activeDataset?.dataset_id;

  const load = useCallback(async () => {
    if (!id) return;
    try { const r = await api.get(`/api/churn/${id}`); setData(r.data); } catch(_) {}
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (!activeDataset) return <AppLayout title="Churn Prediction"><NoDataset /></AppLayout>;

  const summary   = data?.summary || {};
  const highRisk  = data?.high_risk || [];
  const riskDist  = data?.risk_dist || {};
  const customers = data?.all_customers || [];
  const metrics   = summary.metrics || {};

  const pieDat  = Object.entries(riskDist).map(([name,value])=>({ name, value }));
  const featImp = metrics.feature_importance
    ? Object.entries(metrics.feature_importance).map(([k,v])=>({ name:k.replace(/_/g,' '), value:v })).sort((a,b)=>b.value-a.value)
    : [];

  const filtered = customers.filter(c => !search || String(c.customer_id).toLowerCase().includes(search.toLowerCase()));

  return (
    <AppLayout title="Churn Prediction" subtitle="Random Forest classifier — customer risk segmentation">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <KpiCard label="Total Customers"  value={(summary.total_customers||0).toLocaleString()} sub="Unique in dataset"/>
        <KpiCard label="High Risk"        value={(summary.high_risk_count||0).toLocaleString()} sub="Churn prob > 66%" trendType="down" trend={summary.high_risk_count>0?String(summary.high_risk_count):undefined}/>
        <KpiCard label="Medium Risk"      value={(summary.medium_risk_count||0).toLocaleString()} sub="33–66% probability"/>
        <KpiCard label="Avg Churn Prob"   value={summary.avg_churn_prob?`${(summary.avg_churn_prob*100).toFixed(1)}%`:'--'} sub="Across all customers"/>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
        <div className="card">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Risk Distribution</h3>
          {pieDat.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie data={pieDat} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={4} dataKey="value"
                    label={({name,percent})=>`${name} ${(percent*100).toFixed(0)}%`}>
                    {pieDat.map((d,i)=><Cell key={i} fill={RC[d.name]||'#94A3B8'}/>)}
                  </Pie>
                  <Tooltip/>
                </PieChart>
              </ResponsiveContainer>
              <div className="flex gap-4 justify-center mt-1">
                {pieDat.map(d=>(
                  <div key={d.name} className="flex items-center gap-1.5 text-xs text-tx-secondary">
                    <div className="w-2 h-2 rounded-full" style={{background:RC[d.name]||'#94A3B8'}}/>
                    {d.name}
                  </div>
                ))}
              </div>
            </>
          ) : <Empty/>}
        </div>

        {featImp.length > 0 && (
          <div className="card col-span-2">
            <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Feature Importance</h3>
            <ResponsiveContainer width="100%" height={190}>
              <BarChart data={featImp} layout="vertical" margin={{left:10}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0EDFF"/>
                <XAxis type="number" tick={{fontSize:11}}/>
                <YAxis type="category" dataKey="name" tick={{fontSize:11}} width={130}/>
                <Tooltip/>
                <Bar dataKey="value" fill="#6C63FF" radius={[0,6,6,0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {(metrics.accuracy||metrics.auc) && (
        <div className="card mb-5">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Model Performance</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[['Algorithm','Random Forest'],['Features','6 engineered'],metrics.accuracy&&['Accuracy',`${(metrics.accuracy*100).toFixed(1)}%`],metrics.auc&&['ROC-AUC',metrics.auc.toFixed(4)]].filter(Boolean).map(([l,v])=>(
              <div key={l} className="bg-surface-alt rounded-xl p-4">
                <p className="text-xs text-tx-muted uppercase tracking-wider mb-1">{l}</p>
                <p className="font-display font-bold text-lg text-tx-primary">{v}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card mb-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-bold text-sm text-tx-primary">High Risk Customers</h3>
          <span className="text-xs text-bad font-semibold">{highRisk.length} flagged</span>
        </div>
        {highRisk.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border">
                {['Customer ID','Reviews','Avg Rating','Neg Ratio','Churn Prob','Risk'].map(h=>(
                  <th key={h} className="text-left text-xs font-semibold text-tx-muted uppercase tracking-wider pb-3 pr-4">{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {highRisk.slice(0,20).map((c,i)=>(
                  <tr key={i} className="border-b border-border/40 hover:bg-surface-muted">
                    <td className="py-2.5 pr-4 font-mono text-xs text-tx-secondary">{String(c.customer_id).slice(0,14)}</td>
                    <td className="py-2.5 pr-4">{c.review_count}</td>
                    <td className="py-2.5 pr-4">{c.avg_rating?.toFixed(2)}</td>
                    <td className="py-2.5 pr-4">{((c.neg_ratio||0)*100).toFixed(0)}%</td>
                    <td className="py-2.5 pr-4 font-semibold text-bad">{((c.churn_probability||0)*100).toFixed(1)}%</td>
                    <td className="py-2.5 pr-4"><span className="badge-bad">{c.risk_level}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty/>}
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-bold text-sm text-tx-primary">All Customers</h3>
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by ID..." className="inp w-44 text-xs py-1.5 px-3"/>
        </div>
        <div className="overflow-x-auto max-h-72">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-border">
                {['Customer ID','Reviews','Avg Rating','Churn Prob','Risk'].map(h=>(
                  <th key={h} className="text-left text-xs font-semibold text-tx-muted uppercase tracking-wider pb-3 pr-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0,100).map((c,i)=>(
                <tr key={i} className="border-b border-border/30 hover:bg-surface-muted">
                  <td className="py-2 pr-4 font-mono text-xs text-tx-secondary">{String(c.customer_id).slice(0,14)}</td>
                  <td className="py-2 pr-4 text-tx-secondary">{c.review_count}</td>
                  <td className="py-2 pr-4 text-tx-secondary">{c.avg_rating?.toFixed(2)}</td>
                  <td className="py-2 pr-4 font-medium" style={{color:RC[c.risk_level]||'#94A3B8'}}>{((c.churn_probability||0)*100).toFixed(1)}%</td>
                  <td className="py-2 pr-4">
                    <span className={c.risk_level==='High'?'badge-bad':c.risk_level==='Medium'?'badge-warn':'badge-ok'}>{c.risk_level}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}

function Empty() { return <div className="h-32 flex items-center justify-center text-sm text-tx-muted">No data available.</div>; }

import React, { useEffect, useState, useCallback } from 'react';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
         CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import AppLayout from '../components/layout/AppLayout';
import { KpiCard, NoDataset } from '../components/dashboard/Widgets';
import { useDataset } from '../contexts/DatasetContext';
import api from '../utils/api';

const PC = ['#22C55E','#EF4444','#94A3B8'];

export default function SentimentPage() {
  const { activeDataset } = useDataset();
  const [data, setData]   = useState(null);
  const id = activeDataset?.dataset_id;

  const load = useCallback(async () => {
    if (!id) return;
    try { const r = await api.get(`/api/sentiment/${id}`); setData(r.data); } catch(_) {}
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (!activeDataset) return <AppLayout title="Sentiment Analysis"><NoDataset /></AppLayout>;

  const agg     = data?.aggregate || {};
  const primary = agg.primary || agg.vader || {};
  const vader   = agg.vader   || {};
  const lr      = agg.lr;
  const lrm     = data?.lr_metrics || {};
  const modelUsed = agg.model_used || 'VADER';
  const hfUsed    = data?.hf_used || false;

  const pie = [
    { name:'Positive', value: primary.positive||0 },
    { name:'Negative', value: primary.negative||0 },
    { name:'Neutral',  value: primary.neutral ||0 },
  ];

  const bar = [
    { name:'Positive', primary: primary.positive||0, vader: vader.positive||0, ...(lr?{lr:lr.positive||0}:{}) },
    { name:'Negative', primary: primary.negative||0, vader: vader.negative||0, ...(lr?{lr:lr.negative||0}:{}) },
    { name:'Neutral',  primary: primary.neutral ||0, vader: vader.neutral ||0, ...(lr?{lr:lr.neutral ||0}:{}) },
  ];

  return (
    <AppLayout title="Sentiment Analysis" subtitle={`Primary model: ${modelUsed}`}>

      {/* Model badge */}
      <div className={`mb-5 px-5 py-3 rounded-xl border flex items-center gap-3 ${hfUsed ? 'bg-ok-bg border-ok/20' : 'bg-surface-alt border-border'}`}>
        <div className={`w-2 h-2 rounded-full ${hfUsed ? 'bg-ok' : 'bg-primary'}`}/>
        <div>
          <p className={`text-sm font-semibold ${hfUsed ? 'text-ok' : 'text-tx-primary'}`}>
            {hfUsed ? 'HuggingFace distilbert-sst2 — Active' : 'VADER Lexicon Model — Active'}
          </p>
          <p className="text-xs text-tx-muted">
            {hfUsed
              ? 'Using distilbert-base-uncased-finetuned-sst-2-english via HuggingFace Inference API'
              : 'Add HF_API_TOKEN in backend/.env to enable HuggingFace distilbert for higher accuracy'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <KpiCard label="Positive" value={primary.positive_pct?`${primary.positive_pct}%`:'--'}
          sub={`${primary.positive||0} reviews`} trendType="up" trend={primary.positive_pct?`${primary.positive_pct}%`:undefined}/>
        <KpiCard label="Negative" value={primary.negative_pct?`${primary.negative_pct}%`:'--'}
          sub={`${primary.negative||0} reviews`} trendType="down" trend={primary.negative_pct?`${primary.negative_pct}%`:undefined}/>
        <KpiCard label="Neutral"  value={primary.neutral_pct?`${primary.neutral_pct}%`:'--'}
          sub={`${primary.neutral||0} reviews`}/>
        <KpiCard label="Avg Compound" value={agg.avg_compound!=null?agg.avg_compound.toFixed(3):'--'} sub="VADER compound (-1 to +1)"/>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        <div className="card">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">
            Sentiment Distribution ({modelUsed})
          </h3>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={pie} cx="50%" cy="50%" innerRadius={65} outerRadius={100}
                paddingAngle={3} dataKey="value"
                label={({name,percent})=>`${name} ${(percent*100).toFixed(1)}%`}>
                {pie.map((_,i)=><Cell key={i} fill={PC[i]}/>)}
              </Pie>
              <Tooltip formatter={v=>[v.toLocaleString(),'Reviews']}/>
            </PieChart>
          </ResponsiveContainer>
          <div className="flex gap-5 justify-center mt-1">
            {pie.map((d,i)=>(
              <div key={d.name} className="flex items-center gap-1.5 text-xs text-tx-secondary">
                <div className="w-2.5 h-2.5 rounded-full" style={{background:PC[i]}}/>
                {d.name}
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Model Comparison</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={bar}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F0EDFF"/>
              <XAxis dataKey="name" tick={{fontSize:12}}/>
              <YAxis tick={{fontSize:11}}/>
              <Tooltip/>
              <Legend/>
              {hfUsed && <Bar dataKey="primary" name="HuggingFace" fill="#22C55E" radius={[4,4,0,0]}/>}
              <Bar dataKey="vader" name="VADER" fill="#6C63FF" radius={[4,4,0,0]}/>
              {lr && <Bar dataKey="lr" name="Logistic Regression" fill="#F59E0B" radius={[4,4,0,0]}/>}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {lrm.accuracy && (
        <div className="card mb-5">
          <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Logistic Regression Model Metrics</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[['Accuracy',`${(lrm.accuracy*100).toFixed(1)}%`],
              ['F1 Macro',`${(lrm.f1_macro*100).toFixed(1)}%`],
              ['Classes',lrm.classes?.join(', ')||'--'],
              ['Vectorizer','TF-IDF 2000 features']].map(([l,v])=>(
              <div key={l} className="bg-surface-alt rounded-xl p-4">
                <p className="text-xs text-tx-muted uppercase tracking-wider mb-1">{l}</p>
                <p className="font-display font-bold text-lg text-tx-primary">{v}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <h3 className="font-display font-bold text-sm text-tx-primary mb-4">Model Reference</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border">
              {['Model','Type','Accuracy','Notes'].map(h=>(
                <th key={h} className="text-left text-xs font-semibold text-tx-muted uppercase tracking-wider pb-3 pr-6">{h}</th>
              ))}
            </tr></thead>
            <tbody className="text-tx-secondary">
              <tr className="border-b border-border/50">
                <td className="py-3 pr-6 font-medium text-tx-primary">HuggingFace distilbert-sst2</td>
                <td className="py-3 pr-6">Transformer (DistilBERT)</td>
                <td className="py-3 pr-6 text-ok font-semibold">~91% SST-2</td>
                <td className="py-3 pr-6 text-tx-muted">Requires HF_API_TOKEN in .env. Free tier: 500 rows/run.</td>
              </tr>
              <tr className="border-b border-border/50">
                <td className="py-3 pr-6 font-medium text-tx-primary">VADER</td>
                <td className="py-3 pr-6">Lexicon-based</td>
                <td className="py-3 pr-6">~70% reviews</td>
                <td className="py-3 pr-6 text-tx-muted">No training needed. Always runs offline.</td>
              </tr>
              <tr>
                <td className="py-3 pr-6 font-medium text-tx-primary">Logistic Regression</td>
                <td className="py-3 pr-6">TF-IDF + ML</td>
                <td className="py-3 pr-6">Varies by dataset</td>
                <td className="py-3 pr-6 text-tx-muted">Trained on your dataset using rating as proxy label.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}

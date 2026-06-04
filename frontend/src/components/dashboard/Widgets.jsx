import React from 'react';
import { useNavigate } from 'react-router-dom';

export function KpiCard({ label, value, sub, trend, trendType }) {
  const tColor = trendType === 'up' ? 'text-ok bg-ok-bg' : trendType === 'down' ? 'text-bad bg-bad-bg' : 'text-tx-muted bg-surface-alt';
  return (
    <div className="card hover:shadow-hover transition-shadow duration-200">
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs font-semibold text-tx-muted uppercase tracking-wider">{label}</p>
        {trend !== undefined && (
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${tColor}`}>{trend}</span>
        )}
      </div>
      <p className="font-display font-extrabold text-3xl text-tx-primary leading-none">{value ?? '--'}</p>
      {sub && <p className="text-xs text-tx-muted mt-1.5">{sub}</p>}
    </div>
  );
}

export function NoDataset() {
  const nav = useNavigate();
  return (
    <div className="flex flex-col items-center justify-center min-h-96 text-center">
      <div className="w-14 h-14 bg-surface-alt rounded-2xl flex items-center justify-center mb-4">
        <svg className="w-7 h-7 text-tx-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"/>
        </svg>
      </div>
      <h3 className="font-display font-bold text-lg text-tx-primary mb-2">No Dataset Selected</h3>
      <p className="text-sm text-tx-secondary max-w-xs mb-5">Upload a CSV and select a dataset to view analytics.</p>
      <button onClick={() => nav('/upload')} className="btn">Go to Upload Center</button>
    </div>
  );
}

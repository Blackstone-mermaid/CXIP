import React from 'react';
import Sidebar from './Sidebar';
import { useAuth } from '../../contexts/AuthContext';
import { useDataset } from '../../contexts/DatasetContext';

export default function AppLayout({ children, title, subtitle }) {
  const { user }          = useAuth();
  const { activeDataset } = useDataset();

  return (
    <div className="flex min-h-screen bg-surface-muted">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-16 bg-white border-b border-border flex items-center justify-between px-8 shrink-0">
          <div>
            <h1 className="font-display font-bold text-lg text-tx-primary leading-none">{title}</h1>
            {subtitle && <p className="text-xs text-tx-muted mt-0.5">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-3">
            {activeDataset?.status === 'processing' && (
              <span className="text-xs text-warn font-semibold bg-warn-bg px-3 py-1 rounded-full">
                Pipeline running {activeDataset.progress || 0}%
              </span>
            )}
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-xs font-bold">
                {user?.name?.[0]?.toUpperCase() || 'U'}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-semibold text-tx-primary leading-none">{user?.name}</p>
                <p className="text-xs text-tx-muted capitalize">{user?.role}</p>
              </div>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-8">{children}</main>
      </div>
    </div>
  );
}

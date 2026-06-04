import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useDataset } from '../../contexts/DatasetContext';
import toast from 'react-hot-toast';

const NAV = [
  { group: 'MAIN', items: [
    { to: '/dashboard',       label: 'Dashboard'       },
    { to: '/upload',          label: 'Upload Center'   },
  ]},
  { group: 'ANALYTICS', items: [
    { to: '/sentiment',       label: 'Sentiment'       },
    { to: '/topics',          label: 'Topic Analysis'  },
    { to: '/csi',             label: 'CSI Tracker'     },
    { to: '/churn',           label: 'Churn Prediction'},
    { to: '/recommendations', label: 'AI Insights'     },
  ]},
  { group: 'SYSTEM', items: [
    { to: '/admin',           label: 'Admin Panel'     },
  ]},
];

export default function Sidebar() {
  const { user, logout }          = useAuth();
  const { activeDataset }         = useDataset();
  const navigate                  = useNavigate();

  const handleLogout = () => { logout(); toast.success('Signed out.'); navigate('/login'); };

  return (
    <aside className="w-56 min-h-screen bg-white border-r border-border flex flex-col shrink-0">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-border">
        <div className="w-8 h-8 bg-primary rounded-xl flex items-center justify-center">
          <svg viewBox="0 0 24 24" fill="white" className="w-4 h-4"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/></svg>
        </div>
        <div>
          <p className="font-display font-bold text-sm text-tx-primary leading-none">CXIP</p>
          <p className="text-[10px] text-tx-muted mt-0.5">Intelligence Platform</p>
        </div>
      </div>

      {/* Active dataset */}
      {activeDataset && (
        <div className="mx-3 mt-3 px-3 py-2 bg-primary/5 border border-primary/20 rounded-xl">
          <p className="text-[10px] text-tx-muted font-semibold uppercase tracking-wider mb-0.5">Active Dataset</p>
          <p className="text-xs font-semibold text-primary truncate">{activeDataset.filename}</p>
          <span className={`text-[10px] font-semibold ${activeDataset.status==='ready'?'text-ok':activeDataset.status==='error'?'text-bad':'text-warn'}`}>
            {activeDataset.status==='ready'?'Ready':activeDataset.status==='error'?'Error':'Processing...'}
          </span>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 px-2 py-3 overflow-y-auto space-y-4">
        {NAV.map(({ group, items }) => (
          <div key={group}>
            <p className="text-[10px] font-semibold text-tx-muted uppercase tracking-wider px-3 mb-1">{group}</p>
            {items.map(({ to, label }) => (
              <NavLink key={to} to={to}
                className={({ isActive }) =>
                  `flex items-center px-3 py-2 rounded-xl text-sm font-medium mb-0.5 transition-all ${
                    isActive ? 'bg-primary text-white' : 'text-tx-secondary hover:bg-surface-alt hover:text-tx-primary'
                  }`}>
                {label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* User */}
      <div className="border-t border-border p-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-xs font-bold shrink-0">
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-tx-primary truncate leading-none">{user?.name}</p>
            <p className="text-xs text-tx-muted capitalize mt-0.5">{user?.role}</p>
          </div>
          <button onClick={handleLogout} title="Sign out"
            className="w-7 h-7 rounded-lg hover:bg-surface-alt flex items-center justify-center">
            <svg className="w-4 h-4 text-tx-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
            </svg>
          </button>
        </div>
      </div>
    </aside>
  );
}

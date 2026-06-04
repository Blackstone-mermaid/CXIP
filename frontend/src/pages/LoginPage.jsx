import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async e => {
    e.preventDefault(); setErr('');
    if (!f.email || !f.password) { setErr('All fields are required.'); return; }
    setLoading(true);
    try { await login(f.email, f.password); toast.success('Signed in.'); nav('/dashboard'); }
    catch (e) { setErr(e.response?.data?.detail || 'Invalid credentials.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-surface-muted flex">
      {/* Left */}
      <div className="hidden lg:flex flex-col justify-between w-5/12 bg-primary p-12">
        <div>
          <div className="flex items-center gap-3 mb-14">
            <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center">
              <svg viewBox="0 0 24 24" fill="white" className="w-5 h-5"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/></svg>
            </div>
            <span className="text-white font-display font-bold text-xl">CXIP</span>
          </div>
          <h1 className="text-white font-display font-extrabold text-4xl leading-tight mb-4">
            Customer Experience<br/>Intelligence Platform
          </h1>
          <p className="text-white/70 text-base leading-relaxed max-w-sm">
            Transform customer feedback into actionable intelligence using advanced NLP and machine learning.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[['Sentiment Analysis','VADER + ML'],['Topic Extraction','KMeans clustering'],['CSI Scoring','Composite index'],['Churn Prediction','Random Forest']].map(([t,d])=>(
            <div key={t} className="bg-white/10 rounded-xl p-4">
              <p className="text-white font-semibold text-sm">{t}</p>
              <p className="text-white/60 text-xs mt-1">{d}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Right */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <h2 className="font-display font-extrabold text-3xl text-tx-primary mb-1">Sign in</h2>
          <p className="text-tx-secondary text-sm mb-7">Enter your credentials to access the platform.</p>

          {err && <div className="mb-4 text-sm text-bad bg-bad-bg border border-bad/20 rounded-xl px-4 py-3">{err}</div>}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-tx-primary mb-1.5">Email</label>
              <input className="inp" type="email" value={f.email} onChange={e=>setF(p=>({...p,email:e.target.value}))} placeholder="you@company.com" />
            </div>
            <div>
              <label className="block text-sm font-medium text-tx-primary mb-1.5">Password</label>
              <input className="inp" type="password" value={f.password} onChange={e=>setF(p=>({...p,password:e.target.value}))} placeholder="••••••••" />
            </div>
            <button type="submit" disabled={loading} className="btn w-full py-3">{loading?'Signing in...':'Sign in'}</button>
          </form>

          <p className="mt-5 text-center text-sm text-tx-secondary">
            No account? <Link to="/signup" className="text-primary font-semibold hover:underline">Create one</Link>
          </p>

          <div className="mt-7 p-4 bg-surface-alt border border-border rounded-xl text-xs text-tx-muted">
            <p className="font-semibold text-tx-secondary mb-1">Demo credentials</p>
            <p>Email: <span className="font-mono">admin@cxip.ai</span></p>
            <p>Password: <span className="font-mono">Admin@1234</span></p>
          </div>
        </div>
      </div>
    </div>
  );
}

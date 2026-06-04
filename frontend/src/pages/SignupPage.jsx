import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

export default function SignupPage() {
  const { signup } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name:'', email:'', password:'', confirm:'' });
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async e => {
    e.preventDefault(); setErr('');
    if (!f.name||!f.email||!f.password) { setErr('All fields are required.'); return; }
    if (f.password !== f.confirm)        { setErr('Passwords do not match.'); return; }
    if (f.password.length < 8)           { setErr('Password must be at least 8 characters.'); return; }
    setLoading(true);
    try { await signup(f.name, f.email, f.password); toast.success('Account created.'); nav('/dashboard'); }
    catch (e) { setErr(e.response?.data?.detail || 'Registration failed.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-surface-muted flex items-center justify-center p-8">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-8 h-8 bg-primary rounded-xl flex items-center justify-center">
            <svg viewBox="0 0 24 24" fill="white" className="w-4 h-4"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/></svg>
          </div>
          <span className="font-display font-bold text-xl text-tx-primary">CXIP</span>
        </div>

        <h2 className="font-display font-extrabold text-3xl text-tx-primary mb-1">Create account</h2>
        <p className="text-tx-secondary text-sm mb-7">Set up your analytics workspace.</p>

        {err && <div className="mb-4 text-sm text-bad bg-bad-bg border border-bad/20 rounded-xl px-4 py-3">{err}</div>}

        <form onSubmit={submit} className="space-y-4">
          {[['name','Full name','text','Jane Smith'],['email','Email','email','you@company.com'],['password','Password','password','Min. 8 characters'],['confirm','Confirm password','password','••••••••']].map(([key,label,type,ph])=>(
            <div key={key}>
              <label className="block text-sm font-medium text-tx-primary mb-1.5">{label}</label>
              <input className="inp" type={type} value={f[key]} onChange={e=>setF(p=>({...p,[key]:e.target.value}))} placeholder={ph} />
            </div>
          ))}
          <button type="submit" disabled={loading} className="btn w-full py-3">{loading?'Creating...':'Create account'}</button>
        </form>

        <p className="mt-5 text-center text-sm text-tx-secondary">
          Have an account? <Link to="/login" className="text-primary font-semibold hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

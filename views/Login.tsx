import React, { useState } from 'react';
import * as nodeAuth from '../services/nodeAuthService';
import { Building2, ArrowRight, Loader2, Mail, Lock, AlertCircle } from 'lucide-react';

interface LoginProps {
  onDemoLogin: () => void;
  onNodeLogin?: (user: nodeAuth.NodeUser, token: string) => void;
}

export const Login: React.FC<LoginProps> = ({ onDemoLogin, onNodeLogin }) => {
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<{ message: string; detail?: string } | null>(null);
  const [successMsg, setSuccessMsg] = useState('');

  const handleEmailAuth = async () => {
    const cleanEmail = email.trim();
    const cleanPass = password.trim();

    if (!cleanEmail || !cleanPass) {
      setError({ message: 'Missing Fields', detail: 'Please enter both email and password.' });
      return;
    }

    if (!onNodeLogin) {
      setError({
        message: 'Use app account or Demo',
        detail: 'Sign up / Log in with email and password above, or use "Enter as Guest (Demo)" below. Make sure the server is running (npm run dev or npm run start).',
      });
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessMsg('');

    try {
      const data = isSignUp
        ? await nodeAuth.register(cleanEmail, cleanPass)
        : await nodeAuth.login(cleanEmail, cleanPass);
      onNodeLogin(data.user, data.token);
      if (isSignUp) setSuccessMsg('Account created! Logging you in...');
    } catch (err: any) {
      handleAuthError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAuthError = (err: any) => {
    console.error(err);
    const msg = err.message || 'Authentication failed.';
    let detail = '';
    if (msg.includes('Invalid login') || msg.includes('credentials')) {
      detail = isSignUp ? 'Could not create user. Try a different email.' : 'User not found or wrong password. Sign Up first if you are new.';
    } else if (msg.includes('rate limit')) {
      detail = 'Too many attempts. Please wait a moment.';
    } else if (err.message) {
      detail = 'Make sure the server is running (npm run dev or npm run start).';
    }
    setError({ message: msg, detail });
    setLoading(false);
  };

  return (
    <div className="min-h-[var(--app-height)] estate-surface flex flex-col items-center justify-center p-6 text-estate-ink relative overflow-hidden">
      <div className="z-10 text-center space-y-6 max-w-sm w-full animate-fade-in">
        <div className="flex justify-center mb-4">
           <div className="w-20 h-20 bg-estate-navy rounded-lg shadow-xl shadow-estate-navy/20 flex items-center justify-center text-[#fbf3df]">
             <Building2 size={40} />
           </div>
        </div>
        
        <div>
          <p className="text-[10px] font-black uppercase text-brand-600 mb-1">Private Portfolio Office</p>
          <h1 className="font-display text-3xl font-bold text-estate-ink">SPY</h1>
          <p className="text-estate-muted text-sm">Real Estate Tracker</p>
        </div>

        {/* Auth Form */}
        <div className="estate-panel p-6 rounded-lg space-y-4 shadow-[0_24px_70px_rgba(23,32,51,0.14)]">
          <div className="flex bg-[#f2eadc] p-1 rounded-lg mb-4">
            <button 
              onClick={() => { setIsSignUp(false); setError(null); }}
              className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${!isSignUp ? 'bg-estate-panel text-estate-ink shadow-sm' : 'text-estate-muted hover:text-estate-ink'}`}
            >
              Log In
            </button>
            <button 
              onClick={() => { setIsSignUp(true); setError(null); }}
              className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${isSignUp ? 'bg-estate-panel text-estate-ink shadow-sm' : 'text-estate-muted hover:text-estate-ink'}`}
            >
              Sign Up
            </button>
          </div>

          <h3 className="text-sm font-semibold text-estate-ink mb-2">
            {isSignUp ? 'Create New Account' : 'Welcome Back'}
          </h3>
          
          <div className="relative">
            <Mail className="absolute left-3 top-3 text-estate-navy" size={16} />
            <input 
              type="email" 
              placeholder="Email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full estate-input rounded-lg py-2.5 pl-10 pr-3 text-sm text-estate-ink placeholder-[#8a8f98] focus:outline-none focus:ring-2 focus:ring-brand-200 transition-all"
            />
          </div>
          
          <div className="relative">
            <Lock className="absolute left-3 top-3 text-estate-navy" size={16} />
            <input 
              type="password" 
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full estate-input rounded-lg py-2.5 pl-10 pr-3 text-sm text-estate-ink placeholder-[#8a8f98] focus:outline-none focus:ring-2 focus:ring-brand-200 transition-all"
            />
          </div>

          {error && (
            <div className="bg-[#fff1ed] border border-[#e8b9aa] p-3 rounded-lg text-left">
              <div className="flex items-center gap-2 text-estate-clay font-bold text-xs">
                <AlertCircle size={14} />
                <span>{error.message}</span>
              </div>
              {error.detail && <p className="text-[10px] text-[#9b5744] mt-1">{error.detail}</p>}
            </div>
          )}

          {successMsg && (
            <div className="bg-[#eef3e7] border border-[#d9e3cf] p-3 rounded-lg text-xs text-estate-sage">
              {successMsg}
            </div>
          )}

          <button 
            type="button"
            data-testid="auth-submit"
            onClick={handleEmailAuth}
            disabled={loading}
            className="w-full bg-estate-navy text-[#fbf3df] py-3 rounded-lg font-bold shadow-lg shadow-estate-navy/20 flex items-center justify-center space-x-2 active:scale-95 disabled:opacity-50 transition-all"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <ArrowRight size={20} />}
            <span>{isSignUp ? 'Sign Up' : 'Log In'}</span>
          </button>
        </div>

        {/* Demo / Guest – enter without account */}
        <div className="pt-2 border-t border-[#ded6c8]">
          <p className="text-estate-muted text-xs mb-2">No account? Enter with sample data</p>
          <button 
            onClick={onDemoLogin}
            className="w-full py-3 px-4 bg-estate-panel hover:bg-[#fbf3df] border border-[#ded6c8] rounded-lg font-bold text-estate-ink flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          >
            <span>Enter as Guest (Demo)</span>
            <ArrowRight size={18} />
          </button>
        </div>
      </div>

      <p className="absolute bottom-6 text-[10px] text-estate-muted uppercase font-bold">
        Secure Property Management • v2.0
      </p>
    </div>
  );
};

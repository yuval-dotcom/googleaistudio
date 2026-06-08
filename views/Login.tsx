import React, { useState } from 'react';
import * as nodeAuth from '../services/nodeAuthService';
import { Building2, ArrowRight, Loader2, Mail, Lock, AlertCircle, Globe2 } from 'lucide-react';
import { Language } from '../types';
import { getDir, isRtl, t } from '../services/translationService';

interface LoginProps {
  onDemoLogin: () => void;
  onNodeLogin?: (user: nodeAuth.NodeUser, token: string) => void;
  lang: Language;
  setLang: (language: Language) => void;
}

export const Login: React.FC<LoginProps> = ({ onDemoLogin, onNodeLogin, lang, setLang }) => {
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<{ message: string; detail?: string } | null>(null);
  const [successMsg, setSuccessMsg] = useState('');
  const rtl = isRtl(lang);

  const handleEmailAuth = async () => {
    const cleanEmail = email.trim();
    const cleanPass = password.trim();

    if (!cleanEmail || !cleanPass) {
      setError({ message: t('missing_fields', lang), detail: t('enter_email_password', lang) });
      return;
    }

    if (!onNodeLogin) {
      setError({
        message: t('use_app_account_or_demo', lang),
        detail: t('auth_server_help', lang),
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
      if (isSignUp) setSuccessMsg(t('account_created_logging_in', lang));
    } catch (err: any) {
      handleAuthError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAuthError = (err: any) => {
    console.error(err);
    const msg = err.message || t('authentication_failed', lang);
    let detail = '';
    if (msg.includes('Invalid login') || msg.includes('credentials')) {
      detail = isSignUp ? t('could_not_create_user', lang) : t('user_not_found_or_wrong_password', lang);
    } else if (msg.includes('rate limit')) {
      detail = t('too_many_attempts', lang);
    } else if (err.message) {
      detail = t('make_sure_server_running', lang);
    }
    setError({ message: msg, detail });
    setLoading(false);
  };

  const iconPosition = rtl ? 'right-3' : 'left-3';
  const inputPadding = rtl ? 'pr-10 pl-3' : 'pl-10 pr-3';

  return (
    <div
      dir={getDir(lang)}
      className="min-h-[var(--app-height)] estate-surface flex flex-col items-center justify-center p-6 text-estate-ink relative overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setLang(lang === 'en' ? 'he' : 'en')}
        aria-label={t('language', lang)}
        className="absolute top-5 right-5 z-20 inline-flex items-center gap-2 rounded-full border border-[#ded6c8] bg-[#fffaf0]/90 px-3 py-2 text-xs font-black text-estate-navy shadow-sm"
      >
        <Globe2 size={14} />
        <span>{lang === 'he' ? 'EN' : 'עברית'}</span>
      </button>

      <div className="z-10 text-center space-y-6 max-w-sm w-full animate-fade-in">
        <div className="flex justify-center mb-4">
          <div className="w-20 h-20 bg-estate-navy rounded-lg shadow-xl shadow-estate-navy/20 flex items-center justify-center text-[#fbf3df]">
            <Building2 size={40} />
          </div>
        </div>

        <div>
          <p className="text-[10px] font-black uppercase text-brand-600 mb-1">{t('private_portfolio_office', lang)}</p>
          <h1 className="font-display text-3xl font-bold text-estate-ink">SPY</h1>
          <p className="text-estate-muted text-sm">{t('app_tagline', lang)}</p>
        </div>

        <div className="estate-panel p-6 rounded-lg space-y-4 shadow-[0_24px_70px_rgba(23,32,51,0.14)]">
          <div className="flex bg-[#f2eadc] p-1 rounded-lg mb-4">
            <button
              onClick={() => { setIsSignUp(false); setError(null); }}
              className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${!isSignUp ? 'bg-estate-panel text-estate-ink shadow-sm' : 'text-estate-muted hover:text-estate-ink'}`}
            >
              {t('login', lang)}
            </button>
            <button
              onClick={() => { setIsSignUp(true); setError(null); }}
              className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${isSignUp ? 'bg-estate-panel text-estate-ink shadow-sm' : 'text-estate-muted hover:text-estate-ink'}`}
            >
              {t('sign_up', lang)}
            </button>
          </div>

          <h3 className="text-sm font-semibold text-estate-ink mb-2">
            {isSignUp ? t('create_new_account', lang) : t('welcome_back', lang)}
          </h3>

          <div className="relative">
            <Mail className={`absolute ${iconPosition} top-3 text-estate-navy`} size={16} />
            <input
              type="email"
              placeholder={t('email', lang)}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={`w-full estate-input rounded-lg py-2.5 ${inputPadding} text-sm text-estate-ink placeholder-[#8a8f98] focus:outline-none focus:ring-2 focus:ring-brand-200 transition-all`}
            />
          </div>

          <div className="relative">
            <Lock className={`absolute ${iconPosition} top-3 text-estate-navy`} size={16} />
            <input
              type="password"
              placeholder={t('password', lang)}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={`w-full estate-input rounded-lg py-2.5 ${inputPadding} text-sm text-estate-ink placeholder-[#8a8f98] focus:outline-none focus:ring-2 focus:ring-brand-200 transition-all`}
            />
          </div>

          {error && (
            <div className="bg-[#fff1ed] border border-[#e8b9aa] p-3 rounded-lg text-start">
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
            className="w-full bg-estate-navy text-[#fbf3df] py-3 rounded-lg font-bold shadow-lg shadow-estate-navy/20 flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 transition-all"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <ArrowRight size={20} className={rtl ? 'rotate-180' : ''} />}
            <span>{isSignUp ? t('sign_up', lang) : t('login', lang)}</span>
          </button>
        </div>

        <div className="pt-2 border-t border-[#ded6c8]">
          <p className="text-estate-muted text-xs mb-2">{t('no_account_demo', lang)}</p>
          <button
            onClick={onDemoLogin}
            className="w-full py-3 px-4 bg-estate-panel hover:bg-[#fbf3df] border border-[#ded6c8] rounded-lg font-bold text-estate-ink flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          >
            <span>{t('enter_as_guest_demo', lang)}</span>
            <ArrowRight size={18} className={rtl ? 'rotate-180' : ''} />
          </button>
        </div>
      </div>

      <p className="absolute bottom-6 text-[10px] text-estate-muted uppercase font-bold">
        {t('secure_property_management', lang)} • v2.0
      </p>
    </div>
  );
};

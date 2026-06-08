
import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Save, LogOut, RefreshCw, Loader2, User, Building2, Plus, Trash2, Server, ExternalLink, ShieldCheck, KeyRound, Activity, AlertTriangle, Clock, FileText } from 'lucide-react';
import { currencyService } from '../services/currencyService';
import type { AppUser } from '../models/appModel';
import { deleteAdminUser, listAdminLogs, listAdminUserSummaries, listAdminUsers, resetAdminUserPassword, updateAdminUserRole, updateAdminUserStatus, type AdminLogEntry, type AdminLogType, type AdminUser, type AdminUserSummary } from '../services/adminUserService';
import { CurrencyCode, Language, Company, type UserRole } from '../types';
import { t, translateRole } from '../services/translationService';

interface SettingsProps {
  onBack: () => void;
  onSave: () => void;
  onLogout: () => void;
  lang: Language;
  service: any;
  currentUser: AppUser | null;
  /** When true, show links to server API and users list (app account) */
  showServerLinks?: boolean;
  assetsCount?: number;
}

export const Settings: React.FC<SettingsProps> = ({ onBack, onSave, onLogout, lang, service, currentUser, showServerLinks, assetsCount = 0 }) => {
  const [rates, setRates] = useState<Record<CurrencyCode, number>>({ NIS: 1, USD: 0, EUR: 0 });
  const [apiKey, setApiKey] = useState('570ec01f22a0486e89a0673bb26f3ecc');
  const [isSyncing, setIsSyncing] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  
  const [companies, setCompanies] = useState<Company[]>([]);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyOwnership, setNewCompanyOwnership] = useState('100');
  const [isSavingCompany, setIsSavingCompany] = useState(false);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [adminSummaries, setAdminSummaries] = useState<AdminUserSummary[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminLogEntry[]>([]);
  const [adminLogType, setAdminLogType] = useState<AdminLogType>('all');
  const [adminLogUserId, setAdminLogUserId] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminLogsLoading, setAdminLogsLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminLogsError, setAdminLogsError] = useState<string | null>(null);
  const [resetPasswordByUser, setResetPasswordByUser] = useState<Record<string, string>>({});
  const [savingUserId, setSavingUserId] = useState<string | null>(null);

  const isAdmin = currentUser?.role === 'ADMIN';
  const rtl = lang === 'he';
  const startIconClass = rtl ? 'right-3' : 'left-3';
  const passwordInputPadding = rtl ? 'pr-8 pl-3' : 'pl-8 pr-3';
  const adminSummaryByUserId = new Map(adminSummaries.map((summary) => [summary.id, summary]));
  const adminUserById = new Map(adminUsers.map((user) => [user.id, user]));

  const formatDate = (value?: string | null) => {
    if (!value) return t('no_activity_yet', lang);
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return t('no_activity_yet', lang);
    return new Intl.DateTimeFormat(lang === 'he' ? 'he-IL' : 'en-US', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(date);
  };

  const formatLogAction = (action?: string | null) => {
    const labels: Record<string, Record<Language, string>> = {
      register: { en: 'Registered', he: 'הרשמה' },
      login: { en: 'Login', he: 'התחברות' },
      create_asset: { en: 'Created asset', he: 'יצירת נכס' },
      update_asset: { en: 'Updated asset', he: 'עדכון נכס' },
      delete_asset: { en: 'Deleted asset', he: 'מחיקת נכס' },
      create_transaction: { en: 'Created transaction', he: 'יצירת תנועה' },
      update_transaction: { en: 'Updated transaction', he: 'עדכון תנועה' },
      delete_transaction: { en: 'Deleted transaction', he: 'מחיקת תנועה' },
      upload_document: { en: 'Uploaded document', he: 'העלאת מסמך' },
      delete_document: { en: 'Deleted document', he: 'מחיקת מסמך' },
      password_reset: { en: 'Password reset', he: 'איפוס סיסמה' },
      role_change: { en: 'Role change', he: 'שינוי תפקיד' },
      freeze_user: { en: 'Frozen user', he: 'הקפאת משתמש' },
      restore_user: { en: 'Restored user', he: 'החזרת משתמש' },
      delete_user: { en: 'Deleted user', he: 'מחיקת משתמש' },
      admin_secret_password_reset: { en: 'Admin secret reset', he: 'איפוס סודי לאדמין' },
    };
    return labels[action || '']?.[lang] || String(action || '').replace(/_/g, ' ');
  };

  const loadAdminUsers = useCallback(async () => {
    if (!isAdmin) return;
    setAdminLoading(true);
    setAdminError(null);
    try {
      const [users, summaries] = await Promise.all([
        listAdminUsers(),
        listAdminUserSummaries(),
      ]);
      setAdminUsers(users);
      setAdminSummaries(summaries);
    } catch (error: any) {
      setAdminError(error.message || t('failed_to_load_admin_data', lang));
    } finally {
      setAdminLoading(false);
    }
  }, [isAdmin, lang]);

  const loadAdminLogs = useCallback(async () => {
    if (!isAdmin) return;
    setAdminLogsLoading(true);
    setAdminLogsError(null);
    try {
      const response = await listAdminLogs({
        type: adminLogType,
        userId: adminLogUserId || undefined,
        limit: 50,
      });
      setAdminLogs(response.items);
    } catch (error: any) {
      setAdminLogsError(error.message || t('failed_to_load_logs', lang));
    } finally {
      setAdminLogsLoading(false);
    }
  }, [adminLogType, adminLogUserId, isAdmin, lang]);

  useEffect(() => {
    setRates(currencyService.getRates());
    const storedKey = localStorage.getItem('currency_api_key');
    if (storedKey) setApiKey(storedKey);
    
    if (service.getCompanies) {
      service.getCompanies().then(setCompanies);
    }
  }, [service]);

  useEffect(() => {
    return currencyService.subscribe((nextRates) => {
      setRates(nextRates);
    });
  }, []);

  useEffect(() => {
    void loadAdminUsers();
  }, [loadAdminUsers]);

  useEffect(() => {
    void loadAdminLogs();
  }, [loadAdminLogs]);

  const handleChange = (code: CurrencyCode, value: string) => {
    const num = parseFloat(value);
    setRates(prev => ({ ...prev, [code]: isNaN(num) ? 0 : num }));
  };

  const handleAddCompany = async () => {
    if (!newCompanyName.trim()) return;
    setIsSavingCompany(true);
    try {
      const company = await service.saveCompany({
        name: newCompanyName.trim(),
        userOwnership: parseFloat(newCompanyOwnership) || 0
      });
      setCompanies([...companies, company]);
      setNewCompanyName('');
      setNewCompanyOwnership('100');
    } catch (e) {
      console.error(e);
    } finally {
      setIsSavingCompany(false);
    }
  };

  const handleDeleteCompany = async (id: string) => {
    try {
      await service.deleteCompany(id);
      setCompanies(companies.filter(c => c.id !== id));
    } catch (e) {
      console.error(e);
    }
  };

  const handleResetPassword = async (userId: string) => {
    const newPassword = resetPasswordByUser[userId]?.trim();
    if (!newPassword || newPassword.length < 6) {
      setAdminError(t('password_min_6', lang));
      return;
    }

    setSavingUserId(userId);
    setAdminError(null);
    try {
      await resetAdminUserPassword(userId, newPassword);
      setResetPasswordByUser((prev) => ({ ...prev, [userId]: '' }));
      void loadAdminUsers();
      void loadAdminLogs();
    } catch (error: any) {
      setAdminError(error.message || t('failed_to_reset_password', lang));
    } finally {
      setSavingUserId(null);
    }
  };

  const handleRoleChange = async (userId: string, role: UserRole) => {
    setSavingUserId(userId);
    setAdminError(null);
    try {
      const updated = await updateAdminUserRole(userId, role);
      setAdminUsers((prev) => prev.map((user) => (user.id === userId ? updated : user)));
      void loadAdminUsers();
      void loadAdminLogs();
    } catch (error: any) {
      setAdminError(error.message || t('failed_to_update_role', lang));
    } finally {
      setSavingUserId(null);
    }
  };

  const handleStatusChange = async (user: AdminUser) => {
    if (user.id === currentUser?.id) return;
    const nextIsActive = user.isActive === false;
    setSavingUserId(user.id);
    setAdminError(null);
    try {
      const updated = await updateAdminUserStatus(user.id, nextIsActive);
      setAdminUsers((prev) => prev.map((item) => (item.id === user.id ? updated : item)));
      void loadAdminUsers();
      void loadAdminLogs();
    } catch (error: any) {
      setAdminError(error.message || t('failed_to_update_status', lang));
    } finally {
      setSavingUserId(null);
    }
  };

  const handleDeleteUser = async (user: AdminUser) => {
    if (user.id === currentUser?.id) return;
    if (!window.confirm(`${t('confirm_delete_user', lang)} ${user.email}?`)) return;

    setSavingUserId(user.id);
    setAdminError(null);
    try {
      await deleteAdminUser(user.id);
      setAdminUsers((prev) => prev.filter((item) => item.id !== user.id));
      void loadAdminUsers();
      void loadAdminLogs();
    } catch (error: any) {
      setAdminError(error.message || t('failed_to_delete_user', lang));
    } finally {
      setSavingUserId(null);
    }
  };

  const handleSave = () => {
    currencyService.setRate('USD', rates['USD']);
    currencyService.setRate('EUR', rates['EUR']);
    localStorage.setItem('currency_api_key', apiKey);
    onSave(); 
    onBack(); 
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await currencyService.fetchLiveRates(apiKey);
      setRates(currencyService.getRates());
      localStorage.setItem('currency_api_key', apiKey);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="h-full flex flex-col estate-surface pb-32 animate-fade-in">
      <div className="glass p-4 border-b border-gray-200 sticky top-0 z-10 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className={`p-2 ${rtl ? '-mr-2' : '-ml-2'} text-estate-navy hover:bg-[#eef0ed] rounded-full transition-colors`}>
            <ArrowLeft size={20} className={rtl ? 'rotate-180' : ''} />
          </button>
          <h1 className="font-bold text-lg">{t('settings', lang)}</h1>
        </div>
        <button onClick={() => setConfirmLogout(true)} className="p-2 text-red-500 hover:bg-red-50 rounded-full transition-colors">
          <LogOut size={20} />
        </button>
      </div>

      <div className="p-4 space-y-6 overflow-y-auto no-scrollbar">
        
        {/* Company Management */}
        <section className="estate-panel p-6 rounded-lg">
           <div className="flex items-center gap-2 mb-4 text-estate-navy">
             <Building2 size={18} />
             <h3 className="font-black text-[10px] uppercase tracking-widest">{t('company_management', lang)}</h3>
           </div>
           
           <div className="space-y-3 mb-6">
             {companies.length === 0 && (
               <p className="text-[10px] text-gray-400 font-bold text-center py-4 bg-gray-50 rounded-xl">{t('no_companies_added', lang)}</p>
             )}
             {companies.map(c => (
               <div key={c.id} className="flex items-center justify-between p-3 bg-[#fbf8f1] rounded-lg border border-gray-100">
                 <div>
                   <p className="text-xs font-bold text-gray-900">{c.name}</p>
                   <p className="text-[9px] text-brand-600 font-black uppercase">{t('my_ownership', lang)}: {c.userOwnership}%</p>
                 </div>
                 <button onClick={() => handleDeleteCompany(c.id)} className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition-colors">
                    <Trash2 size={14} />
                 </button>
               </div>
             ))}
           </div>

           <div className="bg-[#f6f0e4] p-4 rounded-lg border border-[#dcc8a5] space-y-3">
             <input 
               type="text" 
               placeholder={t('company_name', lang)}
               value={newCompanyName} 
               onChange={e => setNewCompanyName(e.target.value)}
               className="w-full p-2.5 bg-white border border-brand-200 rounded-lg text-xs font-bold"
             />
             <div className="flex gap-2">
              <div className="flex-1 relative">
                  <input 
                    type="number" 
                    placeholder={t('your_share_pct', lang)}
                    value={newCompanyOwnership} 
                    onChange={e => setNewCompanyOwnership(e.target.value)}
                    className="w-full p-2.5 bg-white border border-brand-200 rounded-lg text-xs font-bold"
                  />
                  <span className={`absolute ${rtl ? 'left-3' : 'right-3'} top-2.5 text-[10px] font-black text-brand-300`}>%</span>
               </div>
               <button 
                onClick={handleAddCompany} 
                disabled={isSavingCompany}
                aria-label={t('add_company', lang)}
                className="bg-estate-navy text-[#fbf3df] px-4 rounded-lg shadow-sm active:scale-95 transition-transform disabled:opacity-50"
               >
                 {isSavingCompany ? <Loader2 size={16} className="animate-spin" /> : <Plus size={18} />}
               </button>
             </div>
           </div>
        </section>

        {/* Server & API (when using app account) */}
        {showServerLinks && (
          <section className="estate-panel p-6 rounded-lg">
            <div className="flex items-center gap-2 mb-4 text-gray-600">
              <Server size={18} />
              <h3 className="font-black text-[10px] uppercase tracking-widest">{t('server_api', lang)}</h3>
            </div>
            <p className="text-xs text-gray-500 mb-3">
              {t('server_data_summary', lang)} <strong>{assetsCount}</strong>
            </p>
            <div className="space-y-2">
              <a href="/api" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between w-full p-3 bg-gray-50 rounded-xl border border-gray-100 hover:bg-gray-100 transition-colors text-xs font-bold text-gray-700">
                <span>{t('api_endpoints_json', lang)}</span>
                <ExternalLink size={14} />
              </a>
              <a href="/api/auth/users" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between w-full p-3 bg-gray-50 rounded-xl border border-gray-100 hover:bg-gray-100 transition-colors text-xs font-bold text-gray-700">
                <span>{t('users_list_dev', lang)}</span>
                <ExternalLink size={14} />
              </a>
            </div>
          </section>
        )}

        {/* Admin users */}
        {isAdmin && (
          <section className="estate-panel p-6 rounded-lg">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2 text-estate-navy">
                <ShieldCheck size={18} />
                <h3 className="font-black text-[10px] uppercase tracking-widest">{t('admin_users', lang)}</h3>
              </div>
              <button
                onClick={loadAdminUsers}
                disabled={adminLoading}
                aria-label={t('refresh_users', lang)}
                className="h-8 w-8 rounded-full border border-[#ded6c8] bg-[#fbf8f1] text-estate-navy grid place-items-center disabled:opacity-50"
              >
                {adminLoading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              </button>
            </div>

            {adminError && (
              <p className="mb-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-bold text-red-700">
                {adminError}
              </p>
            )}

            <div className="space-y-3">
              {adminUsers.length === 0 && !adminLoading && (
                <p className="text-[10px] text-gray-400 font-bold text-center py-4 bg-gray-50 rounded-xl">
                  {t('no_users_found', lang)}
                </p>
              )}

              {adminUsers.map((appUser) => {
                const isCurrentUser = appUser.id === currentUser?.id;
                const summary = adminSummaryByUserId.get(appUser.id);
                const isFrozen = appUser.isActive === false || summary?.isActive === false;
                return (
                  <div key={appUser.id} className="rounded-lg border border-[#e6ddcf] bg-[#fbf8f1] p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-black text-estate-ink">{appUser.email}</p>
                        <p className="mt-1 text-[9px] font-black uppercase text-brand-600">
                          {translateRole(appUser.role, lang)}{isCurrentUser ? ` · ${t('you', lang)}` : ''} ·{' '}
                          <span className={isFrozen ? 'text-red-600' : 'text-emerald-700'}>
                            {isFrozen ? t('frozen_user', lang) : t('active_user', lang)}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={appUser.role}
                          disabled={isCurrentUser || savingUserId === appUser.id}
                          onChange={(event) => handleRoleChange(appUser.id, event.target.value as UserRole)}
                          className="h-8 rounded-lg border border-[#d8ccba] bg-white px-2 text-[10px] font-black uppercase text-estate-ink disabled:opacity-50"
                          aria-label={`${t('role_for', lang)} ${appUser.email}`}
                        >
                          <option value="PARTNER">{translateRole('PARTNER', lang)}</option>
                          <option value="ADMIN">{translateRole('ADMIN', lang)}</option>
                        </select>
                        <button
                          onClick={() => handleStatusChange(appUser)}
                          disabled={isCurrentUser || savingUserId === appUser.id}
                          className="h-8 rounded-lg border border-[#d8ccba] bg-white px-2 text-[9px] font-black uppercase text-estate-ink disabled:opacity-30"
                        >
                          {isFrozen ? t('restore_user', lang) : t('freeze_user', lang)}
                        </button>
                        <button
                          onClick={() => handleDeleteUser(appUser)}
                          disabled={isCurrentUser || savingUserId === appUser.id}
                          aria-label={`${t('delete_user', lang)} ${appUser.email}`}
                          className="h-8 w-8 rounded-lg border border-red-100 bg-white text-red-500 grid place-items-center disabled:opacity-30"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-lg border border-[#eee4d4] bg-white/70 p-2">
                        <div className="flex items-center gap-1.5 text-[9px] font-black uppercase text-estate-muted">
                          <Building2 size={11} />
                          <span>{t('asset_count', lang)}</span>
                        </div>
                        <p className="mt-1 text-sm font-black text-estate-ink">{summary?.assetCount ?? 0}</p>
                      </div>
                      <div className="rounded-lg border border-[#eee4d4] bg-white/70 p-2">
                        <div className="flex items-center gap-1.5 text-[9px] font-black uppercase text-estate-muted">
                          <FileText size={11} />
                          <span>{t('document_count', lang)}</span>
                        </div>
                        <p className="mt-1 text-sm font-black text-estate-ink">{summary?.documentCount ?? 0}</p>
                      </div>
                      <div className="rounded-lg border border-[#eee4d4] bg-white/70 p-2">
                        <div className="flex items-center gap-1.5 text-[9px] font-black uppercase text-estate-muted">
                          <Clock size={11} />
                          <span>{t('last_activity', lang)}</span>
                        </div>
                        <p className="mt-1 truncate text-[10px] font-bold text-estate-ink">
                          {formatDate(summary?.lastActivityAt)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#eee4d4] bg-white/70 p-2">
                        <div className="flex items-center gap-1.5 text-[9px] font-black uppercase text-estate-muted">
                          <AlertTriangle size={11} />
                          <span>{t('recent_errors', lang)}</span>
                        </div>
                        <p className={`mt-1 text-sm font-black ${(summary?.recentSystemErrorCount || 0) > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                          {(summary?.recentSystemErrorCount || 0) > 0
                            ? summary?.recentSystemErrorCount
                            : t('no_recent_errors', lang)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex gap-2">
                      <div className="relative flex-1">
                        <KeyRound size={13} className={`absolute ${startIconClass} top-2.5 text-estate-muted`} />
                        <input
                          type="password"
                          placeholder={t('new_password', lang)}
                          value={resetPasswordByUser[appUser.id] || ''}
                          onChange={(event) =>
                            setResetPasswordByUser((prev) => ({ ...prev, [appUser.id]: event.target.value }))
                          }
                          className={`w-full rounded-lg border border-[#d8ccba] bg-white py-2 ${passwordInputPadding} text-[11px] font-bold outline-none focus:border-estate-navy`}
                        />
                      </div>
                      <button
                        onClick={() => handleResetPassword(appUser.id)}
                        disabled={savingUserId === appUser.id}
                        className="rounded-lg bg-estate-navy px-3 text-[10px] font-black uppercase text-[#fbf3df] disabled:opacity-50"
                      >
                        {savingUserId === appUser.id ? <Loader2 size={14} className="animate-spin" /> : t('reset', lang)}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Admin logs */}
        {isAdmin && (
          <section className="estate-panel p-6 rounded-lg">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-estate-navy">
                  <Activity size={18} />
                  <h3 className="font-black text-[10px] uppercase tracking-widest">{t('admin_logs', lang)}</h3>
                </div>
                <p className="mt-2 text-[10px] font-bold leading-relaxed text-estate-muted">
                  {t('logs_privacy_note', lang)}
                </p>
              </div>
              <button
                onClick={loadAdminLogs}
                disabled={adminLogsLoading}
                aria-label={t('refresh_logs', lang)}
                className="h-8 w-8 shrink-0 rounded-full border border-[#ded6c8] bg-[#fbf8f1] text-estate-navy grid place-items-center disabled:opacity-50"
              >
                {adminLogsLoading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              </button>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[9px] font-black uppercase tracking-wider text-estate-muted">
                  {t('log_type', lang)}
                </span>
                <select
                  value={adminLogType}
                  onChange={(event) => setAdminLogType(event.target.value as AdminLogType)}
                  className="w-full rounded-lg border border-[#d8ccba] bg-white px-3 py-2 text-[11px] font-bold text-estate-ink"
                >
                  <option value="all">{t('all_logs', lang)}</option>
                  <option value="audit">{t('activity_logs', lang)}</option>
                  <option value="system">{t('system_errors', lang)}</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[9px] font-black uppercase tracking-wider text-estate-muted">
                  {t('user_filter', lang)}
                </span>
                <select
                  value={adminLogUserId}
                  onChange={(event) => setAdminLogUserId(event.target.value)}
                  className="w-full rounded-lg border border-[#d8ccba] bg-white px-3 py-2 text-[11px] font-bold text-estate-ink"
                >
                  <option value="">{t('all_users', lang)}</option>
                  {adminUsers.map((appUser) => (
                    <option key={appUser.id} value={appUser.id}>{appUser.email}</option>
                  ))}
                </select>
              </label>
            </div>

            {adminLogsError && (
              <p className="mb-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-bold text-red-700">
                {adminLogsError}
              </p>
            )}

            <div className="space-y-2">
              {adminLogs.length === 0 && !adminLogsLoading && (
                <p className="text-[10px] text-gray-400 font-bold text-center py-4 bg-gray-50 rounded-xl">
                  {t('no_logs_found', lang)}
                </p>
              )}

              {adminLogs.map((log) => {
                const actor = log.userId ? adminUserById.get(log.userId) : null;
                const target = log.targetUserId ? adminUserById.get(log.targetUserId) : null;
                const userLabel = actor?.email || target?.email || t('unknown_user', lang);
                const title = log.logType === 'audit'
                  ? formatLogAction(log.action)
                  : `${log.source || t('system_log', lang)}${log.statusCode ? ` · ${log.statusCode}` : ''}`;
                return (
                  <div key={`${log.logType}-${log.id}`} className="rounded-lg border border-[#e6ddcf] bg-[#fbf8f1] p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full px-2 py-1 text-[9px] font-black uppercase ${log.logType === 'audit' ? 'bg-[#eee4d4] text-estate-navy' : 'bg-red-50 text-red-700'}`}>
                            {log.logType === 'audit' ? t('audit_log', lang) : t('system_log', lang)}
                          </span>
                          <span className="truncate text-[11px] font-black text-estate-ink">{title}</span>
                        </div>
                        <p className="mt-1 truncate text-[10px] font-bold text-estate-muted">{userLabel}</p>
                        <p className="mt-2 text-[11px] font-semibold leading-relaxed text-estate-ink">{log.message}</p>
                        {log.logType === 'system' && (log.method || log.route) && (
                          <p className="mt-1 truncate text-[9px] font-bold uppercase tracking-wide text-estate-muted">
                            {[log.method, log.route].filter(Boolean).join(' ')}
                          </p>
                        )}
                      </div>
                      <div className={`${rtl ? 'text-left' : 'text-right'} shrink-0`}>
                        <p className="text-[9px] font-black uppercase text-estate-muted">{formatDate(log.createdAt)}</p>
                        <p className={`mt-2 text-[9px] font-black uppercase ${log.status === 'success' || log.level !== 'error' ? 'text-emerald-700' : 'text-red-600'}`}>
                          {log.status || log.level || t('status', lang)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Account Section */}
        <section className="estate-panel p-6 rounded-lg border border-red-100">
          <div className="flex items-center gap-2 mb-4 text-red-600">
            <User size={18} />
            <h3 className="font-black text-[10px] uppercase tracking-widest">{t('account', lang)}</h3>
          </div>
          <button onClick={onLogout} className="w-full py-4 border-2 border-red-100 text-red-600 rounded-xl font-bold flex items-center justify-center gap-3 hover:bg-red-50 transition-all">
            <LogOut size={20} />
            <span className="text-sm uppercase tracking-wider">{t('logout', lang)}</span>
          </button>
        </section>

        {/* Exchange Rates */}
        <section className="estate-panel p-6 rounded-lg">
          <h3 className="font-black text-[10px] text-gray-400 uppercase tracking-widest mb-4 border-b pb-2">{t('exchange_rates', lang)}</h3>
          <div className="space-y-4 mb-6">
            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase mb-1">1 USD = NIS</label>
              <input type="number" step="0.01" value={rates['USD']} onChange={e => handleChange('USD', e.target.value)} className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-bold text-sm" />
            </div>
            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase mb-1">1 EUR = NIS</label>
              <input type="number" step="0.01" value={rates['EUR']} onChange={e => handleChange('EUR', e.target.value)} className="w-full p-2.5 bg-gray-50 rounded-xl border border-gray-200 font-bold text-sm" />
            </div>
          </div>
          <div className="bg-[#f6f0e4] p-4 rounded-lg border border-[#dcc8a5] flex gap-2">
             <input type="text" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder={t('currency_api_key', lang)} className="flex-1 p-2 bg-white border border-brand-200 rounded-lg text-[10px] font-mono" />
             <button onClick={handleSync} disabled={isSyncing} className="px-3 py-2 bg-estate-navy text-[#fbf3df] rounded-lg shadow-sm">
               {isSyncing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
             </button>
          </div>
        </section>

        <div className="pt-2 flex flex-col gap-3">
          <button onClick={handleSave} className="w-full py-4 bg-estate-navy text-[#fbf3df] rounded-lg font-bold shadow-lg shadow-estate-navy/20 flex items-center justify-center gap-2">
            <Save size={18} />
            <span>{t('save_all_changes', lang)}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

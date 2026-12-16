import React, { useState } from 'react';
import devApi from '../api/devApi';
import { useDeveloperAuth } from '../context/DeveloperAuthContext';
import { StatusBadge } from '../components/DevUI';
import { ShieldCheck, KeyRound, Lock, CheckCircle2, X } from 'lucide-react';

export default function DevSecurityPage() {
  const { developer, refreshSession } = useDeveloperAuth();
  const [setupData, setSetupData] = useState(null);
  const [code, setCode] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const handleStartMfaSetup = async () => {
    setBusy(true);
    try {
      const res = await devApi.post('/auth/mfa/setup');
      setSetupData(res.data?.data);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Failed to initialize MFA setup' });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmMfa = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await devApi.post('/auth/mfa/confirm', { code });
      setSetupData(null);
      setCode('');
      await refreshSession();
      setToast({ type: 'success', text: 'Two-factor authentication (TOTP) enabled for Developer Control Center.' });
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Invalid verification code' });
    } finally {
      setBusy(false);
    }
  };

  const handleDisableMfa = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await devApi.post('/auth/mfa/disable', { code: disableCode });
      setDisableCode('');
      await refreshSession();
      setToast({ type: 'success', text: 'MFA disabled.' });
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Failed to disable MFA' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
          Security &amp; MFA
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          Manage TOTP two-factor authentication, active developer session, and security controls
        </p>
      </div>

      {toast && (
        <div className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
          toast.type === 'error'
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 text-rose-700'
            : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 text-emerald-700'
        }`}>
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Session Details */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#4f6bf7]" /> Active Developer Session
            </h2>
            <StatusBadge status="active" label="HTTP-Only Cookie" />
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-500">Developer Identity</span>
              <span className="font-bold">{developer?.email}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-500">Session ID</span>
              <span className="font-mono text-[11px]">{developer?.sessionId}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-500">Session Expires</span>
              <span className="font-semibold">
                {developer?.expiresAt ? new Date(developer.expiresAt).toLocaleString() : '—'}
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-500">CSRF Protection</span>
              <StatusBadge status="enabled" label="Double-Submit + Timing-Safe" />
            </div>
          </div>
        </div>

        {/* TOTP MFA Configuration */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#4f6bf7]" /> Two-Factor Authentication (TOTP)
            </h2>
            <StatusBadge status={developer?.mfaEnabled ? 'enabled' : 'warn'} label={developer?.mfaEnabled ? 'Enabled' : 'Not Configured'} />
          </div>

          {!developer?.mfaEnabled && !setupData && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Protect the Developer Control Center with a 6-digit authenticator code (Google Authenticator, 1Password, Authy).
              </p>
              <button
                onClick={handleStartMfaSetup}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4f6bf7] hover:bg-blue-600 text-white text-xs font-bold cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" /> Configure TOTP MFA
              </button>
            </div>
          )}

          {setupData && (
            <form onSubmit={handleConfirmMfa} className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <p className="font-bold">1. Add this Base32 Secret to your Authenticator App:</p>
                <p className="font-mono text-sm font-bold text-[#4f6bf7] select-all break-all">{setupData.secret}</p>
                <p className="text-[11px] text-slate-400 break-all">URI: {setupData.otpauthUri}</p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit code"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
                <button
                  type="submit"
                  disabled={busy || code.length !== 6}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  Verify &amp; Enable
                </button>
              </div>
            </form>
          )}

          {developer?.mfaEnabled && (
            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                <span>TOTP MFA is active ({developer.mfaSource === 'env' ? 'Enforced via ENV' : 'Configured in DB'}).</span>
              </div>
              {developer.mfaSource !== 'env' && (
                <form onSubmit={handleDisableMfa} className="flex gap-2 pt-2">
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={disableCode}
                    onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="6-digit code to disable"
                    className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                  />
                  <button
                    type="submit"
                    disabled={busy || disableCode.length !== 6}
                    className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    Disable MFA
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

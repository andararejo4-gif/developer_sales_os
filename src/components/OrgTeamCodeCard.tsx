import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, UserPlus } from 'lucide-react';
import { loadAuthSession } from '../lib/auth/dummy-accounts';

interface OrgTeamCodeCardProps {
  role: 'SM' | 'SE';
  onLinked?: () => void;
}

export const OrgTeamCodeCard: React.FC<OrgTeamCodeCardProps> = ({ role, onLinked }) => {
  const [teamCode, setTeamCode] = useState('');
  const [supervisorEmail, setSupervisorEmail] = useState('');
  const [supervisorName, setSupervisorName] = useState<string | null>(null);
  const [seMembers, setSeMembers] = useState<Array<{ email: string; name: string; teamCode: string }>>([]);
  const [otherSms, setOtherSms] = useState<Array<{ email: string; name: string; teamCode: string }>>([]);
  const [availableSms, setAvailableSms] = useState<Array<{ email: string; name: string; teamCode: string }>>([]);
  const [inputCode, setInputCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadCode = useCallback(async () => {
    const session = loadAuthSession();
    const headers: Record<string, string> = {};
    if (session?.token) headers.Authorization = `Bearer ${session.token}`;
    try {
      const res = await fetch('/api/org/team-code', {
        credentials: 'include',
        headers,
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setTeamCode(String(json.teamCode || ''));
        setSupervisorEmail(String(json.supervisorEmail || ''));
        setSupervisorName(json.supervisorName ? String(json.supervisorName) : null);
        setSeMembers(Array.isArray(json.seMembers) ? json.seMembers : []);
        setOtherSms(Array.isArray(json.otherSms) ? json.otherSms : []);
        setAvailableSms(Array.isArray(json.availableSms) ? json.availableSms : []);
      }
    } catch {
      /* abaikan bila offline */
    }
  }, []);

  useEffect(() => {
    void loadCode();
    const handleFocus = () => {
      void loadCode();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [loadCode]);

  const handleCopy = async () => {
    if (!teamCode) return;
    try {
      await navigator.clipboard.writeText(teamCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* abaikan */
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const clean = inputCode.trim().toUpperCase();
    if (!clean) {
      setFeedback({
        type: 'err',
        text: role === 'SM' ? 'Masukkan kode SE terlebih dahulu.' : 'Masukkan kode SM terlebih dahulu.',
      });
      return;
    }
    const session = loadAuthSession();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (session?.token) headers.Authorization = `Bearer ${session.token}`;

    setSubmitting(true);
    setFeedback(null);
    const endpoint = role === 'SM' ? '/api/org/invite-se' : '/api/org/join-sm';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ code: clean }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setInputCode('');
        setFeedback({
          type: 'ok',
          text:
            role === 'SM'
              ? `SE ${json.targetName} (${json.seEmail}) berhasil dihubungkan ke tim Anda.`
              : `Berhasil bergabung ke SM ${json.targetName} (${json.smEmail}).`,
        });
        await loadCode();
        onLinked?.();
      } else {
        setFeedback({ type: 'err', text: json.error || 'Kode tidak valid.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Gagal menghubungi server.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnlinkOrReassign = async (params: {
    seEmail?: string;
    seName?: string;
    nextSmEmail?: string;
    nextSmName?: string;
  }) => {
    if (submitting) return;
    const confirmMsg = params.nextSmEmail
      ? role === 'SM'
        ? `Peringatan: Anda akan mengalihkan SE ${params.seName || params.seEmail} ke SM ${params.nextSmName || params.nextSmEmail}. SE ini tidak lagi berada di bawah tim Anda. Lanjutkan?`
        : `Peringatan: Anda akan berpindah ke SM ${params.nextSmName || params.nextSmEmail}. Lanjutkan?`
      : role === 'SM'
      ? `Peringatan: Anda akan melepas SE ${params.seName || params.seEmail} dari tim Anda. Lanjutkan?`
      : `Peringatan: Anda akan memutus tautan dari SM ${supervisorName || supervisorEmail}. Anda perlu bergabung ke SM lain setelahnya. Lanjutkan?`;

    if (!window.confirm(confirmMsg)) return;

    const session = loadAuthSession();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (session?.token) headers.Authorization = `Bearer ${session.token}`;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/org/unlink-sm', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          seEmail: params.seEmail,
          nextSmEmail: params.nextSmEmail,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setFeedback({
          type: 'ok',
          text: params.nextSmEmail
            ? `SE ${json.seName} berhasil dialihkan ke SM ${json.nextSmName || json.nextSmEmail}.`
            : role === 'SM'
            ? `SE ${json.seName} telah dilepas dari tim Anda.`
            : 'Tautan dengan SM telah dilepas.',
        });
        await loadCode();
        onLinked?.();
      } else {
        setFeedback({ type: 'err', text: json.error || 'Gagal memperbarui relasi SE & SM.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Gagal menghubungi server.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-white border border-warmborder rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-xl bg-amber-50 border border-amber-200 text-terracotta grid place-items-center shrink-0">
            <KeyRound className="size-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-terracotta">
              Kode Unik Tim {role}
            </p>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="font-mono text-base font-extrabold text-espresso tracking-wider">
                {teamCode || '...'}
              </span>
              {teamCode && (
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="px-2.5 py-1 rounded-lg bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso inline-flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="size-3.5 text-olive" /> : <Copy className="size-3.5" />}
                  <span>{copied ? 'Tersalin' : 'Salin'}</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <p className="text-[11px] text-warmmuted">
                {role === 'SM'
                  ? 'Bagikan kode ini ke SE yang sudah punya akun untuk bergabung, atau masukkan kode SE di sebelah kanan.'
                  : supervisorEmail
                  ? `Terhubung ke SM: ${supervisorName || supervisorEmail} (${supervisorEmail})`
                  : 'Belum terhubung ke SM. Masukkan kode unik SM Anda di sebelah kanan atau berikan kode SE Anda ke SM.'}
              </p>
              {role === 'SE' && supervisorEmail && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleUnlinkOrReassign({})}
                  className="px-2 py-0.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold cursor-pointer disabled:opacity-50"
                >
                  Lepas dari SM
                </button>
              )}
              {role === 'SE' && availableSms.length > 0 && (
                <select
                  value=""
                  disabled={submitting}
                  onChange={(e) => {
                    const nextSmEmail = e.target.value;
                    if (!nextSmEmail) return;
                    const sm = availableSms.find((s) => s.email.toLowerCase() === nextSmEmail.toLowerCase());
                    void handleUnlinkOrReassign({ nextSmEmail, nextSmName: sm?.name });
                  }}
                  className="h-6 px-2 rounded-md border border-warmborder bg-white text-[10px] font-semibold text-espresso"
                >
                  <option value="">{supervisorEmail ? 'Pindah ke SM lain...' : 'Pilih SM di Tenant...'}</option>
                  {availableSms
                    .filter((s) => s.email.toLowerCase() !== supervisorEmail.toLowerCase())
                    .map((s) => (
                      <option key={s.email} value={s.email}>
                        {s.name} ({s.teamCode || s.email})
                      </option>
                    ))}
                </select>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2 w-full lg:w-auto">
          <input
            type="text"
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value.toUpperCase())}
            placeholder={role === 'SM' ? 'Kode SE (cth: SE-A1B2C3)' : 'Kode SM (cth: SM-A1B2C3)'}
            className="h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs font-mono font-bold text-espresso uppercase focus:border-terracotta focus:outline-none w-full sm:w-52"
          />
          <button
            type="submit"
            disabled={submitting}
            className="h-9 px-3.5 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
          >
            <UserPlus className="size-3.5" />
            <span>{submitting ? 'Memproses...' : role === 'SM' ? 'Undang SE' : 'Gabung SM'}</span>
          </button>
        </form>
      </div>

      {role === 'SM' && seMembers.length > 0 && (
        <div className="pt-3 border-t border-warmborder/70 space-y-2">
          <div className="text-[11px] font-bold text-espresso flex items-center justify-between">
            <span>SE di Bawah Tim Anda ({seMembers.length})</span>
            <span className="font-normal text-warmmuted">Dapat dilepas atau dialihkan ke SM lain dalam tenant ini</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {seMembers.map((se) => (
              <div
                key={se.email}
                className="p-2.5 rounded-xl border border-warmborder bg-sandstone/30 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-espresso truncate">{se.name}</div>
                  <div className="text-[11px] text-warmmuted truncate">
                    {se.email} {se.teamCode ? `· ${se.teamCode}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {otherSms.length > 0 && (
                    <select
                      value=""
                      disabled={submitting}
                      onChange={(e) => {
                        const nextSmEmail = e.target.value;
                        if (!nextSmEmail) return;
                        const sm = otherSms.find((s) => s.email.toLowerCase() === nextSmEmail.toLowerCase());
                        void handleUnlinkOrReassign({
                          seEmail: se.email,
                          seName: se.name,
                          nextSmEmail,
                          nextSmName: sm?.name,
                        });
                      }}
                      className="h-7 px-2 rounded-lg border border-warmborder bg-white text-[11px] font-semibold text-espresso"
                    >
                      <option value="">Alihkan ke SM...</option>
                      {otherSms.map((sm) => (
                        <option key={sm.email} value={sm.email}>
                          {sm.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleUnlinkOrReassign({ seEmail: se.email, seName: se.name })}
                    className="h-7 px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Lepas SE
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </section>
  );
};

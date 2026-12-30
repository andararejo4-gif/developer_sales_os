import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import {
  loginWithServer,
  registerPartnerWithServer,
  verifyMfaWithServer,
  type MfaChallenge,
} from '../../lib/auth/dummy-accounts';
import type { RoleKey } from '../../data';
import { parsePartnerSignupQuery } from '../../lib/auth/partner-signup-query';

export const CUSTOMER_SESSION_STORAGE_KEY = 'dsos_customer_session_v1';

interface LoginPageProps {
  initialTab?: 'staff' | 'customer';
  onSuccessStaffLogin?: (role: RoleKey) => void;
  onSuccessCustomerLogin?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  initialTab = 'staff',
  onSuccessStaffLogin,
  onSuccessCustomerLogin,
}) => {
  const signupQuery = typeof window !== 'undefined'
    ? parsePartnerSignupQuery(window.location.search, window.location.hash)
    : { tab: null, partnerRole: 'SALES_PARTNER' as const, signupOrigin: null };
  const [tab, setTab] = useState<'staff' | 'customer' | 'mitra'>(() => signupQuery.tab || initialTab);

  // Staff / Developer / Platform login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallenge | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpAccepted, setOtpAccepted] = useState(false);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const otpCode = otpDigits.join('');

  useEffect(() => {
    if (mfaChallenge && !otpAccepted) {
      const t = setTimeout(() => otpInputRefs.current[0]?.focus(), 140);
      return () => clearTimeout(t);
    }
  }, [mfaChallenge, otpAccepted]);

  // Customer login (nomor HP tanpa OTP sementara)
  const [phone, setPhone] = useState('');

  // Partner signup (Sales Partner / Referral Partner)
  const [partnerRole, setPartnerRole] = useState<'SALES_PARTNER' | 'REFERRAL_PARTNER'>(signupQuery.partnerRole);
  const signupOrigin = signupQuery.signupOrigin;
  const [partnerName, setPartnerName] = useState('');
  const [partnerEmail, setPartnerEmail] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [partnerPassword, setPartnerPassword] = useState('');
  const [partnerSeCode, setPartnerSeCode] = useState('');
  const [showPartnerPassword, setShowPartnerPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const result = await loginWithServer(email, password);
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }
      if (result.requiresMfa) {
        setMfaChallenge(result.challenge);
        setOtpDigits(['', '', '', '', '', '']);
        setOtpAccepted(false);
        return;
      }
      if (onSuccessStaffLogin) {
        onSuccessStaffLogin(result.session.role);
      } else {
        window.location.href = '/';
      }
    } finally {
      setBusy(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaChallenge || otpCode.length < 6) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await verifyMfaWithServer(mfaChallenge.challengeId, otpCode.trim());
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setOtpAccepted(true);
      setTimeout(() => {
        if (onSuccessStaffLogin) {
          onSuccessStaffLogin(res.session.role);
        } else {
          window.location.href = '/';
        }
      }, 650);
    } finally {
      setBusy(false);
    }
  };

  const handleOtpDigitChange = (idx: number, rawVal: string) => {
    const clean = rawVal.replace(/\D/g, '');
    if (clean.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6; i++) {
        next[i] = clean[i] || '';
      }
      setOtpDigits(next);
      const focusIdx = Math.min(clean.length, 5);
      otpInputRefs.current[focusIdx]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 5) {
      otpInputRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpInputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      otpInputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 5) {
      otpInputRefs.current[idx + 1]?.focus();
    }
  };

  const handleCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await fetch('/api/customer/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || 'Gagal masuk menggunakan nomor telepon.');
        return;
      }
      localStorage.setItem(
        CUSTOMER_SESSION_STORAGE_KEY,
        JSON.stringify({ token: json.token, customer: json.customer })
      );
      if (onSuccessCustomerLogin) {
        onSuccessCustomerLogin();
      } else {
        window.location.href = '/portal';
      }
    } catch {
      setErrorMsg('Kesalahan jaringan saat menghubungi server.');
    } finally {
      setBusy(false);
    }
  };

  const handlePartnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const result = await registerPartnerWithServer({
        partnerRole,
        name: partnerName,
        email: partnerEmail,
        phone: partnerPhone,
        password: partnerPassword,
        seTeamCode: partnerSeCode.trim() || undefined,
        signupOrigin: signupOrigin || undefined,
      });
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }
      if (onSuccessStaffLogin) {
        onSuccessStaffLogin(result.session.role);
      } else {
        window.location.href = '/';
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-clay-root min-h-dvh text-[#0b2a1f] flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-[1060px] mx-auto px-4 sm:px-8 pt-5 sm:pt-7 flex items-center justify-between gap-3">
        <a href="/" className="flex items-center gap-3 min-w-0">
          <span className="auth-clay-green size-10 rounded-[13px] grid place-items-center text-[13px] font-semibold tracking-wide shrink-0">
            DS
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.015em] text-[#092a1e] truncate">
            Developer Sales OS
          </span>
        </a>
        <a
          href="/"
          className="auth-clay-ghost inline-flex min-h-[44px] items-center gap-2 px-4 text-[13px] font-medium text-[#183b2c] shrink-0"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Beranda</span>
        </a>
      </header>

      {/* Main Content di atas kanvas gradasi mulus 40% hijau -> 60% putih */}
      <main className="flex-1 w-full max-w-[1060px] mx-auto px-4 sm:px-8 py-6 sm:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px] items-center gap-7 lg:gap-12 xl:gap-16">
          {/* Kolom Editorial Kiri (tanpa foto, menyatu dengan gradasi 40% hijau) */}
          <section className="max-w-[520px] mx-auto lg:mx-0 w-full space-y-5">
            <div className="space-y-3 text-center lg:text-left">
              <h2 className="text-[clamp(1.5rem,2.7vw,2.35rem)] font-semibold leading-[1.16] tracking-[-0.025em] text-[#08281d]">
                Kelola penjualan properti lebih terukur.
              </h2>
              <p className="text-[14px] sm:text-[15px] leading-relaxed text-[#355649] max-w-[44ch] mx-auto lg:mx-0">
                Satu ruang kerja terintegrasi untuk developer, calon pembeli, dan mitra perbankan KPR.
              </p>
            </div>

            <div className="hidden md:block auth-clay-editorial rounded-[22px] p-5 sm:p-6">
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 text-[13px] text-[#17392b]">
                <li className="flex items-start gap-3.5">
                  <span className="auth-clay-icon size-10 rounded-[12px] grid place-items-center shrink-0">
                    <ShieldCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div>
                    <div className="font-semibold text-[#0b2a1f]">Isolasi Data Per Tenant</div>
                    <p className="text-[12px] leading-relaxed text-[#446356] mt-0.5">
                      Setiap proyek dan dokumen pembeli terpisah serta terenkripsi.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3.5">
                  <span className="auth-clay-icon size-10 rounded-[12px] grid place-items-center shrink-0">
                    <Building2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div>
                    <div className="font-semibold text-[#0b2a1f]">Satu Alur Prospek hingga Akad</div>
                    <p className="text-[12px] leading-relaxed text-[#446356] mt-0.5">
                      Sinkron antara tim sales, portal pembeli, dan verifikasi KPR bank.
                    </p>
                  </div>
                </li>
              </ul>
            </div>
          </section>

          {/* Kartu Form Login Utama (bergradasi halus putih -> mint-putih) */}
          <section className="w-full max-w-[460px] md:max-w-[520px] lg:max-w-none mx-auto auth-clay-surface rounded-[26px] p-5 sm:p-7 lg:p-8">
            <div className="mb-6">
              <h1 className="text-[clamp(1.375rem,2vw,1.7rem)] font-semibold leading-tight tracking-[-0.02em] text-[#08281d]">
                {tab === 'mitra' ? 'Daftar sebagai Mitra' : 'Selamat Datang Kembali'}
              </h1>
              <p className="text-[13px] sm:text-[14px] leading-relaxed text-[#476357] mt-1.5">
                {tab === 'staff'
                  ? 'Masuk dengan akun tim developer, mitra bank, atau admin IT.'
                  : tab === 'customer'
                  ? 'Masukkan nomor telepon atau WhatsApp yang terdaftar pada pemesanan.'
                  : 'Daftar sebagai Sales Partner atau Referral Partner — terpisah dari akun developer.'}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Jenis akun"
              className="auth-clay-soft grid grid-cols-3 gap-1.5 p-1.5 rounded-[16px] mb-6"
            >
              <button
                type="button"
                role="tab"
                id="login-tab-staff"
                aria-selected={tab === 'staff'}
                aria-controls="login-panel-staff"
                onClick={() => {
                  setTab('staff');
                  setErrorMsg(null);
                }}
                className={`min-h-[44px] px-3 rounded-[12px] text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                  tab === 'staff'
                    ? 'auth-clay-tab-active'
                    : 'text-[#486357] hover:text-[#0b4a36]'
                }`}
              >
                <Building2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Tim / Bank</span>
              </button>
              <button
                type="button"
                role="tab"
                id="login-tab-customer"
                aria-selected={tab === 'customer'}
                aria-controls="login-panel-customer"
                onClick={() => {
                  setTab('customer');
                  setErrorMsg(null);
                }}
                className={`min-h-[44px] px-3 rounded-[12px] text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                  tab === 'customer'
                    ? 'auth-clay-tab-active'
                    : 'text-[#486357] hover:text-[#0b4a36]'
                }`}
              >
                <Phone className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Pembeli</span>
              </button>
              <button
                type="button"
                role="tab"
                id="login-tab-mitra"
                aria-selected={tab === 'mitra'}
                aria-controls="login-panel-mitra"
                onClick={() => {
                  setTab('mitra');
                  setErrorMsg(null);
                }}
                className={`min-h-[44px] px-3 rounded-[12px] text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                  tab === 'mitra'
                    ? 'auth-clay-tab-active'
                    : 'text-[#486357] hover:text-[#0b4a36]'
                }`}
              >
                <UserPlus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Mitra</span>
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-[14px] border border-[#f0c7c7] bg-[#fdf3f3] px-4 py-3 mb-5 text-[13px] font-medium text-[#8a2626] flex items-start gap-2.5"
              >
                <AlertCircle className="size-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                <span className="leading-snug">{errorMsg}</span>
              </div>
            )}

            {tab === 'staff' && !mfaChallenge && (
              <form
                id="login-panel-staff"
                role="tabpanel"
                aria-labelledby="login-tab-staff"
                onSubmit={handleStaffSubmit}
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-[13px] font-medium text-[#17392b] mb-1.5"
                  >
                    Alamat email
                  </label>
                  <div className="relative">
                    <Mail
                      className="size-4 text-[#5e786c] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      inputMode="email"
                      enterKeyHint="next"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@perusahaan.co.id"
                      className="auth-clay-input w-full min-h-[50px] pl-11 pr-4 text-[15px]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-[13px] font-medium text-[#17392b] mb-1.5"
                  >
                    Kata sandi
                  </label>
                  <div className="relative">
                    <Lock
                      className="size-4 text-[#5e786c] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      enterKeyHint="go"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="auth-clay-input w-full min-h-[50px] pl-11 pr-12 text-[15px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 size-11 grid place-items-center rounded-[12px] text-[#476357] hover:text-[#0b4a36] hover:bg-[#eef6f2] transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <Eye className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="auth-clay-btn w-full min-h-[50px] mt-1 text-[15px] font-medium inline-flex items-center justify-center gap-2"
                >
                  {busy ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <LogIn className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{busy ? 'Memproses...' : 'Masuk ke Workspace'}</span>
                </button>

                <div className="pt-5 border-t border-[#e1ece6] text-center text-[13px] text-[#476357] space-y-1.5">
                  <div>
                    Belum punya akun developer?{' '}
                    <a
                      href="/daftar/platinum"
                      className="inline-block py-1 font-semibold text-[#0d5e43] underline-offset-2 hover:underline"
                    >
                      Daftar Developer
                    </a>
                    {' · '}
                    <button
                      type="button"
                      onClick={() => {
                        setTab('mitra');
                        setErrorMsg(null);
                      }}
                      className="inline-block py-1 font-semibold text-[#8a5a12] hover:underline underline-offset-2"
                    >
                      Daftar Mitra (SP / Referral)
                    </button>
                  </div>
                  <div>
                    <a
                      href="/bank"
                      className="inline-block py-1 font-medium text-[#476357] hover:text-[#0b4a36] underline-offset-2 hover:underline"
                    >
                      Akses Portal Bank / BPR
                    </a>
                  </div>
                </div>
              </form>
            )}

            {tab === 'staff' && mfaChallenge && (
              <form onSubmit={handleMfaSubmit} className="space-y-4">
                <div className="auth-clay-soft rounded-[14px] p-4 text-[13px] leading-relaxed text-[#17392b] flex items-start gap-2.5">
                  <ShieldCheck className="size-4 shrink-0 mt-0.5 text-[#0d5e43]" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    {otpAccepted
                      ? 'Kode diterima. Mengarahkan ke workspace...'
                      : 'Masukkan kode 6 digit Authenticator (2FA) untuk akun Anda.'}
                  </span>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-otp-0"
                      className="block text-[13px] font-medium text-[#17392b]"
                    >
                      Kode 2FA
                    </label>
                    {otpAccepted && (
                      <span className="text-[12px] font-semibold text-[#0d5e43] inline-flex items-center gap-1">
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        <span>Kode diterima</span>
                      </span>
                    )}
                  </div>

                  {otpAccepted ? (
                    <div className="dsos-otp-joined auth-clay-input w-full min-h-[50px] px-4 flex items-center justify-between border-2 border-[#0d5e43] bg-[#eef8f3] text-[#08281d]">
                      <span className="font-mono text-[16px] font-semibold tracking-[0.22em]">
                        {otpDigits.join(' ')}
                      </span>
                      <CheckCircle2 className="size-5 text-[#0d5e43] shrink-0" aria-hidden="true" />
                    </div>
                  ) : (
                    <div
                      className="grid grid-cols-6 gap-2"
                      onPaste={(e) => {
                        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
                        if (!pasted) return;
                        e.preventDefault();
                        handleOtpDigitChange(0, pasted);
                      }}
                    >
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          id={`login-otp-${idx}`}
                          ref={(el) => {
                            otpInputRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                          maxLength={6}
                          required
                          aria-label={`Digit ${idx + 1} kode 2FA`}
                          value={digit}
                          onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                          style={{ '--otp-idx': idx, '--otp-i': idx } as React.CSSProperties}
                          className="dsos-otp-split-box auth-clay-input h-[50px] w-full text-center font-mono text-[17px] font-semibold px-0"
                        />
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={busy || otpAccepted || otpCode.length < 6}
                  className="auth-clay-btn w-full min-h-[50px] text-[15px] font-medium inline-flex items-center justify-center gap-2"
                >
                  {(busy || otpAccepted) && <Loader2 className="size-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />}
                  <span>
                    {otpAccepted ? 'Sedang masuk...' : busy ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={otpAccepted}
                  onClick={() => {
                    setMfaChallenge(null);
                    setOtpDigits(['', '', '', '', '', '']);
                    setOtpAccepted(false);
                    setErrorMsg(null);
                  }}
                  className="auth-clay-ghost w-full min-h-[44px] text-[13px] font-medium text-[#17392b] inline-flex items-center justify-center gap-2"
                >
                  <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Kembali ke login</span>
                </button>
              </form>
            )}

            {tab === 'customer' && (
              <form
                id="login-panel-customer"
                role="tabpanel"
                aria-labelledby="login-tab-customer"
                onSubmit={handleCustomerSubmit}
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="login-phone"
                    className="block text-[13px] font-medium text-[#17392b] mb-1.5"
                  >
                    Nomor telepon / WhatsApp
                  </label>
                  <div className="relative">
                    <Phone
                      className="size-4 text-[#5e786c] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <input
                      id="login-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      inputMode="tel"
                      enterKeyHint="go"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="085712006320 atau +6285712006320"
                      className="auth-clay-input w-full min-h-[50px] pl-11 pr-4 text-[15px]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="auth-clay-btn w-full min-h-[50px] text-[15px] font-medium inline-flex items-center justify-center gap-2"
                >
                  {busy ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <LogIn className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{busy ? 'Mencari Pesanan...' : 'Masuk Portal Pembeli'}</span>
                </button>
              </form>
            )}

            {tab === 'mitra' && (
              <form
                id="login-panel-mitra"
                role="tabpanel"
                aria-labelledby="login-tab-mitra"
                onSubmit={handlePartnerSubmit}
                className="space-y-4"
              >
                <div className="auth-clay-soft rounded-[14px] p-3.5 space-y-2.5">
                  <span className="block text-[12px] font-semibold text-[#17392b]">
                    Pilih jenis kemitraan *
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPartnerRole('SALES_PARTNER')}
                      className={`p-3 rounded-[12px] border text-left transition-colors ${
                        partnerRole === 'SALES_PARTNER'
                          ? 'bg-[#0b4a36] text-white border-[#0b4a36]'
                          : 'bg-white text-[#17392b] border-[#d6e5dd] hover:border-[#0b4a36]'
                      }`}
                    >
                      <span className="text-[13px] font-semibold block">Sales Partner</span>
                      <span
                        className={`text-[11px] block mt-0.5 ${
                          partnerRole === 'SALES_PARTNER' ? 'text-white/80' : 'text-[#476357]'
                        }`}
                      >
                        Komisi 1,5% · Jual aktif lintas proyek
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPartnerRole('REFERRAL_PARTNER')}
                      className={`p-3 rounded-[12px] border text-left transition-colors ${
                        partnerRole === 'REFERRAL_PARTNER'
                          ? 'bg-[#0b4a36] text-white border-[#0b4a36]'
                          : 'bg-white text-[#17392b] border-[#d6e5dd] hover:border-[#0b4a36]'
                      }`}
                    >
                      <span className="text-[13px] font-semibold block">Referral Partner</span>
                      <span
                        className={`text-[11px] block mt-0.5 ${
                          partnerRole === 'REFERRAL_PARTNER' ? 'text-white/80' : 'text-[#476357]'
                        }`}
                      >
                        Komisi 0,5% · Titip kenalan / relasi
                      </span>
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="partner-name" className="block text-[13px] font-medium text-[#17392b] mb-1.5">
                    Nama lengkap
                  </label>
                  <div className="relative">
                    <User
                      className="size-4 text-[#5e786c] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <input
                      id="partner-name"
                      type="text"
                      required
                      value={partnerName}
                      onChange={(e) => setPartnerName(e.target.value)}
                      placeholder="Contoh: Abdul Aziz"
                      className="auth-clay-input w-full min-h-[50px] pl-11 pr-4 text-[15px]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="partner-email" className="block text-[13px] font-medium text-[#17392b] mb-1.5">
                    Email login
                  </label>
                  <div className="relative">
                    <Mail
                      className="size-4 text-[#5e786c] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <input
                      id="partner-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={partnerEmail}
                      onChange={(e) => setPartnerEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="auth-clay-input w-full min-h-[50px] pl-11 pr-4 text-[15px]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="partner-phone" className="block text-[13px] font-medium text-[#17392b] mb-1.5">
                    No. WhatsApp aktif
                  </label>
                  <div className="relative">
                    <Phone
                      className="size-4 text-[#5e786c] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <input
                      id="partner-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={partnerPhone}
                      onChange={(e) => setPartnerPhone(e.target.value)}
                      placeholder="08123456789"
                      className="auth-clay-input w-full min-h-[50px] pl-11 pr-4 text-[15px]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="partner-password" className="block text-[13px] font-medium text-[#17392b] mb-1.5">
                    Kata sandi baru (min. 8 karakter)
                  </label>
                  <div className="relative">
                    <Lock
                      className="size-4 text-[#5e786c] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <input
                      id="partner-password"
                      type={showPartnerPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={partnerPassword}
                      onChange={(e) => setPartnerPassword(e.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="auth-clay-input w-full min-h-[50px] pl-11 pr-12 text-[15px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPartnerPassword((v) => !v)}
                      aria-label={showPartnerPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 size-11 grid place-items-center rounded-[12px] text-[#476357] hover:text-[#0b4a36] hover:bg-[#eef6f2] transition-colors"
                    >
                      {showPartnerPassword ? (
                        <EyeOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <Eye className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="partner-se-code" className="block text-[13px] font-medium text-[#17392b] mb-1.5">
                    Kode SE Pembina{signupOrigin ? ' (opsional)' : ''}
                  </label>
                  <input
                    id="partner-se-code"
                    type="text"
                    value={partnerSeCode}
                    onChange={(e) => setPartnerSeCode(e.target.value.toUpperCase())}
                    placeholder={signupOrigin ? 'Kosongkan jika belum punya kode SE' : 'Contoh: SE-55201A (dari SE pembina Anda)'}
                    required={!signupOrigin}
                    className="auth-clay-input w-full min-h-[50px] px-4 font-mono text-[15px]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="auth-clay-btn w-full min-h-[50px] text-[15px] font-medium inline-flex items-center justify-center gap-2"
                >
                  {busy ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <UserPlus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>
                    {busy
                      ? 'Mendaftarkan Akun Mitra...'
                      : partnerRole === 'SALES_PARTNER'
                      ? 'Daftar Sebagai Sales Partner'
                      : 'Daftar Sebagai Referral Partner'}
                  </span>
                </button>

                <div className="pt-5 border-t border-[#e1ece6] text-center text-[13px] text-[#476357]">
                  Sudah punya akun mitra? Masuk lewat tab Tim / Bank —{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setTab('staff');
                      setErrorMsg(null);
                    }}
                    className="inline-block py-1 font-semibold text-[#0d5e43] underline-offset-2 hover:underline"
                  >
                    Masuk di sini
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </main>

      <footer className="w-full max-w-[1060px] mx-auto px-4 sm:px-8 pb-6 text-[12px] text-[#527063] text-center lg:text-left">
        &copy; {new Date().getFullYear()} Developer Sales OS &middot; Multi-Tenant Property Platform
      </footer>
    </div>
  );
};

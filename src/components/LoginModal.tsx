import React, { useState } from "react";
import {
  X,
  LogIn,
  Lock,
  Mail,
  AlertCircle,
  Eye,
  EyeOff,
  Building2,
  User,
  Phone,
  UserPlus,
  ShieldCheck,
  KeyRound,
} from "lucide-react";
import {
  loginWithServer,
  registerPartnerWithServer,
  verifyMfaWithServer,
  type MfaChallenge,
} from "../lib/auth/dummy-accounts";
import type { RoleKey } from "../data";

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessLogin?: (role: RoleKey) => void;
  defaultMode?: "login" | "signup" | "partner_signup";
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onSuccessLogin,
  defaultMode = "login",
}) => {
  const [mode, setMode] = useState<"login" | "signup" | "partner_signup" | "mfa">(defaultMode);

  // Login form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Pilihan paket untuk diarahkan ke alur pendaftaran & pembayaran resmi (/daftar/:plan)
  const [selectedDeveloperPlan, setSelectedDeveloperPlan] = useState<'gold' | 'platinum' | 'diamond'>('platinum');

  // Partner signup form state (Terpisah dari pendaftaran Developer)
  const [partnerRole, setPartnerRole] = useState<'SALES_PARTNER' | 'REFERRAL_PARTNER'>('SALES_PARTNER');
  const [partnerName, setPartnerName] = useState("");
  const [partnerEmail, setPartnerEmail] = useState("");
  const [partnerPhone, setPartnerPhone] = useState("");
  const [partnerPassword, setPartnerPassword] = useState("");
  const [partnerSeCode, setPartnerSeCode] = useState("");
  const [showPartnerPassword, setShowPartnerPassword] = useState(false);
  const [partnerSubmitting, setPartnerSubmitting] = useState(false);

  // MFA form state
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallenge | null>(null);
  const [otpCode, setOtpCode] = useState("");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attemptInfo, setAttemptInfo] = useState<{
    remainingAttempts?: number;
    maxAttempts?: number;
    isLastAttempt?: boolean;
  } | null>(null);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setAttemptInfo(null);
    const result = await loginWithServer(email, password);
    if (!result.ok) {
      setErrorMsg(result.error);
      if (typeof result.remainingAttempts === 'number') {
        setAttemptInfo({
          remainingAttempts: result.remainingAttempts,
          maxAttempts: result.maxAttempts ?? 5,
          isLastAttempt: result.isLastAttempt,
        });
      }
      return;
    }

    if (!result.requiresMfa) {
      if (onSuccessLogin) onSuccessLogin(result.session.role);
      onClose();
      return;
    }

    setMfaChallenge(result.challenge);
    setMode("mfa");
    setOtpCode("");
  };

  const handleDeveloperPlanContinue = (e: React.FormEvent) => {
    e.preventDefault();
    onClose();
    window.location.href = `/daftar/${selectedDeveloperPlan}`;
  };

  const handlePartnerSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (partnerSubmitting) return;
    setErrorMsg(null);
    setPartnerSubmitting(true);
    const result = await registerPartnerWithServer({
      partnerRole,
      name: partnerName,
      email: partnerEmail,
      phone: partnerPhone,
      password: partnerPassword,
      seTeamCode: partnerSeCode.trim() || undefined,
    });
    setPartnerSubmitting(false);
    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }
    if (onSuccessLogin) onSuccessLogin(result.session.role);
    onClose();
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaChallenge) return;

    const res = await verifyMfaWithServer(mfaChallenge.challengeId, otpCode);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    setErrorMsg(null);
    if (onSuccessLogin) {
      onSuccessLogin(res.session.role);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/70 backdrop-blur-xs">
      <div className={`w-full ${mode === "signup" ? "max-w-xl" : "max-w-md"} bg-white border border-warmborder rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 max-h-[92vh] flex flex-col`}>
        {/* Header Clean dengan Tab Switcher */}
        <div className="p-5 border-b border-warmborder bg-sandstone/40 shrink-0">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-extrabold text-espresso tracking-tight">
                {mode === "login"
                  ? "Masuk ke Developer Sales OS"
                  : mode === "signup"
                  ? "Daftar Akun Developer Baru"
                  : mode === "partner_signup"
                  ? "Daftar Akun Mitra (Sales Partner / Referral)"
                  : "Verifikasi 2 Langkah (MFA)"}
              </h2>
              <p className="text-[11px] text-warmmuted">
                {mode === "login"
                  ? "Akses dashboard penjualan & operasional proyek"
                  : mode === "signup"
                  ? "Khusus perusahaan/developer properti baru & kuesioner tim"
                  : mode === "partner_signup"
                  ? "Pendaftaran khusus Sales Partner (1,5%) & Referral Partner (0,5%) — terpisah dari developer"
                  : "Perlindungan tambahan yang Anda aktifkan di Profil"}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-warmmuted hover:text-espresso hover:bg-white transition-colors cursor-pointer"
              aria-label="Tutup modal"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Mode Switcher Tabs (hanya tampil jika bukan di layar MFA) */}
          {mode !== "mfa" ? (
            <div className="grid grid-cols-3 p-1 rounded-xl bg-white border border-warmborder text-xs font-bold gap-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMsg(null);
                }}
                className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                  mode === "login"
                    ? "bg-terracotta text-white shadow-xs"
                    : "text-warmmuted hover:text-espresso"
                }`}
              >
                <LogIn className="size-3.5 shrink-0" />
                <span>Masuk</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setErrorMsg(null);
                }}
                className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                  mode === "signup"
                    ? "bg-terracotta text-white shadow-xs"
                    : "text-warmmuted hover:text-espresso"
                }`}
              >
                <Building2 className="size-3.5 shrink-0" />
                <span>Daftar Developer</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("partner_signup");
                  setErrorMsg(null);
                }}
                className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                  mode === "partner_signup"
                    ? "bg-terracotta text-white shadow-xs"
                    : "text-warmmuted hover:text-espresso"
                }`}
              >
                <UserPlus className="size-3.5 shrink-0" />
                <span>Daftar Mitra</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
              <ShieldCheck className="size-4 text-emerald-600 shrink-0" />
              <span>2FA aktif pada akun ini</span>
            </div>
          )}
        </div>

        {/* Form Body */}
        <div className="p-5 overflow-y-auto flex-1">
          {errorMsg && (
            <div
              className={`flex items-start gap-2 p-3 mb-4 rounded-xl border text-xs font-semibold ${
                attemptInfo?.isLastAttempt
                  ? 'bg-amber-50 border-amber-400 text-amber-900'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span>{errorMsg}</span>
                {typeof attemptInfo?.remainingAttempts === 'number' && (
                  <div className="text-[11px] font-bold">
                    {attemptInfo.isLastAttempt
                      ? 'Kesempatan terakhir! 1 percobaan tersisa sebelum akun dikunci sementara 5 menit.'
                      : attemptInfo.remainingAttempts === 0
                        ? 'Akun dikunci sementara selama 5 menit.'
                        : `Sisa percobaan login: ${attemptInfo.remainingAttempts} dari ${attemptInfo.maxAttempts ?? 5}.`}
                  </div>
                )}
              </div>
            </div>
          )}

          {mode === "mfa" && mfaChallenge ? (
            <form onSubmit={handleMfaSubmit} className="space-y-4">
              <div className="p-4 rounded-2xl bg-sandstone/50 border border-warmborder text-center space-y-2">
                <div className="size-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <KeyRound className="size-5" />
                </div>
                <h3 className="text-xs font-extrabold text-espresso">
                  Verifikasi 2 Faktor (Google Authenticator / TOTP)
                </h3>
                <p className="text-[11px] text-warmmuted">
                  Akun Anda telah mengaktifkan TOTP. Masukkan 6-digit kode dari aplikasi Authenticator (atau recovery code) untuk akun:
                </p>
                <p className="text-xs font-mono font-bold text-espresso bg-white px-3 py-1 rounded-lg border border-warmborder inline-block">
                  {mfaChallenge.email}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-espresso mb-1 text-center">
                  Kode Authenticator 6-Digit / Recovery Code *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={12}
                  value={otpCode}
                  onChange={(e) => {
                    setOtpCode(e.target.value.toUpperCase());
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="000000"
                  className="w-full h-12 rounded-xl border border-warmborder text-center text-xl font-mono font-bold tracking-widest focus:border-terracotta focus:outline-none bg-sandstone/30"
                />
              </div>

              <div className="flex items-center justify-end text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrorMsg(null);
                  }}
                  className="text-warmmuted hover:text-espresso font-semibold cursor-pointer"
                >
                  Kembali ke Login
                </button>
              </div>

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-terracotta text-white font-bold text-xs hover:bg-terracotta/90 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs mt-3"
              >
                <ShieldCheck className="size-4" />
                <span>Verifikasi &amp; Masuk Dashboard</span>
              </button>
            </form>
          ) : mode === "login" ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-espresso mb-1">
                  Email Terdaftar
                </label>
                <div className="relative">
                  <Mail className="size-4 text-warmmuted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="nama@perusahaan.com"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-warmborder text-xs focus:border-terracotta focus:outline-none bg-sandstone/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-espresso mb-1">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="size-4 text-warmmuted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Masukkan kata sandi"
                    className="w-full h-10 pl-9 pr-9 rounded-xl border border-warmborder text-xs focus:border-terracotta focus:outline-none bg-sandstone/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-warmmuted hover:text-espresso p-1 cursor-pointer"
                    aria-label={
                      showPassword
                        ? "Sembunyikan kata sandi"
                        : "Lihat kata sandi"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-terracotta text-white font-bold text-xs hover:bg-terracotta/90 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs mt-2"
              >
                <LogIn className="size-4" />
                <span>Masuk Sekarang</span>
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setErrorMsg(null);
                  }}
                  className="text-xs text-warmmuted hover:text-terracotta font-medium transition-colors cursor-pointer"
                >
                  Belum punya akun?{" "}
                  <strong className="text-terracotta underline">
                    Daftar Developer Baru
                  </strong>
                </button>
                <span className="mx-1.5 text-warmborder">|</span>
                <button
                  type="button"
                  onClick={() => {
                    setMode("partner_signup");
                    setErrorMsg(null);
                  }}
                  className="text-xs text-warmmuted hover:text-terracotta font-medium transition-colors cursor-pointer"
                >
                  <strong className="text-amber-800 underline">
                    Daftar Mitra (SP / Referral)
                  </strong>
                </button>
              </div>
            </form>
          ) : mode === "signup" ? (
            <form onSubmit={handleDeveloperPlanContinue} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 block">
                  Alur Resmi Pendaftaran Developer Baru
                </span>
                <p className="text-[11px] text-amber-900/90 leading-relaxed">
                  Akun developer &amp; partisi tenant aktif otomatis <strong>setelah pemilihan paket, setup proyek, dan pembayaran lunas</strong> (5 langkah: Info Tim &amp; Proyek &rarr; Berkas OCR &rarr; Koordinat &rarr; Periksa Data &rarr; Pembayaran).
                </p>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-bold text-espresso block">
                  Pilih Paket Workspace Developer *
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    {
                      id: 'gold' as const,
                      name: 'Gold',
                      price: 'Rp 4.900.000 / 3 bulan',
                      desc: '1 Proyek · Tim sales inti · OCR & Surat Cinta · 2.500 AIC',
                    },
                    {
                      id: 'platinum' as const,
                      name: 'Platinum',
                      badge: 'Rekomendasi',
                      price: 'Rp 9.900.000 / 3 bulan',
                      desc: 'Multi-cluster · Automasi WA & AI Copilot penuh · 5.000 AIC',
                    },
                    {
                      id: 'diamond' as const,
                      name: 'Diamond',
                      price: 'Rp 19.900.000 / 3 bulan',
                      desc: 'Enterprise multi-proyek · Prioritas AI & Voice · 12.000 AIC',
                    },
                  ].map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedDeveloperPlan(plan.id)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        selectedDeveloperPlan === plan.id
                          ? 'bg-espresso text-white border-espresso shadow-xs'
                          : 'bg-white text-espresso border-warmborder hover:border-terracotta/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold">{plan.name}</span>
                          {plan.badge && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                selectedDeveloperPlan === plan.id
                                  ? 'bg-amber-400 text-espresso'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {plan.badge}
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-xs font-bold ${
                            selectedDeveloperPlan === plan.id ? 'text-amber-300' : 'text-terracotta'
                          }`}
                        >
                          {plan.price}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] block mt-1 ${
                          selectedDeveloperPlan === plan.id ? 'text-white/80' : 'text-warmmuted'
                        }`}
                      >
                        {plan.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-terracotta text-white font-bold text-xs hover:bg-terracotta/90 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <Building2 className="size-4" />
                <span>Lanjut ke Setup Proyek &amp; Pembayaran ({selectedDeveloperPlan.toUpperCase()})</span>
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrorMsg(null);
                  }}
                  className="text-xs text-warmmuted hover:text-terracotta font-medium transition-colors cursor-pointer"
                >
                  Sudah punya akun?{" "}
                  <strong className="text-terracotta underline">Masuk di sini</strong>
                </button>
              </div>
            </form>
          ) : mode === "partner_signup" ? (
            <form onSubmit={handlePartnerSignupSubmit} className="space-y-3.5">
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 block">
                  Pilih Jenis Kemitraan Anda *
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPartnerRole('SALES_PARTNER')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      partnerRole === 'SALES_PARTNER'
                        ? 'bg-espresso text-white border-espresso shadow-xs'
                        : 'bg-white text-espresso border-warmborder hover:border-terracotta/50'
                    }`}
                  >
                    <span className="text-xs font-extrabold block">Sales Partner</span>
                    <span className={`text-[10px] block mt-0.5 ${partnerRole === 'SALES_PARTNER' ? 'text-white/80' : 'text-warmmuted'}`}>
                      Komisi 1,5% · Jual aktif lintas proyek
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPartnerRole('REFERRAL_PARTNER')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      partnerRole === 'REFERRAL_PARTNER'
                        ? 'bg-espresso text-white border-espresso shadow-xs'
                        : 'bg-white text-espresso border-warmborder hover:border-terracotta/50'
                    }`}
                  >
                    <span className="text-xs font-extrabold block">Referral Partner</span>
                    <span className={`text-[10px] block mt-0.5 ${partnerRole === 'REFERRAL_PARTNER' ? 'text-white/80' : 'text-warmmuted'}`}>
                      Komisi 0,5% · Titip kenalan / relasi
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Nama Lengkap *
                </label>
                <div className="relative">
                  <User className="size-4 text-warmmuted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    placeholder="Contoh: Abdul Aziz"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-warmborder text-xs font-medium text-espresso bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Email Login *
                  </label>
                  <div className="relative">
                    <Mail className="size-4 text-warmmuted absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={partnerEmail}
                      onChange={(e) => setPartnerEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-warmborder text-xs font-medium text-espresso bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    No. WhatsApp Aktif *
                  </label>
                  <div className="relative">
                    <Phone className="size-4 text-warmmuted absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={partnerPhone}
                      onChange={(e) => setPartnerPhone(e.target.value)}
                      placeholder="08123456789"
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-warmborder text-xs font-medium text-espresso bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Kata Sandi Baru (min. 8 karakter) *
                </label>
                <div className="relative">
                  <Lock className="size-4 text-warmmuted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPartnerPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={partnerPassword}
                    onChange={(e) => setPartnerPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full h-10 pl-9 pr-10 rounded-xl border border-warmborder text-xs font-medium text-espresso bg-white focus:outline-none focus:ring-2 focus:ring-terracotta/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPartnerPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-warmmuted hover:text-espresso cursor-pointer"
                  >
                    {showPartnerPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Kode SE Pembina
                </label>
                <input
                  type="text"
                  value={partnerSeCode}
                  onChange={(e) => setPartnerSeCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: SE-55201A (dari SE pembina Anda)"
                  required
                  className="w-full h-10 px-3 rounded-xl border border-warmborder text-xs font-mono font-medium text-espresso bg-sandstone/40 focus:outline-none focus:ring-2 focus:ring-terracotta/40"
                />
              </div>

              <button
                type="submit"
                disabled={partnerSubmitting}
                className="w-full h-11 rounded-xl bg-terracotta text-white font-bold text-xs hover:bg-terracotta/90 disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs mt-2"
              >
                <UserPlus className="size-4" />
                <span>
                  {partnerSubmitting
                    ? "Mendaftarkan Akun Mitra..."
                    : partnerRole === 'SALES_PARTNER'
                    ? "Daftar Sebagai Sales Partner"
                    : "Daftar Sebagai Referral Partner"}
                </span>
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrorMsg(null);
                  }}
                  className="text-xs text-warmmuted hover:text-terracotta font-medium transition-colors cursor-pointer"
                >
                  Sudah punya akun?{" "}
                  <strong className="text-terracotta underline">Masuk di sini</strong>
                </button>
              </div>
            </form>
          ) : null}
        </div>

        {/* Footer Clean */}
        <div className="p-3 bg-sandstone/40 border-t border-warmborder text-center text-[11px] text-warmmuted shrink-0 flex items-center justify-center gap-1.5">
          <ShieldCheck className="size-3.5 text-emerald-600" />
          <span>Developer Sales OS &middot; Mendukung Verifikasi Dua Langkah (2FA)</span>
        </div>
      </div>
    </div>
  );
};

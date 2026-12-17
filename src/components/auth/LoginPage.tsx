import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import {
  loginWithServer,
  verifyMfaWithServer,
  type MfaChallenge,
} from '../../lib/auth/dummy-accounts';
import type { RoleKey } from '../../data';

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
  const [tab, setTab] = useState<'staff' | 'customer'>(initialTab);

  // Staff / Developer / Platform login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallenge | null>(null);
  const [otpCode, setOtpCode] = useState('');

  // Customer login (nomor HP tanpa OTP sementara)
  const [phone, setPhone] = useState('');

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
        setOtpCode('');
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
    if (!mfaChallenge) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await verifyMfaWithServer(mfaChallenge.challengeId, otpCode.trim());
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      if (onSuccessStaffLogin) {
        onSuccessStaffLogin(res.session.role);
      } else {
        window.location.href = '/';
      }
    } finally {
      setBusy(false);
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

  return (
    <div className="min-h-dvh bg-white text-espresso grid grid-cols-1 lg:grid-cols-2">
      {/* PANEL KIRI: Latar putih bersih dengan logo & form login */}
      <div className="flex flex-col justify-between p-6 sm:p-10 lg:p-14 bg-white">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="size-8 rounded-lg bg-[#0B3D2E] text-[#C6F432] font-extrabold text-xs grid place-items-center">
              DS
            </span>
            <span className="text-sm font-extrabold tracking-tight text-espresso">
              Developer Sales OS
            </span>
          </div>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-warmmuted hover:text-espresso"
          >
            <ArrowLeft className="size-3.5" />
            <span>Beranda</span>
          </a>
        </div>

        <div className="w-full max-w-sm mx-auto my-auto py-8 space-y-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-espresso tracking-tight">
              Selamat Datang Kembali
            </h1>
            <p className="text-xs text-warmmuted mt-1.5">
              {tab === 'staff'
                ? 'Silakan masukkan detail akun tim developer, bank, atau IT Anda.'
                : 'Masukkan nomor telepon / WhatsApp yang terdaftar pada dokumen pemesanan.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-gray-100 border border-gray-200">
            <button
              type="button"
              onClick={() => {
                setTab('staff');
                setErrorMsg(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors ${
                tab === 'staff' ? 'bg-white text-espresso shadow-2xs' : 'text-warmmuted hover:text-espresso'
              }`}
            >
              <Building2 className="size-3.5" />
              <span>Tim / Bank</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('customer');
                setErrorMsg(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors ${
                tab === 'customer' ? 'bg-white text-espresso shadow-2xs' : 'text-warmmuted hover:text-espresso'
              }`}
            >
              <Phone className="size-3.5" />
              <span>Pembeli</span>
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {tab === 'staff' && !mfaChallenge && (
            <form onSubmit={handleStaffSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-espresso mb-1.5">Alamat Email</label>
                <div className="relative">
                  <Mail className="size-4 text-warmmuted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@perusahaan.co.id"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-300 text-sm bg-white focus:outline-none focus:border-espresso"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-espresso mb-1.5">Kata Sandi</label>
                <div className="relative">
                  <Lock className="size-4 text-warmmuted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-gray-300 text-sm bg-white focus:outline-none focus:border-espresso"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-warmmuted hover:text-espresso cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[#111814] text-white text-sm font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <LogIn className="size-4" />
                <span>{busy ? 'Memproses...' : 'Masuk'}</span>
              </button>

              <div className="pt-2 text-center text-xs text-warmmuted space-y-1.5">
                <div>
                  Belum punya akun developer?{' '}
                  <a href="/daftar/platinum" className="font-bold text-[#0B3D2E] hover:underline">
                    Daftar Developer
                  </a>
                </div>
                <div>
                  <a href="/bank" className="font-semibold text-warmmuted hover:text-espresso hover:underline">
                    Portal Bank / BPR &rarr;
                  </a>
                </div>
              </div>
            </form>
          )}

          {tab === 'staff' && mfaChallenge && (
            <form onSubmit={handleMfaSubmit} className="space-y-4">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <ShieldCheck className="size-4 shrink-0 mt-0.5" />
                <span>Masukkan kode 6 digit Authenticator (2FA) untuk akun Anda.</span>
              </div>
              <div>
                <label className="block text-xs font-bold text-espresso mb-1.5">Kode 2FA</label>
                <div className="relative">
                  <KeyRound className="size-4 text-warmmuted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-300 text-sm tracking-widest font-mono"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[#111814] text-white text-sm font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
              </button>
            </form>
          )}

          {tab === 'customer' && (
            <form onSubmit={handleCustomerSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-espresso mb-1.5">Nomor Telepon / WA</label>
                <div className="relative">
                  <Phone className="size-4 text-warmmuted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="085712006320 atau +6285712006320"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-300 text-sm bg-white focus:outline-none focus:border-espresso"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[#111814] text-white text-sm font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <LogIn className="size-4" />
                <span>{busy ? 'Mencari Pesanan...' : 'Masuk Portal Pembeli'}</span>
              </button>
            </form>
          )}
        </div>

        <div className="text-[11px] text-warmmuted text-center lg:text-left">
          &copy; {new Date().getFullYear()} Developer Sales OS &middot; Multi-Tenant Property Platform
        </div>
      </div>

      {/* PANEL KANAN: Foto arsitektur rumah penuh tanpa gambar orang */}
      <div className="hidden lg:block relative min-h-dvh overflow-hidden bg-[#0B3D2E]">
        <img
          src="/brand/login-house-hero.jpg"
          alt="Hunian Modern Developer Sales OS"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
        <div className="relative z-10 h-full flex flex-col justify-end p-12 text-white max-w-xl">
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
            Kelola penjualan properti lebih terukur.
          </h2>
          <p className="text-sm text-white/85 mt-2 leading-relaxed">
            Satu ekosistem terintegrasi untuk developer, calon pembeli, dan mitra perbankan KPR.
          </p>
        </div>
      </div>
    </div>
  );
};

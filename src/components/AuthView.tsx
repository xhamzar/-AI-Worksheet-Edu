import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Library,
  Loader2,
  LogIn,
  Printer,
  ShieldCheck,
  SlidersHorizontal,
  UserPlus,
} from 'lucide-react';
import type { AuthResponse, InfoPageSlug, TeachingLevel, UserProfile } from '../types';
import { api, setAuthToken } from '../utils/api';

export type AuthMode = 'login' | 'register' | 'reset';

interface AuthViewProps {
  initialMode?: AuthMode;
  onBack: () => void;
  onModeChange?: (mode: AuthMode) => void;
  onAuthenticated: (user: UserProfile, token: string) => void;
  onOpenInfoPage: (slug: InfoPageSlug) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const TEACHING_LEVEL_OPTIONS: { value: TeachingLevel; label: string }[] = [
  { value: 'SD', label: 'SD (Kelas 1–6)' },
  { value: 'SMP', label: 'SMP (Kelas 7–9)' },
  { value: 'SMA', label: 'SMA (Kelas 10–12)' },
  { value: 'Semua Jenjang', label: 'Lintas Jenjang (SD–SMA)' },
];

const BENEFITS = [
  {
    icon: SlidersHorizontal,
    title: 'Generator Soal & Bobot Kesulitan',
    desc: 'Susun soal SD, SMP, hingga SMA dengan komposisi Mudah, Sedang, dan Sulit serta poin penilaian per butir.',
  },
  {
    icon: FileSpreadsheet,
    title: 'LKPD & Kisi-Kisi Terintegrasi',
    desc: 'Hasilkan lembar kerja peserta didik dan tabel kisi-kisi indikator secara otomatis dari dokumen Anda.',
  },
  {
    icon: Printer,
    title: 'Siap Cetak A4, PDF & Word',
    desc: 'Lengkapi perangkat ajar dengan kop surat sekolah resmi, kunci jawaban, dan pembahasan yang rapi.',
  },
  {
    icon: Library,
    title: 'Bank Soal & Perpustakaan Guru',
    desc: 'Kelola arsip pribadi, bagikan tautan kelas, atau adopsi perangkat ajar dari sesama pendidik.',
  },
];

interface PasswordStrengthInfo {
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
  barColor: string;
  textColor: string;
  checks: {
    minLength: boolean;
    upperLower: boolean;
    number: boolean;
    symbol: boolean;
  };
}

function evaluatePasswordStrength(pw: string): PasswordStrengthInfo {
  const checks = {
    minLength: pw.length >= 8,
    upperLower: /[a-z]/.test(pw) && /[A-Z]/.test(pw),
    number: /\d/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw),
  };

  if (!pw) {
    return {
      level: 0,
      label: '',
      barColor: 'bg-slate-200',
      textColor: 'text-slate-500',
      checks,
    };
  }

  if (pw.length < 6) {
    return {
      level: 1,
      label: 'Terlalu Pendek',
      barColor: 'bg-red-500',
      textColor: 'text-red-600',
      checks,
    };
  }

  let passed = 0;
  if (checks.minLength) passed += 1;
  if (checks.upperLower) passed += 1;
  if (checks.number) passed += 1;
  if (checks.symbol) passed += 1;

  if (passed <= 1) {
    return {
      level: 1,
      label: 'Lemah',
      barColor: 'bg-red-500',
      textColor: 'text-red-600',
      checks,
    };
  }
  if (passed === 2) {
    return {
      level: 2,
      label: 'Cukup',
      barColor: 'bg-amber-500',
      textColor: 'text-amber-700',
      checks,
    };
  }
  if (passed === 3) {
    return {
      level: 3,
      label: 'Kuat',
      barColor: 'bg-sky-600',
      textColor: 'text-sky-700',
      checks,
    };
  }
  return {
    level: 4,
    label: 'Sangat Kuat',
    barColor: 'bg-emerald-600',
    textColor: 'text-emerald-700',
    checks,
  };
}

export function AuthView({
  initialMode = 'login',
  onBack,
  onModeChange,
  onAuthenticated,
  onOpenInfoPage,
  onNotify,
}: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [teachingLevel, setTeachingLevel] = useState<TeachingLevel>('SD');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [pendingAuthResult, setPendingAuthResult] = useState<AuthResponse | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  }, [initialMode]);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const switchMode = (nextMode: AuthMode, keepStatus = false) => {
    setMode(nextMode);
    setErrorMsg('');
    if (!keepStatus) setStatusMsg('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    onModeChange?.(nextMode);
  };

  const handleBackNavigation = () => {
    if (pendingAuthResult) {
      onAuthenticated(pendingAuthResult.user, pendingAuthResult.token);
      return;
    }
    onBack();
  };

  const handleCopyRecovery = async () => {
    if (!pendingAuthResult?.recovery_code) return;
    try {
      await navigator.clipboard.writeText(pendingAuthResult.recovery_code);
      setCopiedRecovery(true);
      onNotify('success', 'Kode pemulihan akun berhasil disalin.');
      setTimeout(() => setCopiedRecovery(false), 2500);
    } catch {
      onNotify('error', 'Gagal menyalin kode secara otomatis. Silakan salin manual.');
    }
  };

  const handleContinueAfterRegister = () => {
    if (!pendingAuthResult) return;
    const { user, token } = pendingAuthResult;
    onNotify('success', `Selamat datang di AI Worksheet Edu, ${user.name}.`);
    onAuthenticated(user, token);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setErrorMsg('Nama lengkap minimal 2 karakter.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Kata sandi minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi kata sandi tidak cocok.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await api.register({
          name: name.trim(),
          school_name: schoolName.trim(),
          teaching_level: teachingLevel,
          email: cleanEmail,
          password,
          remember_me: rememberMe,
        });
        setAuthToken(res.token);
        if (res.recovery_code) {
          setPendingAuthResult(res);
        } else {
          onNotify('success', `Selamat datang, ${res.user.name}.`);
          onAuthenticated(res.user, res.token);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal mendaftarkan akun guru.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'reset') {
      if (recoveryCodeInput.trim().length < 6) {
        setErrorMsg('Masukkan Kode Pemulihan Akun Anda.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Kata sandi baru minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi kata sandi baru tidak cocok.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await api.resetPassword({
          email: cleanEmail,
          recovery_code: recoveryCodeInput.trim().toUpperCase(),
          new_password: password,
        });
        setRecoveryCodeInput('');
        switchMode('login', true);
        setStatusMsg(res.message);
        onNotify('success', 'Kata sandi berhasil diperbarui.');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal mengatur ulang kata sandi.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setErrorMsg('Masukkan kata sandi akun Anda.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.login({
        email: cleanEmail,
        password,
        remember_me: rememberMe,
      });
      setAuthToken(res.token);
      onNotify('success', `Masuk sebagai ${res.user.name}.`);
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Email atau kata sandi tidak sesuai.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderStrengthMeter = () => {
    if (!password) {
      return (
        <p className="mt-1.5 text-[11px] text-slate-500">
          Minimal 6 karakter; disarankan 8+ karakter dengan kombinasi huruf besar, angka, dan simbol.
        </p>
      );
    }

    return (
      <div className="mt-2 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="grid grid-cols-4 gap-1.5 flex-1">
            {[1, 2, 3, 4].map((seg) => (
              <div
                key={seg}
                className={`h-1.5 rounded-sm transition-colors duration-150 ${
                  strength.level >= seg ? strength.barColor : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
          <span className={`text-[11px] font-semibold shrink-0 ${strength.textColor}`}>
            {strength.label}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
          {[
            { ok: strength.checks.minLength, text: 'Minimal 8 karakter' },
            { ok: strength.checks.upperLower, text: 'Huruf besar & kecil' },
            { ok: strength.checks.number, text: 'Mengandung angka' },
            { ok: strength.checks.symbol, text: 'Simbol (!@#$...)' },
          ].map((item) => (
            <div
              key={item.text}
              className={`flex items-center gap-1.5 ${
                item.ok ? 'text-emerald-700 font-medium' : 'text-slate-500'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  item.ok ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              />
              <span>{item.text}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1040px] mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleBackNavigation}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0F294A] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Perpustakaan
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 lg:divide-x divide-y lg:divide-y-0 divide-slate-200">
        {/* Kolom Kiri: Identitas & Manfaat Guru */}
        <section className="lg:col-span-5 bg-slate-50/75 p-6 sm:p-8 flex flex-col justify-between gap-7">
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0284C7]">
                Ruang Kerja Pendidik · SD · SMP · SMA
              </p>
              <h1 className="font-display text-2xl font-bold text-[#0F294A] leading-snug text-balance">
                Susun asesmen, LKPD, dan kisi-kisi siap cetak lebih cepat.
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Dirancang khusus untuk guru Indonesia dengan dukungan Kurikulum Merdeka, K13, serta
                pengaturan bobot kesulitan terstruktur.
              </p>
            </div>

            <ul className="border-t border-slate-200 divide-y divide-slate-200/80">
              {BENEFITS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="py-3.5 flex items-start gap-3">
                    <Icon className="w-4 h-4 text-[#0F294A] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F294A]">{item.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
            <p className="leading-relaxed">
              Setiap akun memiliki ruang arsip dokumen, bank soal, dan kop surat sekolah pribadi
              yang terlindungi.
            </p>
          </div>
        </section>

        {/* Kolom Kanan: Formulir Autentikasi / Kode Pemulihan */}
        <section className="lg:col-span-7 p-6 sm:p-8 bg-white">
          {pendingAuthResult ? (
            <div className="space-y-5 py-2">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F294A]">
                    Akun Guru Berhasil Dibuat
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                    Selamat bergabung, <strong>{pendingAuthResult.user.name}</strong>. Sebelum masuk
                    ke ruang kerja, simpan <strong>Kode Pemulihan Akun</strong> di bawah ini di
                    tempat aman.
                  </p>
                </div>
              </div>

              <div className="border border-slate-200 rounded-md p-4 sm:p-5 bg-slate-50 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F294A]">
                  <KeyRound className="w-4 h-4 text-[#0284C7]" />
                  Kode Pemulihan Akun (Ditampilkan Satu Kali)
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <code className="flex-1 min-w-[200px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-md text-base font-mono-tabular font-bold tracking-wider text-[#0F294A] select-all text-center sm:text-left">
                    {pendingAuthResult.recovery_code}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyRecovery}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                  >
                    {copiedRecovery ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedRecovery ? 'Tersalin' : 'Salin Kode'}
                  </button>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Kode ini diperlukan apabila Anda lupa kata sandi di kemudian hari. Demi keamanan,
                  kode utuh tidak ditampilkan ulang setelah halaman ini ditutup, namun Anda dapat
                  membuat kode pengganti di menu <strong>Pengaturan</strong>.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end">
                <button
                  type="button"
                  onClick={handleContinueAfterRegister}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md text-sm font-semibold bg-[#0F294A] text-white hover:bg-[#173966] transition-colors whitespace-nowrap"
                >
                  Saya Sudah Menyimpan Kode, Lanjut
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {mode === 'reset' ? (
                <div className="border-b border-slate-200 pb-4 space-y-2">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0284C7] hover:underline"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Kembali ke halaman Masuk
                  </button>
                  <h2 className="font-display text-lg font-bold text-[#0F294A]">
                    Reset Kata Sandi Akun
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Masukkan email terdaftar dan Kode Pemulihan Akun untuk menetapkan kata sandi
                    baru.
                  </p>
                </div>
              ) : (
                <div className="border-b border-slate-200 flex items-center gap-6">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`-mb-px pb-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      mode === 'login'
                        ? 'border-[#0F294A] text-[#0F294A]'
                        : 'border-transparent text-slate-500 hover:text-[#0F294A]'
                    }`}
                  >
                    Masuk Akun
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className={`-mb-px pb-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      mode === 'register'
                        ? 'border-[#0F294A] text-[#0F294A]'
                        : 'border-transparent text-slate-500 hover:text-[#0F294A]'
                    }`}
                  >
                    Daftar Akun Guru
                  </button>
                </div>
              )}

              {statusMsg && (
                <div
                  role="status"
                  className="px-3.5 py-2.5 rounded-md border border-emerald-200 bg-emerald-50 text-xs text-emerald-800 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>{statusMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-md border border-red-200 bg-red-50 text-xs text-red-700"
                >
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="auth-name"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Nama Lengkap <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="auth-name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Siti Aminah, S.Pd."
                          autoComplete="name"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                          required
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="auth-teaching-level"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Jenjang Mengajar <span className="text-red-500">*</span>
                        </label>
                        <select
                          id="auth-teaching-level"
                          value={teachingLevel}
                          onChange={(e) => setTeachingLevel(e.target.value as TeachingLevel)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0284C7]"
                        >
                          {TEACHING_LEVEL_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-school"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Asal Sekolah <span className="text-slate-400 font-normal">(Opsional)</span>
                      </label>
                      <input
                        id="auth-school"
                        type="text"
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="Contoh: SMP Negeri 1 Nusantara (otomatis mengisi kop awal)"
                        autoComplete="organization"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Alamat Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@sekolah.sch.id"
                    autoComplete="email"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                    required
                  />
                </div>

                {mode === 'reset' && (
                  <div>
                    <label
                      htmlFor="auth-recovery-code"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Kode Pemulihan Akun <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="auth-recovery-code"
                      type="text"
                      value={recoveryCodeInput}
                      onChange={(e) => setRecoveryCodeInput(e.target.value.toUpperCase())}
                      placeholder="WS-XXXX-XXXX-XXXX"
                      autoComplete="off"
                      className="w-full px-3 py-2 text-sm font-mono-tabular uppercase tracking-wide border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                      required
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    {mode === 'reset' ? 'Kata Sandi Baru' : 'Kata Sandi'}{' '}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'login' ? 'Masukkan kata sandi' : 'Minimal 6 karakter'
                      }
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      className="w-full pl-3 pr-10 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-700"
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {(mode === 'register' || mode === 'reset') && renderStrengthMeter()}
                </div>

                {(mode === 'register' || mode === 'reset') && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      {mode === 'reset' ? 'Konfirmasi Kata Sandi Baru' : 'Konfirmasi Kata Sandi'}{' '}
                      <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="auth-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi kata sandi yang sama"
                        autoComplete="new-password"
                        className="w-full pl-3 pr-10 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-700"
                        aria-label={
                          showConfirmPassword
                            ? 'Sembunyikan konfirmasi sandi'
                            : 'Lihat konfirmasi sandi'
                        }
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {confirmPassword && confirmPassword !== password && (
                      <p className="mt-1 text-[11px] text-red-600">
                        Kata sandi belum cocok dengan isian di atas.
                      </p>
                    )}
                  </div>
                )}

                {mode !== 'reset' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-slate-300 text-[#0F294A] focus:ring-[#0284C7]"
                      />
                      <span>Tetap masuk selama 14 hari</span>
                    </label>

                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-xs font-medium text-[#0284C7] hover:underline whitespace-nowrap"
                      >
                        Lupa kata sandi?
                      </button>
                    )}
                  </div>
                )}

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : mode === 'register' ? (
                      <UserPlus className="w-4 h-4" />
                    ) : mode === 'reset' ? (
                      <KeyRound className="w-4 h-4" />
                    ) : (
                      <LogIn className="w-4 h-4" />
                    )}
                    {mode === 'register'
                      ? 'Buat Akun Guru'
                      : mode === 'reset'
                        ? 'Simpan Kata Sandi Baru'
                        : 'Masuk ke Ruang Kerja'}
                  </button>
                </div>

                {mode === 'register' && (
                  <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                    Dengan mendaftar, Anda menyetujui{' '}
                    <button
                      type="button"
                      onClick={() => onOpenInfoPage('syarat-ketentuan')}
                      className="text-[#0284C7] hover:underline"
                    >
                      Syarat &amp; Ketentuan
                    </button>{' '}
                    serta{' '}
                    <button
                      type="button"
                      onClick={() => onOpenInfoPage('kebijakan-privasi')}
                      className="text-[#0284C7] hover:underline"
                    >
                      Kebijakan Privasi
                    </button>{' '}
                    AI Worksheet Edu.
                  </p>
                )}

                {mode === 'reset' && (
                  <p className="text-xs text-slate-500 pt-1">
                    Kehilangan kode pemulihan akun?{' '}
                    <button
                      type="button"
                      onClick={() => onOpenInfoPage('hubungi-kami')}
                      className="text-[#0284C7] font-medium hover:underline"
                    >
                      Hubungi Pengelola
                    </button>
                  </p>
                )}
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

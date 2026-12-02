import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Loader2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Save,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  AiProviderPresetId,
  AiProviderSettingsResponse,
  AiProviderTestResult,
  AiProviderType,
  ApiTokenInfo,
  MarginConfig,
  SchoolConfig,
  UserProfile,
} from '../types';
import { api } from '../utils/api';
import { KopSuratPreview } from './KopSuratPreview';

interface AiProviderPreset {
  id: AiProviderPresetId;
  label: string;
  baseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  note: string;
}

const AI_PROVIDER_PRESETS: AiProviderPreset[] = [
  {
    id: 'openai',
    label: 'OpenAI Resmi',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'],
    note: 'Gunakan kunci OpenAI (sk-...) pada secret OPENAI_API_KEY.',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter (Banyak Model)',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    suggestedModels: ['openai/gpt-4o-mini', 'anthropic/claude-3.5-haiku', 'meta-llama/llama-3.3-70b-instruct'],
    note: 'Satu kunci OpenRouter bisa mengakses berbagai model OpenAI, Claude, Llama, dan Qwen.',
  },
  {
    id: 'groq',
    label: 'Groq (Super Cepat)',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'qwen/qwen3-32b'],
    note: 'Cocok untuk pembuatan soal sangat cepat memakai kunci Groq.',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    note: 'Model penalaran dan bahasa Indonesia ekonomis dari DeepSeek.',
  },
  {
    id: 'together',
    label: 'Together AI',
    baseUrl: 'https://api.together.xyz/v1',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    suggestedModels: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'Qwen/Qwen2.5-72B-Instruct-Turbo'],
    note: 'Akses model open-source skala besar melalui endpoint kompatibel OpenAI.',
  },
  {
    id: 'mistral',
    label: 'Mistral AI',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    suggestedModels: ['mistral-small-latest', 'mistral-large-latest'],
    note: 'Endpoint resmi Mistral kompatibel OpenAI.',
  },
  {
    id: 'custom',
    label: 'Provider Kustom (OpenAI-Compatible)',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: [],
    note: 'Masukkan Base URL HTTPS dan nama model dari penyedia AI kompatibel OpenAI pilihan Anda.',
  },
];

interface PengaturanSekolahViewProps {
  school: SchoolConfig;
  currentUser?: UserProfile | null;
  onUpdated: (school: SchoolConfig) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

function formatDateTimeId(iso?: string): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function PengaturanSekolahView({
  school,
  currentUser,
  onUpdated,
  onNotify,
}: PengaturanSekolahViewProps) {
  const [activeTab, setActiveTab] = useState<'school' | 'api'>('school');
  const [form, setForm] = useState<SchoolConfig>(school);
  const [saving, setSaving] = useState(false);
  const [regeneratingRecovery, setRegeneratingRecovery] = useState(false);
  const [newRecoveryCode, setNewRecoveryCode] = useState('');

  const [apiInfo, setApiInfo] = useState<ApiTokenInfo | null>(null);
  const [loadingApi, setLoadingApi] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [confirmRoll, setConfirmRoll] = useState(false);
  const [revealedToken, setRevealedToken] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [testToken, setTestToken] = useState('');
  const [testingApi, setTestingApi] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  const [aiSettings, setAiSettings] = useState<AiProviderSettingsResponse | null>(null);
  const [aiForm, setAiForm] = useState<{
    active_provider: AiProviderType;
    preset_id: AiProviderPresetId;
    base_url: string;
    model: string;
    fallback_to_gemini: boolean;
    /** Input kunci (tidak pernah diisi dari server; hanya dikirim saat disimpan). */
    gemini_api_key: string;
    openai_api_key: string;
  }>({
    active_provider: 'gemini',
    preset_id: 'openai',
    base_url: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    fallback_to_gemini: true,
    gemini_api_key: '',
    openai_api_key: '',
  });
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showOpenaiKey, setShowOpenaiKey] = useState(false);
  const [clearGeminiKey, setClearGeminiKey] = useState(false);
  const [clearOpenaiKey, setClearOpenaiKey] = useState(false);
  const [savingAi, setSavingAi] = useState(false);
  const [testingAiProvider, setTestingAiProvider] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<AiProviderTestResult | null>(null);

  useEffect(() => {
    setForm(school);
  }, [school]);

  const loadApiInfo = async () => {
    setLoadingApi(true);
    try {
      const [info, providerCfg] = await Promise.all([
        api.getApiTokenInfo(),
        api.getAiProviderSettings(),
      ]);
      setApiInfo(info);
      setAiSettings(providerCfg);
      setAiForm({
        active_provider: providerCfg.active_provider,
        preset_id: providerCfg.preset_id,
        base_url: providerCfg.base_url,
        model: providerCfg.model,
        fallback_to_gemini: providerCfg.fallback_to_gemini,
        gemini_api_key: '',
        openai_api_key: '',
      });
      setClearGeminiKey(false);
      setClearOpenaiKey(false);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat pengaturan API.');
    } finally {
      setLoadingApi(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'api' && (!apiInfo || !aiSettings)) {
      loadApiInfo();
    }
  }, [activeTab]);

  const handleLogoUpload = (file: File | null) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onNotify('error', 'Ukuran file logo maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, logo_data_url: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama_sekolah.trim()) {
      onNotify('error', 'Nama sekolah wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateSchool(form);
      onUpdated(updated);
      onNotify('success', 'Pengaturan identitas sekolah berhasil disimpan.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const updateMargin = (key: keyof MarginConfig, value: number) => {
    setForm((prev) => ({
      ...prev,
      margin_default: {
        ...prev.margin_default,
        [key]: Math.max(8, Math.min(35, value || 15)),
      },
    }));
  };

  const handleRollToken = async () => {
    setRolling(true);
    setConfirmRoll(false);
    try {
      const res = await api.rollApiToken();
      setApiInfo(res.info);
      setRevealedToken(res.token);
      setTestToken(res.token);
      setTestResult(null);
      onNotify('success', 'Token akses API baru berhasil dibuat. Segera salin dan simpan.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memutar token API.');
    } finally {
      setRolling(false);
    }
  };

  const handleToggleApiStatus = async () => {
    if (!apiInfo?.has_token) return;
    setTogglingStatus(true);
    try {
      const updated = await api.setApiTokenStatus(!apiInfo.is_active);
      setApiInfo(updated);
      setTestResult(null);
      onNotify(
        'info',
        updated.is_active ? 'Akses API eksternal diaktifkan.' : 'Akses API eksternal dinonaktifkan.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengubah status API.');
    } finally {
      setTogglingStatus(false);
    }
  };

  const handleCopyText = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onNotify('success', `${label} disalin ke clipboard.`);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      onNotify('error', 'Gagal menyalin teks secara otomatis.');
    }
  };

  const handleTestExternalApi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testToken.trim()) {
      onNotify('error', 'Tempelkan token akses API yang ingin diuji.');
      return;
    }
    setTestingApi(true);
    setTestResult(null);
    try {
      const data = await api.testExternalApi(testToken);
      setTestResult({
        ok: true,
        text: `Berhasil terhubung ke ${data.nama_sekolah} (NPSN: ${data.npsn || '-'}).`,
      });
      loadApiInfo();
    } catch (err) {
      setTestResult({
        ok: false,
        text: err instanceof Error ? err.message : 'Token ditolak atau akses tidak aktif.',
      });
    } finally {
      setTestingApi(false);
    }
  };

  const handlePresetChange = (presetId: AiProviderPresetId) => {
    const preset = AI_PROVIDER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setAiTestResult(null);
    setAiForm((prev) => ({
      ...prev,
      preset_id: presetId,
      base_url: presetId === 'custom' ? prev.base_url : preset.baseUrl,
      model: presetId === 'custom' ? prev.model : preset.defaultModel,
    }));
  };

  const handleSaveAiProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAi(true);
    setAiTestResult(null);
    try {
      // Kunci hanya dikirim bila baru diketik atau diminta hapus; bila tidak,
      // kunci lama yang tersimpan di server tidak berubah.
      const payload = {
        active_provider: aiForm.active_provider,
        preset_id: aiForm.preset_id,
        base_url: aiForm.base_url,
        model: aiForm.model,
        fallback_to_gemini: aiForm.fallback_to_gemini,
        ...(clearGeminiKey
          ? { gemini_api_key: '' }
          : aiForm.gemini_api_key.trim()
            ? { gemini_api_key: aiForm.gemini_api_key.trim() }
            : {}),
        ...(clearOpenaiKey
          ? { openai_api_key: '' }
          : aiForm.openai_api_key.trim()
            ? { openai_api_key: aiForm.openai_api_key.trim() }
            : {}),
      };
      const updated = await api.updateAiProviderSettings(payload);
      setAiSettings(updated);
      setAiForm({
        active_provider: updated.active_provider,
        preset_id: updated.preset_id,
        base_url: updated.base_url,
        model: updated.model,
        fallback_to_gemini: updated.fallback_to_gemini,
        gemini_api_key: '',
        openai_api_key: '',
      });
      setClearGeminiKey(false);
      setClearOpenaiKey(false);
      onNotify(
        'success',
        updated.active_provider === 'gemini'
          ? 'Mesin AI aktif diatur ke Google Gemini.'
          : `Mesin AI aktif diatur ke ${updated.model}.`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan provider AI.');
    } finally {
      setSavingAi(false);
    }
  };

  const handleTestAiProvider = async () => {
    setTestingAiProvider(true);
    setAiTestResult(null);
    try {
      // Sertakan kunci yang baru diketik (belum disimpan) supaya tes memakai
      // kunci tersebut — tidak perlu klik Simpan dulu.
      const res = await api.testAiProviderSettings({
        active_provider: aiForm.active_provider,
        base_url: aiForm.base_url,
        model: aiForm.model,
        ...(aiForm.gemini_api_key.trim()
          ? { gemini_api_key: aiForm.gemini_api_key.trim() }
          : {}),
        ...(aiForm.openai_api_key.trim()
          ? { openai_api_key: aiForm.openai_api_key.trim() }
          : {}),
      });
      setAiTestResult(res);
      onNotify('success', 'Koneksi provider AI berhasil terhubung.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Koneksi ke provider AI gagal.';
      setAiTestResult({
        ok: false,
        provider: aiForm.active_provider,
        model: aiForm.active_provider === 'gemini' ? 'gemini-4-hydrogen' : aiForm.model,
        latency_ms: 0,
        message: msg,
      });
      onNotify('error', msg);
    } finally {
      setTestingAiProvider(false);
    }
  };

  const currentPreset =
    AI_PROVIDER_PRESETS.find((p) => p.id === aiForm.preset_id) || AI_PROVIDER_PRESETS[0];

  const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const endpoints = [
    { id: 'school', label: 'Profil Sekolah', path: '/api/v1/school' },
    { id: 'documents', label: 'Daftar Dokumen (Soal, LKPD, Kisi-Kisi)', path: '/api/v1/documents' },
    { id: 'questions', label: 'Bank Soal', path: '/api/v1/questions' },
  ];

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('school')}
            className={`-mb-px pb-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'school'
                ? 'border-[#0F294A] text-[#0F294A]'
                : 'border-transparent text-slate-500 hover:text-[#0F294A]'
            }`}
          >
            Identitas & Kop Sekolah
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('api')}
            className={`-mb-px pb-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'api'
                ? 'border-[#0F294A] text-[#0F294A]'
                : 'border-transparent text-slate-500 hover:text-[#0F294A]'
            }`}
          >
            Pengaturan API
          </button>
        </div>
        <p className="text-xs text-slate-500 pb-2">
          {activeTab === 'school'
            ? 'Data sekolah dipakai otomatis pada kop surat A4, PDF, dan Word.'
            : 'Kelola penyedia AI dan token akses API aplikasi.'}
        </p>
      </div>

      {activeTab === 'school' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmit}
            className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5"
          >
            <div>
              <h2 className="text-base font-semibold text-[#0F294A]">
                Identitas & Kop Dokumen Sekolah
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Informasi ini otomatis dicantumkan pada seluruh hasil cetak A4, ekspor PDF, dan
                dokumen Word.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Sekolah <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.nama_sekolah}
                  onChange={(e) => setForm((p) => ({ ...p, nama_sekolah: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">NPSN</label>
                <input
                  type="text"
                  value={form.npsn}
                  onChange={(e) => setForm((p) => ({ ...p, npsn: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Alamat Sekolah
              </label>
              <input
                type="text"
                value={form.alamat_sekolah}
                onChange={(e) => setForm((p) => ({ ...p, alamat_sekolah: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={form.kepala_sekolah}
                  onChange={(e) => setForm((p) => ({ ...p, kepala_sekolah: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Guru</label>
                <input
                  type="text"
                  value={form.nama_guru}
                  onChange={(e) => setForm((p) => ({ ...p, nama_guru: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tahun Pelajaran
                </label>
                <input
                  type="text"
                  value={form.tahun_pelajaran}
                  onChange={(e) => setForm((p) => ({ ...p, tahun_pelajaran: e.target.value }))}
                  placeholder="2026/2027"
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Logo Sekolah
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap">
                    <ImagePlus className="w-4 h-4" />
                    <span>Unggah Logo (PNG/JPG)</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleLogoUpload(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {form.logo_data_url && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, logo_data_url: '' }))}
                      className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Format Kop Dokumen Default
                </label>
                <select
                  value={form.kop_style}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      kop_style: e.target.value as SchoolConfig['kop_style'],
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="resmi">Kop Resmi Lengkap (Logo & Garis Ganda)</option>
                  <option value="ringkas">Header Ringkas Sekolah</option>
                  <option value="polos">Tanpa Kop Surat (Polos)</option>
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-2">
                Margin Default Kertas A4 (mm)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    ['top', 'Atas'],
                    ['bottom', 'Bawah'],
                    ['left', 'Kiri'],
                    ['right', 'Kanan'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key}>
                    <label className="block text-[11px] text-slate-500 mb-1">{label}</label>
                    <input
                      type="number"
                      min={8}
                      max={35}
                      value={form.margin_default[key]}
                      onChange={(e) => updateMargin(key, Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-md"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-sm font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 whitespace-nowrap"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Simpan Pengaturan Sekolah
              </button>
            </div>
          </form>

          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#0F294A]">Pratinjau Kop Surat Resmi</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tampilan kop yang akan muncul pada bagian atas lembar kerja A4.
              </p>
            </div>
            <div className="border border-slate-300 rounded-md p-5 bg-white min-h-[160px]">
              {form.kop_style === 'polos' ? (
                <p className="text-xs text-slate-400 text-center py-8">
                  Mode tanpa kop surat aktif. Dokumen langsung dimulai dengan judul asesmen.
                </p>
              ) : (
                <KopSuratPreview school={form} showKop={true} />
              )}
              <div className="text-center mt-2">
                <p className="text-xs font-bold text-[#0F294A]">ULANGAN HARIAN MATEMATIKA</p>
                <p className="text-[11px] text-slate-500">
                  SD / SMP / SMA · Semester Ganjil · {form.tahun_pelajaran}
                </p>
              </div>
            </div>
            <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-200">
              <p>
                <strong>Kepala Sekolah:</strong> {form.kepala_sekolah || '-'}
              </p>
              <p>
                <strong>Guru Penyusun:</strong> {form.nama_guru || '-'}
              </p>
            </div>
          </div>

          {currentUser && (
            <div className="xl:col-span-5 xl:col-start-8 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F294A] flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#0284C7]" />
                  Akun &amp; Kode Pemulihan Sandi
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Kode pemulihan dipakai untuk mereset kata sandi secara mandiri jika Anda lupa
                  kata sandi.
                </p>
              </div>

              <div className="border-t border-slate-200 divide-y divide-slate-100 text-xs">
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-500">Email Akun</span>
                  <span className="font-medium text-slate-800 truncate">{currentUser.email}</span>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-500">Jenjang Mengajar</span>
                  <span className="font-medium text-[#0F294A]">
                    {currentUser.teaching_level || 'SD'}
                  </span>
                </div>
              </div>

              {newRecoveryCode && (
                <div className="p-3.5 rounded-md border border-sky-200 bg-sky-50 space-y-2">
                  <p className="text-xs font-semibold text-[#0F294A]">
                    Kode Pemulihan Baru (Simpan Segera)
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="flex-1 min-w-[160px] px-2.5 py-1.5 bg-white border border-sky-200 rounded text-xs font-mono-tabular font-bold text-[#0F294A] select-all">
                      {newRecoveryCode}
                    </code>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText('recovery-code', newRecoveryCode, 'Kode pemulihan akun')
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0F294A] text-white text-xs font-medium hover:bg-[#173966] whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'recovery-code' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'recovery-code' ? 'Tersalin' : 'Salin'}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={regeneratingRecovery}
                onClick={async () => {
                  setRegeneratingRecovery(true);
                  try {
                    const res = await api.regenerateRecoveryCode();
                    setNewRecoveryCode(res.recovery_code);
                    onNotify(
                      'success',
                      'Kode pemulihan baru berhasil dibuat. Kode lama tidak berlaku lagi.'
                    );
                  } catch (err) {
                    onNotify(
                      'error',
                      err instanceof Error ? err.message : 'Gagal membuat kode pemulihan.'
                    );
                  } finally {
                    setRegeneratingRecovery(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 bg-white text-xs font-semibold text-[#0F294A] hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
              >
                {regeneratingRecovery ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                Buat Kode Pemulihan Baru
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 space-y-6">
            <form
              onSubmit={handleSaveAiProvider}
              className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#0F294A] flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-[#0284C7]" />
                    Penyedia AI Pembuat Soal &amp; LKPD
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Pilih layanan AI yang dipakai saat membuat soal, LKPD, kisi-kisi, dan gambar.
                    Anda dapat memakai Google Gemini bawaan atau penyedia lain yang kompatibel
                    dengan format OpenAI (OpenAI, OpenRouter, Groq, DeepSeek, dan lainnya).
                  </p>
                </div>
              </div>

              {loadingApi && !aiSettings ? (
                <div className="py-6 flex items-center justify-center text-xs text-slate-500 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0284C7]" />
                  Memuat pengaturan penyedia AI...
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setAiForm((p) => ({ ...p, active_provider: 'gemini' }));
                        setAiTestResult(null);
                      }}
                      className={`text-left p-4 rounded-md border transition-colors ${
                        aiForm.active_provider === 'gemini'
                          ? 'border-[#0F294A] bg-sky-50/50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#0F294A]">
                          Google Gemini
                        </span>
                        {aiSettings?.gemini_configured ? (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            Siap
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-amber-700">
                            Belum Aktif
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        Bawaan aplikasi (gemini-4-hydrogen). Stabil untuk soal, LKPD, dan SVG.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAiForm((p) => ({ ...p, active_provider: 'openai_compatible' }));
                        setAiTestResult(null);
                      }}
                      className={`text-left p-4 rounded-md border transition-colors ${
                        aiForm.active_provider === 'openai_compatible'
                          ? 'border-[#0F294A] bg-sky-50/50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#0F294A]">
                          OpenAI / Provider Lain
                        </span>
                        {aiSettings?.openai_key_configured ? (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            Kunci Terpasang
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-amber-700">
                            Belum Ada Kunci
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        Hubungkan ke OpenAI, OpenRouter, Groq, DeepSeek, Together, atau URL kustom.
                      </p>
                    </button>
                  </div>

                  {/* Kunci API per akun guru */}
                  <div className="pt-4 border-t border-slate-200 space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[#0F294A] flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-[#0284C7]" />
                        Kunci API Saya (per Akun)
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        Setiap guru memakai kunci API-nya sendiri untuk generate soal, LKPD,
                        kisi-kisi, dan gambar. Kunci tersimpan terenkripsi di server dan tidak
                        pernah ditampilkan utuh. Kosongkan bila ingin memakai kunci server (bila
                        ada).
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Kunci Google Gemini
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <input
                            type={showGeminiKey ? 'text' : 'password'}
                            value={aiForm.gemini_api_key}
                            onChange={(e) => {
                              setAiForm((p) => ({ ...p, gemini_api_key: e.target.value }));
                              setClearGeminiKey(false);
                              setAiTestResult(null);
                            }}
                            placeholder={
                              aiSettings?.gemini_key_source === 'user' &&
                              aiSettings.gemini_key_preview
                                ? `Kunci tersimpan (${aiSettings.gemini_key_preview}) — isi untuk mengganti`
                                : 'Tempel kunci Gemini (AIza...)'
                            }
                            autoComplete="off"
                            className="w-full px-3 py-2 pr-24 text-sm font-mono-tabular border border-slate-300 rounded-md bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setShowGeminiKey((v) => !v)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7]"
                          >
                            {showGeminiKey ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                            {showGeminiKey ? 'Sembunyikan' : 'Lihat'}
                          </button>
                        </div>
                        {aiSettings?.gemini_key_source === 'user' && !clearGeminiKey && (
                          <button
                            type="button"
                            onClick={() => {
                              setClearGeminiKey(true);
                              setAiForm((p) => ({ ...p, gemini_api_key: '' }));
                            }}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-md border border-red-200 bg-white text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {clearGeminiKey ? (
                          <span className="text-amber-700 font-semibold">
                            Kunci akan dihapus saat Anda klik Simpan Pengaturan AI.
                          </span>
                        ) : aiSettings?.gemini_key_source === 'user' ? (
                          <span className="text-emerald-700 font-semibold">
                            Kunci saya aktif ({aiSettings.gemini_key_preview})
                          </span>
                        ) : aiSettings?.gemini_key_source === 'server' ? (
                          <span>
                            Memakai kunci server — isi di sini untuk memakai kunci sendiri.
                          </span>
                        ) : (
                          <span className="text-amber-700 font-semibold">
                            Belum ada kunci — Gemini belum bisa dipakai.
                          </span>
                        )}
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Kunci OpenAI / Provider Lain
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <input
                            type={showOpenaiKey ? 'text' : 'password'}
                            value={aiForm.openai_api_key}
                            onChange={(e) => {
                              setAiForm((p) => ({ ...p, openai_api_key: e.target.value }));
                              setClearOpenaiKey(false);
                              setAiTestResult(null);
                            }}
                            placeholder={
                              aiSettings?.openai_key_source === 'user' &&
                              aiSettings.openai_key_preview
                                ? `Kunci tersimpan (${aiSettings.openai_key_preview}) — isi untuk mengganti`
                                : 'Tempel kunci provider (sk-... / groq-... / dll)'
                            }
                            autoComplete="off"
                            className="w-full px-3 py-2 pr-24 text-sm font-mono-tabular border border-slate-300 rounded-md bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setShowOpenaiKey((v) => !v)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7]"
                          >
                            {showOpenaiKey ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                            {showOpenaiKey ? 'Sembunyikan' : 'Lihat'}
                          </button>
                        </div>
                        {aiSettings?.openai_key_source === 'user' && !clearOpenaiKey && (
                          <button
                            type="button"
                            onClick={() => {
                              setClearOpenaiKey(true);
                              setAiForm((p) => ({ ...p, openai_api_key: '' }));
                            }}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-md border border-red-200 bg-white text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {clearOpenaiKey ? (
                          <span className="text-amber-700 font-semibold">
                            Kunci akan dihapus saat Anda klik Simpan Pengaturan AI.
                          </span>
                        ) : aiSettings?.openai_key_source === 'user' ? (
                          <span className="text-emerald-700 font-semibold">
                            Kunci saya aktif ({aiSettings.openai_key_preview})
                          </span>
                        ) : aiSettings?.openai_key_source === 'server' ? (
                          <span>
                            Memakai kunci server — isi di sini untuk memakai kunci sendiri.
                          </span>
                        ) : (
                          <span className="text-amber-700 font-semibold">
                            Belum ada kunci — provider lain belum bisa dipakai.
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {aiForm.active_provider === 'openai_compatible' && (
                    <div className="pt-4 border-t border-slate-200 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Pilih Penyedia AI
                          </label>
                          <select
                            value={aiForm.preset_id}
                            onChange={(e) =>
                              handlePresetChange(e.target.value as AiProviderPresetId)
                            }
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                          >
                            {AI_PROVIDER_PRESETS.map((preset) => (
                              <option key={preset.id} value={preset.id}>
                                {preset.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Nama Model <span className="text-red-600">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={aiForm.model}
                            onChange={(e) => {
                              setAiForm((p) => ({ ...p, model: e.target.value }));
                              setAiTestResult(null);
                            }}
                            placeholder="contoh: gpt-4o-mini"
                            className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md bg-white"
                          />
                        </div>
                      </div>

                      {currentPreset.suggestedModels.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-slate-500 mr-1">
                            Model populer:
                          </span>
                          {currentPreset.suggestedModels.map((modelName) => (
                            <button
                              key={modelName}
                              type="button"
                              onClick={() => {
                                setAiForm((p) => ({ ...p, model: modelName }));
                                setAiTestResult(null);
                              }}
                              className={`px-2 py-1 text-[11px] font-mono-tabular rounded border transition-colors whitespace-nowrap ${
                                aiForm.model === modelName
                                  ? 'border-[#0284C7] bg-sky-50 text-[#0F294A] font-semibold'
                                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {modelName}
                            </button>
                          ))}
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Base URL Endpoint (HTTPS) <span className="text-red-600">*</span>
                        </label>
                        <input
                          type="url"
                          required
                          value={aiForm.base_url}
                          onChange={(e) => {
                            setAiForm((p) => ({ ...p, base_url: e.target.value }));
                            setAiTestResult(null);
                          }}
                          placeholder="https://api.openai.com/v1"
                          className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md bg-white"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">{currentPreset.note}</p>
                      </div>

                      <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-2 border-t border-slate-100">
                        <input
                          type="checkbox"
                          checked={aiForm.fallback_to_gemini}
                          onChange={(e) =>
                            setAiForm((p) => ({ ...p, fallback_to_gemini: e.target.checked }))
                          }
                          className="mt-0.5 rounded border-slate-300"
                        />
                        <span>
                          <strong>Cadangan otomatis ke Gemini:</strong> jika provider lain sedang
                          gangguan atau kunci belum diisi, pembuatan soal tetap berjalan memakai
                          Gemini bawaan.
                        </span>
                      </label>
                    </div>
                  )}

                  {aiTestResult && (
                    <div
                      className={`p-3 rounded-md border text-xs ${
                        aiTestResult.ok
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-red-50 border-red-200 text-red-800'
                      }`}
                    >
                      {aiTestResult.message}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={savingAi}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {savingAi ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      Simpan Pengaturan AI
                    </button>

                    <button
                      type="button"
                      onClick={handleTestAiProvider}
                      disabled={testingAiProvider}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md text-xs font-semibold border border-[#0284C7] text-[#0284C7] bg-white hover:bg-sky-50 disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {testingAiProvider ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Zap className="w-3.5 h-3.5" />
                      )}
                      Tes Koneksi AI
                    </button>
                  </div>
                </>
              )}
            </form>

            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div>
                <h2 className="text-base font-semibold text-[#0F294A]">Token Akses API Sekolah</h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Gunakan token ini apabila sekolah ingin menghubungkan data dokumen soal, LKPD,
                  dan Bank Soal ke website atau sistem lain. Klik{' '}
                  <strong>Putar (Roll) Token Baru</strong> kapan saja untuk mengganti token lama
                  dengan yang baru.
                </p>
              </div>

              {loadingApi && !apiInfo ? (
                <div className="py-8 flex items-center justify-center text-xs text-slate-500 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0284C7]" />
                  Memuat status token API...
                </div>
              ) : (
                <>
                  <div className="border border-slate-200 rounded-md divide-y divide-slate-200 text-sm">
                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500">Status Akses API</span>
                      {!apiInfo?.has_token ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                          <KeyRound className="w-3.5 h-3.5" />
                          Belum Dibuat
                        </span>
                      ) : apiInfo.is_active ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          Aktif — Siap dipakai sistem luar
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                          <PauseCircle className="w-4 h-4" />
                          Nonaktif — Akses luar dijeda sementara
                        </span>
                      )}
                    </div>

                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500">Token Tersimpan</span>
                      <span className="font-mono-tabular text-xs font-semibold text-[#0F294A]">
                        {apiInfo?.has_token ? apiInfo.token_preview : 'Belum ada token aktif'}
                      </span>
                    </div>

                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        Terakhir Diputar (Roll)
                      </span>
                      <span className="font-mono-tabular text-xs text-slate-700">
                        {apiInfo?.has_token
                          ? `${formatDateTimeId(apiInfo.rolled_at)} · Putaran ke-${apiInfo.roll_count}`
                          : '-'}
                      </span>
                    </div>

                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        Terakhir Digunakan
                      </span>
                      <span className="font-mono-tabular text-xs text-slate-700">
                        {apiInfo?.last_used_at
                          ? formatDateTimeId(apiInfo.last_used_at)
                          : 'Belum pernah dipakai'}
                      </span>
                    </div>
                  </div>

                  {revealedToken && (
                    <div className="p-4 bg-sky-50 border border-sky-200 rounded-md space-y-2.5">
                      <div>
                        <p className="text-xs font-semibold text-[#0F294A]">
                          Token Baru Siap Dipakai — Segera Salin
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Demi keamanan, token utuh hanya ditampilkan satu kali di sini. Setelah
                          halaman ditutup, hanya potongan awal dan akhir yang terlihat.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="flex-1 min-w-[200px] px-3 py-2 bg-white border border-sky-200 rounded text-xs font-mono-tabular text-[#0F294A] break-all select-all">
                          {revealedToken}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopyText('new-token', revealedToken, 'Token API')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap shrink-0"
                        >
                          {copiedKey === 'new-token' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedKey === 'new-token' ? 'Tersalin' : 'Salin Token'}
                        </button>
                      </div>
                    </div>
                  )}

                  {confirmRoll ? (
                    <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-md flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs font-medium text-amber-900">
                        Yakin memutar token sekarang? Token lama akan langsung berhenti bekerja.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmRoll(false)}
                          className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={handleRollToken}
                          disabled={rolling}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 whitespace-nowrap"
                        >
                          {rolling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          Ya, Putar Token
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          apiInfo?.has_token ? setConfirmRoll(true) : handleRollToken()
                        }
                        disabled={rolling}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        {rolling ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                        {apiInfo?.has_token ? 'Putar (Roll) Token Baru' : 'Buat Token API Sekarang'}
                      </button>

                      {apiInfo?.has_token && (
                        <button
                          type="button"
                          onClick={handleToggleApiStatus}
                          disabled={togglingStatus}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          {togglingStatus ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : apiInfo.is_active ? (
                            <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                          ) : (
                            <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                          )}
                          {apiInfo.is_active ? 'Nonaktifkan Akses' : 'Aktifkan Akses'}
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="xl:col-span-5 space-y-5">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F294A]">
                  Cara Pakai Provider AI Lain
                </h3>
                <span className="text-xs font-semibold text-[#0284C7]">
                  {aiSettings?.active_provider === 'openai_compatible'
                    ? `Aktif: ${aiSettings.model}`
                    : 'Aktif: Google Gemini'}
                </span>
              </div>
              <ol className="text-xs text-slate-600 space-y-1.5 list-decimal pl-4 leading-relaxed">
                <li>
                  Pilih <strong>OpenAI / Provider Lain</strong>, lalu pilih penyedia (OpenAI,
                  OpenRouter, Groq, DeepSeek, atau kustom).
                </li>
                <li>
                  Isi <strong>Kunci API Saya</strong> di formulir Pengaturan AI (kunci tiap guru,
                  tersimpan terenkripsi). Kosongkan bila ingin memakai kunci server.
                </li>
                <li>
                  Klik <strong>Simpan Pengaturan AI</strong> lalu <strong>Tes Koneksi AI</strong>{' '}
                  untuk memastikan model siap dipakai.
                </li>
              </ol>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F294A]">
                  Panduan Singkat Token Akses Luar
                </h3>
                <ol className="text-xs text-slate-600 space-y-1.5 mt-2 list-decimal pl-4 leading-relaxed">
                  <li>
                    Klik <strong>Buat Token API</strong> atau{' '}
                    <strong>Putar (Roll) Token Baru</strong> lalu salin token yang tampil.
                  </li>
                  <li>Pilih alamat data yang ingin diakses aplikasi lain di bawah ini.</li>
                  <li>
                    Sertakan header{' '}
                    <code className="px-1 py-0.5 bg-slate-100 rounded text-[11px] font-mono-tabular">
                      Authorization: Bearer TOKEN_ANDA
                    </code>{' '}
                    saat memanggil alamat tersebut.
                  </li>
                </ol>
              </div>

              <div className="border-t border-slate-200 divide-y divide-slate-100">
                {endpoints.map((ep) => {
                  const fullUrl = `${originUrl}${ep.path}`;
                  return (
                    <div
                      key={ep.id}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-800">{ep.label}</p>
                        <p className="text-[11px] font-mono-tabular text-slate-500 truncate">
                          GET {ep.path}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyText(ep.id, fullUrl, ep.label)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                      >
                        {copiedKey === ep.id ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedKey === ep.id ? 'Disalin' : 'Salin URL'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleTestExternalApi} className="pt-3 border-t border-slate-200 space-y-2">
                <label className="block text-xs font-medium text-[#0F294A]">
                  Uji Coba Token API
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={testToken}
                    onChange={(e) => setTestToken(e.target.value)}
                    placeholder="Tempel token ws_sd_... untuk tes koneksi"
                    className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-md bg-white"
                  />
                  <button
                    type="submit"
                    disabled={testingApi}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {testingApi && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Uji Akses
                  </button>
                </div>
                {testResult && (
                  <p
                    className={`text-xs ${
                      testResult.ok ? 'text-emerald-700 font-medium' : 'text-red-600'
                    }`}
                  >
                    {testResult.text}
                  </p>
                )}
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

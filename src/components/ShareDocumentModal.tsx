import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Library,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  type DocumentShareMode,
  type LibraryKeyMode,
  type LibraryVisibility,
  type SavedDocument,
} from '../types';
import { api } from '../utils/api';

interface ShareDocumentModalProps {
  open: boolean;
  document: SavedDocument | null;
  onClose: () => void;
  onUpdated: (doc: SavedDocument) => void;
  onPreviewShare: (shareToken: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const SHARE_MODE_OPTIONS: {
  id: DocumentShareMode;
  title: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'off',
    title: 'Privat · Tautan Nonaktif',
    desc: 'Dokumen hanya dapat dibuka oleh akun Anda. Tautan langsung tidak aktif.',
    icon: Lock,
  },
  {
    id: 'view_no_key',
    title: 'Publik · Tanpa Kunci (Mode Siswa)',
    desc: 'Pengunjung dengan tautan dapat melihat soal tanpa login. Kunci jawaban & pembahasan disembunyikan oleh server.',
    icon: Eye,
  },
  {
    id: 'view_full',
    title: 'Publik · Lengkap (Mode Guru)',
    desc: 'Pengunjung dengan tautan dapat melihat naskah lengkap beserta kunci jawaban, pembahasan, dan unduhan PDF/Word.',
    icon: Globe,
  },
];

const LIBRARY_VIS_OPTIONS: {
  id: LibraryVisibility;
  title: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'private',
    title: 'Privat · Hanya di Dokumen Saya',
    desc: 'Dokumen tidak tampil di beranda Perpustakaan Soal publik.',
    icon: Lock,
  },
  {
    id: 'public_view_only',
    title: 'Publik · Baca Saja',
    desc: 'Tampil di Perpustakaan Soal untuk dibaca dan disimpan ke koleksi, tetapi guru lain tidak dapat menyalin ke editor mereka.',
    icon: Eye,
  },
  {
    id: 'public_reuse',
    title: 'Publik · Bisa Salin & Pakai',
    desc: 'Tampil di Perpustakaan Soal dan dapat disalin guru lain ke ruang kerja mereka sesuai pengaturan kunci & unduhan.',
    icon: Globe,
  },
];

export function ShareDocumentModal({
  open,
  document,
  onClose,
  onUpdated,
  onPreviewShare,
  onNotify,
}: ShareDocumentModalProps) {
  const [activeTab, setActiveTab] = useState<'library' | 'link'>('library');

  const [libVisibility, setLibVisibility] = useState<LibraryVisibility>('private');
  const [libKeyMode, setLibKeyMode] = useState<LibraryKeyMode>('no_key');
  const [allowDownload, setAllowDownload] = useState(true);
  const [description, setDescription] = useState('');
  const [savingLibrary, setSavingLibrary] = useState(false);

  const [shareMode, setShareMode] = useState<DocumentShareMode>('off');
  const [savingLink, setSavingLink] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open && document) {
      setLibVisibility(document.library_visibility || 'private');
      setLibKeyMode(document.library_key_mode || 'no_key');
      setAllowDownload(document.allow_download !== false);
      setDescription(document.description || '');
      setShareMode(document.share_mode || 'off');
      setCopied(false);
    }
  }, [
    open,
    document?.id,
    document?.library_visibility,
    document?.library_key_mode,
    document?.allow_download,
    document?.description,
    document?.share_mode,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingLibrary && !savingLink && !regenerating) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, savingLibrary, savingLink, regenerating, onClose]);

  if (!open || !document) return null;

  const savedMode: DocumentShareMode = document.share_mode || 'off';
  const activeToken = document.share_token || null;
  const isSavedPublic = savedMode !== 'off' && Boolean(activeToken);
  const shareUrl = activeToken ? `${window.location.origin}/?share=${activeToken}` : '';
  const hasUnsavedModeChange = shareMode !== savedMode;

  const handleSaveLibrary = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLibrary(true);
    try {
      const updated = await api.publishDocumentToLibrary(document.id, {
        library_visibility: libVisibility,
        library_key_mode: libKeyMode,
        allow_download: allowDownload,
        description,
      });
      onUpdated(updated);
      onNotify(
        'success',
        libVisibility === 'private'
          ? 'Dokumen ditarik dari Perpustakaan Soal publik.'
          : 'Dokumen dipublikasikan ke Perpustakaan Soal publik.'
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan publikasi perpustakaan.'
      );
    } finally {
      setSavingLibrary(false);
    }
  };

  const handleSaveShareMode = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLink(true);
    try {
      const updated = await api.updateDocumentShare(document.id, shareMode, false);
      onUpdated(updated);
      onNotify(
        'success',
        shareMode === 'off'
          ? 'Tautan publik dokumen dinonaktifkan.'
          : 'Pengaturan tautan langsung disimpan dan siap dibagikan.'
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal memperbarui pengaturan berbagi dokumen.'
      );
    } finally {
      setSavingLink(false);
    }
  };

  const handleRegenerateToken = async () => {
    if (shareMode === 'off') return;
    setRegenerating(true);
    try {
      const updated = await api.updateDocumentShare(document.id, shareMode, true);
      onUpdated(updated);
      setCopied(false);
      onNotify('success', 'Tautan baru dibuat. Tautan lama tidak lagi berlaku.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal membuat ulang tautan berbagi.'
      );
    } finally {
      setRegenerating(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify('success', 'Tautan dokumen berhasil disalin.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotify('error', 'Gagal menyalin tautan ke clipboard.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print"
      onClick={() => {
        if (!savingLibrary && !savingLink && !regenerating) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-doc-modal-title"
    >
      <div
        className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 id="share-doc-modal-title" className="text-base font-bold text-[#0F294A] truncate">
              Publikasi & Bagikan Dokumen
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {document.title} · Kelas {document.metadata.kelas} · {document.metadata.mapel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={savingLibrary || savingLink || regenerating}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 border-b border-slate-200 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'library'
                ? 'border-[#0F294A] text-[#0F294A]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Library className="w-3.5 h-3.5" />
            Perpustakaan Publik
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('link')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'link'
                ? 'border-[#0F294A] text-[#0F294A]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            Tautan Langsung
          </button>
        </div>

        {activeTab === 'library' ? (
          <form onSubmit={handleSaveLibrary} className="p-5 space-y-4 overflow-y-auto">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F294A]">
                Status di Perpustakaan Soal (Beranda Publik)
              </p>
              {LIBRARY_VIS_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = libVisibility === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#0284C7] bg-sky-50/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="library_visibility"
                      value={opt.id}
                      checked={selected}
                      onChange={() => setLibVisibility(opt.id)}
                      className="mt-1 accent-[#0F294A]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F294A]">
                        <Icon className="w-3.5 h-3.5 text-[#0284C7]" />
                        <span>{opt.title}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{opt.desc}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            {libVisibility !== 'private' && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1.5">
                    Kunci Jawaban & Pembahasan untuk Pembaca
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setLibKeyMode('no_key')}
                      className={`p-2.5 rounded-md border text-left text-xs transition-colors ${
                        libKeyMode === 'no_key'
                          ? 'border-[#0284C7] bg-sky-50 text-[#0F294A] font-semibold'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Tanpa Kunci (Mode Siswa)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLibKeyMode('with_key')}
                      className={`p-2.5 rounded-md border text-left text-xs transition-colors ${
                        libKeyMode === 'with_key'
                          ? 'border-[#0284C7] bg-sky-50 text-[#0F294A] font-semibold'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Dengan Kunci & Pembahasan
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowDownload}
                    onChange={(e) => setAllowDownload(e.target.checked)}
                    className="accent-[#0F294A]"
                  />
                  <span>Izinkan pembaca mengunduh file PDF & Word (.docx)</span>
                </label>

                <div>
                  <label className="block text-xs font-semibold text-[#0F294A] mb-1">
                    Deskripsi Singkat di Katalog (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Contoh: Paket latihan harian pecahan senilai lengkap dengan ilustrasi visual."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                  />
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={savingLibrary}
                className="px-4 py-2 rounded-md text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
              <button
                type="submit"
                disabled={savingLibrary}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {savingLibrary && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {libVisibility === 'private'
                  ? 'Simpan Sebagai Privat'
                  : 'Terbitkan ke Perpustakaan'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSaveShareMode} className="p-5 space-y-4 overflow-y-auto">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F294A]">
                Pilih Akses Pengunjung Tautan Langsung
              </p>
              {SHARE_MODE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = shareMode === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#0284C7] bg-sky-50/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="document_share_mode"
                      value={opt.id}
                      checked={selected}
                      onChange={() => setShareMode(opt.id)}
                      className="mt-1 accent-[#0F294A]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F294A]">
                        <Icon className="w-3.5 h-3.5 text-[#0284C7]" />
                        <span>{opt.title}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{opt.desc}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            {isSavedPublic && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F294A]">
                    <Link2 className="w-3.5 h-3.5 text-[#0284C7]" />
                    Tautan Dokumen Aktif
                  </span>
                  {hasUnsavedModeChange && (
                    <span className="text-[11px] text-amber-700 font-medium">
                      Klik Simpan Pengaturan untuk memperbarui mode
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.target.select()}
                    aria-label="URL tautan publik dokumen"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono-tabular bg-white border border-slate-300 rounded-md text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] whitespace-nowrap shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Tersalin' : 'Salin Tautan'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeToken) {
                        onClose();
                        onPreviewShare(activeToken);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0284C7] hover:underline whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Lihat Tampilan Publik
                  </button>

                  <button
                    type="button"
                    onClick={handleRegenerateToken}
                    disabled={regenerating || savingLink}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0F294A] disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                    Buat Ulang Tautan
                  </button>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={savingLink || regenerating}
                className="px-4 py-2 rounded-md text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
              <button
                type="submit"
                disabled={savingLink || regenerating}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {savingLink && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {shareMode === 'off'
                  ? 'Simpan (Privat)'
                  : isSavedPublic
                    ? 'Simpan Pengaturan'
                    : 'Aktifkan Tautan Publik'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

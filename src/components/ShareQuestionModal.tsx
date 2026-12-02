import React, { useEffect, useState } from 'react';
import { Eye, Globe, Loader2, Lock, Share2, X } from 'lucide-react';
import {
  type FaseKurikulum,
  type JenjangPendidikan,
  type KelasLevel,
  type KurikulumType,
  QUESTION_TYPE_LABELS,
  type QuestionItem,
  type SemesterType,
  type ShareVisibility,
  getJenjangForKelas,
} from '../types';
import { api } from '../utils/api';

interface ShareQuestionModalProps {
  open: boolean;
  onClose: () => void;
  sourceQuestionId?: string | null;
  question: QuestionItem | null;
  metadata: {
    jenjang?: JenjangPendidikan;
    kelas: KelasLevel;
    fase: FaseKurikulum;
    kurikulum: KurikulumType;
    semester: SemesterType;
    mapel: string;
    materi: string;
  } | null;
  onPublished?: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const VISIBILITY_OPTIONS: {
  id: ShareVisibility;
  title: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'public_reuse',
    title: 'Publik · Bisa Pakai',
    desc: 'Semua guru yang masuk dapat melihat, menyukai, memberi komentar, serta menyalin soal ke Bank Soal atau Dokumen.',
    icon: Globe,
  },
  {
    id: 'public_view_only',
    title: 'Publik · Lihat Saja',
    desc: 'Guru lain dapat melihat, menyukai, dan memberi komentar sebagai referensi, namun tombol salin dinonaktifkan.',
    icon: Eye,
  },
  {
    id: 'private',
    title: 'Privat',
    desc: 'Hanya tersimpan di daftar Publikasi Saya pada akun Anda dan tidak tampil di forum publik.',
    icon: Lock,
  },
];

export function ShareQuestionModal({
  open,
  onClose,
  sourceQuestionId,
  question,
  metadata,
  onPublished,
  onNotify,
}: ShareQuestionModalProps) {
  const [visibility, setVisibility] = useState<ShareVisibility>('public_reuse');
  const [publicShowKey, setPublicShowKey] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setVisibility('public_reuse');
      setPublicShowKey(true);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open || !question || !metadata) return null;

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.publishCommunityQuestion({
        source_question_id: sourceQuestionId ?? question.id,
        visibility,
        public_show_key: visibility === 'private' ? true : publicShowKey,
        jenjang: metadata.jenjang || getJenjangForKelas(metadata.kelas),
        kelas: metadata.kelas,
        fase: metadata.fase,
        kurikulum: metadata.kurikulum,
        semester: metadata.semester,
        mapel: metadata.mapel,
        materi: metadata.materi,
        question,
      });
      onNotify(
        'success',
        visibility === 'private'
          ? 'Soal disimpan di daftar Publikasi Saya sebagai Privat.'
          : 'Soal berhasil dibagikan ke Forum Komunitas.'
      );
      onPublished?.();
      onClose();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membagikan soal ke forum.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print"
      onClick={() => {
        if (!submitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-question-title"
    >
      <div
        className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 id="share-question-title" className="text-base font-bold text-[#0F294A]">
              Bagikan Soal ke Forum Komunitas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {metadata.jenjang || getJenjangForKelas(metadata.kelas)} · {metadata.mapel} · Kelas{' '}
              {metadata.kelas} · {QUESTION_TYPE_LABELS[question.jenis_soal]}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handlePublish} className="p-5 space-y-4">
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
            {question.stimulus?.trim() && (
              <p className="text-slate-500 line-clamp-2">{question.stimulus}</p>
            )}
            <p className="font-medium text-slate-900 line-clamp-3">{question.pertanyaan}</p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#0F294A]">Pilih Izin Berbagi Soal</p>
            {VISIBILITY_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = visibility === opt.id;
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
                    name="visibility"
                    value={opt.id}
                    checked={selected}
                    onChange={() => setVisibility(opt.id)}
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

          {visibility !== 'private' && (
            <label className="flex items-start gap-2.5 p-3 rounded-md border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={publicShowKey}
                onChange={(e) => setPublicShowKey(e.target.checked)}
                className="mt-0.5 accent-[#0F294A]"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                <strong className="text-[#0F294A]">
                  Tampilkan kunci jawaban &amp; pembahasan untuk pengunjung publik tanpa login
                </strong>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  Jika tidak dicentang, pengunjung yang belum masuk tidak dapat melihat kunci
                  jawaban maupun pembahasan.
                </span>
              </span>
            </label>
          )}

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-md text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              Publikasikan Soal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

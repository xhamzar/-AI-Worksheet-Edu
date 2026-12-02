import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Building2,
  Calendar,
  Copy,
  Eye,
  Heart,
  MessageSquare,
  User,
} from 'lucide-react';
import {
  type AuthorProfileResponse,
  QUESTION_TYPE_LABELS,
  type UserProfile,
  getDefaultBobotPoin,
  getJenjangForKelas,
} from '../types';
import { api } from '../utils/api';

interface AuthorProfileViewProps {
  authorUserId: string;
  currentUser: UserProfile | null;
  onBack: () => void;
  onOpenLibraryDoc: (docId: string) => void;
  onRequireAuth: (tab?: 'login' | 'register') => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const DOC_TYPE_SHORT: Record<string, string> = {
  worksheet: 'Soal',
  lkpd: 'LKPD',
  kisi_kisi: 'Kisi-Kisi',
};

export function AuthorProfileView({
  authorUserId,
  currentUser,
  onBack,
  onOpenLibraryDoc,
  onRequireAuth,
  onNotify,
}: AuthorProfileViewProps) {
  const [profile, setProfile] = useState<AuthorProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'documents' | 'questions'>('documents');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getAuthorProfile(authorUserId)
      .then((res) => {
        if (!cancelled) {
          setProfile(res);
          if (res.documents.length === 0 && res.questions.length > 0) {
            setActiveTab('questions');
          } else {
            setActiveTab('documents');
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          onNotify('error', err instanceof Error ? err.message : 'Gagal memuat profil penulis.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authorUserId]);

  const handleQuickSave = async (docId: string) => {
    if (!currentUser) {
      onNotify('info', 'Masuk akun guru untuk menyimpan dokumen ke Koleksi Tersimpan.');
      onRequireAuth('login');
      return;
    }
    try {
      const res = await api.toggleDocumentSave(docId);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              documents: prev.documents.map((d) =>
                d.id === docId
                  ? {
                      ...d,
                      saved_by_me: res.saved,
                      save_count: res.save_count,
                      collection_name: res.collection_name,
                    }
                  : d
              ),
            }
          : prev
      );
      onNotify(
        'success',
        res.saved ? 'Dokumen disimpan ke Koleksi Tersimpan.' : 'Dokumen dihapus dari koleksi.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui koleksi.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 bg-white border border-slate-200 rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
        <p className="text-sm font-semibold text-[#0F294A]">Profil penulis tidak ditemukan</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Perpustakaan
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0F294A]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Perpustakaan
        </button>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-lg bg-[#0F294A] text-white flex items-center justify-center shrink-0">
            <User className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h2 className="font-display text-base font-bold text-[#0F294A] truncate">
              {profile.author.name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-[#0284C7]" />
                {profile.author.school_name || 'Pendidik'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {new Date(profile.author.created_at).toLocaleDateString('id-ID')}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="py-1 sm:pr-4">
            <p className="text-[11px] text-slate-500">Dokumen Publik</p>
            <p className="text-base font-bold font-mono-tabular text-[#0F294A]">
              {profile.stats.total_documents}
            </p>
          </div>
          <div className="py-1 sm:px-4">
            <p className="text-[11px] text-slate-500">Butir Soal</p>
            <p className="text-base font-bold font-mono-tabular text-[#0F294A]">
              {profile.stats.total_questions}
            </p>
          </div>
          <div className="py-1 sm:px-4">
            <p className="text-[11px] text-slate-500">Total Dibaca</p>
            <p className="text-base font-bold font-mono-tabular text-[#0F294A]">
              {profile.stats.total_views}
            </p>
          </div>
          <div className="py-1 sm:pl-4">
            <p className="text-[11px] text-slate-500">Total Suka</p>
            <p className="text-base font-bold font-mono-tabular text-[#0F294A]">
              {profile.stats.total_likes}
            </p>
          </div>
        </div>
      </section>

      <div className="flex items-center gap-5 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('documents')}
          className={`pb-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'documents'
              ? 'border-[#0F294A] text-[#0F294A]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Dokumen Publik (<span className="font-mono-tabular">{profile.documents.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('questions')}
          className={`pb-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'questions'
              ? 'border-[#0F294A] text-[#0F294A]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Butir Soal (<span className="font-mono-tabular">{profile.questions.length}</span>)
        </button>
      </div>

      {activeTab === 'documents' ? (
        profile.documents.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
            Penulis ini belum mempublikasikan dokumen ke katalog perpustakaan.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {profile.documents.map((doc) => (
              <article
                key={doc.id}
                className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3 hover:border-[#0284C7] transition-colors"
              >
                <div className="space-y-1.5">
                  <p className="text-[11px] text-slate-500 truncate">
                    <span className="font-semibold text-[#0284C7]">
                      {DOC_TYPE_SHORT[doc.type] || doc.type}
                    </span>
                    {' · '}
                    <span className="font-semibold text-[#0F294A]">
                      {doc.metadata.jenjang || getJenjangForKelas(doc.metadata.kelas)}
                    </span>
                    {' · '}
                    <span>{doc.metadata.mapel}</span>
                    {' · '}
                    <span className="font-mono-tabular">Kelas {doc.metadata.kelas}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenLibraryDoc(doc.id)}
                    className="text-sm font-bold text-[#0F294A] hover:text-[#0284C7] text-left line-clamp-2 leading-snug block"
                  >
                    {doc.title}
                  </button>
                  <p className="text-xs text-slate-500 truncate">{doc.metadata.materi_pokok}</p>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 text-[11px] text-slate-500 font-mono-tabular">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {doc.views_count}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-3 h-3" />
                      {doc.like_count}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Bookmark className="w-3 h-3" />
                      {doc.save_count}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickSave(doc.id)}
                      className={`p-1.5 rounded border text-xs transition-colors ${
                        doc.saved_by_me
                          ? 'border-[#0284C7] bg-sky-50 text-[#0284C7]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                      title={doc.saved_by_me ? 'Tersimpan di Koleksi' : 'Simpan ke Koleksi'}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLibraryDoc(doc.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="w-3 h-3" />
                      Baca
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      ) : profile.questions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          Penulis ini belum membagikan butir soal satuan di forum komunitas.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {profile.questions.map((q) => (
            <div key={q.id} className="p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-[#0F294A]">
                    {q.jenjang || getJenjangForKelas(q.kelas)} · Kelas {q.kelas}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{q.mapel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{QUESTION_TYPE_LABELS[q.jenis_soal]}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {q.tingkat_kesulitan} ·{' '}
                    <span className="font-mono-tabular">
                      {q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan)} poin
                    </span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{q.materi}</span>
                </div>
                <span className="font-mono-tabular">
                  {new Date(q.updated_at).toLocaleDateString('id-ID')}
                </span>
              </div>
              {q.stimulus && (
                <p className="text-xs text-slate-600 pl-3 border-l border-slate-300 whitespace-pre-line">
                  {q.stimulus}
                </p>
              )}
              <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-line">
                {q.pertanyaan}
              </p>
              <div className="pt-1 flex items-center gap-4 text-[11px] text-slate-500 font-mono-tabular">
                <span className="inline-flex items-center gap-1">
                  <Heart className="w-3 h-3" />
                  {q.like_count} suka
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="w-3 h-3" />
                  {q.comment_count} komentar
                </span>
                <span className="inline-flex items-center gap-1">
                  <Copy className="w-3 h-3" />
                  {q.reuse_count}×
                </span>
                <span className="ml-auto font-sans">
                  {q.visibility === 'public_reuse' ? 'Bisa Disalin' : 'Lihat Saja'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

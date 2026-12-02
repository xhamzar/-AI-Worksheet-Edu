import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Copy,
  Eye,
  Globe,
  Heart,
  MessageSquare,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ALL_KELAS_LIST,
  JENJANG_LIST,
  type JenjangPendidikan,
  KELAS_BY_JENJANG,
  type PublicLibraryDocumentSummary,
  type SavedDocument,
  type UserProfile,
  getJenjangForKelas,
  getMapelForJenjang,
} from '../types';
import { api } from '../utils/api';
import { ForumKomunitasView } from './ForumKomunitasView';

interface LibraryHomeViewProps {
  currentUser: UserProfile | null;
  section?: 'documents' | 'questions';
  onRequireAuth: (tab?: 'login' | 'register') => void;
  onOpenLibraryDoc: (docId: string) => void;
  onOpenAuthor: (authorUserId: string) => void;
  onOpenAdoptedDocument: (doc: SavedDocument) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const CATEGORY_TABS = [
  { id: 'all', label: 'Semua' },
  { id: 'worksheet', label: 'Soal' },
  { id: 'lkpd', label: 'LKPD' },
  { id: 'kisi_kisi', label: 'Kisi-Kisi' },
];

const DOC_TYPE_SHORT: Record<string, string> = {
  worksheet: 'Soal',
  lkpd: 'LKPD',
  kisi_kisi: 'Kisi-Kisi',
};

export function LibraryHomeView({
  currentUser,
  section = 'documents',
  onRequireAuth,
  onOpenLibraryDoc,
  onOpenAuthor,
  onOpenAdoptedDocument,
  onNotify,
}: LibraryHomeViewProps) {
  const [docs, setDocs] = useState<PublicLibraryDocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterPopoverRef = useRef<HTMLDivElement>(null);

  const [filters, setFilters] = useState({
    type: 'all',
    jenjang: 'all' as 'all' | JenjangPendidikan,
    mapel: 'all',
    kelas: 'all',
    kurikulum: 'all',
    sort: 'latest',
    search: '',
  });

  const availableKelas =
    filters.jenjang === 'all' ? ALL_KELAS_LIST : KELAS_BY_JENJANG[filters.jenjang];
  const availableMapel = getMapelForJenjang(filters.jenjang);

  const activeAdvancedFilterCount =
    (filters.jenjang !== 'all' ? 1 : 0) +
    (filters.mapel !== 'all' ? 1 : 0) +
    (filters.kelas !== 'all' ? 1 : 0) +
    (filters.kurikulum !== 'all' ? 1 : 0) +
    (filters.sort !== 'latest' ? 1 : 0);

  useEffect(() => {
    if (!filterOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterOpen(false);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [filterOpen]);

  const loadLibrary = async () => {
    setLoading(true);
    try {
      const data = await api.listLibraryDocuments(filters);
      setDocs(data);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal memuat Perpustakaan Dokumen Soal.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (section === 'documents') {
      loadLibrary();
    }
  }, [
    section,
    currentUser?.id,
    filters.type,
    filters.jenjang,
    filters.mapel,
    filters.kelas,
    filters.kurikulum,
    filters.sort,
  ]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadLibrary();
  };

  const handleQuickSave = async (doc: PublicLibraryDocumentSummary) => {
    if (!currentUser) {
      onNotify('info', 'Masuk akun guru untuk menyimpan dokumen ke Koleksi Tersimpan.');
      onRequireAuth('login');
      return;
    }
    setSavingId(doc.id);
    try {
      const res = await api.toggleDocumentSave(doc.id);
      setDocs((prev) =>
        prev.map((d) =>
          d.id === doc.id
            ? {
                ...d,
                saved_by_me: res.saved,
                save_count: res.save_count,
                collection_name: res.collection_name,
              }
            : d
        )
      );
      onNotify(
        'success',
        res.saved
          ? `"${doc.title}" disimpan ke koleksi.`
          : `"${doc.title}" dihapus dari koleksi.`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui koleksi.');
    } finally {
      setSavingId(null);
    }
  };

  if (section === 'questions') {
    return (
      <ForumKomunitasView
        currentUser={currentUser}
        onRequireAuth={onRequireAuth}
        onOpenAdoptedDocument={onOpenAdoptedDocument}
        onOpenAuthor={onOpenAuthor}
        onNotify={onNotify}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-4 overflow-x-auto">
          {CATEGORY_TABS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilters((p) => ({ ...p, type: cat.id }))}
              className={`pb-1 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                filters.type === cat.id
                  ? 'border-[#0F294A] text-[#0F294A]'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              placeholder="Cari judul, materi, mapel..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
            />
          </div>

          <div className="relative" ref={filterPopoverRef}>
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap shrink-0 ${
                activeAdvancedFilterCount > 0 || filterOpen
                  ? 'border-[#0284C7] bg-sky-50 text-[#0F294A]'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filter</span>
              {activeAdvancedFilterCount > 0 && (
                <span className="font-mono-tabular text-[11px] font-semibold text-[#0284C7]">
                  ({activeAdvancedFilterCount})
                </span>
              )}
            </button>

            {filterOpen && (
              <div className="absolute right-0 mt-1.5 w-72 bg-white border border-slate-200 rounded-lg shadow-lg p-3.5 z-30 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0F294A]">Filter Dokumen</span>
                  {activeAdvancedFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setFilters((p) => ({
                          ...p,
                          jenjang: 'all',
                          mapel: 'all',
                          kelas: 'all',
                          kurikulum: 'all',
                          sort: 'latest',
                        }))
                      }
                      className="text-[11px] text-[#0284C7] hover:underline"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Jenjang</label>
                    <select
                      value={filters.jenjang}
                      onChange={(e) => {
                        const nextJenjang = e.target.value as 'all' | JenjangPendidikan;
                        const nextKelasList =
                          nextJenjang === 'all' ? ALL_KELAS_LIST : KELAS_BY_JENJANG[nextJenjang];
                        const nextMapelList = getMapelForJenjang(nextJenjang);
                        setFilters((p) => ({
                          ...p,
                          jenjang: nextJenjang,
                          kelas:
                            p.kelas !== 'all' && !nextKelasList.includes(Number(p.kelas) as never)
                              ? 'all'
                              : p.kelas,
                          mapel:
                            p.mapel !== 'all' && !nextMapelList.includes(p.mapel)
                              ? 'all'
                              : p.mapel,
                        }));
                      }}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="all">Semua Jenjang</option>
                      {JENJANG_LIST.map((j) => (
                        <option key={j} value={j}>
                          {j}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Mata Pelajaran</label>
                    <select
                      value={filters.mapel}
                      onChange={(e) => setFilters((p) => ({ ...p, mapel: e.target.value }))}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="all">Semua Mapel</option>
                      {availableMapel.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Kelas</label>
                      <select
                        value={filters.kelas}
                        onChange={(e) => setFilters((p) => ({ ...p, kelas: e.target.value }))}
                        className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        <option value="all">Semua</option>
                        {availableKelas.map((k) => (
                          <option key={k} value={String(k)}>
                            Kelas {k}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Urutkan</label>
                      <select
                        value={filters.sort}
                        onChange={(e) => setFilters((p) => ({ ...p, sort: e.target.value }))}
                        className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        <option value="latest">Terbaru</option>
                        <option value="popular">Terpopuler</option>
                        <option value="most_saved">Banyak Disimpan</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Kurikulum</label>
                    <select
                      value={filters.kurikulum}
                      onChange={(e) => setFilters((p) => ({ ...p, kurikulum: e.target.value }))}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="all">Semua Kurikulum</option>
                      <option value="Kurikulum Merdeka">Kurikulum Merdeka</option>
                      <option value="K13">Kurikulum 2013 (K13)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={loadLibrary}
            className="p-1.5 rounded-md border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 shrink-0"
            title="Muat ulang daftar"
            aria-label="Muat ulang daftar"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </form>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="bg-white border border-slate-200 rounded-lg h-36 animate-pulse" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-1.5">
          <Globe className="w-7 h-7 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-[#0F294A]">
            Belum ada dokumen yang sesuai filter
          </p>
          <p className="text-xs text-slate-500">
            Ubah kata kunci atau reset filter untuk melihat dokumen lain.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {docs.map((doc) => (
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
                  {' · '}
                  <span className="font-mono-tabular">{doc.question_count} item</span>
                </p>

                <button
                  type="button"
                  onClick={() => onOpenLibraryDoc(doc.id)}
                  className="text-sm font-bold text-[#0F294A] hover:text-[#0284C7] text-left line-clamp-2 leading-snug block"
                >
                  {doc.title}
                </button>

                <p className="text-xs text-slate-500 truncate">
                  <button
                    type="button"
                    onClick={() => onOpenAuthor(doc.author_user_id)}
                    className="font-medium text-slate-700 hover:text-[#0284C7] hover:underline"
                  >
                    {doc.author_name}
                  </button>
                  {' · '}
                  <span>{doc.library_visibility === 'public_reuse' ? 'Bisa Salin' : 'Baca Saja'}</span>
                  {' · '}
                  <span>{doc.library_key_mode === 'with_key' ? 'Ada Kunci' : 'Tanpa Kunci'}</span>
                </p>
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 text-[11px] text-slate-500 font-mono-tabular">
                  <span className="inline-flex items-center gap-1" title="Dibaca">
                    <Eye className="w-3 h-3" />
                    {doc.views_count}
                  </span>
                  <span className="inline-flex items-center gap-1" title="Disukai">
                    <Heart className="w-3 h-3" />
                    {doc.like_count}
                  </span>
                  <span className="inline-flex items-center gap-1" title="Komentar">
                    <MessageSquare className="w-3 h-3" />
                    {doc.comment_count}
                  </span>
                  <span className="inline-flex items-center gap-1" title="Disalin">
                    <Copy className="w-3 h-3" />
                    {doc.reuse_count}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={savingId === doc.id}
                    onClick={() => handleQuickSave(doc)}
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
      )}
    </div>
  );
}

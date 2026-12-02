import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ChevronDown,
  ChevronUp,
  Copy,
  FilePlus2,
  FileText,
  Globe,
  Heart,
  Loader2,
  Lock,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  ALL_KELAS_LIST,
  type CommunityCommentItem,
  type CommunityQuestionItem,
  JENJANG_LIST,
  type JenjangPendidikan,
  KELAS_BY_JENJANG,
  QUESTION_TYPE_LABELS,
  SHARE_VISIBILITY_LABELS,
  type SavedDocument,
  type ShareVisibility,
  type UserProfile,
  getDefaultBobotPoin,
  getJenjangForKelas,
  getMapelForJenjang,
} from '../types';
import { api } from '../utils/api';
import { shouldUseTwoColumnOptions } from '../utils/questionFormatter';
import { sanitizeSvg } from '../utils/svgHelper';

interface ForumKomunitasViewProps {
  currentUser: UserProfile | null;
  onRequireAuth: (tab?: 'login' | 'register') => void;
  onOpenAdoptedDocument: (doc: SavedDocument) => void;
  onOpenAuthor?: (authorUserId: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function ForumKomunitasView({
  currentUser,
  onRequireAuth,
  onOpenAdoptedDocument,
  onOpenAuthor,
  onNotify,
}: ForumKomunitasViewProps) {
  const [scope, setScope] = useState<'public' | 'mine'>('public');
  const [items, setItems] = useState<CommunityQuestionItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [filters, setFilters] = useState({
    jenjang: 'all' as 'all' | JenjangPendidikan,
    kelas: 'all',
    mapel: 'all',
    jenis_soal: 'all',
    visibility: 'all',
    search: '',
  });

  const availableKelas =
    filters.jenjang === 'all' ? ALL_KELAS_LIST : KELAS_BY_JENJANG[filters.jenjang];
  const availableMapel = getMapelForJenjang(filters.jenjang);

  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, CommunityCommentItem[]>>({});
  const [loadingCommentsId, setLoadingCommentsId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState<Record<string, string>>({});
  const [sendingCommentId, setSendingCommentId] = useState<string | null>(null);

  const [adoptTargetItem, setAdoptTargetItem] = useState<CommunityQuestionItem | null>(null);
  const [userWorksheets, setUserWorksheets] = useState<SavedDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [adoptingId, setAdoptingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterPopoverRef = useRef<HTMLDivElement>(null);

  const effectiveScope: 'public' | 'mine' = currentUser ? scope : 'public';

  const activeFilterCount =
    (filters.jenjang !== 'all' ? 1 : 0) +
    (filters.kelas !== 'all' ? 1 : 0) +
    (filters.mapel !== 'all' ? 1 : 0) +
    (filters.jenis_soal !== 'all' ? 1 : 0) +
    (filters.visibility !== 'all' ? 1 : 0);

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

  const loadForum = async () => {
    setLoading(true);
    try {
      const data = await api.listCommunityQuestions({
        scope: effectiveScope,
        ...filters,
        visibility: !currentUser && filters.visibility === 'private' ? 'all' : filters.visibility,
      });
      setItems(data);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat Katalog Soal Publik.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!currentUser && scope !== 'public') {
      setScope('public');
    }
  }, [currentUser, scope]);

  useEffect(() => {
    loadForum();
  }, [
    currentUser?.id,
    effectiveScope,
    filters.jenjang,
    filters.kelas,
    filters.mapel,
    filters.jenis_soal,
    filters.visibility,
  ]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadForum();
  };

  const requireTeacherAction = (): boolean => {
    if (currentUser) return true;
    onNotify('info', 'Masuk akun guru untuk berinteraksi atau menyalin soal.');
    onRequireAuth('login');
    return false;
  };

  const handleToggleLike = async (item: CommunityQuestionItem) => {
    if (!requireTeacherAction()) return;
    try {
      const res = await api.toggleCommunityLike(item.id);
      setItems((prev) =>
        prev.map((q) =>
          q.id === item.id ? { ...q, liked_by_me: res.liked, like_count: res.like_count } : q
        )
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memproses suka.');
    }
  };

  const handleToggleComments = async (item: CommunityQuestionItem) => {
    if (!requireTeacherAction()) return;
    if (openCommentsId === item.id) {
      setOpenCommentsId(null);
      return;
    }
    setOpenCommentsId(item.id);
    if (!commentsMap[item.id]) {
      setLoadingCommentsId(item.id);
      try {
        const list = await api.listCommunityComments(item.id);
        setCommentsMap((prev) => ({ ...prev, [item.id]: list }));
      } catch (err) {
        onNotify('error', err instanceof Error ? err.message : 'Gagal memuat komentar.');
      } finally {
        setLoadingCommentsId(null);
      }
    }
  };

  const handleAddComment = async (questionId: string) => {
    const text = (commentInput[questionId] || '').trim();
    if (!text) return;
    setSendingCommentId(questionId);
    try {
      const res = await api.addCommunityComment(questionId, text);
      setCommentsMap((prev) => ({
        ...prev,
        [questionId]: [...(prev[questionId] || []), res.comment],
      }));
      setCommentInput((prev) => ({ ...prev, [questionId]: '' }));
      setItems((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, comment_count: res.comment_count } : q))
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengirim komentar.');
    } finally {
      setSendingCommentId(null);
    }
  };

  const handleDeleteComment = async (questionId: string, commentId: string) => {
    try {
      const res = await api.deleteCommunityComment(commentId);
      setCommentsMap((prev) => ({
        ...prev,
        [questionId]: (prev[questionId] || []).filter((c) => c.id !== commentId),
      }));
      setItems((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, comment_count: res.comment_count } : q))
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus komentar.');
    }
  };

  const handleChangeVisibility = async (
    item: CommunityQuestionItem,
    nextVis: ShareVisibility,
    nextPublicShowKey?: boolean
  ) => {
    try {
      const updated = await api.updateCommunityVisibility(
        item.id,
        nextVis,
        nextPublicShowKey ?? item.public_show_key
      );
      setItems((prev) => prev.map((q) => (q.id === item.id ? updated : q)));
      onNotify(
        'success',
        nextPublicShowKey !== undefined
          ? nextPublicShowKey
            ? 'Kunci jawaban dibuka untuk pengunjung publik.'
            : 'Kunci jawaban disembunyikan untuk pengunjung publik.'
          : `Izin soal diubah menjadi ${SHARE_VISIBILITY_LABELS[nextVis]}.`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengubah izin soal.');
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    try {
      await api.deleteCommunityQuestion(id);
      setItems((prev) => prev.filter((q) => q.id !== id));
      setConfirmDeleteId(null);
      onNotify('success', 'Publikasi soal dihapus dari Forum Komunitas.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus soal.');
    }
  };

  const handleAdoptToBank = async (item: CommunityQuestionItem) => {
    if (!requireTeacherAction()) return;
    setAdoptingId(item.id);
    try {
      const res = await api.adoptCommunityQuestion(item.id, 'bank');
      setItems((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, reuse_count: res.reuse_count } : q))
      );
      onNotify('success', 'Soal berhasil disalin ke Bank Soal akun Anda.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyalin soal ke Bank Soal.');
    } finally {
      setAdoptingId(null);
    }
  };

  const handleOpenAdoptDocModal = async (item: CommunityQuestionItem) => {
    if (!requireTeacherAction()) return;
    setAdoptTargetItem(item);
    try {
      const docs = await api.listDocuments('worksheet');
      setUserWorksheets(docs);
      setSelectedDocId(docs[0]?.id || '');
    } catch {
      setUserWorksheets([]);
      setSelectedDocId('');
    }
  };

  const handleConfirmAdoptDoc = async (target: 'new_document' | 'document') => {
    if (!adoptTargetItem) return;
    if (target === 'document' && !selectedDocId) {
      onNotify('error', 'Pilih dokumen lembar soal tujuan terlebih dahulu.');
      return;
    }
    setAdoptingId(adoptTargetItem.id);
    try {
      const res = await api.adoptCommunityQuestion(
        adoptTargetItem.id,
        target,
        target === 'document' ? selectedDocId : undefined
      );
      setItems((prev) =>
        prev.map((q) =>
          q.id === adoptTargetItem.id ? { ...q, reuse_count: res.reuse_count } : q
        )
      );
      setAdoptTargetItem(null);
      if (res.document) {
        onNotify(
          'success',
          target === 'new_document'
            ? 'Dokumen baru berhasil dibuat dari soal komunitas.'
            : 'Soal berhasil ditambahkan ke dokumen yang dipilih.'
        );
        onOpenAdoptedDocument(res.document);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyalin soal ke dokumen.');
    } finally {
      setAdoptingId(null);
    }
  };

  const letters = ['A', 'B', 'C', 'D', 'E'];

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        {currentUser ? (
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setScope('public');
                setFilters((p) => ({ ...p, visibility: 'all' }));
              }}
              className={`pb-1 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                scope === 'public'
                  ? 'border-[#0F294A] text-[#0F294A]'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Semua Katalog
            </button>
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`pb-1 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                scope === 'mine'
                  ? 'border-[#0F294A] text-[#0F294A]'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Publikasi Saya
            </button>
          </div>
        ) : (
          <p className="text-xs font-medium text-slate-500">
            Menampilkan <span className="font-mono-tabular font-semibold text-[#0F294A]">{items.length}</span> butir soal publik
          </p>
        )}

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              placeholder="Cari pertanyaan, materi, guru..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
            />
          </div>

          <div className="relative" ref={filterPopoverRef}>
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap shrink-0 ${
                activeFilterCount > 0 || filterOpen
                  ? 'border-[#0284C7] bg-sky-50 text-[#0F294A]'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="font-mono-tabular text-[11px] font-semibold text-[#0284C7]">
                  ({activeFilterCount})
                </span>
              )}
            </button>

            {filterOpen && (
              <div className="absolute right-0 mt-1.5 w-72 bg-white border border-slate-200 rounded-lg shadow-lg p-3.5 z-30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0F294A]">Filter Butir Soal</span>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setFilters((p) => ({
                          ...p,
                          jenjang: 'all',
                          kelas: 'all',
                          mapel: 'all',
                          jenis_soal: 'all',
                          visibility: 'all',
                        }))
                      }
                      className="text-[11px] text-[#0284C7] hover:underline"
                    >
                      Reset
                    </button>
                  )}
                </div>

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
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="all">Semua Jenjang</option>
                    {JENJANG_LIST.map((j) => (
                      <option key={j} value={j}>
                        {j}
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
                        <option key={k} value={k}>
                          Kelas {k}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Izin</label>
                    <select
                      value={filters.visibility}
                      onChange={(e) => setFilters((p) => ({ ...p, visibility: e.target.value }))}
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="all">Semua</option>
                      <option value="public_reuse">Bisa Pakai</option>
                      <option value="public_view_only">Lihat Saja</option>
                      {currentUser && scope === 'mine' && <option value="private">Privat</option>}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Mata Pelajaran</label>
                  <select
                    value={filters.mapel}
                    onChange={(e) => setFilters((p) => ({ ...p, mapel: e.target.value }))}
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="all">Semua Mapel</option>
                    {availableMapel.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Bentuk Soal</label>
                  <select
                    value={filters.jenis_soal}
                    onChange={(e) => setFilters((p) => ({ ...p, jenis_soal: e.target.value }))}
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="all">Semua Bentuk</option>
                    {Object.entries(QUESTION_TYPE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={loadForum}
            disabled={loading}
            className="p-1.5 rounded-md border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 shrink-0"
            title="Muat ulang"
            aria-label="Muat ulang"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </form>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-2">
          <Globe className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-medium text-slate-700">
            {scope === 'mine'
              ? 'Anda belum membagikan soal ke forum'
              : 'Belum ada soal yang dibagikan di forum'}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Buka soal pada Editor Dokumen atau Bank Soal, lalu klik &ldquo;Bagikan ke Forum&rdquo;
            untuk berbagi soal ke rekan guru lain.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const cleanSvg = sanitizeSvg(item.ilustrasi_svg);
            const canCopy = item.visibility === 'public_reuse' || item.is_owner;
            const showAnswer = Boolean(expandedKeys[item.id]);
            const showComments = openCommentsId === item.id;
            const comments = commentsMap[item.id] || [];

            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-lg p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                      {onOpenAuthor ? (
                        <button
                          type="button"
                          onClick={() => onOpenAuthor(item.author_user_id)}
                          className="font-semibold text-[#0F294A] hover:text-[#0284C7] hover:underline"
                        >
                          {item.author_name}
                        </button>
                      ) : (
                        <span className="font-semibold text-[#0F294A]">{item.author_name}</span>
                      )}
                      {item.author_school && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{item.author_school}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-slate-500">
                        {new Date(item.updated_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className="font-semibold text-[#0F294A]">
                        {item.jenjang || getJenjangForKelas(item.kelas)} · Kelas {item.kelas}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.mapel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.materi}</span>
                      <span aria-hidden="true">·</span>
                      <span>{QUESTION_TYPE_LABELS[item.jenis_soal]}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {item.tingkat_kesulitan} ·{' '}
                        <span className="font-mono-tabular">
                          {item.bobot_poin ?? getDefaultBobotPoin(item.tingkat_kesulitan)} poin
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.level_kognitif}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          item.visibility === 'public_reuse'
                            ? 'text-[#0284C7] font-medium'
                            : item.visibility === 'private'
                              ? 'text-slate-600 font-medium'
                              : 'text-amber-700 font-medium'
                        }
                      >
                        {SHARE_VISIBILITY_LABELS[item.visibility]}
                      </span>
                    </div>
                  </div>

                  {item.is_owner && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={item.visibility}
                        onChange={(e) =>
                          handleChangeVisibility(item, e.target.value as ShareVisibility)
                        }
                        aria-label="Ubah izin berbagi"
                        className="px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white text-slate-700"
                      >
                        <option value="public_reuse">Publik · Bisa Pakai</option>
                        <option value="public_view_only">Publik · Lihat Saja</option>
                        <option value="private">Privat</option>
                      </select>

                      {item.visibility !== 'private' && (
                        <label
                          className="inline-flex items-center gap-1.5 px-2 py-1 text-xs text-slate-700 border border-slate-200 rounded-md bg-slate-50 cursor-pointer whitespace-nowrap"
                          title="Tampilkan kunci jawaban dan pembahasan ke pengunjung tanpa login"
                        >
                          <input
                            type="checkbox"
                            checked={item.public_show_key}
                            onChange={(e) =>
                              handleChangeVisibility(item, item.visibility, e.target.checked)
                            }
                            className="accent-[#0F294A]"
                          />
                          <span>Kunci Publik</span>
                        </label>
                      )}

                      {confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteQuestion(item.id)}
                            className="px-2.5 py-1 rounded text-xs font-semibold bg-red-600 text-white hover:bg-red-700 whitespace-nowrap"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded text-xs text-slate-600 hover:bg-slate-100"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="p-1.5 rounded text-red-600 hover:bg-red-50"
                          title="Hapus publikasi soal"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {item.stimulus?.trim() && (
                  <p className="pl-3 border-l-2 border-slate-200 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {item.stimulus}
                  </p>
                )}

                <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-line">
                  {item.pertanyaan}
                </p>

                {item.ilustrasi_image ? (
                  <img
                    src={item.ilustrasi_image}
                    alt={item.ilustrasi_caption || 'Ilustrasi soal'}
                    referrerPolicy="no-referrer"
                    className="max-w-[240px] max-h-44 object-contain border border-slate-200 rounded p-1.5 bg-white"
                  />
                ) : cleanSvg ? (
                  <div
                    className="w-full max-w-[240px] border border-slate-200 rounded p-1.5 bg-white [&>svg]:w-full [&>svg]:h-auto [&>svg]:block"
                    dangerouslySetInnerHTML={{ __html: cleanSvg }}
                  />
                ) : null}

                {item.jenis_soal === 'pilihan_ganda' && item.opsi.length > 0 && (
                  <div
                    className={
                      shouldUseTwoColumnOptions(item.opsi)
                        ? 'grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 pl-1 text-sm text-slate-800'
                        : 'space-y-1 pl-1 text-sm text-slate-800'
                    }
                  >
                    {item.opsi.map((opt, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <span className="font-medium text-slate-600 min-w-[18px]">
                          {letters[idx] || idx + 1}.
                        </span>
                        <span>{opt}</span>
                      </div>
                    ))}
                  </div>
                )}

                {item.jenis_soal === 'pilihan_ganda_kompleks' && item.opsi.length > 0 && (
                  <div className="space-y-1 pl-1 text-sm text-slate-800">
                    {item.opsi.map((opt, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <span className="font-mono-tabular text-slate-500">[ ]</span>
                        <span>{opt}</span>
                      </div>
                    ))}
                  </div>
                )}

                {item.jenis_soal === 'menjodohkan' && item.pasangan.length > 0 && (
                  <table className="w-full max-w-lg border-collapse border border-slate-200 text-xs">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                          Pernyataan
                        </th>
                        <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                          Pasangan
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {item.pasangan.map((pair, idx) => (
                        <tr key={idx}>
                          <td className="border border-slate-200 px-2.5 py-1">
                            {idx + 1}. {pair.kiri}
                          </td>
                          <td className="border border-slate-200 px-2.5 py-1">
                            {String.fromCharCode(65 + idx)}. {pair.kanan}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                <div>
                  {!currentUser && !item.public_show_key ? (
                    <p className="text-xs text-slate-500">
                      Kunci jawaban dan pembahasan disembunyikan penulis untuk tampilan publik.
                    </p>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedKeys((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0284C7] hover:underline"
                      >
                        {showAnswer ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                        {showAnswer ? 'Sembunyikan Kunci & Pembahasan' : 'Lihat Kunci & Pembahasan'}
                      </button>

                      {showAnswer && (
                        <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-700 space-y-1">
                          <p>
                            <strong className="text-[#0F294A]">Kunci Jawaban:</strong>{' '}
                            {item.kunci_jawaban || '-'}
                          </p>
                          {item.pembahasan && (
                            <p className="whitespace-pre-line">
                              <strong className="text-[#0F294A]">Pembahasan:</strong>{' '}
                              {item.pembahasan}
                            </p>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleLike(item)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                        item.liked_by_me
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${item.liked_by_me ? 'fill-rose-600 text-rose-600' : ''}`}
                      />
                      <span>Suka</span>
                      <span className="font-mono-tabular">({item.like_count})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleComments(item)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                        showComments
                          ? 'border-[#0284C7] bg-sky-50 text-[#0F294A]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Komentar</span>
                      <span className="font-mono-tabular">({item.comment_count})</span>
                    </button>

                    <span className="text-xs text-slate-500 font-mono-tabular px-1">
                      Dipakai {item.reuse_count}×
                    </span>
                  </div>

                  {canCopy ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAdoptToBank(item)}
                        disabled={adoptingId === item.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <Archive className="w-3.5 h-3.5 text-slate-500" />
                        Simpan ke Bank Soal
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenAdoptDocModal(item)}
                        disabled={adoptingId === item.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Salin ke Dokumen
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                      <Lock className="w-3.5 h-3.5" />
                      Hanya Lihat (Sesuai Izin Penulis)
                    </span>
                  )}
                </div>

                {showComments && (
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    {loadingCommentsId === item.id ? (
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Memuat komentar...
                      </div>
                    ) : comments.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Belum ada komentar. Berikan masukan atau apresiasi kepada penulis soal.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {comments.map((c) => (
                          <div
                            key={c.id}
                            className="py-2 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs text-slate-600">
                                <span className="font-semibold text-[#0F294A]">
                                  {c.author_name}
                                </span>
                                {c.author_school && (
                                  <span className="text-slate-500"> · {c.author_school}</span>
                                )}
                              </p>
                              <p className="text-xs text-slate-800 whitespace-pre-line">
                                {c.content}
                              </p>
                            </div>
                            {c.is_owner && (
                              <button
                                type="button"
                                onClick={() => handleDeleteComment(item.id, c.id)}
                                className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                                title="Hapus komentar"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={commentInput[item.id] || ''}
                        onChange={(e) =>
                          setCommentInput((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddComment(item.id);
                          }
                        }}
                        placeholder="Tulis komentar untuk guru penulis soal..."
                        className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddComment(item.id)}
                        disabled={
                          sendingCommentId === item.id || !(commentInput[item.id] || '').trim()
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <Send className="w-3 h-3" />
                        Kirim
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {adoptTargetItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print"
          onClick={() => {
            if (!adoptingId) setAdoptTargetItem(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="adopt-modal-title"
        >
          <div
            className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-md p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 id="adopt-modal-title" className="text-base font-bold text-[#0F294A]">
                Salin Soal ke Dokumen
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih tujuan penyalinan soal dari {adoptTargetItem.author_name}.
              </p>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => handleConfirmAdoptDoc('new_document')}
                disabled={Boolean(adoptingId)}
                className="w-full flex items-center gap-3 p-3 rounded-md border border-slate-200 hover:border-[#0284C7] hover:bg-sky-50/40 text-left transition-colors"
              >
                <FilePlus2 className="w-5 h-5 text-[#0284C7] shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[#0F294A]">Buat Dokumen Soal Baru</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Membuat lembar soal baru berisi butir soal ini dan langsung membukanya di editor.
                  </p>
                </div>
              </button>

              <div className="p-3 rounded-md border border-slate-200 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F294A]">
                  <FileText className="w-4 h-4 text-slate-500" />
                  <span>Tambahkan ke Dokumen Saya yang Sudah Ada</span>
                </div>
                {userWorksheets.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    Akun Anda belum memiliki dokumen lembar soal. Gunakan opsi Buat Dokumen Soal
                    Baru di atas.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    <select
                      value={selectedDocId}
                      onChange={(e) => setSelectedDocId(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      {userWorksheets.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title} ({d.metadata.jenjang || getJenjangForKelas(d.metadata.kelas)} ·{' '}
                          {d.metadata.mapel} Kls {d.metadata.kelas})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleConfirmAdoptDoc('document')}
                      disabled={Boolean(adoptingId)}
                      className="self-end inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-50"
                    >
                      Tambahkan ke Dokumen Ini
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setAdoptTargetItem(null)}
                disabled={Boolean(adoptingId)}
                className="px-4 py-1.5 rounded-md text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileDown,
  Heart,
  Loader2,
  Lock,
  MessageSquare,
  Printer,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import {
  type DocumentCommentItem,
  type KisiKisiContent,
  type LKPDContent,
  LIBRARY_KEY_MODE_LABELS,
  LIBRARY_VISIBILITY_LABELS,
  type PublicLibraryDocumentDetail,
  type SavedDocument,
  type UserProfile,
  type WorksheetContent,
  getDefaultBobotPoin,
  getJenjangForKelas,
} from '../types';
import { api } from '../utils/api';
import {
  exportKisiKisiDocx,
  exportLKPDDocx,
  exportWorksheetDocx,
} from '../utils/exportDocx';
import {
  exportKisiKisiPdf,
  exportLKPDPdf,
  exportWorksheetPdf,
} from '../utils/exportPdf';
import { shouldUseTwoColumnOptions } from '../utils/questionFormatter';
import { sanitizeSvg } from '../utils/svgHelper';
import { KopSuratPreview } from './KopSuratPreview';

interface DocumentReaderViewProps {
  docId: string;
  currentUser: UserProfile | null;
  onBack: () => void;
  onOpenAuthor: (authorUserId: string) => void;
  onOpenClonedDocument: (doc: SavedDocument) => void;
  onRequireAuth: (tab?: 'login' | 'register') => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const PRESET_COLLECTIONS = ['Favorit', 'Persiapan PTS', 'Persiapan PAS', 'Latihan Harian'];

export function DocumentReaderView({
  docId,
  currentUser,
  onBack,
  onOpenAuthor,
  onOpenClonedDocument,
  onRequireAuth,
  onNotify,
}: DocumentReaderViewProps) {
  const [detail, setDetail] = useState<PublicLibraryDocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showKeyPreview, setShowKeyPreview] = useState(false);
  const [savePopoverOpen, setSavePopoverOpen] = useState(false);
  const [optionsPopoverOpen, setOptionsPopoverOpen] = useState(false);
  const [customCollection, setCustomCollection] = useState('Favorit');
  const [savingCollection, setSavingCollection] = useState(false);
  const [cloning, setCloning] = useState(false);
  const [exportingWord, setExportingWord] = useState(false);

  const [comments, setComments] = useState<DocumentCommentItem[]>([]);
  const [commentInput, setCommentInput] = useState('');
  const [sendingComment, setSendingComment] = useState(false);

  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!savePopoverOpen && !optionsPopoverOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setSavePopoverOpen(false);
        setOptionsPopoverOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSavePopoverOpen(false);
        setOptionsPopoverOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [savePopoverOpen, optionsPopoverOpen]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    setDetail(null);

    Promise.all([api.getLibraryDocumentDetail(docId), api.listDocumentComments(docId)])
      .then(([docDetail, commentList]) => {
        if (!cancelled) {
          setDetail(docDetail);
          setShowKeyPreview(docDetail.keys_visible);
          setCustomCollection(docDetail.collection_name || 'Favorit');
          setComments(commentList);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Dokumen tidak ditemukan atau bersifat privat.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [docId, currentUser?.id]);

  const requireTeacher = (actionLabel: string): boolean => {
    if (currentUser) return true;
    onNotify('info', `Masuk akun guru untuk ${actionLabel}.`);
    onRequireAuth('login');
    return false;
  };

  const handleToggleLike = async () => {
    if (!detail || !requireTeacher('menyukai dokumen ini')) return;
    try {
      const res = await api.toggleDocumentLike(detail.document.id);
      setDetail((prev) =>
        prev ? { ...prev, liked_by_me: res.liked, like_count: res.like_count } : prev
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memproses suka.');
    }
  };

  const handleSaveToCollection = async (collectionName?: string, setOnly = false) => {
    if (!detail || !requireTeacher('menyimpan ke Koleksi Tersimpan')) return;
    setSavingCollection(true);
    try {
      const res = await api.toggleDocumentSave(
        detail.document.id,
        collectionName || customCollection,
        setOnly
      );
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              saved_by_me: res.saved,
              collection_name: res.collection_name,
              save_count: res.save_count,
            }
          : prev
      );
      setSavePopoverOpen(false);
      onNotify(
        'success',
        res.saved
          ? `Disimpan ke koleksi "${res.collection_name}".`
          : 'Dihapus dari Koleksi Tersimpan.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan koleksi.');
    } finally {
      setSavingCollection(false);
    }
  };

  const handleClone = async () => {
    if (!detail || !requireTeacher('menyalin dokumen ke ruang kerja Anda')) return;
    setCloning(true);
    try {
      const res = await api.cloneLibraryDocument(detail.document.id);
      setDetail((prev) => (prev ? { ...prev, reuse_count: res.reuse_count } : prev));
      onNotify('success', 'Dokumen berhasil disalin ke akun Anda dan siap diedit.');
      onOpenClonedDocument(res.document);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyalin dokumen.');
    } finally {
      setCloning(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!detail) return;
    if (!detail.can_download) {
      onNotify('info', 'Penulis menonaktifkan unduhan untuk dokumen ini.');
      return;
    }
    try {
      const dlRes = await api.recordLibraryDownload(detail.document.id);
      setDetail((prev) =>
        prev ? { ...prev, downloads_count: dlRes.downloads_count } : prev
      );
      const { document: doc, school } = detail;
      const mode = detail.keys_visible && showKeyPreview ? 'lengkap' : 'soal';
      if (doc.type === 'worksheet') {
        exportWorksheetPdf(doc, school, { mode });
      } else if (doc.type === 'lkpd') {
        exportLKPDPdf(doc, school);
      } else {
        exportKisiKisiPdf(doc, school);
      }
      onNotify('success', 'Mengunduh file PDF A4...');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengunduh PDF.');
    }
  };

  const handleDownloadWord = async () => {
    if (!detail) return;
    if (!detail.can_download) {
      onNotify('info', 'Penulis menonaktifkan unduhan untuk dokumen ini.');
      return;
    }
    setExportingWord(true);
    try {
      const dlRes = await api.recordLibraryDownload(detail.document.id);
      setDetail((prev) =>
        prev ? { ...prev, downloads_count: dlRes.downloads_count } : prev
      );
      const { document: doc, school } = detail;
      const mode = detail.keys_visible && showKeyPreview ? 'lengkap' : 'soal';
      if (doc.type === 'worksheet') {
        await exportWorksheetDocx(doc, school, { mode });
      } else if (doc.type === 'lkpd') {
        await exportLKPDDocx(doc, school);
      } else {
        await exportKisiKisiDocx(doc, school);
      }
      onNotify('success', 'Mengunduh file Word (.docx)...');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengunduh DOCX.');
    } finally {
      setExportingWord(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !requireTeacher('mengirim komentar')) return;
    const text = commentInput.trim();
    if (!text) return;
    setSendingComment(true);
    try {
      const res = await api.addDocumentComment(detail.document.id, text);
      setComments((prev) => [...prev, res.comment]);
      setCommentInput('');
      setDetail((prev) => (prev ? { ...prev, comment_count: res.comment_count } : prev));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengirim komentar.');
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      const res = await api.deleteDocumentComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setDetail((prev) => (prev ? { ...prev, comment_count: res.comment_count } : prev));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus komentar.');
    }
  };

  const letters = ['A', 'B', 'C', 'D', 'E'];

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-14 bg-white border border-slate-200 rounded-lg animate-pulse" />
        <div className="max-w-[210mm] mx-auto h-[520px] bg-white border border-slate-200 rounded-lg animate-pulse" />
      </div>
    );
  }

  if (errorMsg || !detail) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-lg p-8 text-center space-y-4 mt-6">
        <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6 text-slate-500" />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[#0F294A]">Dokumen Tidak Dapat Dibuka</h2>
          <p className="text-xs text-slate-600">{errorMsg}</p>
        </div>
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

  const doc = detail.document;

  return (
    <div className="space-y-5">
      <div
        ref={toolbarRef}
        className="bg-white border border-slate-200 rounded-lg px-4 py-3 sticky top-2 z-20 shadow-xs no-print"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Perpustakaan
            </button>

            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-[#0F294A] truncate">
                {doc.title}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                <button
                  type="button"
                  onClick={() => onOpenAuthor(detail.author_user_id)}
                  className="inline-flex items-center gap-1 font-semibold text-[#0284C7] hover:underline"
                >
                  <User className="w-3 h-3" />
                  {detail.author_name}
                </button>
                {detail.author_school && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[180px]">{detail.author_school}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>
                  {LIBRARY_VISIBILITY_LABELS[doc.library_visibility || 'public_view_only']}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {LIBRARY_KEY_MODE_LABELS[doc.library_key_mode || 'no_key']}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  if (!requireTeacher('menyimpan dokumen ke koleksi')) return;
                  setOptionsPopoverOpen(false);
                  setSavePopoverOpen((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border whitespace-nowrap shrink-0 ${
                  detail.saved_by_me
                    ? 'border-[#0284C7] bg-sky-50 text-[#0F294A]'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5 text-[#0284C7]" />
                {detail.saved_by_me ? 'Tersimpan' : 'Simpan'}
              </button>

              {savePopoverOpen && (
                <div className="absolute right-0 mt-1.5 w-64 bg-white border border-slate-200 rounded-lg shadow-lg p-3 z-30 space-y-2.5">
                  <p className="text-xs font-semibold text-[#0F294A]">Simpan ke Daftar Koleksi</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_COLLECTIONS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => {
                          setCustomCollection(col);
                          handleSaveToCollection(col, true);
                        }}
                        className={`px-2 py-1 rounded text-[11px] border ${
                          detail.collection_name === col
                            ? 'border-[#0284C7] bg-sky-50 text-[#0F294A] font-semibold'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {col}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={customCollection}
                      onChange={(e) => setCustomCollection(e.target.value)}
                      placeholder="Nama koleksi..."
                      className="flex-1 min-w-0 px-2 py-1 text-xs border border-slate-300 rounded"
                    />
                    <button
                      type="button"
                      disabled={savingCollection}
                      onClick={() => handleSaveToCollection(customCollection, true)}
                      className="px-2.5 py-1 rounded text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966]"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {detail.saved_by_me && (
                    <button
                      type="button"
                      disabled={savingCollection}
                      onClick={() => handleSaveToCollection(undefined, false)}
                      className="w-full text-center text-[11px] text-red-600 hover:underline pt-1 border-t border-slate-100"
                    >
                      Hapus dari Koleksi Tersimpan
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleLike}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap shrink-0 ${
                detail.liked_by_me
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              title="Sukai dokumen"
            >
              <Heart className="w-3.5 h-3.5" />
              <span className="font-mono-tabular">{detail.like_count}</span>
            </button>

            {detail.can_copy && !detail.is_owner && (
              <button
                type="button"
                disabled={cloning}
                onClick={handleClone}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {cloning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Copy className="w-3.5 h-3.5" />}
                Salin
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setSavePopoverOpen(false);
                  setOptionsPopoverOpen((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh & Opsi
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {optionsPopoverOpen && (
                <div className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-md shadow-lg py-1.5 z-30">
                  {detail.keys_visible && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowKeyPreview((v) => !v);
                          setOptionsPopoverOpen(false);
                        }}
                        className="w-full flex items-center gap-2 text-left px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {showKeyPreview ? (
                          <EyeOff className="w-3.5 h-3.5 text-[#0284C7]" />
                        ) : (
                          <Eye className="w-3.5 h-3.5 text-[#0284C7]" />
                        )}
                        {showKeyPreview ? 'Sembunyikan Kunci Jawaban' : 'Tampilkan Kunci Jawaban'}
                      </button>
                      <div className="my-1 border-t border-slate-100" />
                    </>
                  )}

                  {detail.can_download ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setOptionsPopoverOpen(false);
                          handleDownloadPdf();
                        }}
                        className="w-full flex items-center gap-2 text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        <FileDown className="w-3.5 h-3.5 text-[#0F294A]" />
                        Unduh PDF A4
                      </button>
                      <button
                        type="button"
                        disabled={exportingWord}
                        onClick={() => {
                          setOptionsPopoverOpen(false);
                          handleDownloadWord();
                        }}
                        className="w-full flex items-center gap-2 text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5 text-[#0284C7]" />
                        {exportingWord ? 'Mengunduh Word...' : 'Unduh Word (.docx)'}
                      </button>
                    </>
                  ) : (
                    <p className="px-3.5 py-2 text-[11px] text-slate-500">
                      Unduhan dinonaktifkan oleh penulis.
                    </p>
                  )}

                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setOptionsPopoverOpen(false);
                      window.print();
                    }}
                    className="w-full flex items-center gap-2 text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-500" />
                    Cetak / Print A4
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {!detail.keys_visible && (
        <p className="max-w-[210mm] mx-auto px-1 text-xs text-slate-500 no-print">
          Mode baca publik <strong className="text-[#0F294A]">Tanpa Kunci Jawaban</strong> — kunci
          dan pembahasan disembunyikan sesuai izin penulis.
        </p>
      )}

      <div className="print-only-container overflow-x-auto pb-4">
        {doc.type === 'worksheet' && (() => {
          const content = doc.content as WorksheetContent;
          const showAnswers = detail.keys_visible && showKeyPreview;
          return (
            <div
              className="a4-sheet mx-auto"
              style={{
                paddingTop: `${content.margin_mm?.top ?? 15}mm`,
                paddingRight: `${content.margin_mm?.right ?? 15}mm`,
                paddingBottom: `${content.margin_mm?.bottom ?? 15}mm`,
                paddingLeft: `${content.margin_mm?.left ?? 15}mm`,
                fontSize: `${content.ukuran_font_pt || 11}pt`,
              }}
            >
              <KopSuratPreview school={detail.school} showKop={content.tampilkan_kop} />

              <div className="text-center mb-4">
                <h1 className="font-bold text-sm uppercase tracking-wide text-[#0F294A]">
                  {doc.title}
                </h1>
                <p className="text-[10.5pt] text-slate-600 mt-1">
                  {doc.metadata.jenjang || getJenjangForKelas(doc.metadata.kelas)} ·{' '}
                  {doc.metadata.mapel} · Kelas {doc.metadata.kelas} (Fase {doc.metadata.fase}) ·{' '}
                  {doc.metadata.kurikulum} · Semester {doc.metadata.semester}
                </p>
              </div>

              {content.tampilkan_identitas_siswa && (
                <table className="w-full border-collapse border border-slate-400 text-[9.5pt] mb-4">
                  <tbody>
                    <tr>
                      <td className="border border-slate-400 px-2.5 py-1.5 w-[55%]">
                        Nama Siswa : ........................................
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5 w-[45%]">
                        Mata Pelajaran : {doc.metadata.mapel}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-slate-400 px-2.5 py-1.5">
                        Kelas / No. Absen : {doc.metadata.kelas} / ......................
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5">
                        Hari / Tanggal : ....................................
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}

              {content.instruksi && (
                <p className="text-[9.5pt] text-slate-800 mb-4 leading-snug">
                  <strong>Petunjuk Pengerjaan:</strong> {content.instruksi}
                </p>
              )}

              <div>
                {content.questions.map((q, idx) => {
                  const cleanSvg = sanitizeSvg(q.ilustrasi_svg);
                  return (
                    <div
                      key={q.id}
                      className="question-block-avoid-break"
                      style={{ marginBottom: `${content.jarak_antar_soal_px || 12}px` }}
                    >
                      <div className="flex items-start gap-2 leading-relaxed">
                        <span className="font-semibold min-w-[20px] font-mono-tabular">
                          {idx + 1}.
                        </span>
                        <div className="flex-1 space-y-1.5">
                          {q.stimulus?.trim() && (
                            <div className="border border-slate-300 bg-slate-50/70 rounded px-3 py-2 text-[0.95em] text-slate-800 leading-relaxed whitespace-pre-line">
                              {q.stimulus}
                            </div>
                          )}

                          <p className="whitespace-pre-line">
                            {q.pertanyaan}
                            {content.tampilkan_bobot_poin && (
                              <span className="ml-2 text-[0.85em] font-semibold font-mono-tabular text-[#0284C7]">
                                [{q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan)} poin]
                              </span>
                            )}
                          </p>

                          {q.ilustrasi_image ? (
                            <img
                              src={q.ilustrasi_image}
                              alt={q.ilustrasi_caption || 'Gambar soal'}
                              referrerPolicy="no-referrer"
                              className="max-w-[240px] max-h-44 object-contain my-1.5"
                            />
                          ) : cleanSvg ? (
                            <div
                              className="w-full max-w-[240px] my-1.5 [&>svg]:w-full [&>svg]:h-auto [&>svg]:block"
                              dangerouslySetInnerHTML={{ __html: cleanSvg }}
                            />
                          ) : null}

                          {q.ilustrasi_caption && (
                            <p className="text-[8.5pt] italic text-slate-500">
                              {q.ilustrasi_caption}
                            </p>
                          )}

                          {q.jenis_soal === 'pilihan_ganda' && (
                            <div
                              className={
                                shouldUseTwoColumnOptions(q.opsi)
                                  ? 'grid grid-cols-2 gap-x-6 gap-y-1 pl-1'
                                  : 'space-y-0.5 pl-1'
                              }
                            >
                              {q.opsi.map((opt, oIdx) => (
                                <div key={oIdx} className="flex items-start gap-2">
                                  <span className="font-medium min-w-[18px]">
                                    {letters[oIdx] || oIdx + 1}.
                                  </span>
                                  <span>{opt}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {q.jenis_soal === 'pilihan_ganda_kompleks' && (
                            <div className="space-y-0.5 pl-1">
                              {q.opsi.map((opt, oIdx) => (
                                <div key={oIdx} className="flex items-start gap-2">
                                  <span className="font-mono-tabular">[ ]</span>
                                  <span>{opt}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {q.jenis_soal === 'benar_salah' && (
                            <p className="pl-1 pt-0.5">
                              (   ) Benar &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (   ) Salah
                            </p>
                          )}

                          {q.jenis_soal === 'menjodohkan' && q.pasangan.length > 0 && (
                            <table className="w-full border-collapse border border-slate-300 text-[9.5pt] my-1.5">
                              <thead>
                                <tr className="bg-slate-100">
                                  <th className="border border-slate-300 px-2 py-1 text-left">
                                    Pernyataan
                                  </th>
                                  <th className="border border-slate-300 px-2 py-1 text-left">
                                    Pilihan Pasangan
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {q.pasangan.map((p, pIdx) => (
                                  <tr key={pIdx}>
                                    <td className="border border-slate-300 px-2 py-1">
                                      {pIdx + 1}. {p.kiri}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1">
                                      {String.fromCharCode(65 + pIdx)}. {p.kanan}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}

                          {(q.jenis_soal === 'isian_singkat' || q.jenis_soal === 'uraian') && (
                            <div className="space-y-3 pt-2">
                              {Array.from({
                                length: Math.max(1, q.ruang_jawaban_baris || 1),
                              }).map((_, lIdx) => (
                                <div
                                  key={lIdx}
                                  className="border-b border-dotted border-slate-400 h-4"
                                />
                              ))}
                            </div>
                          )}

                          {showAnswers && (
                            <div className="mt-2 pt-1.5 border-t border-slate-200 text-[9pt] text-slate-700 space-y-0.5">
                              <p>
                                <strong className="text-[#0F294A]">Kunci Jawaban:</strong>{' '}
                                {q.kunci_jawaban || '-'}
                              </p>
                              {q.pembahasan && (
                                <p className="whitespace-pre-line">
                                  <strong>Pembahasan:</strong> {q.pembahasan}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {doc.type === 'lkpd' && (() => {
          const lkpd = doc.content as LKPDContent;
          const showEvalKey = detail.keys_visible && showKeyPreview;
          return (
            <div
              className="a4-sheet mx-auto"
              style={{
                paddingTop: `${lkpd.margin_mm?.top ?? 15}mm`,
                paddingRight: `${lkpd.margin_mm?.right ?? 15}mm`,
                paddingBottom: `${lkpd.margin_mm?.bottom ?? 15}mm`,
                paddingLeft: `${lkpd.margin_mm?.left ?? 15}mm`,
                fontSize: `${lkpd.ukuran_font_pt || 11}pt`,
              }}
            >
              <KopSuratPreview school={detail.school} showKop={lkpd.tampilkan_kop} />

              <div className="text-center mb-4">
                <h1 className="font-bold text-sm uppercase tracking-wide text-[#0F294A]">
                  LEMBAR KERJA PESERTA DIDIK (LKPD)
                </h1>
                <p className="font-semibold text-xs text-[#0284C7] mt-0.5">
                  {lkpd.judul_kegiatan}
                </p>
                <p className="text-[10pt] text-slate-600 mt-1">
                  {doc.metadata.jenjang || getJenjangForKelas(doc.metadata.kelas)} ·{' '}
                  {doc.metadata.mapel} · Kelas {doc.metadata.kelas} (Fase {doc.metadata.fase}) ·{' '}
                  {doc.metadata.kurikulum} · Semester {doc.metadata.semester}
                </p>
              </div>

              {lkpd.tampilkan_identitas_siswa && (
                <table className="w-full border-collapse border border-slate-400 text-[9.5pt] mb-4">
                  <tbody>
                    <tr>
                      <td className="border border-slate-400 px-2.5 py-1.5 w-[55%]">
                        Nama / Kelompok : ........................................
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5 w-[45%]">
                        Kelas : {doc.metadata.kelas} · Tanggal : ..................
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}

              <div className="space-y-3 text-[10.5pt] leading-relaxed">
                <div>
                  <h2 className="font-bold text-[#0F294A] text-[10.5pt]">
                    A. Tujuan Pembelajaran
                  </h2>
                  <p className="mt-0.5">{lkpd.tujuan_pembelajaran}</p>
                </div>

                {lkpd.alat_bahan.length > 0 && (
                  <div>
                    <h2 className="font-bold text-[#0F294A] text-[10.5pt]">
                      B. Alat dan Bahan
                    </h2>
                    <ul className="list-disc pl-5 mt-0.5">
                      {lkpd.alat_bahan.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {lkpd.petunjuk_kegiatan.length > 0 && (
                  <div>
                    <h2 className="font-bold text-[#0F294A] text-[10.5pt]">
                      C. Petunjuk Kegiatan
                    </h2>
                    <ol className="list-decimal pl-5 mt-0.5">
                      {lkpd.petunjuk_kegiatan.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ol>
                  </div>
                )}

                {lkpd.materi_singkat && (
                  <div>
                    <h2 className="font-bold text-[#0F294A] text-[10.5pt]">D. Materi Singkat</h2>
                    <p className="mt-0.5">{lkpd.materi_singkat}</p>
                  </div>
                )}

                <div>
                  <h2 className="font-bold text-[#0F294A] text-[10.5pt] mb-2">
                    E. Kegiatan dan Aktivitas Siswa
                  </h2>
                  <div className="space-y-4">
                    {lkpd.aktivitas.map((blk, idx) => {
                      const cleanSvg = sanitizeSvg(blk.ilustrasi_svg);
                      return (
                        <div key={blk.id} className="question-block-avoid-break space-y-1.5">
                          <p className="font-semibold">
                            {idx + 1}. {blk.judul}
                          </p>
                          {blk.konten && <p>{blk.konten}</p>}
                          {blk.ilustrasi_image ? (
                            <img
                              src={blk.ilustrasi_image}
                              alt={blk.judul}
                              referrerPolicy="no-referrer"
                              className="max-w-[260px] max-h-44 object-contain"
                            />
                          ) : cleanSvg ? (
                            <div
                              className="w-full max-w-[280px] [&>svg]:w-full [&>svg]:h-auto [&>svg]:block"
                              dangerouslySetInnerHTML={{ __html: cleanSvg }}
                            />
                          ) : null}
                          {blk.langkah && blk.langkah.length > 0 && (
                            <ol className="list-decimal pl-5">
                              {blk.langkah.map((step, sIdx) => (
                                <li key={sIdx}>{step}</li>
                              ))}
                            </ol>
                          )}
                          {blk.tipe === 'tabel' &&
                            blk.tabel_headers &&
                            blk.tabel_headers.length > 0 && (
                              <table className="w-full border-collapse border border-slate-400 text-[9.5pt] mt-1">
                                <thead>
                                  <tr className="bg-slate-100">
                                    {blk.tabel_headers.map((h, hIdx) => (
                                      <th
                                        key={hIdx}
                                        className="border border-slate-400 px-2 py-1.5 text-left"
                                      >
                                        {h}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {(blk.tabel_rows && blk.tabel_rows.length > 0
                                    ? blk.tabel_rows
                                    : [new Array(blk.tabel_headers.length).fill('')]
                                  ).map((row, rIdx) => (
                                    <tr key={rIdx}>
                                      {blk.tabel_headers!.map((_, cIdx) => (
                                        <td
                                          key={cIdx}
                                          className="border border-slate-400 px-2 py-2 min-h-[24px]"
                                        >
                                          {row[cIdx] || '\u00A0'}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          {(blk.ruang_jawaban_baris || 0) > 0 && (
                            <div className="space-y-3 pt-1">
                              {Array.from({ length: blk.ruang_jawaban_baris || 0 }).map((_, lIdx) => (
                                <div
                                  key={lIdx}
                                  className="border-b border-dotted border-slate-400 h-4"
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {lkpd.pertanyaan_evaluasi.length > 0 && (
                  <div className="pt-2">
                    <h2 className="font-bold text-[#0F294A] text-[10.5pt] mb-1.5">
                      F. Pertanyaan Evaluasi
                    </h2>
                    <div className="space-y-3">
                      {lkpd.pertanyaan_evaluasi.map((ev, idx) => (
                        <div key={ev.id} className="question-block-avoid-break">
                          <p>
                            {idx + 1}. {ev.pertanyaan}
                          </p>
                          <div className="space-y-3 pt-1">
                            {Array.from({ length: ev.ruang_baris || 2 }).map((_, lIdx) => (
                              <div
                                key={lIdx}
                                className="border-b border-dotted border-slate-400 h-4"
                              />
                            ))}
                          </div>
                          {showEvalKey && ev.kunci_jawaban && (
                            <p className="mt-1.5 text-[9pt] text-slate-700">
                              <strong className="text-[#0F294A]">Kunci Evaluasi:</strong>{' '}
                              {ev.kunci_jawaban}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {lkpd.refleksi_siswa.length > 0 && (
                  <div className="pt-2 question-block-avoid-break">
                    <h2 className="font-bold text-[#0F294A] text-[10.5pt] mb-1">
                      G. Refleksi Siswa
                    </h2>
                    <ul className="list-disc pl-5">
                      {lkpd.refleksi_siswa.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {doc.type === 'kisi_kisi' && (() => {
          const content = doc.content as KisiKisiContent;
          return (
            <div className="a4-sheet-landscape mx-auto p-[12mm]">
              <KopSuratPreview school={detail.school} showKop={content.tampilkan_kop} />
              <div className="text-center mb-4">
                <h1 className="font-bold text-sm uppercase text-[#0F294A]">{doc.title}</h1>
                <p className="text-[10pt] text-slate-600 mt-0.5">
                  {doc.metadata.jenjang || getJenjangForKelas(doc.metadata.kelas)} ·{' '}
                  {doc.metadata.mapel} · Kelas {doc.metadata.kelas} (Fase {doc.metadata.fase}) ·{' '}
                  {doc.metadata.kurikulum} · Semester {doc.metadata.semester} · Tahun Pelajaran{' '}
                  {detail.school.tahun_pelajaran}
                </p>
              </div>

              <table className="w-full border-collapse border border-slate-400 text-[9pt]">
                <thead>
                  <tr className="bg-slate-100 text-[#0F294A]">
                    <th className="border border-slate-400 px-2 py-1.5 w-8">No</th>
                    <th className="border border-slate-400 px-2 py-1.5">Capaian Pembelajaran</th>
                    <th className="border border-slate-400 px-2 py-1.5">Tujuan Pembelajaran</th>
                    <th className="border border-slate-400 px-2 py-1.5">Materi</th>
                    <th className="border border-slate-400 px-2 py-1.5">Indikator Soal</th>
                    <th className="border border-slate-400 px-2 py-1.5 w-14">Level</th>
                    <th className="border border-slate-400 px-2 py-1.5 w-18">Kesulitan</th>
                    <th className="border border-slate-400 px-2 py-1.5 w-12">Bobot</th>
                    <th className="border border-slate-400 px-2 py-1.5 w-24">Bentuk Soal</th>
                    <th className="border border-slate-400 px-2 py-1.5 w-14">No. Soal</th>
                  </tr>
                </thead>
                <tbody>
                  {content.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="border border-slate-400 px-2 py-1.5 text-center font-mono-tabular">
                        {r.nomor}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5">
                        {r.capaian_pembelajaran}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5">
                        {r.tujuan_pembelajaran}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5">{r.materi}</td>
                      <td className="border border-slate-400 px-2 py-1.5">{r.indikator_soal}</td>
                      <td className="border border-slate-400 px-2 py-1.5 text-center">
                        {r.level_kognitif}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5 text-center">
                        {r.tingkat_kesulitan || 'Sedang'}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5 text-center font-mono-tabular">
                        {r.bobot_poin ?? getDefaultBobotPoin(r.tingkat_kesulitan)}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5 text-center">
                        {r.bentuk_soal}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5 text-center font-mono-tabular">
                        {r.nomor_soal}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })()}
      </div>

      <section className="max-w-[210mm] mx-auto bg-white border border-slate-200 rounded-lg p-5 space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#0F294A]">Tentang Dokumen & Statistik</h3>
            {doc.description && (
              <p className="text-xs text-slate-600 leading-relaxed">{doc.description}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 font-mono-tabular">
            <span>{detail.views_count} dibaca</span>
            <span>{detail.save_count} disimpan</span>
            <span>{detail.like_count} suka</span>
            <span>{detail.downloads_count} diunduh</span>
            <span>{detail.reuse_count} disalin</span>
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F294A]">
            <MessageSquare className="w-4 h-4 text-[#0284C7]" />
            Diskusi & Masukan Guru ({comments.length})
          </h4>

          {comments.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada komentar pada dokumen ini. Jadilah guru pertama yang memberi masukan.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className="py-2.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-semibold text-[#0F294A]">{c.author_name}</span>
                      {c.author_school && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-500">{c.author_school}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="text-[11px] font-mono-tabular text-slate-400">
                        {new Date(c.created_at).toLocaleDateString('id-ID')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                      {c.content}
                    </p>
                  </div>
                  {c.is_owner && (
                    <button
                      type="button"
                      onClick={() => handleDeleteComment(c.id)}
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

          <form onSubmit={handleAddComment} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder={
                currentUser
                  ? 'Tulis komentar atau masukan untuk penulis...'
                  : 'Masuk akun guru untuk menulis komentar...'
              }
              className="flex-1 min-w-0 px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
            <button
              type="submit"
              disabled={sendingComment}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {sendingComment ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Kirim
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

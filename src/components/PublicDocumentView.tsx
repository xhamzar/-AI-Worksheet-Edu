import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  FileDown,
  Lock,
  LogIn,
  Printer,
} from 'lucide-react';
import {
  DOCUMENT_SHARE_MODE_LABELS,
  type InfoPageSlug,
  type KisiKisiContent,
  type LKPDContent,
  type PublicSharedDocumentResponse,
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
import { SiteFooter } from './SiteFooter';

interface PublicDocumentViewProps {
  shareToken: string;
  currentUser: UserProfile | null;
  onExitShare: () => void;
  onOpenAuth: (tab?: 'login' | 'register') => void;
  onOpenInfoPage?: (slug: InfoPageSlug) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function PublicDocumentView({
  shareToken,
  currentUser,
  onExitShare,
  onOpenAuth,
  onOpenInfoPage,
  onNotify,
}: PublicDocumentViewProps) {
  const [data, setData] = useState<PublicSharedDocumentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showKeyPreview, setShowKeyPreview] = useState(true);
  const [exportingWord, setExportingWord] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    setData(null);

    api
      .getPublicSharedDocument(shareToken)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setShowKeyPreview(res.share_mode === 'view_full');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Dokumen tidak ditemukan atau tautan berbagi telah dinonaktifkan.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [shareToken]);

  const handleCopyShareLink = async () => {
    try {
      const url = `${window.location.origin}/?share=${shareToken}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      onNotify('success', 'Tautan dokumen berhasil disalin.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotify('error', 'Gagal menyalin tautan.');
    }
  };

  const handleExportPdf = () => {
    if (!data || data.share_mode !== 'view_full') return;
    const { document: doc, school } = data;
    try {
      if (doc.type === 'worksheet') {
        exportWorksheetPdf(doc, school, { mode: 'lengkap' });
      } else if (doc.type === 'lkpd') {
        exportLKPDPdf(doc, school);
      } else {
        exportKisiKisiPdf(doc, school);
      }
      onNotify('success', 'File PDF A4 sedang diunduh.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat file PDF.');
    }
  };

  const handleExportWord = async () => {
    if (!data || data.share_mode !== 'view_full') return;
    const { document: doc, school } = data;
    setExportingWord(true);
    try {
      if (doc.type === 'worksheet') {
        await exportWorksheetDocx(doc, school, { mode: 'lengkap' });
      } else if (doc.type === 'lkpd') {
        await exportLKPDDocx(doc, school);
      } else {
        await exportKisiKisiDocx(doc, school);
      }
      onNotify('success', 'File Word (.docx) sedang diunduh.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat file DOCX.');
    } finally {
      setExportingWord(false);
    }
  };

  const letters = ['A', 'B', 'C', 'D', 'E'];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 no-print sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExitShare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Katalog Soal Publik
            </button>

            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#0F294A] truncate">
                AI Worksheet Edu · Dokumen Publik
              </p>
              {data && (
                <p className="text-xs text-slate-500 truncate">
                  <span>{data.author_name}</span>
                  {data.author_school && (
                    <>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span>{data.author_school}</span>
                    </>
                  )}
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#0284C7] font-medium">
                    {DOCUMENT_SHARE_MODE_LABELS[data.share_mode]}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {data && (
              <>
                {data.share_mode === 'view_full' && (
                  <button
                    type="button"
                    onClick={() => setShowKeyPreview((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      showKeyPreview
                        ? 'border-[#0284C7] bg-sky-50 text-[#0F294A]'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {showKeyPreview ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                    {showKeyPreview ? 'Sembunyikan Kunci' : 'Tampilkan Kunci'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copied ? 'Tersalin' : 'Salin Tautan'}
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak
                </button>

                {data.share_mode === 'view_full' && (
                  <>
                    <button
                      type="button"
                      onClick={handleExportPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border border-[#0F294A] bg-white text-[#0F294A] hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      Unduh PDF
                    </button>
                    <button
                      type="button"
                      onClick={handleExportWord}
                      disabled={exportingWord}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      {exportingWord ? 'Menyiapkan...' : 'Unduh Word'}
                    </button>
                  </>
                )}
              </>
            )}

            {currentUser ? (
              <button
                type="button"
                onClick={onExitShare}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap shrink-0"
              >
                Masuk Ruang Kerja
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                Masuk Akun Guru
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        {loading ? (
          <div className="max-w-[210mm] mx-auto bg-white border border-slate-200 rounded-lg p-8 space-y-4">
            <div className="h-6 bg-slate-100 rounded w-2/3 mx-auto animate-pulse" />
            <div className="h-4 bg-slate-100 rounded w-1/2 mx-auto animate-pulse" />
            <div className="h-40 bg-slate-100 rounded animate-pulse mt-6" />
            <div className="h-40 bg-slate-100 rounded animate-pulse" />
          </div>
        ) : errorMsg || !data ? (
          <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-lg p-8 text-center space-y-4 mt-8">
            <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6 text-slate-500" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-base font-bold text-[#0F294A]">
                Dokumen Tidak Dapat Diakses
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {errorMsg ||
                  'Tautan dokumen tidak ditemukan atau telah dinonaktifkan oleh guru pembuatnya.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onExitShare}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Buka Katalog Soal Publik
            </button>
          </div>
        ) : (
          <div className="print-only-container overflow-x-auto pb-8">
            {data.share_mode === 'view_no_key' && (
              <div className="max-w-[210mm] mx-auto mb-3 px-4 py-2.5 bg-white border border-slate-200 rounded-md flex items-center justify-between gap-2 text-xs text-slate-600 no-print">
                <span>
                  Tampilan publik <strong className="text-[#0F294A]">Mode Siswa</strong> · Kunci
                  jawaban dan pembahasan disembunyikan sesuai pengaturan guru.
                </span>
              </div>
            )}

            {data.document.type === 'worksheet' && (() => {
              const doc = data.document;
              const content = doc.content as WorksheetContent;
              const showAnswers = data.share_mode === 'view_full' && showKeyPreview;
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
                  <KopSuratPreview school={data.school} showKop={content.tampilkan_kop} />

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

            {data.document.type === 'lkpd' && (() => {
              const doc = data.document;
              const lkpd = doc.content as LKPDContent;
              const showEvalKey = data.share_mode === 'view_full' && showKeyPreview;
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
                  <KopSuratPreview school={data.school} showKop={lkpd.tampilkan_kop} />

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
                        <h2 className="font-bold text-[#0F294A] text-[10.5pt]">
                          D. Materi Singkat
                        </h2>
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
                                  {Array.from({ length: blk.ruang_jawaban_baris || 0 }).map(
                                    (_, lIdx) => (
                                      <div
                                        key={lIdx}
                                        className="border-b border-dotted border-slate-400 h-4"
                                      />
                                    )
                                  )}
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

            {data.document.type === 'kisi_kisi' && (() => {
              const doc = data.document;
              const content = doc.content as KisiKisiContent;
              return (
                <div className="a4-sheet-landscape mx-auto p-[12mm]">
                  <KopSuratPreview school={data.school} showKop={content.tampilkan_kop} />
                  <div className="text-center mb-4">
                    <h1 className="font-bold text-sm uppercase text-[#0F294A]">{doc.title}</h1>
                    <p className="text-[10pt] text-slate-600 mt-0.5">
                      {doc.metadata.jenjang || getJenjangForKelas(doc.metadata.kelas)} ·{' '}
                      {doc.metadata.mapel} · Kelas {doc.metadata.kelas} (Fase {doc.metadata.fase}) ·{' '}
                      {doc.metadata.kurikulum} · Semester {doc.metadata.semester} · Tahun Pelajaran{' '}
                      {data.school.tahun_pelajaran}
                    </p>
                  </div>

                  <table className="w-full border-collapse border border-slate-400 text-[9pt]">
                    <thead>
                      <tr className="bg-slate-100 text-[#0F294A]">
                        <th className="border border-slate-400 px-2 py-1.5 w-8">No</th>
                        <th className="border border-slate-400 px-2 py-1.5">
                          Capaian Pembelajaran
                        </th>
                        <th className="border border-slate-400 px-2 py-1.5">
                          Tujuan Pembelajaran
                        </th>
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
                          <td className="border border-slate-400 px-2 py-1.5">
                            {r.indikator_soal}
                          </td>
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

                  <div className="mt-8 grid grid-cols-2 text-[9.5pt]">
                    <div>
                      <p>Mengetahui,</p>
                      <p className="mb-14">Kepala Sekolah</p>
                      <p className="font-semibold underline">
                        {data.school.kepala_sekolah || '.........................'}
                      </p>
                    </div>
                    <div className="pl-24">
                      <p className="mt-4 mb-14">Guru Kelas / Mata Pelajaran</p>
                      <p className="font-semibold underline">
                        {data.school.nama_guru || '.........................'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </main>
      {onOpenInfoPage && <SiteFooter onSelectPage={onOpenInfoPage} />}
    </div>
  );
}

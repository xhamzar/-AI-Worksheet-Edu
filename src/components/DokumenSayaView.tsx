import React, { useEffect, useRef, useState } from 'react';
import {
  Copy,
  FileDown,
  FolderOpen,
  Link2,
  MoreHorizontal,
  Search,
  Trash2,
} from 'lucide-react';
import {
  DOCUMENT_SHARE_MODE_LABELS,
  LIBRARY_VISIBILITY_LABELS,
  type SavedDocument,
  type SchoolConfig,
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
import { ShareDocumentModal } from './ShareDocumentModal';

interface DokumenSayaViewProps {
  school: SchoolConfig;
  onOpenDocument: (doc: SavedDocument) => void;
  onPreviewShare?: (shareToken: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const DOC_LABEL: Record<string, string> = {
  worksheet: 'Soal / Asesmen',
  lkpd: 'LKPD',
  kisi_kisi: 'Kisi-Kisi',
};

export function DokumenSayaView({
  school,
  onOpenDocument,
  onPreviewShare,
  onNotify,
}: DokumenSayaViewProps) {
  const [docs, setDocs] = useState<SavedDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [shareTargetDoc, setShareTargetDoc] = useState<SavedDocument | null>(null);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openRowMenuId) return;
    const onOutside = (e: MouseEvent) => {
      if (listRef.current && !listRef.current.contains(e.target as Node)) {
        setOpenRowMenuId(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenRowMenuId(null);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [openRowMenuId]);

  const loadDocs = async () => {
    setLoading(true);
    try {
      const list = await api.listDocuments(typeFilter, search);
      setDocs(list);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat daftar dokumen.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocs();
  }, [typeFilter]);

  const handleDelete = async (id: string, title: string) => {
    setOpenRowMenuId(null);
    try {
      await api.deleteDocument(id);
      setDocs((prev) => prev.filter((d) => d.id !== id));
      onNotify('success', `Dokumen "${title}" dihapus.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus dokumen.');
    }
  };

  const handleDuplicate = async (doc: SavedDocument) => {
    setOpenRowMenuId(null);
    try {
      const cloned = await api.saveDocument({
        id: crypto.randomUUID(),
        type: doc.type,
        title: `${doc.title} (Salinan)`,
        metadata: doc.metadata,
        content: doc.content,
      });
      setDocs((prev) => [cloned, ...prev]);
      onNotify('success', 'Dokumen berhasil diduplikasi.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menduplikasi dokumen.');
    }
  };

  const handleQuickPdf = (doc: SavedDocument) => {
    setOpenRowMenuId(null);
    if (doc.type === 'worksheet') exportWorksheetPdf(doc, school, { mode: 'soal' });
    else if (doc.type === 'lkpd') exportLKPDPdf(doc, school);
    else exportKisiKisiPdf(doc, school);
    onNotify('success', 'Mengunduh PDF A4...');
  };

  const handleQuickDocx = async (doc: SavedDocument) => {
    setOpenRowMenuId(null);
    if (doc.type === 'worksheet') await exportWorksheetDocx(doc, school, { mode: 'soal' });
    else if (doc.type === 'lkpd') await exportLKPDDocx(doc, school);
    else await exportKisiKisiDocx(doc, school);
    onNotify('success', 'Mengunduh file DOCX...');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-5 overflow-x-auto">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'worksheet', label: 'Soal / Asesmen' },
            { id: 'lkpd', label: 'LKPD' },
            { id: 'kisi_kisi', label: 'Kisi-Kisi' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`pb-1.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                typeFilter === tab.id
                  ? 'border-[#0F294A] text-[#0F294A]'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadDocs();
          }}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul atau mapel..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap shrink-0"
          >
            Cari
          </button>
        </form>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-14 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
          <FolderOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-700">Belum ada dokumen ditemukan</p>
          <p className="text-xs text-slate-500 mt-1">
            Dokumen soal, LKPD, dan kisi-kisi yang Anda buat akan tersimpan otomatis di sini.
          </p>
        </div>
      ) : (
        <div
          ref={listRef}
          className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200"
        >
          {docs.map((doc) => {
            const isShared =
              (doc.share_mode && doc.share_mode !== 'off') ||
              (doc.library_visibility && doc.library_visibility !== 'private');
            return (
              <div
                key={doc.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc)}
                    className="text-sm font-semibold text-[#0F294A] hover:text-[#0284C7] text-left truncate block max-w-full"
                  >
                    {doc.title}
                  </button>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span>{DOC_LABEL[doc.type] || doc.type}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#0F294A]">
                      {doc.metadata.jenjang || getJenjangForKelas(doc.metadata.kelas)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Kelas {doc.metadata.kelas}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doc.metadata.mapel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doc.metadata.kurikulum}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {new Date(doc.updated_at).toLocaleDateString('id-ID')}
                    </span>
                    {doc.library_visibility && doc.library_visibility !== 'private' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#0284C7] font-medium">
                          {LIBRARY_VISIBILITY_LABELS[doc.library_visibility]}
                        </span>
                      </>
                    )}
                    {doc.share_mode && doc.share_mode !== 'off' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-600 font-medium">
                          {DOCUMENT_SHARE_MODE_LABELS[doc.share_mode]}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc)}
                    className="px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap shrink-0"
                  >
                    Buka Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareTargetDoc(doc)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap shrink-0 ${
                      isShared
                        ? 'border-[#0284C7] bg-sky-50 text-[#0F294A]'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                    title="Terbitkan ke Perpustakaan Publik atau bagikan tautan langsung"
                  >
                    <Link2 className="w-3.5 h-3.5 text-[#0284C7]" />
                    Bagikan
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenRowMenuId((prev) => (prev === doc.id ? null : doc.id))
                      }
                      className="p-1.5 rounded-md border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                      aria-label="Opsi dokumen"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {openRowMenuId === doc.id && (
                      <div className="absolute right-0 mt-1.5 w-44 bg-white border border-slate-200 rounded-md shadow-lg py-1 z-30">
                        <button
                          type="button"
                          onClick={() => handleQuickPdf(doc)}
                          className="w-full flex items-center gap-2 text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                        >
                          <FileDown className="w-3.5 h-3.5 text-slate-500" />
                          Unduh PDF A4
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickDocx(doc)}
                          className="w-full flex items-center gap-2 text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                        >
                          <FileDown className="w-3.5 h-3.5 text-[#0284C7]" />
                          Unduh Word (.docx)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(doc)}
                          className="w-full flex items-center gap-2 text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                        >
                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                          Duplikasi
                        </button>
                        <div className="my-1 border-t border-slate-100" />
                        <button
                          type="button"
                          onClick={() => handleDelete(doc.id, doc.title)}
                          className="w-full flex items-center gap-2 text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus Dokumen
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ShareDocumentModal
        open={Boolean(shareTargetDoc)}
        document={shareTargetDoc}
        onClose={() => setShareTargetDoc(null)}
        onUpdated={(updated) => {
          setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
          setShareTargetDoc(updated);
        }}
        onPreviewShare={(token) => onPreviewShare?.(token)}
        onNotify={onNotify}
      />
    </div>
  );
}

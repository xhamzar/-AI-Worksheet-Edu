import React from 'react';
import {
  ArrowRight,
  ClipboardList,
  FileDown,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Library,
  Sparkles,
} from 'lucide-react';
import { type DashboardData, type SavedDocument, type SchoolConfig, getJenjangForKelas } from '../types';
import { exportKisiKisiDocx, exportLKPDDocx, exportWorksheetDocx } from '../utils/exportDocx';
import { exportKisiKisiPdf, exportLKPDPdf, exportWorksheetPdf } from '../utils/exportPdf';

interface DashboardViewProps {
  data: DashboardData | null;
  school: SchoolConfig;
  loading: boolean;
  onCreateWorksheet: () => void;
  onCreateLKPD: () => void;
  onCreateKisiKisi: () => void;
  onOpenLibrary: () => void;
  onOpenDocument: (doc: SavedDocument) => void;
  onNavigateDocuments: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const DOC_TYPE_LABEL: Record<string, string> = {
  worksheet: 'Soal',
  lkpd: 'LKPD',
  kisi_kisi: 'Kisi-Kisi',
};

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function DashboardView({
  data,
  school,
  loading,
  onCreateWorksheet,
  onCreateLKPD,
  onCreateKisiKisi,
  onOpenLibrary,
  onOpenDocument,
  onNavigateDocuments,
  onNotify,
}: DashboardViewProps) {
  const handleQuickPdf = (doc: SavedDocument) => {
    if (doc.type === 'worksheet') exportWorksheetPdf(doc, school, { mode: 'soal' });
    else if (doc.type === 'lkpd') exportLKPDPdf(doc, school);
    else exportKisiKisiPdf(doc, school);
    onNotify('success', 'Mengunduh PDF A4...');
  };

  const handleQuickDocx = async (doc: SavedDocument) => {
    if (doc.type === 'worksheet') await exportWorksheetDocx(doc, school, { mode: 'soal' });
    else if (doc.type === 'lkpd') await exportLKPDDocx(doc, school);
    else await exportKisiKisiDocx(doc, school);
    onNotify('success', 'Mengunduh file Word (.docx)...');
  };

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-[#0F294A] truncate">
            {school.nama_sekolah || 'Ruang Kerja Guru'}
          </h2>
          <p className="text-xs text-slate-500 truncate mt-0.5">
            {school.nama_guru} · Tahun Pelajaran {school.tahun_pelajaran}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCreateWorksheet}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Buat Soal AI
          </button>
          <button
            type="button"
            onClick={onCreateLKPD}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white text-[#0F294A] border border-slate-300 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <ClipboardList className="w-3.5 h-3.5 text-[#0284C7]" />
            Buat LKPD
          </button>
          <button
            type="button"
            onClick={onCreateKisiKisi}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
            Kisi-Kisi
          </button>
          <button
            type="button"
            onClick={onOpenLibrary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Library className="w-3.5 h-3.5 text-[#0284C7]" />
            Perpustakaan
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 overflow-hidden">
        {[
          { label: 'Dokumen', value: data?.total_documents ?? 0 },
          { label: 'Bank Soal', value: data?.total_questions ?? 0 },
          { label: 'LKPD', value: data?.total_lkpd ?? 0 },
          { label: 'Kisi-Kisi', value: data?.total_kisi_kisi ?? 0 },
        ].map((stat, idx) => (
          <div
            key={stat.label}
            className={`px-4 py-3 flex items-baseline justify-between gap-2 border-slate-200 ${
              idx % 2 === 0 ? 'border-r' : 'lg:border-r'
            } ${idx < 2 ? 'border-b lg:border-b-0' : ''} ${
              idx === 3 ? 'lg:border-r-0' : ''
            }`}
          >
            <span className="text-xs font-medium text-slate-500">{stat.label}</span>
            <span className="text-xl font-bold text-[#0F294A] font-mono-tabular">
              {loading ? '—' : stat.value}
            </span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[#0F294A]">Dokumen Terakhir</h3>
            <button
              type="button"
              onClick={onNavigateDocuments}
              className="text-xs font-semibold text-[#0284C7] hover:text-[#0F294A] inline-flex items-center gap-1 whitespace-nowrap"
            >
              Semua Dokumen
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-10 bg-slate-100 rounded animate-pulse" />
              ))}
            </div>
          ) : !data || data.recent_documents.length === 0 ? (
            <div className="p-8 text-center">
              <FileText className="w-7 h-7 text-slate-300 mx-auto mb-1.5" />
              <p className="text-xs font-medium text-slate-700">Belum ada dokumen</p>
              <button
                type="button"
                onClick={onCreateWorksheet}
                className="mt-2.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white"
              >
                Buat Soal Pertama
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {data.recent_documents.map((doc) => (
                <div
                  key={doc.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenDocument(doc)}
                      className="text-xs sm:text-sm font-semibold text-slate-900 hover:text-[#0284C7] text-left truncate block max-w-full"
                    >
                      {doc.title}
                    </button>
                    <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                      {DOC_TYPE_LABEL[doc.type] || doc.type} ·{' '}
                      {doc.metadata.jenjang || getJenjangForKelas(doc.metadata.kelas)} · Kelas{' '}
                      {doc.metadata.kelas} · {doc.metadata.mapel} ·{' '}
                      <span className="font-mono-tabular">{formatShortDate(doc.updated_at)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenDocument(doc)}
                      className="px-2.5 py-1 rounded text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap"
                    >
                      Buka
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPdf(doc)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border border-slate-300 bg-white hover:bg-slate-100 whitespace-nowrap"
                      title="Unduh PDF A4"
                    >
                      <FileDown className="w-3 h-3" />
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickDocx(doc)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border border-slate-300 bg-white hover:bg-slate-100 whitespace-nowrap"
                      title="Unduh Word (.docx)"
                    >
                      <FileDown className="w-3 h-3" />
                      Word
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <h3 className="text-xs font-semibold text-[#0F294A]">Aktivitas Terbaru</h3>
          </div>

          {loading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-9 bg-slate-100 rounded animate-pulse" />
              ))}
            </div>
          ) : !data || data.recent_activities.length === 0 ? (
            <div className="p-8 text-center">
              <FolderOpen className="w-6 h-6 text-slate-300 mx-auto mb-1.5" />
              <p className="text-xs text-slate-500">Belum ada aktivitas.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {data.recent_activities.slice(0, 5).map((act) => (
                <li key={act.id} className="px-4 py-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800 truncate">{act.action}</p>
                    <p className="text-[11px] text-slate-500 truncate">{act.detail}</p>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono-tabular whitespace-nowrap shrink-0">
                    {formatShortDate(act.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

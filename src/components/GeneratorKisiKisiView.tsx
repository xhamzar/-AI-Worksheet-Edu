import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  FileDown,
  Loader2,
  Plus,
  Printer,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  type KisiKisiContent,
  type KisiKisiRow,
  type SavedDocument,
  type SchoolConfig,
  type WorksheetContent,
  getDefaultBobotPoin,
  getJenjangForKelas,
} from '../types';
import { api } from '../utils/api';
import { exportKisiKisiDocx } from '../utils/exportDocx';
import { exportKisiKisiPdf } from '../utils/exportPdf';
import { KopSuratPreview } from './KopSuratPreview';

interface GeneratorKisiKisiViewProps {
  school: SchoolConfig;
  sourceWorksheet?: SavedDocument | null;
  initialKisiKisi?: SavedDocument | null;
  onSaved: (doc: SavedDocument) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function GeneratorKisiKisiView({
  school,
  sourceWorksheet,
  initialKisiKisi,
  onSaved,
  onNotify,
}: GeneratorKisiKisiViewProps) {
  const [worksheets, setWorksheets] = useState<SavedDocument[]>([]);
  const [selectedWorksheetId, setSelectedWorksheetId] = useState<string>(
    sourceWorksheet?.id || ''
  );
  const [kisiDoc, setKisiDoc] = useState<SavedDocument | null>(
    initialKisiKisi?.type === 'kisi_kisi' ? initialKisiKisi : null
  );
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const downloadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!downloadOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (downloadRef.current && !downloadRef.current.contains(e.target as Node)) {
        setDownloadOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDownloadOpen(false);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [downloadOpen]);

  useEffect(() => {
    api
      .listDocuments('worksheet')
      .then((docs) => {
        setWorksheets(docs);
        if (!selectedWorksheetId && docs.length > 0) {
          setSelectedWorksheetId(docs[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (sourceWorksheet?.type === 'worksheet') {
      setSelectedWorksheetId(sourceWorksheet.id);
    }
  }, [sourceWorksheet?.id]);

  useEffect(() => {
    if (initialKisiKisi?.type === 'kisi_kisi') {
      setKisiDoc(initialKisiKisi);
    }
  }, [initialKisiKisi?.id]);

  const handleGenerate = async () => {
    const target =
      worksheets.find((w) => w.id === selectedWorksheetId) ||
      (sourceWorksheet?.id === selectedWorksheetId ? sourceWorksheet : null);

    if (!target) {
      onNotify('error', 'Pilih dokumen soal terlebih dahulu untuk dibuat kisi-kisi.');
      return;
    }

    const wsContent = target.content as WorksheetContent;
    if (!wsContent.questions || wsContent.questions.length === 0) {
      onNotify('error', 'Dokumen soal yang dipilih belum memiliki butir soal.');
      return;
    }

    setGenerating(true);
    try {
      const { rows } = await api.generateKisiKisi(target.metadata, wsContent.questions);
      const content: KisiKisiContent = {
        source_document_id: target.id,
        source_document_title: target.title,
        tampilkan_kop: school.kop_style !== 'polos',
        margin_mm: { ...(school.margin_default || { top: 12, right: 12, bottom: 12, left: 12 }) },
        rows,
      };
      const saved = await api.saveDocument({
        id: crypto.randomUUID(),
        type: 'kisi_kisi',
        title: `Kisi-Kisi ${target.title}`,
        metadata: target.metadata,
        content,
      });
      setKisiDoc(saved);
      onSaved(saved);
      onNotify('success', `Kisi-kisi dengan ${rows.length} baris berhasil dibuat otomatis.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat kisi-kisi.');
    } finally {
      setGenerating(false);
    }
  };

  const updateRow = (rowId: string, patch: Partial<KisiKisiRow>) => {
    if (!kisiDoc) return;
    const prevContent = kisiDoc.content as KisiKisiContent;
    setKisiDoc({
      ...kisiDoc,
      content: {
        ...prevContent,
        rows: prevContent.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
      },
    });
  };

  const addRow = () => {
    if (!kisiDoc) return;
    const prevContent = kisiDoc.content as KisiKisiContent;
    const nextNum = prevContent.rows.length + 1;
    const newRow: KisiKisiRow = {
      id: crypto.randomUUID(),
      nomor: nextNum,
      capaian_pembelajaran: kisiDoc.metadata.capaian_pembelajaran || '-',
      tujuan_pembelajaran: kisiDoc.metadata.tujuan_pembelajaran || '-',
      materi: kisiDoc.metadata.materi_pokok || '-',
      indikator_soal: 'Disajikan soal, peserta didik dapat ...',
      level_kognitif: 'MOTS',
      tingkat_kesulitan: 'Sedang',
      bobot_poin: 2,
      bentuk_soal: 'Pilihan Ganda',
      nomor_soal: String(nextNum),
    };
    setKisiDoc({
      ...kisiDoc,
      content: { ...prevContent, rows: [...prevContent.rows, newRow] },
    });
  };

  const deleteRow = (rowId: string) => {
    if (!kisiDoc) return;
    const prevContent = kisiDoc.content as KisiKisiContent;
    setKisiDoc({
      ...kisiDoc,
      content: {
        ...prevContent,
        rows: prevContent.rows
          .filter((r) => r.id !== rowId)
          .map((r, i) => ({ ...r, nomor: i + 1 })),
      },
    });
  };

  const handleSave = async () => {
    if (!kisiDoc) return;
    setSaving(true);
    try {
      const saved = await api.saveDocument({
        id: kisiDoc.id,
        type: 'kisi_kisi',
        title: kisiDoc.title,
        metadata: kisiDoc.metadata,
        content: kisiDoc.content,
      });
      setKisiDoc(saved);
      onSaved(saved);
      onNotify('success', 'Kisi-kisi berhasil disimpan.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan kisi-kisi.');
    } finally {
      setSaving(false);
    }
  };

  const content = kisiDoc ? (kisiDoc.content as KisiKisiContent) : null;

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 no-print">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex-1 space-y-1.5">
            <label htmlFor="kisi-source" className="block text-xs font-semibold text-[#0F294A]">
              Pilih Dokumen Soal Sumber
            </label>
            <select
              id="kisi-source"
              value={selectedWorksheetId}
              onChange={(e) => setSelectedWorksheetId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">-- Pilih dokumen soal tersimpan --</option>
              {worksheets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title} ({w.metadata.jenjang || getJenjangForKelas(w.metadata.kelas)} Kelas{' '}
                  {w.metadata.kelas} · {w.metadata.mapel})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating || !selectedWorksheetId}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-50 whitespace-nowrap"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? 'Menyusun Kisi-Kisi...' : 'Generate Kisi-Kisi Otomatis (AI)'}
          </button>
        </div>

        {worksheets.length === 0 && (
          <p className="text-xs text-slate-500">
            Belum ada dokumen soal tersimpan. Buat dokumen soal terlebih dahulu di menu Generator Soal AI.
          </p>
        )}
      </div>

      {kisiDoc && content && (
        <>
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Simpan Kisi-Kisi
              </button>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Baris
              </button>
            </div>

            <div className="relative" ref={downloadRef}>
              <button
                type="button"
                onClick={() => setDownloadOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5" />
                Unduh
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {downloadOpen && (
                <div className="absolute right-0 mt-1.5 w-48 bg-white border border-slate-200 rounded-md shadow-lg py-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setDownloadOpen(false);
                      exportKisiKisiPdf(kisiDoc, school);
                      api.logActivity('Ekspor PDF Kisi-Kisi', kisiDoc.title, 'pdf');
                    }}
                    className="w-full flex items-center gap-2 text-left px-3.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <FileDown className="w-3.5 h-3.5 text-[#0F294A]" />
                    Unduh PDF A4
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setDownloadOpen(false);
                      await exportKisiKisiDocx(kisiDoc, school);
                      api.logActivity('Ekspor DOCX Kisi-Kisi', kisiDoc.title, 'docx');
                    }}
                    className="w-full flex items-center gap-2 text-left px-3.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <FileDown className="w-3.5 h-3.5 text-[#0284C7]" />
                    Unduh Word (.docx)
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setDownloadOpen(false);
                      window.print();
                    }}
                    className="w-full flex items-center gap-2 text-left px-3.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-500" />
                    Cetak / Print A4
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5 overflow-x-auto no-print">
            <h3 className="text-sm font-semibold text-[#0F294A] mb-3">Editor Tabel Kisi-Kisi</h3>
            <table className="w-full min-w-[1060px] border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-[#0F294A] text-white">
                  <th className="border border-slate-300 px-2 py-2 w-10">No</th>
                  <th className="border border-slate-300 px-2 py-2">Capaian Pembelajaran</th>
                  <th className="border border-slate-300 px-2 py-2">Tujuan Pembelajaran</th>
                  <th className="border border-slate-300 px-2 py-2 w-36">Materi</th>
                  <th className="border border-slate-300 px-2 py-2">Indikator Soal</th>
                  <th className="border border-slate-300 px-2 py-2 w-20">Level</th>
                  <th className="border border-slate-300 px-2 py-2 w-24">Kesulitan</th>
                  <th className="border border-slate-300 px-2 py-2 w-16">Bobot</th>
                  <th className="border border-slate-300 px-2 py-2 w-32">Bentuk Soal</th>
                  <th className="border border-slate-300 px-2 py-2 w-16">No. Soal</th>
                  <th className="border border-slate-300 px-2 py-2 w-10">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {content.rows.map((row) => (
                  <tr key={row.id} className="align-top">
                    <td className="border border-slate-300 px-2 py-2 text-center font-mono-tabular">
                      {row.nomor}
                    </td>
                    <td className="border border-slate-300 p-1">
                      <textarea
                        rows={2}
                        value={row.capaian_pembelajaran}
                        onChange={(e) =>
                          updateRow(row.id, { capaian_pembelajaran: e.target.value })
                        }
                        className="w-full p-1 text-xs border border-transparent focus:border-sky-400 rounded"
                      />
                    </td>
                    <td className="border border-slate-300 p-1">
                      <textarea
                        rows={2}
                        value={row.tujuan_pembelajaran}
                        onChange={(e) =>
                          updateRow(row.id, { tujuan_pembelajaran: e.target.value })
                        }
                        className="w-full p-1 text-xs border border-transparent focus:border-sky-400 rounded"
                      />
                    </td>
                    <td className="border border-slate-300 p-1">
                      <textarea
                        rows={2}
                        value={row.materi}
                        onChange={(e) => updateRow(row.id, { materi: e.target.value })}
                        className="w-full p-1 text-xs border border-transparent focus:border-sky-400 rounded"
                      />
                    </td>
                    <td className="border border-slate-300 p-1">
                      <textarea
                        rows={2}
                        value={row.indikator_soal}
                        onChange={(e) => updateRow(row.id, { indikator_soal: e.target.value })}
                        className="w-full p-1 text-xs border border-transparent focus:border-sky-400 rounded"
                      />
                    </td>
                    <td className="border border-slate-300 p-1">
                      <select
                        value={row.level_kognitif}
                        onChange={(e) =>
                          updateRow(row.id, {
                            level_kognitif: e.target.value as KisiKisiRow['level_kognitif'],
                          })
                        }
                        className="w-full p-1 text-xs border border-slate-200 rounded"
                      >
                        <option value="LOTS">LOTS</option>
                        <option value="MOTS">MOTS</option>
                        <option value="HOTS">HOTS</option>
                      </select>
                    </td>
                    <td className="border border-slate-300 p-1">
                      <select
                        value={row.tingkat_kesulitan || 'Sedang'}
                        onChange={(e) =>
                          updateRow(row.id, {
                            tingkat_kesulitan: e.target.value as KisiKisiRow['tingkat_kesulitan'],
                          })
                        }
                        className="w-full p-1 text-xs border border-slate-200 rounded"
                      >
                        <option value="Mudah">Mudah</option>
                        <option value="Sedang">Sedang</option>
                        <option value="Sulit">Sulit</option>
                      </select>
                    </td>
                    <td className="border border-slate-300 p-1">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={row.bobot_poin ?? getDefaultBobotPoin(row.tingkat_kesulitan)}
                        onChange={(e) =>
                          updateRow(row.id, {
                            bobot_poin: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full p-1 text-xs text-center font-mono-tabular border border-slate-200 rounded"
                      />
                    </td>
                    <td className="border border-slate-300 p-1">
                      <input
                        type="text"
                        value={row.bentuk_soal}
                        onChange={(e) => updateRow(row.id, { bentuk_soal: e.target.value })}
                        className="w-full p-1 text-xs border border-transparent focus:border-sky-400 rounded"
                      />
                    </td>
                    <td className="border border-slate-300 p-1">
                      <input
                        type="text"
                        value={row.nomor_soal}
                        onChange={(e) => updateRow(row.id, { nomor_soal: e.target.value })}
                        className="w-full p-1 text-xs text-center font-mono-tabular border border-transparent focus:border-sky-400 rounded"
                      />
                    </td>
                    <td className="border border-slate-300 p-1 text-center">
                      <button
                        type="button"
                        onClick={() => deleteRow(row.id)}
                        className="p-1 text-red-600 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="print-only-container overflow-x-auto pb-6">
            <div className="a4-sheet-landscape mx-auto p-[12mm]">
              <KopSuratPreview school={school} showKop={content.tampilkan_kop} />
              <div className="text-center mb-4">
                <h1 className="font-bold text-sm uppercase text-[#0F294A]">{kisiDoc.title}</h1>
                <p className="text-[10pt] text-slate-600 mt-0.5">
                  {kisiDoc.metadata.jenjang || getJenjangForKelas(kisiDoc.metadata.kelas)} ·{' '}
                  {kisiDoc.metadata.mapel} · Kelas {kisiDoc.metadata.kelas} (Fase{' '}
                  {kisiDoc.metadata.fase}) · {kisiDoc.metadata.kurikulum} · Semester{' '}
                  {kisiDoc.metadata.semester} · Tahun Pelajaran {school.tahun_pelajaran}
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
                      <td className="border border-slate-400 px-2 py-1.5">{r.capaian_pembelajaran}</td>
                      <td className="border border-slate-400 px-2 py-1.5">{r.tujuan_pembelajaran}</td>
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

              <div className="mt-8 grid grid-cols-2 text-[9.5pt]">
                <div>
                  <p>Mengetahui,</p>
                  <p className="mb-14">Kepala Sekolah</p>
                  <p className="font-semibold underline">{school.kepala_sekolah || '.........................'}</p>
                </div>
                <div className="pl-24">
                  <p className="mt-4 mb-14">Guru Kelas / Mata Pelajaran</p>
                  <p className="font-semibold underline">{school.nama_guru || '.........................'}</p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

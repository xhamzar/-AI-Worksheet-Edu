import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileDown,
  ImagePlus,
  Loader2,
  Plus,
  Printer,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  type FaseKurikulum,
  JENJANG_LIST,
  type JenjangPendidikan,
  KELAS_BY_JENJANG,
  type KelasLevel,
  type KurikulumType,
  type LKPDActivityBlock,
  type LKPDContent,
  type SavedDocument,
  type SchoolConfig,
  type SemesterType,
  getDefaultFaseForKelas,
  getDefaultKelasForJenjang,
  getJenjangForKelas,
  getMapelForJenjang,
} from '../types';
import { api } from '../utils/api';
import { exportLKPDDocx } from '../utils/exportDocx';
import { exportLKPDPdf } from '../utils/exportPdf';
import { sanitizeSvg } from '../utils/svgHelper';
import { KopSuratPreview } from './KopSuratPreview';

interface GeneratorLKPDViewProps {
  school: SchoolConfig;
  initialDocument?: SavedDocument | null;
  onDocumentSaved: (doc: SavedDocument) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function GeneratorLKPDView({
  school,
  initialDocument,
  onDocumentSaved,
  onNotify,
}: GeneratorLKPDViewProps) {
  const [activeDoc, setActiveDoc] = useState<SavedDocument | null>(
    initialDocument?.type === 'lkpd' ? initialDocument : null
  );
  const [viewMode, setViewMode] = useState<'split' | 'editor' | 'preview'>('split');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [judulKegiatan, setJudulKegiatan] = useState('');
  const [jenjang, setJenjang] = useState<JenjangPendidikan>('SD');
  const [kelas, setKelas] = useState<KelasLevel>(4);
  const [fase, setFase] = useState<FaseKurikulum>('B');
  const [kurikulum, setKurikulum] = useState<KurikulumType>('Kurikulum Merdeka');
  const [semester, setSemester] = useState<SemesterType>('Ganjil');
  const [mapel, setMapel] = useState<string>('IPAS');
  const [materiPokok, setMateriPokok] = useState('');
  const [tujuanPembelajaran, setTujuanPembelajaran] = useState('');
  const [fokusAktivitas, setFokusAktivitas] = useState<
    'eksperimen_pengamatan' | 'literasi_diskusi' | 'latihan_terbimbing' | 'proyek_sederhana'
  >('eksperimen_pengamatan');
  const [sertakanTabel, setSertakanTabel] = useState(true);
  const [sertakanGambar, setSertakanGambar] = useState(true);
  const [jumlahEvaluasi, setJumlahEvaluasi] = useState(3);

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
    if (initialDocument?.type === 'lkpd') {
      setActiveDoc(initialDocument);
    }
  }, [initialDocument?.id]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!materiPokok.trim()) {
      onNotify('error', 'Materi pokok wajib diisi untuk membuat LKPD.');
      return;
    }

    const lkpdMapelList = getMapelForJenjang(jenjang);
    const activeMapel = lkpdMapelList.includes(mapel) ? mapel : lkpdMapelList[0] || 'Matematika';

    setGenerating(true);
    try {
      const { lkpd } = await api.generateLKPD({
        judul_kegiatan: judulKegiatan.trim() || `Aktivitas ${materiPokok.trim()}`,
        jenjang,
        kelas,
        fase,
        kurikulum,
        semester,
        mapel: activeMapel,
        materi_pokok: materiPokok.trim(),
        tujuan_pembelajaran: tujuanPembelajaran.trim(),
        capaian_pembelajaran: '',
        fokus_aktivitas: fokusAktivitas,
        sertakan_tabel: sertakanTabel,
        sertakan_gambar: sertakanGambar,
        jumlah_evaluasi: jumlahEvaluasi,
      });

      lkpd.tampilkan_kop = school.kop_style !== 'polos';
      lkpd.margin_mm = { ...(school.margin_default || { top: 15, right: 15, bottom: 15, left: 15 }) };

      const docTitle = lkpd.judul_kegiatan || `LKPD ${activeMapel} ${jenjang} Kelas ${kelas}`;
      const saved = await api.saveDocument({
        id: crypto.randomUUID(),
        type: 'lkpd',
        title: docTitle,
        metadata: {
          jenjang,
          kelas,
          fase,
          kurikulum,
          semester,
          mapel: activeMapel,
          assessment_type: 'LKPD',
          materi_pokok: materiPokok.trim(),
          tujuan_pembelajaran: lkpd.tujuan_pembelajaran,
          capaian_pembelajaran: '',
        },
        content: lkpd,
      });

      setActiveDoc(saved);
      onDocumentSaved(saved);
      onNotify('success', 'LKPD berhasil dibuat dan siap disunting.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat LKPD.');
    } finally {
      setGenerating(false);
    }
  };

  if (!activeDoc) {
    const lkpdMapelList = getMapelForJenjang(jenjang);
    const lkpdKelasList = KELAS_BY_JENJANG[jenjang];
    return (
      <form
        onSubmit={handleGenerate}
        className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-lg divide-y divide-slate-200 overflow-hidden"
      >
        <div className="p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-sm font-bold text-[#0F294A]">Buat LKPD Baru</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih jenjang pendidikan, kelas, mata pelajaran, dan materi kegiatan.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
            <div className="sm:col-span-5">
              <span className="block text-xs font-medium text-slate-700 mb-2">
                Jenjang Pendidikan
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {JENJANG_LIST.map((j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => {
                      setJenjang(j);
                      const nk = getDefaultKelasForJenjang(j);
                      setKelas(nk);
                      setFase(getDefaultFaseForKelas(nk));
                      const nextMapels = getMapelForJenjang(j);
                      if (!nextMapels.includes(mapel)) {
                        setMapel(nextMapels[0] || 'Matematika');
                      }
                    }}
                    className={`py-2 rounded-md text-xs sm:text-sm font-semibold border transition-colors ${
                      jenjang === j
                        ? 'bg-[#0F294A] text-white border-[#0F294A]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {j}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-7">
              <span className="block text-xs font-medium text-slate-700 mb-2">
                Pilih Kelas {jenjang} <span className="text-slate-400 font-normal">(Fase {fase})</span>
              </span>
              <div
                className={`grid gap-1.5 ${
                  lkpdKelasList.length === 6 ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-3'
                }`}
              >
                {lkpdKelasList.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setKelas(k);
                      setFase(getDefaultFaseForKelas(k));
                    }}
                    className={`py-2 rounded-md text-xs sm:text-sm font-semibold border font-mono-tabular ${
                      kelas === k
                        ? 'bg-[#0F294A] text-white border-[#0F294A]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Kls {k}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Mata Pelajaran ({jenjang})
              </label>
              <select
                value={mapel}
                onChange={(e) => setMapel(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {lkpdMapelList.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Model Aktivitas
              </label>
              <select
                value={fokusAktivitas}
                onChange={(e) => setFokusAktivitas(e.target.value as typeof fokusAktivitas)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="eksperimen_pengamatan">Eksperimen & Pengamatan</option>
                <option value="literasi_diskusi">Literasi & Diskusi Kelompok</option>
                <option value="latihan_terbimbing">Latihan Terbimbing</option>
                <option value="proyek_sederhana">Proyek Sederhana</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Materi Pokok <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={materiPokok}
              onChange={(e) => setMateriPokok(e.target.value)}
              placeholder="Contoh: Perubahan Wujud Benda atau Mengukur Keliling Bangun Datar"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Judul Kegiatan LKPD (Opsional)
            </label>
            <input
              type="text"
              value={judulKegiatan}
              onChange={(e) => setJudulKegiatan(e.target.value)}
              placeholder="Otomatis dibuatkan dari materi jika dikosongkan"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="w-full px-5 sm:px-6 py-3.5 flex items-center justify-between text-left hover:bg-slate-50"
          >
            <div>
              <span className="text-sm font-semibold text-[#0F294A]">
                Opsi Tambahan (Opsional)
              </span>
              <p className="text-xs text-slate-500 mt-0.5">
                {kurikulum} · Semester {semester} · {jumlahEvaluasi} soal evaluasi
              </p>
            </div>
            {showAdvanced ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {showAdvanced && (
            <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-slate-200 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kurikulum</label>
                  <select
                    value={kurikulum}
                    onChange={(e) => setKurikulum(e.target.value as KurikulumType)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Kurikulum Merdeka">Kurikulum Merdeka</option>
                    <option value="K13">Kurikulum 2013 (K13)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Semester</label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value as SemesterType)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jumlah Evaluasi
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={10}
                    value={jumlahEvaluasi}
                    onChange={(e) => setJumlahEvaluasi(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tujuan Pembelajaran (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={tujuanPembelajaran}
                  onChange={(e) => setTujuanPembelajaran(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div className="flex flex-wrap gap-6 text-xs text-slate-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sertakanTabel}
                    onChange={(e) => setSertakanTabel(e.target.checked)}
                  />
                  Sertakan tabel pengamatan/isian
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sertakanGambar}
                    onChange={(e) => setSertakanGambar(e.target.checked)}
                  />
                  Sertakan gambar/diagram SVG
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 sm:px-6 py-4 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span className="text-xs text-slate-600">
            {generating
              ? 'Sedang menyusun LKPD lengkap...'
              : `LKPD ${jenjang} · Kelas ${kelas} · ${mapel}`}
          </span>
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-md text-xs sm:text-sm font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 whitespace-nowrap"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? 'Menyusun LKPD...' : 'Buat LKPD Sekarang'}
          </button>
        </div>
      </form>
    );
  }

  const lkpd = activeDoc.content as LKPDContent;

  const updateLKPD = (updater: (prev: LKPDContent) => LKPDContent) => {
    setActiveDoc((prev) => {
      if (!prev) return prev;
      const updated = updater(prev.content as LKPDContent);
      return {
        ...prev,
        title: updated.judul_kegiatan,
        content: updated,
      };
    });
  };

  const updateBlock = (blkId: string, patch: Partial<LKPDActivityBlock>) => {
    updateLKPD((prev) => ({
      ...prev,
      aktivitas: prev.aktivitas.map((b) => (b.id === blkId ? { ...b, ...patch } : b)),
    }));
  };

  const addActivityBlock = (tipe: LKPDActivityBlock['tipe']) => {
    const newBlock: LKPDActivityBlock = {
      id: crypto.randomUUID(),
      tipe,
      judul:
        tipe === 'tabel'
          ? 'Tabel Pengamatan'
          : tipe === 'gambar'
            ? 'Amati Gambar Berikut'
            : 'Aktivitas Siswa',
      konten: 'Tuliskan petunjuk atau penjelasan aktivitas di sini...',
      tabel_headers: tipe === 'tabel' ? ['No', 'Objek Pengamatan', 'Hasil Pengamatan'] : [],
      tabel_rows:
        tipe === 'tabel'
          ? [
              ['1', '', ''],
              ['2', '', ''],
              ['3', '', ''],
            ]
          : [],
      langkah: tipe === 'aktivitas' ? ['Langkah 1...', 'Langkah 2...'] : [],
      ruang_jawaban_baris: tipe === 'aktivitas' ? 2 : 0,
    };
    updateLKPD((prev) => ({ ...prev, aktivitas: [...prev.aktivitas, newBlock] }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await api.saveDocument({
        id: activeDoc.id,
        type: 'lkpd',
        title: lkpd.judul_kegiatan,
        metadata: activeDoc.metadata,
        content: lkpd,
      });
      setActiveDoc(saved);
      onDocumentSaved(saved);
      onNotify('success', 'LKPD berhasil disimpan.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan LKPD.');
    } finally {
      setSaving(false);
    }
  };

  const handleBlockImageUpload = (blkId: string, file: File | null) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onNotify('error', 'Ukuran gambar maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateBlock(blkId, { ilustrasi_image: String(reader.result || ''), ilustrasi_svg: '' });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveDoc(null)}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            + LKPD Baru
          </button>

          <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
            {[
              { id: 'split', label: 'Berdampingan' },
              { id: 'editor', label: 'Edit LKPD' },
              { id: 'preview', label: 'Preview A4' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id as typeof viewMode)}
                className={`px-3 py-1.5 text-xs font-semibold rounded whitespace-nowrap ${
                  viewMode === m.id ? 'bg-white text-[#0F294A] shadow-sm' : 'text-slate-600'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Simpan
          </button>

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
                    exportLKPDPdf(activeDoc, school);
                    api.logActivity('Ekspor PDF LKPD', lkpd.judul_kegiatan, 'pdf');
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
                    await exportLKPDDocx(activeDoc, school);
                    api.logActivity('Ekspor DOCX LKPD', lkpd.judul_kegiatan, 'docx');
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
      </div>

      <div
        className={`grid gap-6 ${
          viewMode === 'split' ? 'grid-cols-1 xl:grid-cols-12 items-start' : 'grid-cols-1'
        }`}
      >
        {viewMode !== 'preview' && (
          <div className={`${viewMode === 'split' ? 'xl:col-span-6' : 'max-w-4xl mx-auto w-full'} space-y-4 no-print`}>
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#0F294A]">Identitas & Materi LKPD</h3>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Judul Kegiatan</label>
                <input
                  type="text"
                  value={lkpd.judul_kegiatan}
                  onChange={(e) =>
                    updateLKPD((prev) => ({ ...prev, judul_kegiatan: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tujuan Pembelajaran
                </label>
                <textarea
                  rows={2}
                  value={lkpd.tujuan_pembelajaran}
                  onChange={(e) =>
                    updateLKPD((prev) => ({ ...prev, tujuan_pembelajaran: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Alat & Bahan (per baris)
                  </label>
                  <textarea
                    rows={3}
                    value={lkpd.alat_bahan.join('\n')}
                    onChange={(e) =>
                      updateLKPD((prev) => ({
                        ...prev,
                        alat_bahan: e.target.value.split('\n').filter(Boolean),
                      }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Petunjuk Kegiatan (per baris)
                  </label>
                  <textarea
                    rows={3}
                    value={lkpd.petunjuk_kegiatan.join('\n')}
                    onChange={(e) =>
                      updateLKPD((prev) => ({
                        ...prev,
                        petunjuk_kegiatan: e.target.value.split('\n').filter(Boolean),
                      }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Materi Singkat</label>
                <textarea
                  rows={2}
                  value={lkpd.materi_singkat}
                  onChange={(e) =>
                    updateLKPD((prev) => ({ ...prev, materi_singkat: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F294A]">Aktivitas Siswa</h3>
                <div className="flex flex-wrap gap-1.5">
                  {(['teks', 'tabel', 'aktivitas', 'gambar'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => addActivityBlock(t)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-slate-300 rounded hover:bg-slate-50 capitalize"
                    >
                      <Plus className="w-3 h-3" />
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {lkpd.aktivitas.map((blk, idx) => (
                <div key={blk.id} className="p-4 sm:px-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0F294A]">
                      {idx + 1}. {blk.tipe.toUpperCase()}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateLKPD((prev) => ({
                          ...prev,
                          aktivitas: prev.aktivitas.filter((b) => b.id !== blk.id),
                        }))
                      }
                      className="text-red-600 hover:text-red-700 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={blk.judul}
                    onChange={(e) => updateBlock(blk.id, { judul: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-sm font-medium border border-slate-300 rounded"
                  />
                  <textarea
                    rows={2}
                    value={blk.konten}
                    onChange={(e) => updateBlock(blk.id, { konten: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                  />
                  {blk.tipe === 'tabel' && blk.tabel_headers && (
                    <input
                      type="text"
                      value={blk.tabel_headers.join(', ')}
                      onChange={(e) =>
                        updateBlock(blk.id, {
                          tabel_headers: e.target.value.split(',').map((s) => s.trim()),
                        })
                      }
                      placeholder="Kolom tabel dipisahkan koma"
                      className="w-full px-2.5 py-1 text-xs border border-slate-300 rounded"
                    />
                  )}
                  {(blk.ilustrasi_image || sanitizeSvg(blk.ilustrasi_svg)) && (
                    <div className="pt-2 flex items-center justify-between gap-3">
                      {blk.ilustrasi_image ? (
                        <img
                          src={blk.ilustrasi_image}
                          alt={blk.judul}
                          referrerPolicy="no-referrer"
                          className="max-w-[220px] max-h-32 object-contain bg-white border border-slate-200 rounded p-1"
                        />
                      ) : (
                        <div
                          className="w-full max-w-[240px] shrink-0 bg-white rounded p-1.5 border border-slate-200 [&>svg]:w-full [&>svg]:h-auto [&>svg]:block"
                          dangerouslySetInnerHTML={{ __html: sanitizeSvg(blk.ilustrasi_svg) }}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => updateBlock(blk.id, { ilustrasi_svg: '', ilustrasi_image: '' })}
                        className="text-xs text-red-600 hover:underline whitespace-nowrap shrink-0"
                      >
                        Hapus Gambar
                      </button>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-300 text-xs cursor-pointer hover:bg-slate-50">
                      <ImagePlus className="w-3.5 h-3.5" />
                      Unggah Gambar
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) =>
                          handleBlockImageUpload(blk.id, e.target.files?.[0] ?? null)
                        }
                      />
                    </label>
                    <div className="flex items-center gap-2 text-xs">
                      <span>Ruang Isian:</span>
                      <input
                        type="number"
                        min={0}
                        max={8}
                        value={blk.ruang_jawaban_baris || 0}
                        onChange={(e) =>
                          updateBlock(blk.id, { ruang_jawaban_baris: Number(e.target.value) })
                        }
                        className="w-14 px-2 py-1 border border-slate-300 rounded text-center font-mono-tabular"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#0F294A]">Evaluasi & Refleksi</h3>
              {lkpd.pertanyaan_evaluasi.map((ev, idx) => (
                <div key={ev.id} className="flex items-center gap-2">
                  <span className="text-xs font-mono-tabular">{idx + 1}.</span>
                  <input
                    type="text"
                    value={ev.pertanyaan}
                    onChange={(e) =>
                      updateLKPD((prev) => ({
                        ...prev,
                        pertanyaan_evaluasi: prev.pertanyaan_evaluasi.map((item) =>
                          item.id === ev.id ? { ...item, pertanyaan: e.target.value } : item
                        ),
                      }))
                    }
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                  />
                </div>
              ))}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1 mt-1">
                  Refleksi Siswa (per baris)
                </label>
                <textarea
                  rows={2}
                  value={lkpd.refleksi_siswa.join('\n')}
                  onChange={(e) =>
                    updateLKPD((prev) => ({
                      ...prev,
                      refleksi_siswa: e.target.value.split('\n').filter(Boolean),
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              </div>
            </div>
          </div>
        )}

        {viewMode !== 'editor' && (
          <div
            className={`${
              viewMode === 'split' ? 'xl:col-span-6' : ''
            } print-only-container overflow-x-auto pb-6`}
          >
            <div
              className="a4-sheet mx-auto"
              style={{
                paddingTop: `${lkpd.margin_mm.top}mm`,
                paddingRight: `${lkpd.margin_mm.right}mm`,
                paddingBottom: `${lkpd.margin_mm.bottom}mm`,
                paddingLeft: `${lkpd.margin_mm.left}mm`,
                fontSize: `${lkpd.ukuran_font_pt || 11}pt`,
              }}
            >
              <KopSuratPreview school={school} showKop={lkpd.tampilkan_kop} />

              <div className="text-center mb-4">
                <h1 className="font-bold text-sm uppercase tracking-wide text-[#0F294A]">
                  LEMBAR KERJA PESERTA DIDIK (LKPD)
                </h1>
                <p className="font-semibold text-xs text-[#0284C7] mt-0.5">{lkpd.judul_kegiatan}</p>
                <p className="text-[10pt] text-slate-600 mt-1">
                  {activeDoc.metadata.jenjang || getJenjangForKelas(activeDoc.metadata.kelas)} ·{' '}
                  {activeDoc.metadata.mapel} · Kelas {activeDoc.metadata.kelas} (Fase{' '}
                  {activeDoc.metadata.fase}) · {activeDoc.metadata.kurikulum} · Semester{' '}
                  {activeDoc.metadata.semester}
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
                        Kelas : {activeDoc.metadata.kelas} · Tanggal : ..................
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}

              <div className="space-y-3 text-[10.5pt] leading-relaxed">
                <div>
                  <h2 className="font-bold text-[#0F294A] text-[10.5pt]">A. Tujuan Pembelajaran</h2>
                  <p className="mt-0.5">{lkpd.tujuan_pembelajaran}</p>
                </div>

                {lkpd.alat_bahan.length > 0 && (
                  <div>
                    <h2 className="font-bold text-[#0F294A] text-[10.5pt]">B. Alat dan Bahan</h2>
                    <ul className="list-disc pl-5 mt-0.5">
                      {lkpd.alat_bahan.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {lkpd.petunjuk_kegiatan.length > 0 && (
                  <div>
                    <h2 className="font-bold text-[#0F294A] text-[10.5pt]">C. Petunjuk Kegiatan</h2>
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
                          {blk.tipe === 'tabel' && blk.tabel_headers && blk.tabel_headers.length > 0 && (
                            <table className="w-full border-collapse border border-slate-400 text-[9.5pt] mt-1">
                              <thead>
                                <tr className="bg-slate-100">
                                  {blk.tabel_headers.map((h, hIdx) => (
                                    <th key={hIdx} className="border border-slate-400 px-2 py-1.5 text-left">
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
                                <div key={lIdx} className="border-b border-dotted border-slate-400 h-4" />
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
                              <div key={lIdx} className="border-b border-dotted border-slate-400 h-4" />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {lkpd.refleksi_siswa.length > 0 && (
                  <div className="pt-2 question-block-avoid-break">
                    <h2 className="font-bold text-[#0F294A] text-[10.5pt] mb-1">G. Refleksi Siswa</h2>
                    <ul className="list-disc pl-5">
                      {lkpd.refleksi_siswa.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

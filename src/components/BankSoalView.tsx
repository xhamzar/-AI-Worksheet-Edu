import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Edit3,
  FilePlus2,
  Search,
  Share2,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_KELAS_LIST,
  JENJANG_LIST,
  type JenjangPendidikan,
  KELAS_BY_JENJANG,
  type KelasLevel,
  QUESTION_TYPE_LABELS,
  type QuestionBankItem,
  type QuestionItem,
  type SavedDocument,
  type SchoolConfig,
  type UserProfile,
  type WorksheetContent,
  getDefaultBobotPoin,
  getDefaultFaseForKelas,
  getJenjangForKelas,
  getMapelForJenjang,
} from '../types';
import { api } from '../utils/api';
import { sanitizeSvg } from '../utils/svgHelper';
import { ShareQuestionModal } from './ShareQuestionModal';

interface BankSoalViewProps {
  school: SchoolConfig;
  currentUser: UserProfile | null;
  onRequireAuth: () => void;
  onCreateDocumentFromQuestions: (doc: SavedDocument) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function BankSoalView({
  school,
  currentUser,
  onRequireAuth,
  onCreateDocumentFromQuestions,
  onNotify,
}: BankSoalViewProps) {
  const [items, setItems] = useState<QuestionBankItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingItem, setEditingItem] = useState<QuestionBankItem | null>(null);
  const [sharingItem, setSharingItem] = useState<QuestionBankItem | null>(null);

  const [filters, setFilters] = useState({
    jenjang: 'all' as 'all' | JenjangPendidikan,
    kelas: 'all',
    mapel: 'all',
    semester: 'all',
    jenis_soal: 'all',
    tingkat_kesulitan: 'all',
    materi: '',
    search: '',
  });
  const [filterOpen, setFilterOpen] = useState(false);
  const filterPopoverRef = useRef<HTMLDivElement>(null);

  const availableKelas =
    filters.jenjang === 'all' ? ALL_KELAS_LIST : KELAS_BY_JENJANG[filters.jenjang];
  const availableMapel = getMapelForJenjang(filters.jenjang);

  const activeFilterCount =
    (filters.jenjang !== 'all' ? 1 : 0) +
    (filters.kelas !== 'all' ? 1 : 0) +
    (filters.mapel !== 'all' ? 1 : 0) +
    (filters.semester !== 'all' ? 1 : 0) +
    (filters.jenis_soal !== 'all' ? 1 : 0) +
    (filters.tingkat_kesulitan !== 'all' ? 1 : 0) +
    (filters.materi.trim() ? 1 : 0);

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

  const loadQuestions = async () => {
    setLoading(true);
    try {
      const res = await api.listQuestions(filters);
      setItems(res);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat Bank Soal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuestions();
  }, [
    currentUser?.id,
    filters.jenjang,
    filters.kelas,
    filters.mapel,
    filters.semester,
    filters.jenis_soal,
    filters.tingkat_kesulitan,
  ]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadQuestions();
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteQuestionFromBank(id);
      setItems((prev) => prev.filter((it) => it.id !== id));
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      onNotify('success', 'Butir soal dihapus dari Bank Soal.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus soal.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      const updated = await api.updateQuestionInBank(editingItem.id, editingItem);
      setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
      setEditingItem(null);
      onNotify('success', 'Butir soal berhasil diperbarui.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui soal.');
    }
  };

  const handleReuseSelected = async () => {
    const selected = items.filter((it) => selectedIds.includes(it.id));
    if (selected.length === 0) return;

    const first = selected[0];
    const resolvedJenjang = first.jenjang || getJenjangForKelas(first.kelas);
    const questions: QuestionItem[] = selected.map((it, idx) => ({
      id: crypto.randomUUID(),
      order: idx + 1,
      jenis_soal: it.jenis_soal,
      tingkat_kesulitan: it.tingkat_kesulitan,
      level_kognitif: it.level_kognitif,
      bobot_poin: it.bobot_poin ?? getDefaultBobotPoin(it.tingkat_kesulitan),
      stimulus: it.stimulus || '',
      pertanyaan: it.pertanyaan,
      opsi: it.opsi,
      pasangan: it.pasangan,
      kunci_jawaban: it.kunci_jawaban,
      pembahasan: it.pembahasan,
      indikator_soal: it.indikator_soal,
      ilustrasi_svg: it.ilustrasi_svg,
      ilustrasi_image: it.ilustrasi_image,
      ilustrasi_caption: it.ilustrasi_caption,
      ruang_jawaban_baris: it.ruang_jawaban_baris,
    }));

    const content: WorksheetContent = {
      instruksi:
        'Berdoalah sebelum mengerjakan. Bacalah setiap soal dengan cermat sebelum menuliskan jawaban.',
      tampilkan_identitas_siswa: true,
      tampilkan_kop: school.kop_style !== 'polos',
      tampilkan_kunci_di_preview: true,
      tampilkan_pembahasan_di_preview: true,
      tampilkan_bobot_poin: false,
      jarak_antar_soal_px: 14,
      ukuran_font_pt: 11,
      margin_mm: { ...(school.margin_default || { top: 15, right: 15, bottom: 15, left: 15 }) },
      questions,
    };

    try {
      const savedDoc = await api.saveDocument({
        id: crypto.randomUUID(),
        type: 'worksheet',
        title: `Kompilasi Soal ${first.mapel} (${resolvedJenjang} Kelas ${first.kelas})`,
        metadata: {
          jenjang: resolvedJenjang,
          kelas: first.kelas,
          fase: getDefaultFaseForKelas(first.kelas),
          kurikulum: first.kurikulum,
          semester: first.semester,
          mapel: first.mapel,
          assessment_type: 'Latihan Harian',
          materi_pokok: first.materi,
          tujuan_pembelajaran: '',
          capaian_pembelajaran: '',
        },
        content,
      });
      onNotify('success', `${questions.length} soal dari Bank Soal dirakit menjadi dokumen baru.`);
      onCreateDocumentFromQuestions(savedDoc);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat dokumen dari Bank Soal.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <p className="text-xs font-medium text-slate-500">
          Menampilkan{' '}
          <span className="font-mono-tabular font-semibold text-[#0F294A]">{items.length}</span>{' '}
          butir soal tersimpan
        </p>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              placeholder="Cari pertanyaan, materi, kunci..."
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
              <div className="absolute right-0 mt-1.5 w-80 bg-white border border-slate-200 rounded-lg shadow-lg p-3.5 z-30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0F294A]">Filter Bank Soal</span>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setFilters((p) => ({
                          ...p,
                          jenjang: 'all',
                          kelas: 'all',
                          mapel: 'all',
                          semester: 'all',
                          jenis_soal: 'all',
                          tingkat_kesulitan: 'all',
                          materi: '',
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
                    <label className="block text-[11px] text-slate-500 mb-1">Semester</label>
                    <select
                      value={filters.semester}
                      onChange={(e) => setFilters((p) => ({ ...p, semester: e.target.value }))}
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="all">Semua</option>
                      <option value="Ganjil">Ganjil</option>
                      <option value="Genap">Genap</option>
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

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Bentuk Soal</label>
                    <select
                      value={filters.jenis_soal}
                      onChange={(e) => setFilters((p) => ({ ...p, jenis_soal: e.target.value }))}
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="all">Semua</option>
                      {Object.entries(QUESTION_TYPE_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Kesulitan</label>
                    <select
                      value={filters.tingkat_kesulitan}
                      onChange={(e) =>
                        setFilters((p) => ({ ...p, tingkat_kesulitan: e.target.value }))
                      }
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="all">Semua</option>
                      <option value="Mudah">Mudah</option>
                      <option value="Sedang">Sedang</option>
                      <option value="Sulit">Sulit</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Materi Pokok</label>
                  <input
                    type="text"
                    value={filters.materi}
                    onChange={(e) => setFilters((p) => ({ ...p, materi: e.target.value }))}
                    placeholder="Contoh: Pecahan"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap shrink-0"
          >
            Cari
          </button>
        </form>
      </div>

      {selectedIds.length > 0 && (
        <div className="bg-sky-50 border border-sky-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#0F294A] font-mono-tabular">
            {selectedIds.length} butir soal dipilih
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleReuseSelected}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966]"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Rakit Dokumen Baru
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-16 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
          <Archive className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-700">Belum ada soal di Bank Soal</p>
          <p className="text-xs text-slate-500 mt-1">
            Buat soal melalui Generator Soal AI lalu klik &ldquo;Simpan ke Bank Soal&rdquo; pada
            editor dokumen.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {items.map((item) => {
            const checked = selectedIds.includes(item.id);
            const cleanSvg = sanitizeSvg(item.ilustrasi_svg);
            return (
              <div
                key={item.id}
                className={`p-4 transition-colors ${
                  checked ? 'bg-sky-50/40' : 'hover:bg-slate-50/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelect(item.id)}
                    className="mt-1 rounded border-slate-300"
                    aria-label="Pilih soal"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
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
                    </div>

                    {item.stimulus?.trim() && (
                      <p className="pl-3 border-l-2 border-slate-200 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                        {item.stimulus}
                      </p>
                    )}

                    <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-line">
                      {item.pertanyaan}
                    </p>

                    {cleanSvg && (
                      <div
                        className="w-full max-w-[200px] py-1 [&>svg]:w-full [&>svg]:h-auto [&>svg]:block"
                        dangerouslySetInnerHTML={{ __html: cleanSvg }}
                      />
                    )}

                    <p className="text-xs text-slate-600">
                      <strong className="text-[#0F294A]">Kunci:</strong> {item.kunci_jawaban || '-'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (!currentUser) {
                          onNotify(
                            'info',
                            'Silakan masuk menggunakan akun guru untuk membagikan soal ke Forum Komunitas.'
                          );
                          onRequireAuth();
                          return;
                        }
                        setSharingItem(item);
                      }}
                      className="p-1.5 rounded text-slate-500 hover:bg-sky-50 hover:text-[#0284C7]"
                      title="Bagikan ke Forum Komunitas"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingItem({ ...item })}
                      className="p-1.5 rounded text-slate-500 hover:bg-slate-100 hover:text-[#0F294A]"
                      title="Edit soal"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 rounded text-red-600 hover:bg-red-50"
                      title="Hapus soal"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white border border-slate-200 rounded-lg max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h3 className="text-base font-semibold text-[#0F294A]">Edit Butir Bank Soal</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jenjang &amp; Kelas
                </label>
                <select
                  value={editingItem.kelas}
                  onChange={(e) => {
                    const nextKelas = Number(e.target.value) as KelasLevel;
                    const nextJenjang = getJenjangForKelas(nextKelas);
                    setEditingItem({
                      ...editingItem,
                      kelas: nextKelas,
                      jenjang: nextJenjang,
                      fase: getDefaultFaseForKelas(nextKelas),
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {ALL_KELAS_LIST.map((k) => (
                    <option key={k} value={k}>
                      {getJenjangForKelas(k)} · Kelas {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mata Pelajaran
                </label>
                <select
                  value={editingItem.mapel}
                  onChange={(e) => setEditingItem({ ...editingItem, mapel: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {Array.from(
                    new Set([
                      editingItem.mapel,
                      ...getMapelForJenjang(
                        editingItem.jenjang || getJenjangForKelas(editingItem.kelas)
                      ),
                    ])
                  ).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Materi</label>
              <input
                type="text"
                value={editingItem.materi}
                onChange={(e) => setEditingItem({ ...editingItem, materi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Wacana / Stimulus Bacaan (Opsional)
              </label>
              <textarea
                rows={2}
                value={editingItem.stimulus || ''}
                onChange={(e) => setEditingItem({ ...editingItem, stimulus: e.target.value })}
                placeholder="Opsional: teks bacaan atau pengantar sebelum kalimat pertanyaan..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-slate-50/50 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pertanyaan</label>
              <textarea
                rows={3}
                value={editingItem.pertanyaan}
                onChange={(e) => setEditingItem({ ...editingItem, pertanyaan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            {editingItem.opsi.length > 0 && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Pilihan Jawaban</label>
                {editingItem.opsi.map((opt, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const next = [...editingItem.opsi];
                      next[idx] = e.target.value;
                      setEditingItem({ ...editingItem, opsi: next });
                    }}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                  />
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tingkat Kesulitan
                </label>
                <select
                  value={editingItem.tingkat_kesulitan}
                  onChange={(e) => {
                    const nextDiff = e.target.value as QuestionBankItem['tingkat_kesulitan'];
                    const prevDefault = getDefaultBobotPoin(editingItem.tingkat_kesulitan);
                    const nextPoin =
                      editingItem.bobot_poin == null || editingItem.bobot_poin === prevDefault
                        ? getDefaultBobotPoin(nextDiff)
                        : editingItem.bobot_poin;
                    setEditingItem({
                      ...editingItem,
                      tingkat_kesulitan: nextDiff,
                      bobot_poin: nextPoin,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="Mudah">Mudah</option>
                  <option value="Sedang">Sedang</option>
                  <option value="Sulit">Sulit</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bobot Poin</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={
                    editingItem.bobot_poin ?? getDefaultBobotPoin(editingItem.tingkat_kesulitan)
                  }
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      bobot_poin: Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kunci Jawaban</label>
                <input
                  type="text"
                  value={editingItem.kunci_jawaban}
                  onChange={(e) => setEditingItem({ ...editingItem, kunci_jawaban: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pembahasan</label>
              <textarea
                rows={2}
                value={editingItem.pembahasan}
                onChange={(e) => setEditingItem({ ...editingItem, pembahasan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 text-xs font-medium border border-slate-300 rounded-md"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#0F294A] text-white rounded-md hover:bg-[#173966]"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}
      <ShareQuestionModal
        open={Boolean(sharingItem)}
        onClose={() => setSharingItem(null)}
        sourceQuestionId={sharingItem?.id}
        question={
          sharingItem
            ? {
                id: sharingItem.id,
                order: 1,
                jenis_soal: sharingItem.jenis_soal,
                tingkat_kesulitan: sharingItem.tingkat_kesulitan,
                level_kognitif: sharingItem.level_kognitif,
                bobot_poin:
                  sharingItem.bobot_poin ?? getDefaultBobotPoin(sharingItem.tingkat_kesulitan),
                stimulus: sharingItem.stimulus || '',
                pertanyaan: sharingItem.pertanyaan,
                opsi: sharingItem.opsi,
                pasangan: sharingItem.pasangan,
                kunci_jawaban: sharingItem.kunci_jawaban,
                pembahasan: sharingItem.pembahasan,
                indikator_soal: sharingItem.indikator_soal,
                ilustrasi_svg: sharingItem.ilustrasi_svg || '',
                ilustrasi_image: sharingItem.ilustrasi_image || '',
                ilustrasi_caption: sharingItem.ilustrasi_caption || '',
                ruang_jawaban_baris: sharingItem.ruang_jawaban_baris,
              }
            : null
        }
        metadata={
          sharingItem
            ? {
                jenjang: sharingItem.jenjang || getJenjangForKelas(sharingItem.kelas),
                kelas: sharingItem.kelas,
                fase: sharingItem.fase,
                kurikulum: sharingItem.kurikulum,
                semester: sharingItem.semester,
                mapel: sharingItem.mapel,
                materi: sharingItem.materi,
              }
            : null
        }
        onNotify={onNotify}
      />
    </div>
  );
}

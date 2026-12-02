import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileDown,
  FileSpreadsheet,
  ImagePlus,
  Link2,
  Loader2,
  MoreHorizontal,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  DEFAULT_DIFFICULTY_POINTS,
  type DifficultyPointMap,
  type MarginConfig,
  QUESTION_TYPE_LABELS,
  type QuestionItem,
  type QuestionType,
  type SavedDocument,
  type SchoolConfig,
  type UserProfile,
  type WorksheetContent,
  getDefaultBobotPoin,
  getJenjangForKelas,
} from '../types';
import { api } from '../utils/api';
import { exportWorksheetDocx } from '../utils/exportDocx';
import { exportWorksheetPdf } from '../utils/exportPdf';
import {
  normalizeQuestionToEducationalStandard,
  normalizeWorksheetQuestions,
  shouldUseTwoColumnOptions,
} from '../utils/questionFormatter';
import { sanitizeSvg } from '../utils/svgHelper';
import { KopSuratPreview } from './KopSuratPreview';
import { ShareDocumentModal } from './ShareDocumentModal';
import { ShareQuestionModal } from './ShareQuestionModal';

interface DocumentEditorViewProps {
  document: SavedDocument;
  school: SchoolConfig;
  currentUser: UserProfile | null;
  onRequireAuth: () => void;
  onDocumentUpdated: (doc: SavedDocument) => void;
  onCreateKisiKisi: (doc: SavedDocument) => void;
  onPreviewShare?: (shareToken: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function DocumentEditorView({
  document: initialDoc,
  school,
  currentUser,
  onRequireAuth,
  onDocumentUpdated,
  onCreateKisiKisi,
  onPreviewShare,
  onNotify,
}: DocumentEditorViewProps) {
  const [doc, setDoc] = useState<SavedDocument>(initialDoc);
  const [activeTab, setActiveTab] = useState<'list' | 'preview'>('list');
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareDocModalOpen, setShareDocModalOpen] = useState(false);
  const [showLayoutPanel, setShowLayoutPanel] = useState(false);
  const [openMenu, setOpenMenu] = useState<'download' | 'more' | 'points' | null>(null);
  const [bulkPointMap, setBulkPointMap] = useState<DifficultyPointMap>({
    ...DEFAULT_DIFFICULTY_POINTS,
  });

  const [saving, setSaving] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [generatingImageId, setGeneratingImageId] = useState<string | null>(null);
  const [regenPromptMap, setRegenPromptMap] = useState<Record<string, string>>({});
  const [imagePromptMap, setImagePromptMap] = useState<Record<string, string>>({});
  const [newQuestionType, setNewQuestionType] = useState<QuestionType>('pilihan_ganda');
  const [dirty, setDirty] = useState(false);

  const toolbarRef = useRef<HTMLDivElement>(null);
  const pointsPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDoc(initialDoc);
    setDirty(false);
    setActiveTab('list');
    setEditingQuestionId(null);
  }, [initialDoc.id]);

  useEffect(() => {
    if (!openMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inToolbar = toolbarRef.current?.contains(target);
      const inPoints = pointsPopoverRef.current?.contains(target);
      if (!inToolbar && !inPoints) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [openMenu]);

  useEffect(() => {
    if (!editingQuestionId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !regeneratingId && !generatingImageId) {
        setEditingQuestionId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingQuestionId, regeneratingId, generatingImageId]);

  const content = doc.content as WorksheetContent;

  const editingIndex = editingQuestionId
    ? content.questions.findIndex((q) => q.id === editingQuestionId)
    : -1;
  const editingQuestion: QuestionItem | null =
    editingIndex >= 0 ? content.questions[editingIndex] : null;

  const updateContent = (updater: (prev: WorksheetContent) => WorksheetContent) => {
    setDoc((prev) => ({
      ...prev,
      content: updater(prev.content as WorksheetContent),
    }));
    setDirty(true);
  };

  const updateQuestion = (qId: string, patch: Partial<QuestionItem>) => {
    updateContent((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => (q.id === qId ? { ...q, ...patch } : q)),
    }));
  };

  const moveQuestion = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= content.questions.length) return;
    const movedId = content.questions[index].id;
    updateContent((prev) => {
      const next = [...prev.questions];
      [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
      return {
        ...prev,
        questions: next.map((q, idx) => ({ ...q, order: idx + 1 })),
      };
    });
    setEditingQuestionId(movedId);
  };

  const deleteQuestion = (qId: string) => {
    const currentIdx = content.questions.findIndex((q) => q.id === qId);
    const remaining = content.questions.filter((q) => q.id !== qId);
    const nextFocus = remaining[currentIdx] || remaining[currentIdx - 1] || null;

    updateContent((prev) => ({
      ...prev,
      questions: prev.questions
        .filter((q) => q.id !== qId)
        .map((q, idx) => ({ ...q, order: idx + 1 })),
    }));
    setEditingQuestionId(nextFocus ? nextFocus.id : null);
  };

  const handleAddManualQuestion = () => {
    const newQ: QuestionItem = {
      id: crypto.randomUUID(),
      order: content.questions.length + 1,
      jenis_soal: newQuestionType,
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      bobot_poin: getDefaultBobotPoin('Sedang'),
      stimulus: '',
      pertanyaan: 'Tuliskan pertanyaan baru di sini...',
      opsi:
        newQuestionType === 'pilihan_ganda'
          ? ['Pilihan A', 'Pilihan B', 'Pilihan C', 'Pilihan D']
          : newQuestionType === 'pilihan_ganda_kompleks'
            ? ['Pernyataan 1', 'Pernyataan 2', 'Pernyataan 3', 'Pernyataan 4']
            : newQuestionType === 'benar_salah'
              ? ['Benar', 'Salah']
              : [],
      pasangan:
        newQuestionType === 'menjodohkan'
          ? [
              { kiri: 'Pernyataan 1', kanan: 'Pasangan A' },
              { kiri: 'Pernyataan 2', kanan: 'Pasangan B' },
              { kiri: 'Pernyataan 3', kanan: 'Pasangan C' },
            ]
          : [],
      kunci_jawaban:
        newQuestionType === 'pilihan_ganda'
          ? 'A. Pilihan A'
          : newQuestionType === 'benar_salah'
            ? 'Benar'
            : 'Isi kunci jawaban',
      pembahasan: 'Tuliskan pembahasan singkat...',
      indikator_soal: `Disajikan soal, peserta didik dapat memahami materi ${doc.metadata.materi_pokok}.`,
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: newQuestionType === 'uraian' ? 4 : newQuestionType === 'isian_singkat' ? 1 : 0,
    };

    updateContent((prev) => ({
      ...prev,
      questions: [...prev.questions, newQ],
    }));
    setActiveTab('list');
    setEditingQuestionId(newQ.id);
    onNotify('info', `Soal (${QUESTION_TYPE_LABELS[newQuestionType]}) ditambahkan.`);
  };

  const handleTidyAllQuestions = () => {
    const { questions: tidied, changedCount } = normalizeWorksheetQuestions(content.questions);
    if (changedCount === 0) {
      onNotify('info', 'Semua soal sudah rapi sesuai standar penulisan pendidikan.');
      return;
    }
    updateContent((prev) => ({
      ...prev,
      questions: tidied,
    }));
    onNotify('success', `${changedCount} butir soal dirapikan sesuai standar pendidikan.`);
  };

  const handleTidySingleQuestion = (q: QuestionItem) => {
    const tidied = normalizeQuestionToEducationalStandard(q);
    updateQuestion(q.id, tidied);
    onNotify('success', `Soal nomor ${q.order} dirapikan sesuai standar pendidikan.`);
  };

  const handleRegenerateQuestion = async (q: QuestionItem) => {
    setRegeneratingId(q.id);
    try {
      const otherSummary = content.questions
        .filter((item) => item.id !== q.id)
        .map((item, idx) => `${idx + 1}. ${item.pertanyaan.slice(0, 80)}`);

      const { question: newQ } = await api.regenerateQuestion({
        metadata: doc.metadata,
        existingQuestion: q,
        otherQuestionsSummary: otherSummary,
        instruction: regenPromptMap[q.id] || '',
        includeSvg: Boolean(q.ilustrasi_svg),
      });

      updateQuestion(q.id, newQ);
      onNotify('success', `Soal nomor ${q.order} berhasil dibuat ulang.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat ulang soal.');
    } finally {
      setRegeneratingId(null);
    }
  };

  const handleGenerateIllustration = async (q: QuestionItem) => {
    if (!q.pertanyaan.trim()) {
      onNotify('error', 'Tuliskan pertanyaan soal terlebih dahulu.');
      return;
    }
    setGeneratingImageId(q.id);
    try {
      const result = await api.generateIllustration({
        metadata: doc.metadata,
        question: q,
        instruction: imagePromptMap[q.id] || '',
      });
      updateQuestion(q.id, {
        ilustrasi_svg: result.ilustrasi_svg,
        ilustrasi_caption: result.ilustrasi_caption,
        ilustrasi_image: '',
      });
      onNotify('success', 'Gambar ilustrasi AI berhasil dibuat.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat gambar AI.');
    } finally {
      setGeneratingImageId(null);
    }
  };

  const handleImageUpload = (qId: string, file: File | null) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onNotify('error', 'Ukuran gambar maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateQuestion(qId, { ilustrasi_image: String(reader.result || ''), ilustrasi_svg: '' });
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDocument = async (): Promise<SavedDocument | null> => {
    setSaving(true);
    try {
      const saved = await api.saveDocument({
        id: doc.id,
        type: 'worksheet',
        title: doc.title,
        metadata: doc.metadata,
        content,
      });
      setDoc(saved);
      setDirty(false);
      onDocumentUpdated(saved);
      onNotify('success', 'Dokumen berhasil disimpan.');
      return saved;
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan dokumen.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveToBankSoal = async () => {
    setOpenMenu(null);
    setSavingBank(true);
    try {
      const jenjang = doc.metadata.jenjang || getJenjangForKelas(doc.metadata.kelas);
      const items = content.questions.map((q) => ({
        id: q.id,
        document_id: doc.id,
        jenjang,
        kelas: doc.metadata.kelas,
        fase: doc.metadata.fase,
        kurikulum: doc.metadata.kurikulum,
        semester: doc.metadata.semester,
        mapel: doc.metadata.mapel,
        materi: doc.metadata.materi_pokok,
        jenis_soal: q.jenis_soal,
        tingkat_kesulitan: q.tingkat_kesulitan,
        level_kognitif: q.level_kognitif,
        bobot_poin: q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan),
        stimulus: q.stimulus || '',
        pertanyaan: q.pertanyaan,
        opsi: q.opsi,
        pasangan: q.pasangan,
        kunci_jawaban: q.kunci_jawaban,
        pembahasan: q.pembahasan,
        indikator_soal: q.indikator_soal,
        ilustrasi_svg: q.ilustrasi_svg || '',
        ilustrasi_image: q.ilustrasi_image || '',
        ilustrasi_caption: q.ilustrasi_caption || '',
        ruang_jawaban_baris: q.ruang_jawaban_baris,
      }));
      await api.saveQuestionsToBank(items);
      onNotify('success', `${items.length} soal disimpan ke Bank Soal.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan ke Bank Soal.');
    } finally {
      setSavingBank(false);
    }
  };

  const handleApplyBulkPoints = () => {
    updateContent((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => ({
        ...q,
        bobot_poin: getDefaultBobotPoin(q.tingkat_kesulitan, bulkPointMap),
      })),
    }));
    setOpenMenu(null);
    onNotify('success', 'Bobot poin berhasil diterapkan ke seluruh soal.');
  };

  const handleExportPdf = async (mode: 'soal' | 'kunci' | 'lengkap') => {
    setOpenMenu(null);
    try {
      exportWorksheetPdf(doc, school, { mode });
      await api.logActivity('Ekspor PDF Soal', `${doc.title} (${mode})`, 'pdf');
      onNotify('success', 'File PDF A4 sedang diunduh.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat file PDF.');
    }
  };

  const handleExportDocx = async (mode: 'soal' | 'kunci' | 'lengkap') => {
    setOpenMenu(null);
    try {
      await exportWorksheetDocx(doc, school, { mode });
      await api.logActivity('Ekspor DOCX Soal', `${doc.title} (${mode})`, 'docx');
      onNotify('success', 'File Word (.docx) sedang diunduh.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat file DOCX.');
    }
  };

  const updateMargin = (key: keyof MarginConfig, value: number) => {
    updateContent((prev) => ({
      ...prev,
      margin_mm: {
        ...prev.margin_mm,
        [key]: Math.max(8, Math.min(35, value || 15)),
      },
    }));
  };

  const selectByOffset = (offset: number) => {
    const nextIdx = editingIndex + offset;
    if (nextIdx >= 0 && nextIdx < content.questions.length) {
      setEditingQuestionId(content.questions[nextIdx].id);
    }
  };

  const letters = ['A', 'B', 'C', 'D', 'E'];
  const activeSvg = editingQuestion ? sanitizeSvg(editingQuestion.ilustrasi_svg) : '';
  const isActiveRegen = editingQuestion ? regeneratingId === editingQuestion.id : false;
  const isActiveGeneratingImg = editingQuestion ? generatingImageId === editingQuestion.id : false;
  const docJenjang = doc.metadata.jenjang || getJenjangForKelas(doc.metadata.kelas);
  const diffStats = content.questions.reduce(
    (acc, q) => {
      if (q.tingkat_kesulitan === 'Mudah') acc.mudah += 1;
      else if (q.tingkat_kesulitan === 'Sulit') acc.sulit += 1;
      else acc.sedang += 1;
      acc.totalPoints += q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan);
      return acc;
    },
    { mudah: 0, sedang: 0, sulit: 0, totalPoints: 0 }
  );

  return (
    <div className="space-y-4">
      <div
        ref={toolbarRef}
        className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 no-print"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'list'
                  ? 'bg-white text-[#0F294A] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Soal
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'preview'
                  ? 'bg-white text-[#0F294A] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Preview A4
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowLayoutPanel((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              showLayoutPanel
                ? 'bg-sky-50 border-[#0284C7] text-[#0F294A]'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Kertas & Kop
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSaveDocument}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {dirty ? 'Simpan*' : 'Simpan'}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'download' ? null : 'download')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              Unduh
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {openMenu === 'download' && (
              <div className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-md shadow-lg py-1.5 z-30">
                <p className="px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  PDF A4
                </p>
                <button
                  type="button"
                  onClick={() => handleExportPdf('soal')}
                  className="w-full text-left px-3.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  PDF Naskah Soal (Siswa)
                </button>
                <button
                  type="button"
                  onClick={() => handleExportPdf('kunci')}
                  className="w-full text-left px-3.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  PDF Kunci Jawaban Terpisah
                </button>
                <button
                  type="button"
                  onClick={() => handleExportPdf('lengkap')}
                  className="w-full text-left px-3.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  PDF Soal + Kunci & Pembahasan
                </button>

                <div className="my-1.5 border-t border-slate-100" />
                <p className="px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Word (.docx)
                </p>
                <button
                  type="button"
                  onClick={() => handleExportDocx('soal')}
                  className="w-full text-left px-3.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  Word Naskah Soal (.docx)
                </button>
                <button
                  type="button"
                  onClick={() => handleExportDocx('kunci')}
                  className="w-full text-left px-3.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  Word Kunci Terpisah (.docx)
                </button>
                <button
                  type="button"
                  onClick={() => handleExportDocx('lengkap')}
                  className="w-full text-left px-3.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  Word Soal + Kunci (.docx)
                </button>

                <div className="my-1.5 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    window.print();
                  }}
                  className="w-full flex items-center gap-2 text-left px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-500" />
                  Cetak / Print A4
                </button>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'more' ? null : 'more')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap shrink-0 ${
                openMenu === 'more' ||
                (doc.share_mode && doc.share_mode !== 'off') ||
                (doc.library_visibility && doc.library_visibility !== 'private')
                  ? 'border-[#0284C7] bg-sky-50 text-[#0F294A]'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              aria-label="Aksi lainnya"
            >
              <MoreHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">Lainnya</span>
            </button>
            {openMenu === 'more' && (
              <div className="absolute right-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-md shadow-lg py-1.5 z-30">
                <button
                  type="button"
                  onClick={async () => {
                    setOpenMenu(null);
                    if (!currentUser) {
                      onNotify('info', 'Masuk akun guru untuk membagikan tautan dokumen.');
                      onRequireAuth();
                      return;
                    }
                    if (dirty) {
                      const saved = await handleSaveDocument();
                      if (!saved) return;
                    }
                    setShareDocModalOpen(true);
                  }}
                  className="w-full flex items-center justify-between gap-2 text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                >
                  <span className="inline-flex items-center gap-2">
                    <Link2 className="w-3.5 h-3.5 text-[#0284C7]" />
                    Terbitkan / Bagikan
                  </span>
                  {((doc.share_mode && doc.share_mode !== 'off') ||
                    (doc.library_visibility && doc.library_visibility !== 'private')) && (
                    <span className="text-[11px] font-semibold text-[#0284C7]">Aktif</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    handleTidyAllQuestions();
                  }}
                  disabled={content.questions.length === 0}
                  className="w-full flex items-center gap-2 text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Wand2 className="w-3.5 h-3.5 text-[#0284C7]" />
                  Rapikan Soal
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={handleSaveToBankSoal}
                  disabled={savingBank}
                  className="w-full flex items-center gap-2 text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                >
                  <Archive className="w-3.5 h-3.5 text-slate-500" />
                  Simpan ke Bank Soal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setOpenMenu(null);
                    const saved = dirty ? await handleSaveDocument() : doc;
                    if (saved) onCreateKisiKisi(saved);
                  }}
                  className="w-full flex items-center gap-2 text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#0284C7]" />
                  Buat Kisi-Kisi Otomatis
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {showLayoutPanel && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 no-print">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Judul Dokumen</label>
              <input
                type="text"
                value={doc.title}
                onChange={(e) => {
                  setDoc((prev) => ({ ...prev, title: e.target.value }));
                  setDirty(true);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Petunjuk Pengerjaan
              </label>
              <input
                type="text"
                value={content.instruksi}
                onChange={(e) =>
                  updateContent((prev) => ({ ...prev, instruksi: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
            {(
              [
                ['top', 'Margin Atas (mm)'],
                ['bottom', 'Margin Bawah (mm)'],
                ['left', 'Margin Kiri (mm)'],
                ['right', 'Margin Kanan (mm)'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">{label}</label>
                <input
                  type="number"
                  min={8}
                  max={35}
                  value={content.margin_mm[key]}
                  onChange={(e) => updateMargin(key, Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-md"
                />
              </div>
            ))}
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Jarak Soal ({content.jarak_antar_soal_px}px)
              </label>
              <input
                type="range"
                min={6}
                max={32}
                value={content.jarak_antar_soal_px}
                onChange={(e) =>
                  updateContent((prev) => ({
                    ...prev,
                    jarak_antar_soal_px: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#0F294A] mt-2"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Ukuran Huruf
              </label>
              <select
                value={content.ukuran_font_pt}
                onChange={(e) =>
                  updateContent((prev) => ({
                    ...prev,
                    ukuran_font_pt: Number(e.target.value),
                  }))
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              >
                <option value={10}>10 pt</option>
                <option value={11}>11 pt</option>
                <option value={12}>12 pt</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-2 border-t border-slate-200 text-xs text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={content.tampilkan_kop}
                onChange={(e) =>
                  updateContent((prev) => ({ ...prev, tampilkan_kop: e.target.checked }))
                }
              />
              Kop Sekolah
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={content.tampilkan_identitas_siswa}
                onChange={(e) =>
                  updateContent((prev) => ({
                    ...prev,
                    tampilkan_identitas_siswa: e.target.checked,
                  }))
                }
              />
              Kotak Identitas Siswa
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={content.tampilkan_kunci_di_preview}
                onChange={(e) =>
                  updateContent((prev) => ({
                    ...prev,
                    tampilkan_kunci_di_preview: e.target.checked,
                  }))
                }
              />
              Tampilkan Kunci di Preview
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={content.tampilkan_pembahasan_di_preview}
                onChange={(e) =>
                  updateContent((prev) => ({
                    ...prev,
                    tampilkan_pembahasan_di_preview: e.target.checked,
                  }))
                }
              />
              Tampilkan Pembahasan di Preview
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(content.tampilkan_bobot_poin)}
                onChange={(e) =>
                  updateContent((prev) => ({
                    ...prev,
                    tampilkan_bobot_poin: e.target.checked,
                  }))
                }
              />
              Tampilkan Bobot Poin pada Lembar
            </label>
          </div>
        </div>
      )}

      {activeTab === 'list' && (
        <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded-lg overflow-hidden no-print">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F294A]">Daftar Soal</h2>
              <p className="text-xs text-slate-500 mt-0.5 font-mono-tabular">
                {content.questions.length} soal · {diffStats.mudah} Mudah · {diffStats.sedang}{' '}
                Sedang · {diffStats.sulit} Sulit · Total {diffStats.totalPoints} poin
              </p>
            </div>
            <div className="relative" ref={pointsPopoverRef}>
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'points' ? null : 'points')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Atur Bobot Poin
              </button>
              {openMenu === 'points' && (
                <div className="absolute right-0 mt-1.5 w-64 bg-white border border-slate-200 rounded-md shadow-lg p-3.5 z-30 space-y-2.5">
                  <p className="text-xs font-semibold text-[#0F294A]">
                    Terapkan Bobot Poin per Kesulitan
                  </p>
                  {(['Mudah', 'Sedang', 'Sulit'] as const).map((level) => (
                    <div key={level} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-700">{level}</span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={bulkPointMap[level]}
                          onChange={(e) =>
                            setBulkPointMap((prev) => ({
                              ...prev,
                              [level]: Math.max(1, Number(e.target.value) || 1),
                            }))
                          }
                          className="w-16 px-2 py-1 text-center font-mono-tabular border border-slate-300 rounded"
                        />
                        <span className="text-slate-400">poin</span>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={handleApplyBulkPoints}
                    className="w-full py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966]"
                  >
                    Terapkan ke Semua Soal
                  </button>
                </div>
              )}
            </div>
          </div>

          {content.questions.length === 0 ? (
            <div className="px-5 py-12 text-center space-y-3">
              <p className="text-sm text-slate-600">Belum ada soal di dokumen ini.</p>
              <button
                type="button"
                onClick={handleAddManualQuestion}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966]"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Soal Pertama
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {content.questions.map((q, idx) => {
                const hasVisual = Boolean(q.ilustrasi_image || sanitizeSvg(q.ilustrasi_svg));
                const isSelected = editingQuestionId === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setEditingQuestionId(q.id)}
                    className={`w-full text-left px-5 py-3 flex items-center gap-3.5 transition-colors ${
                      isSelected ? 'bg-sky-50' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-mono-tabular text-xs font-semibold text-[#0F294A] w-7 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {q.pertanyaan.trim() || q.stimulus?.trim() || '(Pertanyaan belum diisi)'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        <span>{QUESTION_TYPE_LABELS[q.jenis_soal]}</span>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span>{q.tingkat_kesulitan}</span>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono-tabular text-slate-600">
                          {q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan)} poin
                        </span>
                        {q.stimulus?.trim() && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-slate-600">Dengan Wacana</span>
                          </>
                        )}
                        {hasVisual && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-[#0284C7]">Bergambar</span>
                          </>
                        )}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-600">Tambah soal manual ke daftar:</span>
            <div className="flex items-center gap-2">
              <select
                value={newQuestionType}
                onChange={(e) => setNewQuestionType(e.target.value as QuestionType)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
              >
                {Object.entries(QUESTION_TYPE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddManualQuestion}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Soal
              </button>
            </div>
          </div>
        </div>
      )}

      {editingQuestion && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print"
          onClick={() => {
            if (!isActiveRegen && !isActiveGeneratingImg) {
              setEditingQuestionId(null);
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-edit-soal-title"
        >
          <div
            className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white shrink-0">
              <div>
                <h3
                  id="modal-edit-soal-title"
                  className="text-base font-semibold text-[#0F294A] font-mono-tabular"
                >
                  Edit Soal No. {editingIndex + 1}
                </h3>
                <p className="text-xs text-slate-500 font-mono-tabular">
                  {QUESTION_TYPE_LABELS[editingQuestion.jenis_soal]} ·{' '}
                  {editingQuestion.level_kognitif} · {editingQuestion.tingkat_kesulitan} ·{' '}
                  {editingQuestion.bobot_poin ??
                    getDefaultBobotPoin(editingQuestion.tingkat_kesulitan)}{' '}
                  poin
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => selectByOffset(-1)}
                  disabled={editingIndex <= 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={() => selectByOffset(1)}
                  disabled={editingIndex >= content.questions.length - 1}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Berikutnya
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                <span className="h-4 w-px bg-slate-200 mx-1" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => moveQuestion(editingIndex, -1)}
                  disabled={editingIndex <= 0}
                  className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                  title="Naikkan urutan"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveQuestion(editingIndex, 1)}
                  disabled={editingIndex >= content.questions.length - 1}
                  className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                  title="Turunkan urutan"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteQuestion(editingQuestion.id)}
                  className="p-1.5 rounded-md border border-slate-200 text-red-600 hover:bg-red-50"
                  title="Hapus soal ini"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setEditingQuestionId(null)}
                  className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 ml-1"
                  aria-label="Tutup popup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Wacana / Stimulus Bacaan (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={editingQuestion.stimulus || ''}
                  onChange={(e) =>
                    updateQuestion(editingQuestion.id, { stimulus: e.target.value })
                  }
                  placeholder="Opsional: teks bacaan, kutipan cerita, dialog, pantun, atau pengantar data sebelum kalimat tanya..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Pertanyaan
                </label>
                <textarea
                  rows={3}
                  value={editingQuestion.pertanyaan}
                  onChange={(e) =>
                    updateQuestion(editingQuestion.id, { pertanyaan: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0F294A]">
                    Gambar / Ilustrasi Soal (Opsional)
                  </span>
                  {editingQuestion.jenis_gambar && editingQuestion.butuh_gambar !== false && (
                    <span className="text-[11px] text-slate-500">
                      Saran AI:{' '}
                      {editingQuestion.jenis_gambar === 'svg'
                        ? 'Diagram SVG'
                        : editingQuestion.jenis_gambar === 'gambar'
                          ? 'Gambar AI'
                          : 'Gambar AI + Diagram SVG'}
                    </span>
                  )}
                  {(activeSvg || editingQuestion.ilustrasi_image) && (
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion(editingQuestion.id, {
                          ilustrasi_svg: '',
                          ilustrasi_image: '',
                          ilustrasi_caption: '',
                        })
                      }
                      className="text-xs text-red-600 hover:underline whitespace-nowrap"
                    >
                      Hapus Gambar
                    </button>
                  )}
                </div>

                {(activeSvg || editingQuestion.ilustrasi_image) && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    {editingQuestion.ilustrasi_image && (
                      <img
                        src={editingQuestion.ilustrasi_image}
                        alt={editingQuestion.ilustrasi_caption || 'Ilustrasi soal'}
                        referrerPolicy="no-referrer"
                        className="w-full max-w-[260px] max-h-40 object-contain bg-white border border-slate-200 rounded p-1.5 shrink-0"
                      />
                    )}
                    {activeSvg && (
                      <div
                        className="w-full max-w-[260px] shrink-0 bg-white border border-slate-200 rounded p-2 [&>svg]:w-full [&>svg]:h-auto [&>svg]:block"
                        dangerouslySetInnerHTML={{ __html: activeSvg }}
                      />
                    )}
                    <div className="flex-1">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Keterangan Gambar (Opsional)
                      </label>
                      <input
                        type="text"
                        value={editingQuestion.ilustrasi_caption || ''}
                        onChange={(e) =>
                          updateQuestion(editingQuestion.id, {
                            ilustrasi_caption: e.target.value,
                          })
                        }
                        placeholder="Contoh: Bagian pizza yang diarsir"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={imagePromptMap[editingQuestion.id] || ''}
                    onChange={(e) =>
                      setImagePromptMap((prev) => ({
                        ...prev,
                        [editingQuestion.id]: e.target.value,
                      }))
                    }
                    placeholder="Deskripsi gambar AI (opsional, misal: jam dinding pukul 08.30)"
                    className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleGenerateIllustration(editingQuestion)}
                    disabled={isActiveGeneratingImg}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isActiveGeneratingImg ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {isActiveGeneratingImg ? 'Membuat Gambar...' : 'Buat Gambar AI'}
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Unggah Gambar</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        handleImageUpload(editingQuestion.id, e.target.files?.[0] ?? null)
                      }
                    />
                  </label>
                </div>
              </div>

              {(editingQuestion.jenis_soal === 'pilihan_ganda' ||
                editingQuestion.jenis_soal === 'pilihan_ganda_kompleks') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {editingQuestion.jenis_soal === 'pilihan_ganda'
                      ? 'Pilihan Jawaban'
                      : 'Daftar Pernyataan'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {editingQuestion.opsi.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-2">
                        <span className="w-5 text-xs font-semibold text-slate-500 font-mono-tabular">
                          {editingQuestion.jenis_soal === 'pilihan_ganda'
                            ? `${letters[oIdx] || oIdx + 1}.`
                            : `${oIdx + 1}.`}
                        </span>
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const nextOpts = [...editingQuestion.opsi];
                            nextOpts[oIdx] = e.target.value;
                            updateQuestion(editingQuestion.id, { opsi: nextOpts });
                          }}
                          className="flex-1 px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {editingQuestion.jenis_soal === 'menjodohkan' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-700">
                      Pasangan Menjodohkan
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion(editingQuestion.id, {
                          pasangan: [
                            ...editingQuestion.pasangan,
                            {
                              kiri: `Pernyataan ${editingQuestion.pasangan.length + 1}`,
                              kanan: `Pasangan ${String.fromCharCode(65 + editingQuestion.pasangan.length)}`,
                            },
                          ],
                        })
                      }
                      className="text-xs font-medium text-[#0284C7] hover:underline"
                    >
                      + Tambah Pasangan
                    </button>
                  </div>
                  <div className="space-y-2">
                    {editingQuestion.pasangan.map((pair, pIdx) => (
                      <div key={pIdx} className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={pair.kiri}
                          onChange={(e) => {
                            const next = [...editingQuestion.pasangan];
                            next[pIdx] = { ...next[pIdx], kiri: e.target.value };
                            updateQuestion(editingQuestion.id, { pasangan: next });
                          }}
                          className="px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                        />
                        <input
                          type="text"
                          value={pair.kanan}
                          onChange={(e) => {
                            const next = [...editingQuestion.pasangan];
                            next[pIdx] = { ...next[pIdx], kanan: e.target.value };
                            updateQuestion(editingQuestion.id, { pasangan: next });
                          }}
                          className="px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#0F294A] mb-1.5">
                  Kunci Jawaban
                </label>
                {editingQuestion.jenis_soal === 'benar_salah' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {['Benar', 'Salah'].map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        onClick={() =>
                          updateQuestion(editingQuestion.id, { kunci_jawaban: choice })
                        }
                        className={`px-3.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                          editingQuestion.kunci_jawaban.trim().toLowerCase() ===
                          choice.toLowerCase()
                            ? 'bg-[#0F294A] border-[#0F294A] text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {choice}
                      </button>
                    ))}
                    <input
                      type="text"
                      value={editingQuestion.kunci_jawaban}
                      onChange={(e) =>
                        updateQuestion(editingQuestion.id, { kunci_jawaban: e.target.value })
                      }
                      className="flex-1 min-w-[180px] px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                ) : (
                  <input
                    type="text"
                    value={editingQuestion.kunci_jawaban}
                    onChange={(e) =>
                      updateQuestion(editingQuestion.id, { kunci_jawaban: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Pembahasan
                </label>
                <textarea
                  rows={2}
                  value={editingQuestion.pembahasan}
                  onChange={(e) =>
                    updateQuestion(editingQuestion.id, { pembahasan: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Tingkat Kesulitan
                    </label>
                    <select
                      value={editingQuestion.tingkat_kesulitan}
                      onChange={(e) => {
                        const nextDiff = e.target.value as QuestionItem['tingkat_kesulitan'];
                        const prevDefault = getDefaultBobotPoin(editingQuestion.tingkat_kesulitan);
                        const shouldSync =
                          editingQuestion.bobot_poin == null ||
                          editingQuestion.bobot_poin === prevDefault;
                        updateQuestion(editingQuestion.id, {
                          tingkat_kesulitan: nextDiff,
                          ...(shouldSync ? { bobot_poin: getDefaultBobotPoin(nextDiff) } : {}),
                        });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="Mudah">Mudah</option>
                      <option value="Sedang">Sedang</option>
                      <option value="Sulit">Sulit</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Level Kognitif
                    </label>
                    <select
                      value={editingQuestion.level_kognitif}
                      onChange={(e) =>
                        updateQuestion(editingQuestion.id, {
                          level_kognitif: e.target.value as QuestionItem['level_kognitif'],
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="LOTS">LOTS</option>
                      <option value="MOTS">MOTS</option>
                      <option value="HOTS">HOTS</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Bobot Poin
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={
                        editingQuestion.bobot_poin ??
                        getDefaultBobotPoin(editingQuestion.tingkat_kesulitan)
                      }
                      onChange={(e) =>
                        updateQuestion(editingQuestion.id, {
                          bobot_poin: Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                  {(editingQuestion.jenis_soal === 'isian_singkat' ||
                    editingQuestion.jenis_soal === 'uraian') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Baris Jawaban
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={editingQuestion.ruang_jawaban_baris}
                        onChange={(e) =>
                          updateQuestion(editingQuestion.id, {
                            ruang_jawaban_baris: Math.max(
                              1,
                              Math.min(10, Number(e.target.value))
                            ),
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-md bg-white"
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={regenPromptMap[editingQuestion.id] || ''}
                    onChange={(e) =>
                      setRegenPromptMap((prev) => ({
                        ...prev,
                        [editingQuestion.id]: e.target.value,
                      }))
                    }
                    placeholder="Catatan buat ulang soal AI (opsional)"
                    className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleRegenerateQuestion(editingQuestion)}
                    disabled={isActiveRegen}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isActiveRegen ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    Buat Ulang Soal AI
                  </button>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTidySingleQuestion(editingQuestion)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  <Wand2 className="w-3.5 h-3.5 text-[#0284C7]" />
                  Rapikan Soal Ini
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      onNotify(
                        'info',
                        'Silakan masuk menggunakan akun guru terlebih dahulu untuk membagikan soal ke Forum Komunitas.'
                      );
                      onRequireAuth();
                      return;
                    }
                    setShareModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-[#0284C7] bg-white text-[#0F294A] hover:bg-sky-50 whitespace-nowrap shrink-0"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#0284C7]" />
                  Bagikan ke Forum
                </button>
              </div>
              <button
                type="button"
                onClick={() => setEditingQuestionId(null)}
                className="px-4 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966]"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      <ShareQuestionModal
        open={shareModalOpen && Boolean(editingQuestion)}
        onClose={() => setShareModalOpen(false)}
        sourceQuestionId={editingQuestion?.id}
        question={editingQuestion}
        metadata={{
          jenjang: docJenjang,
          kelas: doc.metadata.kelas,
          fase: doc.metadata.fase,
          kurikulum: doc.metadata.kurikulum,
          semester: doc.metadata.semester,
          mapel: doc.metadata.mapel,
          materi: doc.metadata.materi_pokok,
        }}
        onNotify={onNotify}
      />

      <ShareDocumentModal
        open={shareDocModalOpen}
        document={doc}
        onClose={() => setShareDocModalOpen(false)}
        onUpdated={(updated) => {
          setDoc(updated);
          onDocumentUpdated(updated);
        }}
        onPreviewShare={(token) => onPreviewShare?.(token)}
        onNotify={onNotify}
      />

      <div
        className={
          activeTab === 'preview'
            ? 'print-only-container overflow-x-auto pb-6'
            : 'hidden print:block print-only-container'
        }
      >
        <div className="max-w-[210mm] mx-auto mb-2 flex items-center justify-between text-xs text-slate-500 no-print">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <Eye className="w-3.5 h-3.5 text-[#0284C7]" />
            Preview Kertas A4 ({content.questions.length} Soal)
          </span>
          <span className="font-mono-tabular">210 × 297 mm</span>
        </div>

        <div
          className="a4-sheet mx-auto"
          style={{
            paddingTop: `${content.margin_mm.top}mm`,
            paddingRight: `${content.margin_mm.right}mm`,
            paddingBottom: `${content.margin_mm.bottom}mm`,
            paddingLeft: `${content.margin_mm.left}mm`,
            fontSize: `${content.ukuran_font_pt}pt`,
          }}
        >
          <KopSuratPreview school={school} showKop={content.tampilkan_kop} />

          <div className="text-center mb-4">
            <h1 className="font-bold text-sm uppercase tracking-wide text-[#0F294A]">
              {doc.title}
            </h1>
            <p className="text-[10.5pt] text-slate-600 mt-1">
              {docJenjang} · {doc.metadata.mapel} · Kelas {doc.metadata.kelas} (Fase{' '}
              {doc.metadata.fase}) · {doc.metadata.kurikulum} · Semester {doc.metadata.semester}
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
                  style={{ marginBottom: `${content.jarak_antar_soal_px}px` }}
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

                      {q.ilustrasi_image && (
                        <img
                          src={q.ilustrasi_image}
                          alt={q.ilustrasi_caption || 'Gambar soal'}
                          referrerPolicy="no-referrer"
                          className="max-w-[240px] max-h-44 object-contain my-1.5"
                        />
                      )}
                      {cleanSvg && (
                        <div
                          className="w-full max-w-[240px] my-1.5 [&>svg]:w-full [&>svg]:h-auto [&>svg]:block"
                          dangerouslySetInnerHTML={{ __html: cleanSvg }}
                        />
                      )}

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

                      {(content.tampilkan_kunci_di_preview ||
                        content.tampilkan_pembahasan_di_preview) && (
                        <div className="mt-2 pt-1.5 border-t border-slate-200 text-[9pt] text-slate-700 space-y-0.5">
                          {content.tampilkan_kunci_di_preview && (
                            <p>
                              <strong className="text-[#0F294A]">Kunci Jawaban:</strong>{' '}
                              {q.kunci_jawaban || '-'}
                            </p>
                          )}
                          {content.tampilkan_pembahasan_di_preview && q.pembahasan && (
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
      </div>
    </div>
  );
}

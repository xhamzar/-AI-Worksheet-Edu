import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, Sparkles } from 'lucide-react';
import {
  type AssessmentType,
  type CognitiveLevel,
  DEFAULT_DIFFICULTY_POINTS,
  DEFAULT_DIFFICULTY_WEIGHTS,
  type DifficultyLevel,
  type DifficultyPointMap,
  type DifficultyWeights,
  type DocumentMetadata,
  FASE_BY_JENJANG,
  type FaseKurikulum,
  type GenerateQuestionsPayload,
  JENJANG_LIST,
  type JenjangPendidikan,
  KELAS_BY_JENJANG,
  type KelasLevel,
  type KurikulumType,
  QUESTION_TYPE_LABELS,
  type QuestionItem,
  type QuestionType,
  type SavedDocument,
  type SchoolConfig,
  type SemesterType,
  type WorksheetContent,
  computeDifficultyCounts,
  getDefaultFaseForKelas,
  getDefaultKelasForJenjang,
  getMapelForJenjang,
} from '../types';
import { api } from '../utils/api';

interface GeneratorSoalViewProps {
  school: SchoolConfig;
  onGenerated: (doc: SavedDocument) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const ASSESSMENT_OPTIONS: AssessmentType[] = [
  'Latihan Harian',
  'Ulangan Harian',
  'Penilaian Tengah Semester (PTS)',
  'Penilaian Akhir Semester (PAS)',
  'Soal Literasi dan Numerasi',
  'Soal HOTS',
];

const QUESTION_TYPES: QuestionType[] = [
  'pilihan_ganda',
  'isian_singkat',
  'uraian',
  'pilihan_ganda_kompleks',
  'benar_salah',
  'menjodohkan',
];

const DIFFICULTY_PRESETS: { id: string; label: string; weights: DifficultyWeights }[] = [
  { id: 'seimbang', label: 'Seimbang (30/50/20)', weights: { mudah: 30, sedang: 50, sulit: 20 } },
  { id: 'dasar', label: 'Dasar (60/30/10)', weights: { mudah: 60, sedang: 30, sulit: 10 } },
  { id: 'tantangan', label: 'Tantangan (20/40/40)', weights: { mudah: 20, sedang: 40, sulit: 40 } },
  { id: 'sedang', label: 'Fokus Sedang (20/60/20)', weights: { mudah: 20, sedang: 60, sulit: 20 } },
];

const TOPIC_SUGGESTIONS: Record<string, string[]> = {
  Matematika: ['Pecahan Senilai', 'Persamaan Linear', 'Teorema Pythagoras', 'Fungsi Kuadrat & Eksponen'],
  'Matematika Lanjut': ['Matriks & Determinan', 'Polinomial', 'Turunan & Integral'],
  'Bahasa Indonesia': ['Ide Pokok & Paragraf', 'Teks Eksplanasi', 'Teks Argumentasi', 'Karya Ilmiah'],
  IPAS: ['Bagian Tumbuhan & Fungsinya', 'Perubahan Wujud Benda', 'Ekosistem & Rantai Makanan'],
  IPA: ['Hukum Newton & Gerak', 'Sistem Pencernaan Manusia', 'Listrik Dinamis', 'Zat dan Perubahannya'],
  IPS: ['Interaksi Sosial', 'Kondisi Geografis Indonesia', 'Perdagangan Internasional'],
  Fisika: ['Kinematika Gerak Lurus', 'Hukum Termodinamika', 'Gelombang & Optik'],
  Kimia: ['Struktur Atom & Sistem Periodik', 'Stoikiometri', 'Asam, Basa & Garam'],
  Biologi: ['Sel & Organel', 'Metabolisme & Enzim', 'Genetika & Pewarisan Sifat'],
  Ekonomi: ['Permintaan & Penawaran', 'Pendapatan Nasional', 'Inflasi & Kebijakan Moneter'],
  Geografi: ['Dinamika Litosfer', 'Hidrosfer & Iklim', 'Penginderaan Jauh & SIG'],
  Sosiologi: ['Kelompok Sosial', 'Mobilitas Sosial', 'Konflik & Integrasi Sosial'],
  Sejarah: ['Kerajaan Nusantara', 'Pergerakan Nasional', 'Proklamasi & Revolusi Kemerdekaan'],
  Informatika: ['Algoritma & Pemrograman', 'Jaringan Komputer', 'Struktur Data & Basis Data'],
  'Pendidikan Pancasila': ['Nilai Pancasila', 'Konstitusi & UUD 1945', 'Keberagaman Budaya'],
  'Bahasa Inggris': ['Descriptive Text', 'Narrative Text', 'Analytical Exposition'],
};

function rebalanceWeights(
  current: DifficultyWeights,
  key: keyof DifficultyWeights,
  rawVal: number
): DifficultyWeights {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(rawVal) || 0)));
  const otherKeys = (['mudah', 'sedang', 'sulit'] as const).filter((k) => k !== key);
  const remaining = 100 - clamped;
  const otherSum = current[otherKeys[0]] + current[otherKeys[1]];

  let valA: number;
  let valB: number;
  if (otherSum <= 0) {
    valA = Math.floor(remaining / 2);
    valB = remaining - valA;
  } else {
    valA = Math.round((current[otherKeys[0]] / otherSum) * remaining);
    valB = Math.max(0, remaining - valA);
  }

  return {
    ...current,
    [key]: clamped,
    [otherKeys[0]]: valA,
    [otherKeys[1]]: valB,
  };
}

function deriveLegacyDifficulty(w: DifficultyWeights): DifficultyLevel {
  if (w.mudah === 100) return 'Mudah';
  if (w.sedang === 100) return 'Sedang';
  if (w.sulit === 100) return 'Sulit';
  return 'Campuran';
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Ubah komposisi bobot kesulitan menjadi rencana level per soal, lalu acak
 * urutannya supaya level Mudah/Sedang/Sulit tersebar (bukan menumpuk di awal).
 * Dipakai generate per soal: tiap panggilan API hanya membuat 1 soal dengan
 * level slot-nya, jadi tidak ada satu request besar yang bisa timeout (502).
 */
function buildDifficultyPlan(total: number, weights: DifficultyWeights): DifficultyLevel[] {
  const counts = computeDifficultyCounts(total, weights);
  const plan: DifficultyLevel[] = [
    ...Array(counts.mudah).fill('Mudah'),
    ...Array(counts.sedang).fill('Sedang'),
    ...Array(counts.sulit).fill('Sulit'),
  ];
  return shuffleArray(plan);
}

export function GeneratorSoalView({ school, onGenerated, onNotify }: GeneratorSoalViewProps) {
  const [jenjang, setJenjang] = useState<JenjangPendidikan>('SD');
  const [kelas, setKelas] = useState<KelasLevel>(4);
  const [fase, setFase] = useState<FaseKurikulum>('B');
  const [kurikulum, setKurikulum] = useState<KurikulumType>('Kurikulum Merdeka');
  const [semester, setSemester] = useState<SemesterType>('Ganjil');
  const [mapelChoice, setMapelChoice] = useState<string>('Matematika');
  const [muatanLokalName, setMuatanLokalName] = useState<string>('Bahasa Daerah');
  const [assessmentType, setAssessmentType] = useState<AssessmentType>('Ulangan Harian');
  const [materiPokok, setMateriPokok] = useState<string>('');
  const [tujuanPembelajaran, setTujuanPembelajaran] = useState<string>('');
  const [capaianPembelajaran, setCapaianPembelajaran] = useState<string>('');

  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>(['pilihan_ganda', 'isian_singkat']);
  const [jumlahSoal, setJumlahSoal] = useState<number>(10);
  const [weights, setWeights] = useState<DifficultyWeights>({ ...DEFAULT_DIFFICULTY_WEIGHTS });
  const [pointMap, setPointMap] = useState<DifficultyPointMap>({ ...DEFAULT_DIFFICULTY_POINTS });
  const [tampilkanBobotPoin, setTampilkanBobotPoin] = useState<boolean>(true);
  const [levelKognitif, setLevelKognitif] = useState<CognitiveLevel>('Campuran');
  const [sertakanGambar, setSertakanGambar] = useState<boolean>(true);
  /** Mode gambar per soal: 'svg' = ilustrasi vektor, 'flux' = gambar AI nyata (Cloudflare). Default: FLUX. */
  const [imageMode, setImageMode] = useState<'svg' | 'flux'>('flux');
  /** Instruksi gaya gambar kustom (opsional) — diteruskan ke prompt gambar. */
  const [customImagePrompt, setCustomImagePrompt] = useState<string>('');
  const [sertakanKunci, setSertakanKunci] = useState<boolean>(true);
  const [sertakanPembahasan, setSertakanPembahasan] = useState<boolean>(true);
  const [acakUrutan, setAcakUrutan] = useState<boolean>(false);

  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<string>('');
  const [generatedCount, setGeneratedCount] = useState<number>(0);
  const cancelRequestedRef = useRef<boolean>(false);

  const mapelOptions = getMapelForJenjang(jenjang);
  const kelasOptions = KELAS_BY_JENJANG[jenjang];
  const faseOptions = FASE_BY_JENJANG[jenjang];
  const diffCounts = computeDifficultyCounts(jumlahSoal, weights);
  const estimatedTotalPoints =
    diffCounts.mudah * pointMap.Mudah +
    diffCounts.sedang * pointMap.Sedang +
    diffCounts.sulit * pointMap.Sulit;

  const handleJenjangChange = (nextJenjang: JenjangPendidikan) => {
    setJenjang(nextJenjang);
    const nextKelas = getDefaultKelasForJenjang(nextJenjang);
    setKelas(nextKelas);
    setFase(getDefaultFaseForKelas(nextKelas));
    const nextMapelList = getMapelForJenjang(nextJenjang);
    if (!nextMapelList.includes(mapelChoice)) {
      setMapelChoice(nextMapelList[0] || 'Matematika');
    }
  };

  const handleKelasChange = (newKelas: KelasLevel) => {
    setKelas(newKelas);
    setFase(getDefaultFaseForKelas(newKelas));
  };

  const toggleQuestionType = (t: QuestionType) => {
    setSelectedTypes((prev) =>
      prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!materiPokok.trim()) {
      onNotify('error', 'Tuliskan materi pokok terlebih dahulu.');
      return;
    }
    if (selectedTypes.length === 0) {
      onNotify('error', 'Pilih minimal satu bentuk soal.');
      return;
    }

    const finalMapel =
      mapelChoice === 'Muatan Lokal'
        ? `Muatan Lokal (${muatanLokalName.trim() || 'Umum'})`
        : mapelChoice;

    const payload: GenerateQuestionsPayload = {
      jenjang,
      kelas,
      fase,
      kurikulum,
      semester,
      mapel: finalMapel,
      assessment_type: assessmentType,
      materi_pokok: materiPokok.trim(),
      tujuan_pembelajaran: tujuanPembelajaran.trim(),
      capaian_pembelajaran: capaianPembelajaran.trim(),
      jenis_soal_dipilih: selectedTypes,
      jumlah_soal: Math.max(5, Math.min(50, Number(jumlahSoal) || 10)),
      tingkat_kesulitan: deriveLegacyDifficulty(weights),
      bobot_kesulitan: weights,
      bobot_poin_map: pointMap,
      level_kognitif: levelKognitif,
      sertakan_gambar: sertakanGambar,
      sertakan_kunci_jawaban: sertakanKunci,
      sertakan_pembahasan: sertakanPembahasan,
      acak_urutan: acakUrutan,
    };

    // Generate per soal (bukan sekaligus): tiap panggilan API hanya membuat 1
    // soal, jadi tidak ada satu request besar yang kelamaan lalu diputus proxy
    // (502). Level & jenis tiap slot mengikuti komposisi yang dipilih guru.
    const totalSoal = payload.jumlah_soal;
    const levelPlan = buildDifficultyPlan(totalSoal, weights);
    // Metadata dipakai juga untuk generate ilustrasi per soal di loop bawah.
    const metadata: DocumentMetadata = {
      jenjang,
      kelas,
      fase,
      kurikulum,
      semester,
      mapel: finalMapel,
      assessment_type: assessmentType,
      materi_pokok: materiPokok.trim(),
      tujuan_pembelajaran: tujuanPembelajaran.trim(),
      capaian_pembelajaran: capaianPembelajaran.trim(),
      bobot_kesulitan: weights,
    };
    const rawQuestions: QuestionItem[] = [];
    const summaries: string[] = [];
    let stoppedReason: string | null = null;
    let lastErrorMessage = '';

    setLoading(true);
    setGeneratedCount(0);
    cancelRequestedRef.current = false;
    setLoadingStep(`Membuat soal 1 dari ${totalSoal}...`);

    // Cadangan SVG: hanya dibuat bila soal belum membawa ilustrasi.
    const trySvgIllustration = async (
      q: QuestionItem,
      index: number,
      total: number
    ): Promise<QuestionItem> => {
      if (q.ilustrasi_svg?.trim()) return q;
      setLoadingStep(`Membuat gambar soal ${index + 1} dari ${total}...`);
      try {
        const ill = await api.generateIllustration({ metadata, question: q });
        if (ill.ilustrasi_svg?.trim()) {
          return {
            ...q,
            ilustrasi_svg: ill.ilustrasi_svg,
            ilustrasi_caption: ill.ilustrasi_caption,
          };
        }
      } catch {
        // Biarkan soal tanpa gambar; guru bisa buat manual dari editor.
      }
      return q;
    };

    // Gambar AI nyata (FLUX) per soal. Mengembalikan soal apa adanya bila gagal.
    const tryFluxImage = async (
      q: QuestionItem,
      index: number,
      total: number
    ): Promise<QuestionItem> => {
      setLoadingStep(`Membuat gambar soal ${index + 1} dari ${total}...`);
      try {
        const img = await api.generateQuestionImage({
          metadata,
          question: q,
          instruction: customImagePrompt.trim() || undefined,
        });
        if (img.ilustrasi_image?.trim()) {
          return {
            ...q,
            ilustrasi_image: img.ilustrasi_image,
            ilustrasi_caption: img.ilustrasi_caption,
          };
        }
      } catch {
        // Gagal -> pemanggil yang menentukan cadangan.
      }
      return q;
    };

    try {
      for (let i = 0; i < totalSoal; i++) {
        if (cancelRequestedRef.current) {
          stoppedReason = 'dibatalkan';
          break;
        }
        setLoadingStep(`Membuat soal ${i + 1} dari ${totalSoal}...`);
        const slotType = selectedTypes[i % selectedTypes.length];
        let made: QuestionItem | null = null;
        let lastError: unknown = null;
        // Tiap soal dicoba maks. 2x: sekali gagal (mis. timeout sesaat) tidak
        // langsung menggugurkan seluruh dokumen.
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const { questions } = await api.generateQuestions({
              ...payload,
              jumlah_soal: 1,
              jenis_soal_dipilih: [slotType],
              tingkat_kesulitan: levelPlan[i],
              bobot_kesulitan: undefined,
              soal_sebelumnya: summaries,
            });
            if (questions.length > 0) {
              made = questions[0];
              break;
            }
            lastError = new Error('Provider AI tidak mengembalikan soal.');
          } catch (err) {
            lastError = err;
            if (attempt === 0) {
              await new Promise((resolve) => setTimeout(resolve, 1500));
            }
          }
        }
        if (!made) {
          stoppedReason = `gagal membuat soal ke-${i + 1} setelah 2 percobaan`;
          lastErrorMessage = lastError instanceof Error ? lastError.message : '';
          break;
        }
        // AI yang memutuskan tiap soal butuh gambar atau tidak, dan jenis apa
        // (svg / gambar / keduanya). Mode pilihan guru dipakai bila AI tidak
        // memberi saran jenis. Checkbox "Sertakan gambar" tetap saklar utama.
        // Gambar gagal tidak menggugurkan soal.
        if (sertakanGambar) {
          if (made.butuh_gambar === false) {
            // AI memutuskan soal ini tidak butuh gambar — bersihkan visual apa pun.
            made = { ...made, ilustrasi_svg: '', ilustrasi_image: '', ilustrasi_caption: '' };
          } else {
            const type = made.jenis_gambar ?? (imageMode === 'flux' ? 'gambar' : 'svg');
            if (type === 'svg') {
              made = await trySvgIllustration(made, i, totalSoal);
            } else if (type === 'gambar') {
              const hadSvg = Boolean(made.ilustrasi_svg?.trim());
              made = await tryFluxImage(made, i, totalSoal);
              if (made.ilustrasi_image?.trim()) {
                made = { ...made, ilustrasi_svg: '' };
              } else if (!hadSvg) {
                made = await trySvgIllustration(made, i, totalSoal);
              }
            } else {
              // 'keduanya': gambar nyata + diagram SVG.
              made = await tryFluxImage(made, i, totalSoal);
              made = await trySvgIllustration(made, i, totalSoal);
            }
          }
        }
        rawQuestions.push(made);
        summaries.push(made.pertanyaan.slice(0, 90));
        setGeneratedCount(rawQuestions.length);
      }

      if (rawQuestions.length === 0) {
        onNotify(
          'error',
          stoppedReason === 'dibatalkan'
            ? 'Pembuatan soal dibatalkan.'
            : `Gagal menghasilkan soal dengan AI. ${lastErrorMessage}`
        );
        return;
      }

      let processedQuestions: QuestionItem[] = rawQuestions.map((q, idx) => {
        if (acakUrutan && q.jenis_soal === 'pilihan_ganda' && q.opsi.length > 1) {
          const letters = ['A', 'B', 'C', 'D', 'E'];
          const kunciTextMatch = q.kunci_jawaban.match(/^([A-Ea-e])[.)]\s*(.*)$/);
          let correctContent = '';
          if (kunciTextMatch) {
            const oldIdx = letters.indexOf(kunciTextMatch[1].toUpperCase());
            correctContent = q.opsi[oldIdx] ?? kunciTextMatch[2];
          } else {
            correctContent = q.kunci_jawaban;
          }
          const shuffledOpts = shuffleArray(q.opsi);
          const newCorrectIdx = shuffledOpts.findIndex(
            (o) => o.trim().toLowerCase() === correctContent.trim().toLowerCase()
          );
          const newKey =
            newCorrectIdx >= 0
              ? `${letters[newCorrectIdx]}. ${shuffledOpts[newCorrectIdx]}`
              : q.kunci_jawaban;
          return {
            ...q,
            order: idx + 1,
            opsi: shuffledOpts,
            kunci_jawaban: newKey,
          };
        }
        return { ...q, order: idx + 1 };
      });

      if (acakUrutan) {
        processedQuestions = shuffleArray(processedQuestions).map((q, i) => ({
          ...q,
          order: i + 1,
        }));
      }

      const title = `${assessmentType} ${finalMapel} ${jenjang} Kelas ${kelas} — ${materiPokok.trim()}`;
      const content: WorksheetContent = {
        instruksi:
          'Berdoalah sebelum mengerjakan. Bacalah setiap soal dengan teliti dan tuliskan jawaban dengan rapi.',
        tampilkan_identitas_siswa: true,
        tampilkan_kop: school.kop_style !== 'polos',
        tampilkan_kunci_di_preview: false,
        tampilkan_pembahasan_di_preview: false,
        tampilkan_bobot_poin: tampilkanBobotPoin,
        jarak_antar_soal_px: 14,
        ukuran_font_pt: 11,
        margin_mm: { ...(school.margin_default || { top: 15, right: 15, bottom: 15, left: 15 }) },
        questions: processedQuestions,
      };

      const savedDoc = await api.saveDocument({
        id: crypto.randomUUID(),
        type: 'worksheet',
        title,
        metadata,
        content,
      });

      onNotify(
        'success',
        stoppedReason
          ? `Berhasil membuat ${processedQuestions.length} dari ${totalSoal} soal (${stoppedReason}) dan siap disunting.`
          : `Berhasil membuat ${processedQuestions.length} soal dan siap disunting.`
      );
      onGenerated(savedDoc);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghasilkan soal dengan AI.');
    } finally {
      setLoading(false);
      setLoadingStep('');
      setGeneratedCount(0);
    }
  };

  const suggestions = TOPIC_SUGGESTIONS[mapelChoice] || [];

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-lg divide-y divide-slate-200 overflow-hidden"
    >
      <div className="p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-[#0F294A]">Pengaturan Dasar Soal</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pilih jenjang pendidikan, kelas, mata pelajaran, dan materi pokok.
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
                  onClick={() => handleJenjangChange(j)}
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
              Pilih Kelas {jenjang}{' '}
              <span className="text-slate-400 font-normal">(Fase {fase} otomatis)</span>
            </span>
            <div
              className={`grid gap-1.5 ${
                kelasOptions.length === 6 ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-3'
              }`}
            >
              {kelasOptions.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleKelasChange(k)}
                  className={`py-2 rounded-md text-xs sm:text-sm font-semibold border transition-colors font-mono-tabular ${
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
            <label htmlFor="mapel-select" className="block text-xs font-medium text-slate-700 mb-1.5">
              Mata Pelajaran ({jenjang})
            </label>
            <select
              id="mapel-select"
              value={mapelChoice}
              onChange={(e) => setMapelChoice(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
            >
              {mapelOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="assessment-select" className="block text-xs font-medium text-slate-700 mb-1.5">
              Jenis Soal / Ujian
            </label>
            <select
              id="assessment-select"
              value={assessmentType}
              onChange={(e) => setAssessmentType(e.target.value as AssessmentType)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
            >
              {ASSESSMENT_OPTIONS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        {mapelChoice === 'Muatan Lokal' && (
          <div>
            <label htmlFor="mulok-input" className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Muatan Lokal
            </label>
            <input
              id="mulok-input"
              type="text"
              value={muatanLokalName}
              onChange={(e) => setMuatanLokalName(e.target.value)}
              placeholder="Contoh: Bahasa Jawa, Bahasa Sunda"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        )}

        <div>
          <label htmlFor="materi-input" className="block text-xs font-medium text-slate-700 mb-1.5">
            Materi Pokok <span className="text-red-600">*</span>
          </label>
          <input
            id="materi-input"
            type="text"
            required
            value={materiPokok}
            onChange={(e) => setMateriPokok(e.target.value)}
            placeholder={
              jenjang === 'SMA'
                ? 'Contoh: Eksponen & Logaritma atau Hukum Termodinamika'
                : jenjang === 'SMP'
                  ? 'Contoh: Hukum Newton atau Sistem Persamaan Linear Dua Variabel'
                  : 'Contoh: Pecahan Senilai atau Ekosistem Sawah'
            }
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
          />
          {suggestions.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
              <span className="text-slate-400">Contoh cepat:</span>
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setMateriPokok(s)}
                  className="text-[#0284C7] hover:underline"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-slate-200">
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-2">Bentuk Soal</span>
            <div className="grid grid-cols-2 gap-2">
              {QUESTION_TYPES.map((t) => {
                const checked = selectedTypes.includes(t);
                return (
                  <label
                    key={t}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-md border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-sky-50 border-[#0284C7] text-[#0F294A] font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleQuestionType(t)}
                      className="rounded border-slate-300"
                    />
                    <span className="truncate">{QUESTION_TYPE_LABELS[t]}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-2">
              Jumlah Soal (5–50 butir)
            </span>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {[5, 10, 15, 20, 25, 30].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setJumlahSoal(num)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold font-mono-tabular border ${
                    jumlahSoal === num
                      ? 'bg-[#0F294A] text-white border-[#0F294A]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={5}
                max={50}
                value={jumlahSoal}
                onChange={(e) => setJumlahSoal(Number(e.target.value))}
                className="flex-1 accent-[#0F294A]"
              />
              <input
                type="number"
                min={5}
                max={50}
                value={jumlahSoal}
                onChange={(e) => setJumlahSoal(Number(e.target.value))}
                className="w-16 px-2 py-1 text-xs font-mono-tabular text-center border border-slate-300 rounded-md"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F294A]">
              Bobot Tingkat Kesulitan &amp; Skor Penilaian
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Mengatur proporsi komposisi soal AI (100%) sekaligus bobot poin tiap butir soal.
            </p>
          </div>
          <span className="text-xs font-mono-tabular font-semibold text-[#0F294A] whitespace-nowrap">
            Total Skor: {estimatedTotalPoints} poin
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DIFFICULTY_PRESETS.map((preset) => {
            const active =
              weights.mudah === preset.weights.mudah &&
              weights.sedang === preset.weights.sedang &&
              weights.sulit === preset.weights.sulit;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setWeights({ ...preset.weights })}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#0284C7] bg-sky-50 text-[#0F294A] font-semibold'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
          {(
            [
              {
                key: 'mudah' as const,
                pointKey: 'Mudah' as const,
                label: 'Mudah',
                count: diffCounts.mudah,
              },
              {
                key: 'sedang' as const,
                pointKey: 'Sedang' as const,
                label: 'Sedang',
                count: diffCounts.sedang,
              },
              {
                key: 'sulit' as const,
                pointKey: 'Sulit' as const,
                label: 'Sulit',
                count: diffCounts.sulit,
              },
            ]
          ).map((row) => (
            <div
              key={row.key}
              className="py-2.5 grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-3"
            >
              <div className="sm:col-span-3 flex items-center justify-between sm:justify-start gap-2">
                <span className="text-xs font-semibold text-[#0F294A]">{row.label}</span>
                <span className="text-xs font-mono-tabular text-slate-500">
                  · {row.count} soal
                </span>
              </div>

              <div className="sm:col-span-6 flex items-center gap-2.5">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={weights[row.key]}
                  onChange={(e) =>
                    setWeights((prev) => rebalanceWeights(prev, row.key, Number(e.target.value)))
                  }
                  aria-label={`Persentase soal ${row.label}`}
                  className="flex-1 accent-[#0F294A]"
                />
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={weights[row.key]}
                    onChange={(e) =>
                      setWeights((prev) => rebalanceWeights(prev, row.key, Number(e.target.value)))
                    }
                    className="w-14 px-2 py-1 text-xs font-mono-tabular text-center border border-slate-300 rounded-md"
                  />
                  <span className="text-xs text-slate-500 font-mono-tabular">%</span>
                </div>
              </div>

              <div className="sm:col-span-3 flex items-center justify-between sm:justify-end gap-1.5">
                <span className="text-xs text-slate-500">Bobot:</span>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={pointMap[row.pointKey]}
                  onChange={(e) =>
                    setPointMap((prev) => ({
                      ...prev,
                      [row.pointKey]: Math.max(1, Math.min(25, Number(e.target.value) || 1)),
                    }))
                  }
                  className="w-14 px-2 py-1 text-xs font-mono-tabular text-center border border-slate-300 rounded-md"
                />
                <span className="text-xs text-slate-500">poin</span>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={tampilkanBobotPoin}
              onChange={(e) => setTampilkanBobotPoin(e.target.checked)}
            />
            Tampilkan bobot poin di sebelah soal pada lembar A4 &amp; ekspor
          </label>
          <span className="font-mono-tabular text-slate-500">
            Komposisi: {weights.mudah + weights.sedang + weights.sulit}%
          </span>
        </div>
      </div>

      <div>
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full px-5 sm:px-6 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
        >
          <div>
            <span className="text-sm font-semibold text-[#0F294A]">
              Pengaturan Lanjutan (Opsional)
            </span>
            <p className="text-xs text-slate-500 mt-0.5">
              {kurikulum} · Semester {semester} · Fase {fase} · Level {levelKognitif}
            </p>
          </div>
          {showAdvanced ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </button>

        {showAdvanced && (
          <div className="px-5 sm:px-6 pb-6 pt-3 border-t border-slate-200 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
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
                  <option value="Ganjil">Semester Ganjil</option>
                  <option value="Genap">Semester Genap</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Fase</label>
                <select
                  value={fase}
                  onChange={(e) => setFase(e.target.value as FaseKurikulum)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {faseOptions.map((f) => (
                    <option key={f} value={f}>
                      Fase {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Level Kognitif
                </label>
                <select
                  value={levelKognitif}
                  onChange={(e) => setLevelKognitif(e.target.value as CognitiveLevel)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="LOTS">LOTS (C1–C2)</option>
                  <option value="MOTS">MOTS (C3)</option>
                  <option value="HOTS">HOTS (C4–C6)</option>
                  <option value="Campuran">Campuran</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tujuan Pembelajaran (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={tujuanPembelajaran}
                  onChange={(e) => setTujuanPembelajaran(e.target.value)}
                  placeholder="Isi jika ingin disesuaikan dengan RPP/Modul Ajar"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Capaian Pembelajaran (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={capaianPembelajaran}
                  onChange={(e) => setCapaianPembelajaran(e.target.value)}
                  placeholder="Isi jika perlu dicantumkan pada kisi-kisi"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200 text-xs text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sertakanGambar}
                  onChange={(e) => setSertakanGambar(e.target.checked)}
                />
                Sertakan gambar pada soal
              </label>
              {sertakanGambar && (
                <div className="sm:col-span-2 pl-6 space-y-2">
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="image-mode"
                        checked={imageMode === 'svg'}
                        onChange={() => setImageMode('svg')}
                      />
                      Ilustrasi SVG (vektor, ringan)
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="image-mode"
                        checked={imageMode === 'flux'}
                        onChange={() => setImageMode('flux')}
                      />
                      Gambar AI nyata — Cloudflare FLUX
                    </label>
                  </div>
                  <input
                    type="text"
                    value={customImagePrompt}
                    onChange={(e) => setCustomImagePrompt(e.target.value)}
                    placeholder="Instruksi gambar kustom (opsional) — mis. gaya kartun warna-warni, tanpa teks"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  <p className="text-[11px] leading-snug text-slate-500">
                    AI yang memutuskan tiap soal butuh gambar atau tidak, dan
                    menyarankan jenisnya (SVG / gambar / keduanya); pilihan di
                    atas dipakai bila AI tidak memberi saran.
                  </p>
                </div>
              )}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sertakanKunci}
                  onChange={(e) => setSertakanKunci(e.target.checked)}
                />
                Sertakan kunci jawaban
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sertakanPembahasan}
                  onChange={(e) => setSertakanPembahasan(e.target.checked)}
                />
                Sertakan pembahasan soal
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acakUrutan}
                  onChange={(e) => setAcakUrutan(e.target.checked)}
                />
                Acak urutan soal &amp; pilihan jawaban
              </label>
            </div>
          </div>
        )}
      </div>

      <div className="px-5 sm:px-6 py-4 bg-slate-50/50 flex flex-col gap-3">
        {loading && (
          <div
            className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={generatedCount}
            aria-valuemin={0}
            aria-valuemax={jumlahSoal}
          >
            <div
              className="h-full bg-[#0284C7] transition-all duration-300"
              style={{ width: `${jumlahSoal > 0 ? (generatedCount / jumlahSoal) * 100 : 0}%` }}
            />
          </div>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="text-xs text-slate-600">
          {loading ? (
            <span className="inline-flex items-center gap-2 font-medium text-[#0F294A]">
              <Loader2 className="w-4 h-4 animate-spin text-[#0284C7]" />
              {loadingStep} ({generatedCount}/{jumlahSoal} selesai)
            </span>
          ) : (
            <span>
              Siap membuat <strong>{jumlahSoal} soal</strong> ({jenjang} · Kelas {kelas} ·{' '}
              {mapelChoice} · {estimatedTotalPoints} poin).
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {loading && (
            <button
              type="button"
              onClick={() => {
                cancelRequestedRef.current = true;
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Batalkan
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-md text-xs sm:text-sm font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Sedang Membuat Soal...' : 'Buat Soal Sekarang'}
          </button>
        </div>
        </div>
      </div>
    </form>
  );
}

import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import crypto from 'crypto';
import type {
  AiProviderTestResult,
  AiProviderType,
  DifficultyPointMap,
  DifficultyWeights,
  DocumentMetadata,
  GenerateLKPDPayload,
  GenerateQuestionsPayload,
  JenjangPendidikan,
  KisiKisiRow,
  LKPDContent,
  QuestionItem,
  QuestionType,
} from '../src/types.ts';
import {
  computeDifficultyCounts,
  DEFAULT_DIFFICULTY_POINTS,
  getDefaultBobotPoin,
  getJenjangForKelas,
  normalizeDifficultyWeights,
} from '../src/types.ts';
import { getAiProviderSettings, getUserApiKey } from './db.ts';
import { callOpenAICompatibleJson, testOpenAICompatibleConnection } from './openaiClient.ts';
import {
  cleanEducationalText,
  normalizeQuestionToEducationalStandard,
} from '../src/utils/questionFormatter.ts';

function getClient(userId?: string | null, overrideApiKey?: string | null): GoogleGenAI {
  // Kunci sekali pakai diutamakan, lalu kunci milik guru, lalu kunci server (env).
  const apiKey =
    (overrideApiKey || '').trim() ||
    getUserApiKey(userId, 'gemini') ||
    (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error(
      'Kunci Gemini belum diatur. Isi kunci Gemini Anda di Pengaturan > Penyedia AI (Kunci API Saya), atau atur GEMINI_API_KEY di server.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function sanitizeSvg(rawSvg?: string): string {
  if (!rawSvg || typeof rawSvg !== 'string') return '';
  let trimmed = rawSvg.trim();
  if (!trimmed.includes('<svg') && trimmed.includes('&lt;svg')) {
    trimmed = trimmed
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&');
  }
  trimmed = trimmed.replace(/\\n/g, '\n');
  if (!trimmed.includes('<svg')) return '';
  const match = trimmed.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return '';
  let clean = match[0];
  clean = clean.replace(/<script[\s\S]*?<\/script>/gi, '');
  clean = clean.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
  clean = clean.replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '');
  clean = clean.replace(/javascript:/gi, '');
  if (!/xmlns=/i.test(clean)) {
    clean = clean.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox=/i.test(clean)) {
    clean = clean.replace('<svg', '<svg viewBox="0 0 320 180"');
  }
  const vbMatch = clean.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  const vbW = vbMatch ? Math.round(Number(vbMatch[1])) || 320 : 320;
  const vbH = vbMatch ? Math.round(Number(vbMatch[2])) || 180 : 180;
  const openTagMatch = clean.match(/<svg[^>]*>/i);
  if (openTagMatch) {
    let openTag = openTagMatch[0];
    if (!/\swidth=/i.test(openTag)) {
      openTag = openTag.replace('<svg', `<svg width="${vbW}"`);
    }
    if (!/\sheight=/i.test(openTag)) {
      openTag = openTag.replace('<svg', `<svg height="${vbH}"`);
    }
    clean = openTag + clean.slice(openTagMatch[0].length);
  }
  return clean;
}

const QUESTION_ITEM_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    jenis_soal: {
      type: Type.STRING,
      description:
        'Salah satu dari: pilihan_ganda, pilihan_ganda_kompleks, isian_singkat, uraian, benar_salah, menjodohkan',
    },
    tingkat_kesulitan: {
      type: Type.STRING,
      description: 'Salah satu dari: Mudah, Sedang, Sulit',
    },
    level_kognitif: {
      type: Type.STRING,
      description: 'Salah satu dari: LOTS, MOTS, HOTS',
    },
    stimulus: {
      type: Type.STRING,
      description:
        'Opsional. Teks wacana, kutipan cerita, dialog, puisi, pantun, atau pengantar data sebelum kalimat pertanyaan. Kosongkan ("") jika soal langsung berupa kalimat tanya.',
    },
    pertanyaan: {
      type: Type.STRING,
      description:
        'Kalimat pertanyaan atau instruksi inti yang singkat, jelas, baku sesuai EYD V, tanpa nomor soal dan tanpa format markdown.',
    },
    opsi: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Untuk pilihan_ganda (4 opsi A-D tanpa huruf A./B. di depan teks opsi), pilihan_ganda_kompleks (4-5 pernyataan), benar_salah (["Benar", "Salah"]), atau [] untuk isian/uraian/menjodohkan.',
    },
    pasangan: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          kiri: { type: Type.STRING },
          kanan: { type: Type.STRING },
        },
        required: ['kiri', 'kanan'],
      },
      description: 'Khusus untuk jenis menjodohkan: 3 sampai 5 pasang pernyataan kiri dan kanan.',
    },
    kunci_jawaban: {
      type: Type.STRING,
      description:
        'Jawaban benar yang pasti. Untuk pilihan_ganda tulis huruf dan isi misal "A. ...", untuk pilihan_ganda_kompleks tulis daftar opsi benar, untuk menjodohkan tulis pasangan benarnya.',
    },
    pembahasan: {
      type: Type.STRING,
      description: 'Penjelasan singkat dan mudah dipahami guru/siswa mengapa jawaban tersebut benar.',
    },
    indikator_soal: {
      type: Type.STRING,
      description: 'Rumusan indikator soal singkat untuk kisi-kisi (misal: Disajikan gambar, siswa dapat...).',
    },
    ilustrasi_svg: {
      type: Type.STRING,
      description:
        'Opsional. Kode SVG valid (<svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">...</svg>) hanya jika soal memerlukan gambar/diagram visual. Gunakan bentuk sederhana yang rapi dan berwarna ramah cetak.',
    },
    ilustrasi_caption: {
      type: Type.STRING,
      description: 'Keterangan gambar singkat jika ilustrasi_svg diisi.',
    },
    butuh_gambar: {
      type: Type.BOOLEAN,
      description:
        'Wajib diisi. true bila soal menyebut benda, makhluk, tempat, proses, diagram, bangun, grafik, denah, atau situasi sehari-hari yang terbantu visual — bila ragu, pilih true. false HANYA bila soal hitungan/teks murni tanpa objek visual sama sekali (misal "7 dikali 8"). Topik sains seperti Fotosintesis hampir selalu true.',
    },
    jenis_gambar: {
      type: Type.STRING,
      description:
        'Saran jenis gambar bila butuh_gambar true: "svg" untuk diagram/grafik/bangun geometri (garis presisi), "gambar" untuk ilustrasi suasana/benda nyata, "keduanya" bila keduanya membantu. Kosongkan bila butuh_gambar false.',
    },
  },
  required: [
    'jenis_soal',
    'tingkat_kesulitan',
    'level_kognitif',
    'pertanyaan',
    'opsi',
    'pasangan',
    'kunci_jawaban',
    'pembahasan',
    'indikator_soal',
    'butuh_gambar',
  ],
};

function getJenjangPedagogicalLabel(jenjang: JenjangPendidikan): string {
  if (jenjang === 'SMP') return 'Sekolah Menengah Pertama (SMP)';
  if (jenjang === 'SMA') return 'Sekolah Menengah Atas (SMA)';
  return 'Sekolah Dasar (SD)';
}

function getJenjangComplexityNote(jenjang: JenjangPendidikan, kelas: number): string {
  if (jenjang === 'SMA') {
    return `Sesuaikan kedalaman konsep, penalaran analitis, dan konteks ilmiah/sosial remaja dengan siswa SMA Kelas ${kelas}. Gunakan terminologi disiplin ilmu yang tepat.`;
  }
  if (jenjang === 'SMP') {
    return `Sesuaikan kedalaman konsep, penalaran logis, dan konteks remaja awal dengan siswa SMP Kelas ${kelas}. Hindari materi terlalu dasar seperti SD awal maupun terlalu teknis universitas.`;
  }
  return `Sesuaikan kompleksitas bacaan, konteks kehidupan sehari-hari anak Indonesia, dan konsep materi dengan siswa SD Kelas ${kelas}. Hindari materi SMP/SMA atau kosakata yang belum dikuasai siswa kelas ${kelas}.`;
}

function resolveTargetDifficultyWeights(payload: GenerateQuestionsPayload): DifficultyWeights {
  if (payload.bobot_kesulitan) {
    return normalizeDifficultyWeights(payload.bobot_kesulitan);
  }
  if (payload.tingkat_kesulitan === 'Mudah') return { mudah: 100, sedang: 0, sulit: 0 };
  if (payload.tingkat_kesulitan === 'Sedang') return { mudah: 0, sedang: 100, sulit: 0 };
  if (payload.tingkat_kesulitan === 'Sulit') return { mudah: 0, sedang: 0, sulit: 100 };
  return { mudah: 30, sedang: 50, sulit: 20 };
}

function distributeQuestionTypes(types: QuestionType[], total: number): Record<QuestionType, number> {
  const safeTypes: QuestionType[] = types.length > 0 ? types : ['pilihan_ganda'];
  const counts = {} as Record<QuestionType, number>;
  safeTypes.forEach((t) => {
    counts[t] = 0;
  });
  for (let i = 0; i < total; i++) {
    const t = safeTypes[i % safeTypes.length];
    counts[t] = (counts[t] || 0) + 1;
  }
  return counts;
}

function allocateBatchDifficulties(
  take: number,
  remainingDiff: { mudah: number; sedang: number; sulit: number }
): { mudah: number; sedang: number; sulit: number } {
  const batch = { mudah: 0, sedang: 0, sulit: 0 };
  let left = take;
  const keys: Array<'mudah' | 'sedang' | 'sulit'> = ['mudah', 'sedang', 'sulit'];
  const totalRem = remainingDiff.mudah + remainingDiff.sedang + remainingDiff.sulit;
  if (totalRem <= 0) {
    batch.sedang = take;
    return batch;
  }

  for (const k of keys) {
    const proportional = Math.floor((remainingDiff[k] / totalRem) * take);
    const give = Math.min(remainingDiff[k], proportional, left);
    batch[k] += give;
    remainingDiff[k] -= give;
    left -= give;
  }

  while (left > 0) {
    const sorted = [...keys].sort((a, b) => remainingDiff[b] - remainingDiff[a]);
    const pick = sorted[0];
    if (remainingDiff[pick] <= 0) break;
    batch[pick] += 1;
    remainingDiff[pick] -= 1;
    left -= 1;
  }

  return batch;
}

function normalizeQuestionItem(
  raw: Record<string, unknown>,
  order: number,
  allowedTypes: QuestionType[],
  pointMap: DifficultyPointMap = DEFAULT_DIFFICULTY_POINTS
): QuestionItem {
  const rawType = String(raw.jenis_soal || allowedTypes[0] || 'pilihan_ganda') as QuestionType;
  const validTypes: QuestionType[] = [
    'pilihan_ganda',
    'pilihan_ganda_kompleks',
    'isian_singkat',
    'uraian',
    'benar_salah',
    'menjodohkan',
  ];
  const jenis_soal = validTypes.includes(rawType) ? rawType : allowedTypes[0] || 'pilihan_ganda';

  const rawDiff = String(raw.tingkat_kesulitan || 'Sedang');
  const tingkat_kesulitan: 'Mudah' | 'Sedang' | 'Sulit' =
    rawDiff === 'Mudah' || rawDiff === 'Sulit' ? rawDiff : 'Sedang';

  const rawCog = String(raw.level_kognitif || 'MOTS');
  const level_kognitif: 'LOTS' | 'MOTS' | 'HOTS' =
    rawCog === 'LOTS' || rawCog === 'HOTS' ? rawCog : 'MOTS';

  const rawPoint = Number(raw.bobot_poin);
  const bobot_poin =
    Number.isFinite(rawPoint) && rawPoint >= 1
      ? Math.round(rawPoint)
      : getDefaultBobotPoin(tingkat_kesulitan, pointMap);

  let opsi = Array.isArray(raw.opsi) ? raw.opsi.map((o) => String(o).trim()).filter(Boolean) : [];
  if (jenis_soal === 'pilihan_ganda') {
    opsi = opsi.map((o) => o.replace(/^\s*\(?[A-Ea-e]\)?[.)]\s+/u, '').trim()).filter(Boolean);
    while (opsi.length < 4) opsi.push(`Opsi ${opsi.length + 1}`);
    opsi = opsi.slice(0, 4);
  } else if (jenis_soal === 'benar_salah') {
    opsi = ['Benar', 'Salah'];
  }

  const pasangan = Array.isArray(raw.pasangan)
    ? raw.pasangan
        .map((p: unknown) => {
          const item = p as Record<string, unknown>;
          return {
            kiri: String(item?.kiri ?? '').trim(),
            kanan: String(item?.kanan ?? '').trim(),
          };
        })
        .filter((p) => p.kiri && p.kanan)
    : [];

  let ruang_jawaban_baris = 0;
  if (jenis_soal === 'isian_singkat') ruang_jawaban_baris = 1;
  if (jenis_soal === 'uraian') ruang_jawaban_baris = 4;

  const baseItem: QuestionItem = {
    id: crypto.randomUUID(),
    order,
    jenis_soal,
    tingkat_kesulitan,
    level_kognitif,
    bobot_poin,
    stimulus: String(raw.stimulus || '').trim(),
    pertanyaan: String(raw.pertanyaan || '').trim(),
    opsi,
    pasangan,
    kunci_jawaban: String(raw.kunci_jawaban || '').trim(),
    pembahasan: String(raw.pembahasan || '').trim(),
    indikator_soal: String(raw.indikator_soal || '').trim(),
    ilustrasi_svg: sanitizeSvg(String(raw.ilustrasi_svg || '')),
    ilustrasi_image: '',
    ilustrasi_caption: String(raw.ilustrasi_caption || '').trim(),
    // Keputusan AI per soal: butuh gambar atau tidak, dan jenis apa.
    // Bila model tidak mengisi, anggap butuh (perilaku lama).
    butuh_gambar: raw.butuh_gambar === false ? false : true,
    jenis_gambar:
      raw.jenis_gambar === 'svg' ||
      raw.jenis_gambar === 'gambar' ||
      raw.jenis_gambar === 'keduanya'
        ? raw.jenis_gambar
        : undefined,
    ruang_jawaban_baris,
  };

  const normalized = normalizeQuestionToEducationalStandard(baseItem);
  normalized.bobot_poin = bobot_poin;
  if (normalized.jenis_soal === 'pilihan_ganda') {
    const cleanOpts = normalized.opsi.filter(Boolean);
    while (cleanOpts.length < 4) cleanOpts.push(`Opsi ${cleanOpts.length + 1}`);
    normalized.opsi = cleanOpts.slice(0, 4);
  }
  return normalized;
}

async function runWithConfiguredProvider<T>(
  userId: string | null | undefined,
  runGemini: () => Promise<T>,
  runOpenAi: (cfg: { base_url: string; model: string }) => Promise<T>
): Promise<T> {
  const settings = getAiProviderSettings(userId);
  if (settings.active_provider === 'openai_compatible') {
    try {
      return await runOpenAi({ base_url: settings.base_url, model: settings.model });
    } catch (err) {
      if (settings.fallback_to_gemini && settings.gemini_configured) {
        console.warn('[AI Provider] Fallback to Gemini after OpenAI-compatible error:', err);
        return await runGemini();
      }
      throw err;
    }
  }
  return await runGemini();
}

export async function testAiProviderConnection(
  override?: {
    active_provider?: AiProviderType;
    base_url?: string;
    model?: string;
  },
  userId?: string | null,
  // Kunci sekali pakai dari formulir (belum disimpan) — hanya untuk tes ini.
  testKeys?: {
    gemini_api_key?: string;
    openai_api_key?: string;
  }
): Promise<AiProviderTestResult> {
  const saved = getAiProviderSettings(userId);
  const activeProvider = override?.active_provider ?? saved.active_provider;

  if (activeProvider === 'openai_compatible') {
    const baseUrl = (override?.base_url ?? saved.base_url).trim();
    const model = (override?.model ?? saved.model).trim();
    const res = await testOpenAICompatibleConnection(
      { baseUrl, model },
      userId,
      testKeys?.openai_api_key
    );
    return {
      ok: true,
      provider: 'openai_compatible',
      model: res.model,
      latency_ms: res.latency_ms,
      message: res.message,
    };
  }

  const start = Date.now();
  const ai = getClient(userId, testKeys?.gemini_api_key);
  await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: 'Balas hanya dengan kata: OK',
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });
  const latency_ms = Date.now() - start;
  return {
    ok: true,
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    latency_ms,
    message: `Berhasil terhubung ke Google Gemini (gemini-4-hydrogen) dalam ${latency_ms} ms.`,
  };
}

export async function generateWorksheetQuestions(
  payload: GenerateQuestionsPayload,
  userId?: string | null
): Promise<QuestionItem[]> {
  return runWithConfiguredProvider(
    userId,
    () => generateWorksheetQuestionsWithGemini(payload, userId),
    (cfg) => generateWorksheetQuestionsWithOpenAI(payload, cfg, userId)
  );
}

async function generateWorksheetQuestionsWithOpenAI(
  payload: GenerateQuestionsPayload,
  cfg: { base_url: string; model: string },
  userId?: string | null
): Promise<QuestionItem[]> {
  const total = Math.max(1, Math.min(50, Math.round(payload.jumlah_soal)));
  const batchSize = 15;
  const allQuestions: QuestionItem[] = [];
  const jenjang = payload.jenjang || getJenjangForKelas(payload.kelas);
  const jenjangLabel = getJenjangPedagogicalLabel(jenjang);
  const targetWeights = resolveTargetDifficultyWeights(payload);
  const pointMap = payload.bobot_poin_map || DEFAULT_DIFFICULTY_POINTS;
  const fullDistribution = distributeQuestionTypes(payload.jenis_soal_dipilih, total);
  const remainingByType = { ...fullDistribution };
  const remainingDiff = computeDifficultyCounts(total, targetWeights);

  let remaining = total;
  while (remaining > 0) {
    const take = Math.min(batchSize, remaining);
    const batchCounts: Partial<Record<QuestionType, number>> = {};
    let allocated = 0;

    for (const t of payload.jenis_soal_dipilih) {
      if (allocated >= take) break;
      const avail = remainingByType[t] || 0;
      if (avail > 0) {
        const give = Math.min(avail, take - allocated);
        batchCounts[t] = give;
        remainingByType[t] = avail - give;
        allocated += give;
      }
    }

    const batchDiff = allocateBatchDifficulties(take, remainingDiff);
    const diffSummary = [
      batchDiff.mudah > 0 ? `- Mudah: ${batchDiff.mudah} soal` : '',
      batchDiff.sedang > 0 ? `- Sedang: ${batchDiff.sedang} soal` : '',
      batchDiff.sulit > 0 ? `- Sulit: ${batchDiff.sulit} soal` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const typeSummary = Object.entries(batchCounts)
      .map(([k, v]) => `- ${k}: ${v} soal`)
      .join('\n');

    // Ringkasan soal dari panggilan sebelumnya (generate per soal) + yang sudah
    // dibuat di panggilan ini, supaya model tidak mengulang soal yang sama.
    const priorSummaries: string[] = [
      ...(payload.soal_sebelumnya ?? []),
      ...allQuestions.map((q) => q.pertanyaan.slice(0, 90)),
    ];
    const previousPrompts =
      priorSummaries.length > 0
        ? `\nDaftar inti pertanyaan yang SUDAH dibuat (JANGAN diulang):\n${priorSummaries
            .map((s, idx) => `${idx + 1}. ${s}`)
            .join('\n')}`
        : '';

    const systemInstruction = `Anda adalah pakar pedagogi dan penulis soal ${jenjangLabel} Indonesia (Kurikulum Merdeka dan K13).
Balas HANYA dengan JSON valid sesuai struktur yang diminta (tanpa teks tambahan di luar JSON).
Aturan wajib penulisan standar pendidikan:
1. ${getJenjangComplexityNote(jenjang, payload.kelas)} (Fase ${payload.fase}) menggunakan bahasa Indonesia baku sesuai EYD V, santun, dan tidak ambigu.
2. DILARANG menggunakan format markdown (**tebal**, *miring*, _, #, atau \`) maupun nomor urut di awal field pertanyaan/stimulus.
3. Pisahkan teks wacana, kutipan cerita, dialog, puisi, pantun, atau data pengantar ke field "stimulus", dan tulis kalimat pertanyaan inti saja pada field "pertanyaan". Jika soal tidak memiliki bacaan pengantar, isi "stimulus" dengan "".
4. Untuk soal rumpang (isian singkat), gunakan tepat enam titik "......" untuk bagian yang harus diisi siswa.
5. Untuk pilihan_ganda: isi array opsi dengan tepat 4 string homogen dan sejajar tanpa awalan "A./B./C./D.".
6. Untuk pilihan_ganda_kompleks: isi array opsi dengan 4 pernyataan.
7. Untuk benar_salah: isi array opsi dengan ["Benar", "Salah"].
8. Untuk menjodohkan: isi array pasangan dengan 3-4 objek {"kiri":"...","kanan":"..."}.
9. Ikuti komposisi tingkat kesulitan (Mudah, Sedang, Sulit) yang diminta secara akurat.
10. ${
      payload.sertakan_gambar
        ? 'Untuk TIAP soal, KAMU yang memutuskan apakah soal itu butuh gambar: isi butuh_gambar true bila soal menyebut benda, makhluk, tempat, proses, diagram, bangun, grafik, denah, atau situasi sehari-hari yang terbantu visual — bila ragu, pilih true. false HANYA bila soal hitungan/teks murni tanpa objek visual sama sekali (misal "7 dikali 8"). Topik sains seperti Fotosintesis hampir selalu true. Bila true, isi jenis_gambar dengan saranmu: "svg" untuk diagram/grafik/bangun geometri (garis presisi), "gambar" untuk ilustrasi suasana/benda nyata, "keduanya" bila keduanya membantu; sertakan ilustrasi_svg valid (<svg viewBox="0 0 320 180" width="320" height="180" xmlns="http://www.w3.org/2000/svg">...</svg>) bila jenis_gambar "svg" atau "keduanya", kosongkan ilustrasi_svg bila jenis_gambar "gambar" (gambar dibuat terpisah). Bila butuh_gambar false, kosongkan jenis_gambar dan ilustrasi_svg.'
        : 'Isi butuh_gambar false dan kosongkan ilustrasi_svg ("") untuk semua soal karena guru memilih tanpa gambar.'
    }`;

    const userPrompt = `Buat tepat ${take} butir soal asesmen ${jenjang}:
- Jenjang: ${jenjang} Kelas ${payload.kelas} (Fase ${payload.fase}), ${payload.kurikulum}, Semester ${payload.semester}
- Mata Pelajaran: ${payload.mapel}
- Jenis Asesmen: ${payload.assessment_type}
- Materi Pokok: ${payload.materi_pokok}
- Tujuan Pembelajaran: ${payload.tujuan_pembelajaran || 'Menguasai materi pokok'}
- Capaian Pembelajaran: ${payload.capaian_pembelajaran || 'Sesuai fase kurikulum'}
- Level Kognitif: ${payload.level_kognitif}
- Rincian jenis soal:
${typeSummary}
- Komposisi tingkat kesulitan pada batch ini (total bobot ${targetWeights.mudah}% Mudah, ${targetWeights.sedang}% Sedang, ${targetWeights.sulit}% Sulit):
${diffSummary}
${previousPrompts}

Kembalikan JSON dengan format PERSIS:
{
  "questions": [
    {
      "jenis_soal": "pilihan_ganda | pilihan_ganda_kompleks | isian_singkat | uraian | benar_salah | menjodohkan",
      "tingkat_kesulitan": "Mudah | Sedang | Sulit",
      "level_kognitif": "LOTS | MOTS | HOTS",
      "stimulus": "",
      "pertanyaan": "...",
      "opsi": ["...", "...", "...", "..."],
      "pasangan": [],
      "kunci_jawaban": "...",
      "pembahasan": "...",
      "indikator_soal": "...",
      "ilustrasi_svg": "",
      "ilustrasi_caption": "",
      "butuh_gambar": true,
      "jenis_gambar": "svg"
    }
  ]
}`;

    const parsed = await callOpenAICompatibleJson<{ questions?: Record<string, unknown>[] }>({
      baseUrl: cfg.base_url,
      model: cfg.model,
      systemInstruction,
      userPrompt,
    }, userId);

    const items = Array.isArray(parsed.questions) ? parsed.questions : [];
    for (const rawItem of items) {
      if (allQuestions.length < total) {
        allQuestions.push(
          normalizeQuestionItem(rawItem, allQuestions.length + 1, payload.jenis_soal_dipilih, pointMap)
        );
      }
    }

    if (items.length === 0) {
      throw new Error('Provider AI tidak mengembalikan daftar soal yang valid.');
    }
    remaining = total - allQuestions.length;
  }

  return allQuestions;
}

async function generateWorksheetQuestionsWithGemini(
  payload: GenerateQuestionsPayload,
  userId?: string | null
): Promise<QuestionItem[]> {
  const ai = getClient(userId);
  const total = Math.max(1, Math.min(50, Math.round(payload.jumlah_soal)));
  const batchSize = 15;
  const allQuestions: QuestionItem[] = [];
  const jenjang = payload.jenjang || getJenjangForKelas(payload.kelas);
  const jenjangLabel = getJenjangPedagogicalLabel(jenjang);
  const targetWeights = resolveTargetDifficultyWeights(payload);
  const pointMap = payload.bobot_poin_map || DEFAULT_DIFFICULTY_POINTS;

  const fullDistribution = distributeQuestionTypes(payload.jenis_soal_dipilih, total);
  const remainingByType = { ...fullDistribution };
  const remainingDiff = computeDifficultyCounts(total, targetWeights);

  let remaining = total;
  while (remaining > 0) {
    const take = Math.min(batchSize, remaining);
    const batchCounts: Partial<Record<QuestionType, number>> = {};
    let allocated = 0;

    for (const t of payload.jenis_soal_dipilih) {
      if (allocated >= take) break;
      const avail = remainingByType[t] || 0;
      if (avail > 0) {
        const give = Math.min(avail, take - allocated);
        batchCounts[t] = give;
        remainingByType[t] = avail - give;
        allocated += give;
      }
    }

    const batchDiff = allocateBatchDifficulties(take, remainingDiff);
    const diffSummary = [
      batchDiff.mudah > 0 ? `- Mudah: ${batchDiff.mudah} soal` : '',
      batchDiff.sedang > 0 ? `- Sedang: ${batchDiff.sedang} soal` : '',
      batchDiff.sulit > 0 ? `- Sulit: ${batchDiff.sulit} soal` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const typeSummary = Object.entries(batchCounts)
      .map(([k, v]) => `- ${k}: ${v} soal`)
      .join('\n');

    // Ringkasan soal dari panggilan sebelumnya (generate per soal) + yang sudah
    // dibuat di panggilan ini, supaya model tidak mengulang soal yang sama.
    const priorSummaries: string[] = [
      ...(payload.soal_sebelumnya ?? []),
      ...allQuestions.map((q) => q.pertanyaan.slice(0, 90)),
    ];
    const previousPrompts =
      priorSummaries.length > 0
        ? `\nDaftar inti pertanyaan yang SUDAH dibuat (JANGAN diulang atau mirip):\n${priorSummaries
            .map((s, idx) => `${idx + 1}. ${s}`)
            .join('\n')}`
        : '';

    const systemInstruction = `Anda adalah pakar pedagogi dan penulis soal ${jenjangLabel} di Indonesia yang menguasai Kurikulum Merdeka dan K13.
Aturan wajib penulisan standar pendidikan:
1. ${getJenjangComplexityNote(jenjang, payload.kelas)} (Fase ${payload.fase}).
2. Gunakan bahasa Indonesia baku sesuai EYD V yang jelas, komunikatif, santun, dan tidak ambigu. DILARANG memakai simbol markdown (**bold**, *italic*, _, #, \`) dan jangan menulis nomor urut di awal soal.
3. Pisahkan teks wacana, kutipan cerita, dialog, puisi/pantun, atau informasi data ke field "stimulus", sedangkan kalimat pertanyaan/perintah inti ditulis bersih di field "pertanyaan". Jika soal langsung bertanya tanpa bacaan pengantar, isi "stimulus" dengan string kosong "".
4. Untuk soal isian rumpang, gunakan tepat enam titik "......" untuk menandai bagian yang diisi siswa.
5. Untuk soal pilihan_ganda biasa: pastikan HANYA ada 1 jawaban benar yang mutlak, serta 3 pengecoh (distractor) yang masuk akal, homogen, dan sejajar panjang/strukturnya. Jangan tulis huruf "A.", "B.", "C.", "D." di dalam array opsi karena penomoran opsi dibuat sistem.
6. Untuk pilihan_ganda_kompleks: berikan 4 pernyataan yang sejajar dan siswa memilih lebih dari satu jawaban benar; tuliskan semua jawaban benar di kunci_jawaban.
7. Untuk menjodohkan: berikan 3-4 pasangan kiri dan kanan yang jelas, dan tuliskan pasangannya di kunci_jawaban.
8. Pastikan jumlah soal per tingkat kesulitan (Mudah, Sedang, Sulit) sesuai komposisi bobot yang diminta, dengan soal Sulit benar-benar menuntut analisis/penalaran lebih tinggi sesuai jenjang ${jenjang}.
9. Jangan pernah mengulang soal yang sama atau mirip. Buat variasi konteks dan sudut pandang.
10. ${
      payload.sertakan_gambar
        ? 'Untuk TIAP soal, KAMU yang memutuskan apakah soal itu butuh gambar: isi butuh_gambar true bila soal menyebut benda, makhluk, tempat, proses, diagram, bangun, grafik, denah, atau situasi sehari-hari yang terbantu visual — bila ragu, pilih true. false HANYA bila soal hitungan/teks murni tanpa objek visual sama sekali (misal "7 dikali 8"). Topik sains seperti Fotosintesis hampir selalu true. Bila true, isi jenis_gambar dengan saranmu: "svg" untuk diagram/grafik/bangun geometri (garis presisi), "gambar" untuk ilustrasi suasana/benda nyata, "keduanya" bila keduanya membantu; sertakan ilustrasi_svg yang rapi, jelas, edukatif (viewBox="0 0 320 180", stroke dan teks terbaca jelas untuk cetak hitam-putih maupun warna) bila jenis_gambar "svg" atau "keduanya", kosongkan ilustrasi_svg bila jenis_gambar "gambar" (gambar dibuat terpisah). Bila butuh_gambar false, kosongkan jenis_gambar dan ilustrasi_svg.'
        : 'Isi butuh_gambar false dan kosongkan field ilustrasi_svg (string kosong "") karena guru memilih tanpa gambar.'
    }
11. Kunci jawaban dan pembahasan wajib akurat secara keilmuan, baku, dan mudah dipahami peserta didik ${jenjang}.`;

    const prompt = `Buat tepat ${take} butir soal asesmen ${jenjang} dengan detail berikut:
- Jenjang: ${jenjang} Kelas ${payload.kelas} (Fase ${payload.fase})
- Kurikulum: ${payload.kurikulum}
- Semester: ${payload.semester}
- Mata Pelajaran: ${payload.mapel}
- Jenis Asesmen: ${payload.assessment_type}
- Materi Pokok: ${payload.materi_pokok}
- Tujuan Pembelajaran: ${payload.tujuan_pembelajaran || 'Menguasai kompetensi dasar materi pokok'}
- Capaian Pembelajaran: ${payload.capaian_pembelajaran || 'Sesuai capaian fase kurikulum'}
- Level Kognitif diminta: ${payload.level_kognitif}
- Rincian jumlah per jenis soal pada batch ini:
${typeSummary}
- Komposisi tingkat kesulitan pada batch ini (dari bobot ${targetWeights.mudah}% Mudah, ${targetWeights.sedang}% Sedang, ${targetWeights.sulit}% Sulit):
${diffSummary}
${previousPrompts}

Pastikan jumlah elemen array JSON tepat ${take} soal.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: QUESTION_ITEM_SCHEMA,
            },
          },
          required: ['questions'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{"questions":[]}').trim()) as {
      questions?: Record<string, unknown>[];
    };
    const items = Array.isArray(parsed.questions) ? parsed.questions : [];
    for (const rawItem of items) {
      if (allQuestions.length < total) {
        allQuestions.push(
          normalizeQuestionItem(rawItem, allQuestions.length + 1, payload.jenis_soal_dipilih, pointMap)
        );
      }
    }

    if (items.length === 0) {
      throw new Error('AI tidak mengembalikan data soal. Silakan coba lagi.');
    }

    remaining = total - allQuestions.length;
  }

  return allQuestions;
}

export async function regenerateSingleQuestion(
  params: {
    metadata: DocumentMetadata;
    existingQuestion: QuestionItem;
    otherQuestionsSummary: string[];
    instruction?: string;
    includeSvg?: boolean;
  },
  userId?: string | null
): Promise<QuestionItem> {
  return runWithConfiguredProvider(
    userId,
    () => regenerateSingleQuestionWithGemini(params, userId),
    async (cfg) => {
      const { metadata, existingQuestion, otherQuestionsSummary, instruction, includeSvg } = params;
      const jenjang = metadata.jenjang || getJenjangForKelas(metadata.kelas);
      const parsed = await callOpenAICompatibleJson<Record<string, unknown>>({
        baseUrl: cfg.base_url,
        model: cfg.model,
        systemInstruction:
          `Anda adalah penulis soal ${getJenjangPedagogicalLabel(jenjang)} Indonesia. Balas HANYA dengan JSON valid 1 objek soal tanpa teks tambahan dan tanpa simbol markdown (** atau *). Pisahkan wacana/bacaan ke field "stimulus" dan pertanyaan inti ke "pertanyaan".`,
        userPrompt: `Buat ulang 1 soal pengganti ${jenjang} Kelas ${metadata.kelas} (${metadata.mapel} - ${metadata.materi_pokok}).
Jenis soal: ${existingQuestion.jenis_soal}, Kesulitan: ${existingQuestion.tingkat_kesulitan}, Kognitif: ${existingQuestion.level_kognitif}.
Catatan guru: ${instruction || 'Buat variasi soal baru yang segar.'}
Soal lama: "${existingQuestion.stimulus ? `${existingQuestion.stimulus} | ` : ''}${existingQuestion.pertanyaan}"
Jangan duplikasi soal berikut:\n${otherQuestionsSummary.slice(0, 15).join('\n')}
${includeSvg ? 'Tentukan butuh_gambar (true/false) dan jenis_gambar ("svg"/"gambar"/"keduanya") sesuai kebutuhan soal; sertakan ilustrasi_svg valid bila jenis_gambar "svg" atau "keduanya".' : 'Isi butuh_gambar false dan kosongkan ilustrasi_svg ("").'}
Format JSON: {"jenis_soal":"${existingQuestion.jenis_soal}","tingkat_kesulitan":"${existingQuestion.tingkat_kesulitan}","level_kognitif":"${existingQuestion.level_kognitif}","stimulus":"","pertanyaan":"...","opsi":[],"pasangan":[],"kunci_jawaban":"...","pembahasan":"...","indikator_soal":"...","ilustrasi_svg":"","ilustrasi_caption":"","butuh_gambar":true,"jenis_gambar":"svg"}`,
      }, userId);
      const normalized = normalizeQuestionItem(parsed, existingQuestion.order, [
        existingQuestion.jenis_soal,
      ]);
      return {
        ...normalized,
        id: existingQuestion.id,
        order: existingQuestion.order,
        jenis_soal: existingQuestion.jenis_soal,
        bobot_poin: existingQuestion.bobot_poin ?? normalized.bobot_poin,
      };
    }
  );
}

async function regenerateSingleQuestionWithGemini(
  params: {
    metadata: DocumentMetadata;
    existingQuestion: QuestionItem;
    otherQuestionsSummary: string[];
    instruction?: string;
    includeSvg?: boolean;
  },
  userId?: string | null
): Promise<QuestionItem> {
  const ai = getClient(userId);
  const { metadata, existingQuestion, otherQuestionsSummary, instruction, includeSvg } = params;
  const jenjang = metadata.jenjang || getJenjangForKelas(metadata.kelas);

  const prompt = `Buat ulang 1 butir soal pengganti untuk ${jenjang} Kelas ${metadata.kelas} (Fase ${metadata.fase}), Mata Pelajaran ${metadata.mapel}, Kurikulum ${metadata.kurikulum}, Materi "${metadata.materi_pokok}".
Spesifikasi soal pengganti:
- Jenis soal: ${existingQuestion.jenis_soal}
- Tingkat kesulitan: ${existingQuestion.tingkat_kesulitan}
- Level kognitif: ${existingQuestion.level_kognitif}
- Catatan guru: ${instruction || 'Buat variasi soal baru yang segar dan tidak sama dengan soal sebelumnya.'}
- Soal lama yang diganti: "${existingQuestion.stimulus ? `${existingQuestion.stimulus} | ` : ''}${existingQuestion.pertanyaan}"
- Soal lain di dokumen yang tidak boleh diduplikasi:
${otherQuestionsSummary.slice(0, 15).join('\n')}
${
  includeSvg
    ? 'Sertakan ilustrasi_svg yang jelas jika relevan dengan soal ini (viewBox="0 0 320 180").'
    : 'Kosongkan ilustrasi_svg.'
}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        `Anda adalah penulis soal ${getJenjangPedagogicalLabel(jenjang)} profesional Indonesia. Hasilkan tepat 1 soal pengganti berbahasa Indonesia baku (EYD V), tanpa format markdown (** atau *), dengan stimulus terpisah dari pertanyaan inti jika ada bacaan pengantar, opsi sejajar tanpa huruf A./B./C./D., serta kunci jawaban dan pembahasan akurat.`,
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseSchema: QUESTION_ITEM_SCHEMA,
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
  const normalized = normalizeQuestionItem(parsed, existingQuestion.order, [
    existingQuestion.jenis_soal,
  ]);
  return {
    ...normalized,
    id: existingQuestion.id,
    order: existingQuestion.order,
    jenis_soal: existingQuestion.jenis_soal,
    bobot_poin: existingQuestion.bobot_poin ?? normalized.bobot_poin,
  };
}

function normalizeLKPDResult(parsed: Record<string, unknown>, payload: GenerateLKPDPayload): LKPDContent {
  const rawAktivitas = Array.isArray(parsed.aktivitas) ? parsed.aktivitas : [];
  const rawEval = Array.isArray(parsed.pertanyaan_evaluasi) ? parsed.pertanyaan_evaluasi : [];

  return {
    judul_kegiatan: cleanEducationalText(
      String(parsed.judul_kegiatan || payload.judul_kegiatan || payload.materi_pokok),
      { preserveNewlines: false }
    ),
    tampilkan_identitas_siswa: true,
    tampilkan_kop: true,
    tujuan_pembelajaran: cleanEducationalText(
      String(parsed.tujuan_pembelajaran || payload.tujuan_pembelajaran),
      { preserveNewlines: true }
    ),
    alat_bahan: Array.isArray(parsed.alat_bahan)
      ? parsed.alat_bahan.map((s) => cleanEducationalText(String(s), { preserveNewlines: false }))
      : [],
    petunjuk_kegiatan: Array.isArray(parsed.petunjuk_kegiatan)
      ? parsed.petunjuk_kegiatan.map((s) => cleanEducationalText(String(s), { preserveNewlines: false }))
      : [],
    materi_singkat: cleanEducationalText(String(parsed.materi_singkat || ''), {
      preserveNewlines: true,
    }),
    aktivitas: rawAktivitas.map((b: unknown) => {
      const blk = b as Record<string, unknown>;
      const tipe = String(blk.tipe || 'aktivitas') as LKPDContent['aktivitas'][number]['tipe'];
      return {
        id: crypto.randomUUID(),
        tipe: ['teks', 'tabel', 'aktivitas', 'gambar'].includes(tipe) ? tipe : 'aktivitas',
        judul: cleanEducationalText(String(blk.judul || 'Aktivitas Siswa'), {
          preserveNewlines: false,
        }),
        konten: cleanEducationalText(String(blk.konten || ''), { preserveNewlines: true }),
        tabel_headers: Array.isArray(blk.tabel_headers)
          ? blk.tabel_headers.map((s) => cleanEducationalText(String(s), { preserveNewlines: false }))
          : [],
        tabel_rows: Array.isArray(blk.tabel_rows)
          ? blk.tabel_rows.map((r: unknown) =>
              Array.isArray(r)
                ? r.map((s) => cleanEducationalText(String(s), { preserveNewlines: false }))
                : []
            )
          : [],
        langkah: Array.isArray(blk.langkah)
          ? blk.langkah.map((s) => cleanEducationalText(String(s), { preserveNewlines: false }))
          : [],
        ilustrasi_svg: sanitizeSvg(String(blk.ilustrasi_svg || '')),
        ilustrasi_image: '',
        ruang_jawaban_baris: Number(blk.ruang_jawaban_baris ?? 2),
      };
    }),
    pertanyaan_evaluasi: rawEval.map((e: unknown, idx: number) => {
      const ev = e as Record<string, unknown>;
      return {
        id: crypto.randomUUID(),
        nomor: Number(ev.nomor || idx + 1),
        pertanyaan: cleanEducationalText(String(ev.pertanyaan || ''), { preserveNewlines: true }),
        ruang_baris: Number(ev.ruang_baris ?? 3),
        kunci_jawaban: cleanEducationalText(String(ev.kunci_jawaban || ''), {
          preserveNewlines: false,
        }),
      };
    }),
    refleksi_siswa: Array.isArray(parsed.refleksi_siswa)
      ? parsed.refleksi_siswa.map((s) => cleanEducationalText(String(s), { preserveNewlines: false }))
      : ['Apa hal baru yang kamu pelajari hari ini?', 'Bagian mana yang paling menyenangkan?'],
    margin_mm: { top: 15, right: 15, bottom: 15, left: 15 },
    ukuran_font_pt: 11,
  };
}

export async function generateLKPDContent(
  payload: GenerateLKPDPayload,
  userId?: string | null
): Promise<LKPDContent> {
  const jenjang = payload.jenjang || getJenjangForKelas(payload.kelas);
  const jenjangLabel = getJenjangPedagogicalLabel(jenjang);
  return runWithConfiguredProvider(
    userId,
    () => generateLKPDContentWithGemini(payload, userId),
    async (cfg) => {
      const parsed = await callOpenAICompatibleJson<Record<string, unknown>>({
        baseUrl: cfg.base_url,
        model: cfg.model,
        systemInstruction:
          `Anda adalah perancang perangkat ajar dan LKPD ${jenjangLabel} Indonesia. Balas HANYA dengan JSON valid.`,
        userPrompt: `Susun LKPD ${jenjang}:
- Judul: ${payload.judul_kegiatan || payload.materi_pokok}
- Jenjang: ${jenjang} Kelas ${payload.kelas} (Fase ${payload.fase}), ${payload.kurikulum}, Semester ${payload.semester}, Mapel: ${payload.mapel}
- Materi: ${payload.materi_pokok}
- Tujuan: ${payload.tujuan_pembelajaran || 'Memahami dan mempraktikkan materi pokok'}
- Fokus Aktivitas: ${payload.fokus_aktivitas}
- Tabel pengamatan: ${payload.sertakan_tabel ? 'Wajib minimal 1 blok tipe "tabel"' : 'Opsional'}
- Gambar SVG: ${payload.sertakan_gambar ? 'Sertakan ilustrasi_svg valid' : 'Tidak perlu'}
- Jumlah pertanyaan evaluasi: ${payload.jumlah_evaluasi}

Kembalikan JSON dengan field: judul_kegiatan, tujuan_pembelajaran, alat_bahan (array string), petunjuk_kegiatan (array string), materi_singkat, aktivitas (array objek {tipe, judul, konten, tabel_headers, tabel_rows, langkah, ilustrasi_svg, ruang_jawaban_baris}), pertanyaan_evaluasi (array {nomor, pertanyaan, ruang_baris, kunci_jawaban}), refleksi_siswa (array string).`,
      }, userId);
      return normalizeLKPDResult(parsed, payload);
    }
  );
}

async function generateLKPDContentWithGemini(
  payload: GenerateLKPDPayload,
  userId?: string | null
): Promise<LKPDContent> {
  const ai = getClient(userId);
  const jenjang = payload.jenjang || getJenjangForKelas(payload.kelas);
  const jenjangLabel = getJenjangPedagogicalLabel(jenjang);

  const prompt = `Susun Lembar Kerja Peserta Didik (LKPD) lengkap untuk ${jenjangLabel}:
- Judul Kegiatan: ${payload.judul_kegiatan || payload.materi_pokok}
- Jenjang / Kelas / Fase: ${jenjang} Kelas ${payload.kelas} (Fase ${payload.fase})
- Kurikulum: ${payload.kurikulum}
- Semester: ${payload.semester}
- Mata Pelajaran: ${payload.mapel}
- Materi Pokok: ${payload.materi_pokok}
- Tujuan Pembelajaran: ${payload.tujuan_pembelajaran || 'Memahami dan mempraktikkan materi pokok secara aktif'}
- Capaian Pembelajaran: ${payload.capaian_pembelajaran || 'Sesuai fase kurikulum'}
- Fokus Aktivitas: ${payload.fokus_aktivitas}
- Sertakan tabel pengamatan/data: ${payload.sertakan_tabel ? 'Ya, wajib sertakan minimal 1 blok tipe "tabel" dengan header dan baris yang siap diisi siswa' : 'Opsional'}
- Sertakan gambar/diagram SVG: ${payload.sertakan_gambar ? 'Ya, sertakan minimal 1 blok atau ilustrasi_svg edukatif (viewBox="0 0 360 180") yang mendukung kegiatan' : 'Tidak perlu'}
- Jumlah pertanyaan evaluasi: ${payload.jumlah_evaluasi} soal.

Pastikan bahasa dan kedalaman kegiatan sesuai untuk siswa ${jenjang} kelas ${payload.kelas}, terstruktur jelas, dan aktivitas nyata (bukan placeholder).`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        `Anda adalah perancang perangkat ajar dan LKPD ${jenjangLabel} Indonesia. Hasilkan LKPD terstruktur dalam bahasa Indonesia yang jelas dan sesuai perkembangan peserta didik ${jenjang}.`,
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          judul_kegiatan: { type: Type.STRING },
          tujuan_pembelajaran: { type: Type.STRING },
          alat_bahan: { type: Type.ARRAY, items: { type: Type.STRING } },
          petunjuk_kegiatan: { type: Type.ARRAY, items: { type: Type.STRING } },
          materi_singkat: { type: Type.STRING },
          aktivitas: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                tipe: {
                  type: Type.STRING,
                  description: 'Pilih: teks, tabel, aktivitas, atau gambar',
                },
                judul: { type: Type.STRING },
                konten: { type: Type.STRING },
                tabel_headers: { type: Type.ARRAY, items: { type: Type.STRING } },
                tabel_rows: {
                  type: Type.ARRAY,
                  items: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                langkah: { type: Type.ARRAY, items: { type: Type.STRING } },
                ilustrasi_svg: { type: Type.STRING },
                ruang_jawaban_baris: { type: Type.INTEGER },
              },
              required: ['tipe', 'judul', 'konten'],
            },
          },
          pertanyaan_evaluasi: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                nomor: { type: Type.INTEGER },
                pertanyaan: { type: Type.STRING },
                ruang_baris: { type: Type.INTEGER },
                kunci_jawaban: { type: Type.STRING },
              },
              required: ['nomor', 'pertanyaan', 'ruang_baris'],
            },
          },
          refleksi_siswa: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'judul_kegiatan',
          'tujuan_pembelajaran',
          'alat_bahan',
          'petunjuk_kegiatan',
          'materi_singkat',
          'aktivitas',
          'pertanyaan_evaluasi',
          'refleksi_siswa',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
  return normalizeLKPDResult(parsed, payload);
}

function normalizeKisiKisiResult(
  rawRows: Record<string, unknown>[],
  metadata: DocumentMetadata,
  questions: QuestionItem[] = []
): KisiKisiRow[] {
  return rawRows.map((r, idx) => {
    const cog = String(r.level_kognitif || 'MOTS');
    const nomorSoalStr = String(r.nomor_soal || idx + 1).trim();
    const firstQuestionIndex = parseInt(nomorSoalStr, 10) - 1;
    const matchedQ =
      (Number.isFinite(firstQuestionIndex) && questions[firstQuestionIndex]) || questions[idx];
    const tingkat_kesulitan = matchedQ?.tingkat_kesulitan || 'Sedang';
    const bobot_poin =
      matchedQ?.bobot_poin ?? getDefaultBobotPoin(tingkat_kesulitan, DEFAULT_DIFFICULTY_POINTS);

    return {
      id: crypto.randomUUID(),
      nomor: Number(r.nomor || idx + 1),
      capaian_pembelajaran: cleanEducationalText(
        String(r.capaian_pembelajaran || metadata.capaian_pembelajaran || '-'),
        { preserveNewlines: false }
      ),
      tujuan_pembelajaran: cleanEducationalText(
        String(r.tujuan_pembelajaran || metadata.tujuan_pembelajaran || '-'),
        { preserveNewlines: false }
      ),
      materi: cleanEducationalText(String(r.materi || metadata.materi_pokok), {
        preserveNewlines: false,
      }),
      indikator_soal: cleanEducationalText(String(r.indikator_soal || '-'), {
        preserveNewlines: false,
      }),
      level_kognitif: cog === 'LOTS' || cog === 'HOTS' ? cog : 'MOTS',
      tingkat_kesulitan,
      bobot_poin,
      bentuk_soal: cleanEducationalText(String(r.bentuk_soal || 'Pilihan Ganda'), {
        preserveNewlines: false,
      }),
      nomor_soal: nomorSoalStr,
    };
  });
}

export async function generateKisiKisiRows(
  metadata: DocumentMetadata,
  questions: QuestionItem[],
  userId?: string | null
): Promise<KisiKisiRow[]> {
  const jenjang = metadata.jenjang || getJenjangForKelas(metadata.kelas);
  const jenjangLabel = getJenjangPedagogicalLabel(jenjang);
  return runWithConfiguredProvider(
    userId,
    () => generateKisiKisiRowsWithGemini(metadata, questions, userId),
    async (cfg) => {
      const questionSummaries = questions.map((q, idx) => ({
        nomor_soal: idx + 1,
        bentuk_soal: q.jenis_soal,
        tingkat_kesulitan: q.tingkat_kesulitan,
        bobot_poin: q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan),
        level_kognitif: q.level_kognitif,
        pertanyaan: q.pertanyaan,
        indikator_awal: q.indikator_soal,
      }));
      const parsed = await callOpenAICompatibleJson<{ rows?: Record<string, unknown>[] }>({
        baseUrl: cfg.base_url,
        model: cfg.model,
        systemInstruction:
          `Anda adalah penyusun perangkat administrasi evaluasi pembelajaran ${jenjangLabel} Indonesia. Balas HANYA dengan JSON valid.`,
        userPrompt: `Susun tabel kisi-kisi untuk ${jenjang} Kelas ${metadata.kelas} (${metadata.mapel} - ${metadata.materi_pokok}).
Daftar soal:\n${JSON.stringify(questionSummaries, null, 2)}
Kembalikan JSON {"rows":[{"nomor":1,"capaian_pembelajaran":"...","tujuan_pembelajaran":"...","materi":"...","indikator_soal":"Disajikan ...","level_kognitif":"LOTS|MOTS|HOTS","bentuk_soal":"Pilihan Ganda","nomor_soal":"1"}]}`,
      }, userId);
      return normalizeKisiKisiResult(
        Array.isArray(parsed.rows) ? parsed.rows : [],
        metadata,
        questions
      );
    }
  );
}

async function generateKisiKisiRowsWithGemini(
  metadata: DocumentMetadata,
  questions: QuestionItem[],
  userId?: string | null
): Promise<KisiKisiRow[]> {
  const ai = getClient(userId);
  const jenjang = metadata.jenjang || getJenjangForKelas(metadata.kelas);
  const jenjangLabel = getJenjangPedagogicalLabel(jenjang);

  const questionSummaries = questions.map((q, idx) => ({
    nomor_soal: idx + 1,
    bentuk_soal: q.jenis_soal,
    tingkat_kesulitan: q.tingkat_kesulitan,
    bobot_poin: q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan),
    level_kognitif: q.level_kognitif,
    pertanyaan: q.pertanyaan,
    indikator_awal: q.indikator_soal,
  }));

  const prompt = `Susun tabel Kisi-Kisi Penulisan Soal resmi berdasarkan daftar soal berikut:
Identitas Dokumen:
- Jenjang: ${jenjang} Kelas ${metadata.kelas} (Fase ${metadata.fase}), Kurikulum ${metadata.kurikulum}, Semester ${metadata.semester}
- Mata Pelajaran: ${metadata.mapel}
- Materi Pokok: ${metadata.materi_pokok}
- Capaian Pembelajaran: ${metadata.capaian_pembelajaran || 'Mengacu pada fase kurikulum'}
- Tujuan Pembelajaran: ${metadata.tujuan_pembelajaran || 'Menguasai materi pokok'}

Daftar Soal:
${JSON.stringify(questionSummaries, null, 2)}

Aturan:
- Buat 1 baris kisi-kisi per soal (urut per nomor soal 1 sampai ${questions.length} agar lengkap dan presisi dengan tingkat kesulitan dan bobot poinnya).
- Gunakan kalimat indikator soal standar ABCD/operasional ("Disajikan ..., peserta didik dapat ...").
- Bentuk soal tulis dalam bahasa Indonesia rapi: Pilihan Ganda, Pilihan Ganda Kompleks, Isian Singkat, Uraian, Benar/Salah, atau Menjodohkan.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        `Anda adalah penyusun perangkat administrasi evaluasi pembelajaran ${jenjangLabel} Indonesia. Hasilkan kisi-kisi soal yang formal, sistematis, dan selaras dengan daftar soal.`,
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          rows: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                nomor: { type: Type.INTEGER },
                capaian_pembelajaran: { type: Type.STRING },
                tujuan_pembelajaran: { type: Type.STRING },
                materi: { type: Type.STRING },
                indikator_soal: { type: Type.STRING },
                level_kognitif: { type: Type.STRING },
                bentuk_soal: { type: Type.STRING },
                nomor_soal: { type: Type.STRING },
              },
              required: [
                'nomor',
                'capaian_pembelajaran',
                'tujuan_pembelajaran',
                'materi',
                'indikator_soal',
                'level_kognitif',
                'bentuk_soal',
                'nomor_soal',
              ],
            },
          },
        },
        required: ['rows'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{"rows":[]}').trim()) as {
    rows?: Record<string, unknown>[];
  };
  const rawRows = Array.isArray(parsed.rows) ? parsed.rows : [];
  return normalizeKisiKisiResult(rawRows, metadata, questions);
}

export async function generateQuestionIllustration(
  params: {
    metadata: DocumentMetadata;
    question: QuestionItem;
    instruction?: string;
  },
  userId?: string | null
): Promise<{ ilustrasi_svg: string; ilustrasi_caption: string }> {
  const jenjang = params.metadata.jenjang || getJenjangForKelas(params.metadata.kelas);
  return runWithConfiguredProvider(
    userId,
    () => generateQuestionIllustrationWithGemini(params, userId),
    async (cfg) => {
      const { metadata, question, instruction } = params;
      const parsed = await callOpenAICompatibleJson<{
        ilustrasi_svg?: string;
        ilustrasi_caption?: string;
      }>({
        baseUrl: cfg.base_url,
        model: cfg.model,
        systemInstruction:
          `Anda adalah ilustrator grafis vektor edukatif ${jenjang} Indonesia. Balas HANYA dengan JSON valid.`,
        userPrompt: `Buat 1 ilustrasi SVG edukatif untuk soal ${jenjang} Kelas ${metadata.kelas} (${metadata.mapel} - ${metadata.materi_pokok}).
Pertanyaan: "${question.pertanyaan}"
${question.opsi.length > 0 ? `Pilihan: ${question.opsi.join(' | ')}` : ''}
Permintaan: ${instruction?.trim() || `Buat visual yang jelas membantu siswa ${jenjang} memahami soal.`}
Wajib gunakan format <svg viewBox="0 0 320 180" width="320" height="180" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="320" height="180" fill="#ffffff" />...</svg> tanpa <script> atau <image>.
Format JSON: {"ilustrasi_svg":"<svg ...>...</svg>","ilustrasi_caption":"..."}`,
      }, userId);
      const cleanSvg = sanitizeSvg(parsed.ilustrasi_svg);
      if (!cleanSvg) {
        throw new Error('Provider AI gagal membuat diagram SVG yang valid. Silakan coba lagi.');
      }
      return {
        ilustrasi_svg: cleanSvg,
        ilustrasi_caption: String(parsed.ilustrasi_caption || '').trim(),
      };
    }
  );
}

async function generateQuestionIllustrationWithGemini(
  params: {
    metadata: DocumentMetadata;
    question: QuestionItem;
    instruction?: string;
  },
  userId?: string | null
): Promise<{ ilustrasi_svg: string; ilustrasi_caption: string }> {
  const ai = getClient(userId);
  const { metadata, question, instruction } = params;
  const jenjang = metadata.jenjang || getJenjangForKelas(metadata.kelas);

  const prompt = `Buat satu gambar ilustrasi atau diagram SVG edukatif untuk soal ${jenjang} Kelas ${metadata.kelas} (${metadata.mapel} - ${metadata.materi_pokok}).
Pertanyaan soal: "${question.pertanyaan}"
${question.opsi.length > 0 ? `Pilihan: ${question.opsi.join(' | ')}` : ''}
${instruction?.trim() ? `Permintaan khusus guru: "${instruction.trim()}"` : `Buat visual yang paling membantu siswa ${jenjang} memahami soal ini.`}

Aturan SVG wajib:
1. Gunakan format SVG mandiri: <svg viewBox="0 0 320 180" width="320" height="180" xmlns="http://www.w3.org/2000/svg">...</svg>.
2. Awali dengan latar putih <rect x="0" y="0" width="320" height="180" fill="#ffffff" />.
3. Gunakan bentuk vektor yang jelas dan rapi (rect, circle, path, line, polygon, text) dengan warna biru navy #0F294A, biru #0284C7, dan aksen lembut ramah cetak A4.
4. Pastikan teks label menggunakan font-family="Arial, sans-serif", ukuran terbaca (11-14px), tidak keluar area viewBox, dan tidak bertumpuk.
5. Jangan menggunakan <image>, tautan eksternal, <script>, atau animasi.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        `Anda adalah ilustrator grafis vektor edukatif untuk materi ajar ${jenjang} Indonesia. Hasilkan kode SVG yang bersih, proporsional, jelas dibaca peserta didik, dan siap cetak.`,
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          ilustrasi_svg: {
            type: Type.STRING,
            description: 'Kode SVG lengkap diawali <svg dan diakhiri </svg>.',
          },
          ilustrasi_caption: {
            type: Type.STRING,
            description: 'Keterangan gambar singkat dalam bahasa Indonesia.',
          },
        },
        required: ['ilustrasi_svg', 'ilustrasi_caption'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    ilustrasi_svg?: string;
    ilustrasi_caption?: string;
  };
  const cleanSvg = sanitizeSvg(parsed.ilustrasi_svg);
  if (!cleanSvg) {
    throw new Error('AI gagal membuat diagram SVG yang valid. Silakan coba deskripsi lain.');
  }

  return {
    ilustrasi_svg: cleanSvg,
    ilustrasi_caption: String(parsed.ilustrasi_caption || '').trim(),
  };
}


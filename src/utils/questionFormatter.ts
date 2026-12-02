import type { QuestionItem, QuestionType } from '../types.ts';

export function cleanEducationalText(
  raw?: string,
  options?: { preserveNewlines?: boolean }
): string {
  if (!raw || typeof raw !== 'string') return '';
  const preserveNewlines = options?.preserveNewlines !== false;

  let text = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\\n/g, '\n')
    .trim();

  // Hapus heading markdown di awal baris (misal: ## Judul)
  text = text.replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '');

  // Hapus pembungkus bold/italic markdown tanpa mengganggu tanda kali (2 * 3)
  text = text.replace(/\*\*([^*\n]+?)\*\*/g, '$1');
  text = text.replace(/__([^_\n]+?)__/g, '$1');
  text = text.replace(/\*(?=[^\s*])([^*\n]+?)(?<=[^\s*])\*/g, '$1');
  text = text.replace(/`([^`\n]+?)`/g, '$1');

  // Hapus bullet markdown di awal baris tunggal jika tidak membentuk daftar terstruktur
  text = text.replace(/^[ \t]*[-*•][ \t]+/gm, '');

  // Standarkan penanda isian rumpang (____ atau .... panjang) menjadi 6 titik (......)
  text = text.replace(/_{3,}/g, '......');
  text = text.replace(/\.{4,}/g, '......');

  // Rapikan spasi per baris
  const lines = text.split('\n').map((line) => {
    let cleaned = line.replace(/[ \t]{2,}/g, ' ').trim();
    // Hapus spasi sebelum tanda baca umum
    cleaned = cleaned.replace(/\s+([,?;:!])/g, '$1');
    // Hapus spasi sebelum titik jika bukan bagian dari rumpang (......)
    cleaned = cleaned.replace(/([^\s.])\s+\.(?!\.)/g, '$1.');
    // Pastikan ada spasi setelah tanda tanya/seru/titik koma jika langsung diikuti huruf
    cleaned = cleaned.replace(/([?;!])([A-Za-zÀ-ÿ])/g, '$1 $2');
    return cleaned;
  });

  text = preserveNewlines
    ? lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
    : lines.filter(Boolean).join(' ').replace(/[ \t]{2,}/g, ' ').trim();

  return text;
}

export function stripLeadingQuestionNumber(raw: string): string {
  return raw
    .replace(/^\s*(?:no\.?|nomor|soal)\s*\d+\s*[:.)\-]\s*/i, '')
    .replace(/^\s*\(?\d{1,2}\)?[.)]\s+(?=[A-Za-zÀ-ÿ"“'([])/i, '')
    .trim();
}

export function stripLeadingOptionLetter(raw: string): string {
  return raw
    .replace(/^\s*\(?[A-Ea-e]\)?[.)]\s+/u, '')
    .replace(/^\s*[A-Ea-e]\s*[-:]\s+/u, '')
    .trim();
}

const STIMULUS_LEAD_REGEX =
  /^(?:bacalah|cermati|perhatikan|simaklah|amati|amatilah)\s+(?:teks|bacaan|cerita|paragraf|puisi|pantun|dialog|percakapan|tabel|data|grafik|ilustrasi|gambar|penggalan|kutipan)\b/i;

const INTERROGATIVE_START_REGEX =
  /^(?:apa|apakah|siapa|siapakah|kapan|kapankah|di\s*mana|ke\s*mana|dari\s*mana|mengapa|kenapa|bagaimana|bagaimanakah|berapa|berapakah|mana|manakah|tuliskan|sebutkan|jelaskan|hitunglah|tentukan|lengkapilah|isilah|urutkan|pasangkan|manakah)\b/i;

export function splitStimulusAndQuestion(
  rawPertanyaan: string,
  existingStimulus?: string
): { stimulus: string; pertanyaan: string } {
  const cleanExisting = cleanEducationalText(existingStimulus, { preserveNewlines: true });
  let cleanBody = stripLeadingQuestionNumber(
    cleanEducationalText(rawPertanyaan, { preserveNewlines: true })
  );

  if (cleanExisting) {
    cleanBody = cleanBody.replace(/^(?:pertanyaan|soal)\s*[:\-]\s*/i, '').trim();
    return {
      stimulus: cleanExisting,
      pertanyaan: cleanBody,
    };
  }

  // Pola eksplisit pemisah "Pertanyaan:" atau "Soal:" setelah teks bacaan
  const explicitMatch = cleanBody.match(
    /^([\s\S]{25,}?)\n+\s*(?:pertanyaan|soal)\s*[:\-]\s*([\s\S]{10,})$/i
  );
  if (explicitMatch) {
    return {
      stimulus: explicitMatch[1].trim(),
      pertanyaan: explicitMatch[2].trim(),
    };
  }

  // Pola baris-baris atau paragraf terpisah dengan bacaan di atas dan soal inti di bawah
  const paragraphs = cleanBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length >= 2) {
    const lastPart = paragraphs[paragraphs.length - 1];
    const headPart = paragraphs.slice(0, -1).join('\n\n');
    const looksLikeQuestion =
      lastPart.endsWith('?') ||
      lastPart.includes('......') ||
      INTERROGATIVE_START_REGEX.test(lastPart);

    if (headPart.length >= 25 && lastPart.length >= 10 && looksLikeQuestion) {
      return {
        stimulus: headPart,
        pertanyaan: lastPart,
      };
    }
  }

  // Pola 1 newline setelah instruksi bacaan + isi wacana lalu pertanyaan di baris akhir
  const lines = cleanBody
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length >= 2 && (STIMULUS_LEAD_REGEX.test(lines[0]) || lines.slice(0, -1).join(' ').length >= 70)) {
    const lastLine = lines[lines.length - 1];
    const leadLines = lines.slice(0, -1).join('\n');
    const looksLikeQuestion =
      lastLine.endsWith('?') ||
      lastLine.includes('......') ||
      INTERROGATIVE_START_REGEX.test(lastLine);
    if (leadLines.length >= 30 && lastLine.length >= 10 && looksLikeQuestion) {
      return {
        stimulus: leadLines,
        pertanyaan: lastLine,
      };
    }
  }

  return {
    stimulus: '',
    pertanyaan: cleanBody,
  };
}

function capitalizeFirstLetter(text: string): string {
  if (!text) return '';
  return text.replace(/^([^A-Za-zÀ-ÿ]*)([a-zà-ÿ])/u, (_, prefix, ch) => prefix + ch.toUpperCase());
}

export function formatQuestionStemPunctuation(stem: string, jenisSoal: QuestionType): string {
  let text = capitalizeFirstLetter(stem.trim());
  if (!text) return '';

  // Hindari menimpa jika sudah diakhiri tanda baca baku atau penanda rumpang
  if (/[?.!:]$/.test(text) || text.endsWith('......')) {
    return text;
  }

  const isQuestionPhrase =
    INTERROGATIVE_START_REGEX.test(text) ||
    /\b(?:apakah|siapakah|kapankah|mengapakah|bagaimanakah|berapakah|manakah|di manakah)\b/i.test(
      text
    );

  if (jenisSoal === 'isian_singkat') {
    if (isQuestionPhrase && !text.includes('......')) {
      return `${text}?`;
    }
    return text.endsWith('.') ? text : `${text}.`;
  }

  if (
    jenisSoal === 'pilihan_ganda' ||
    jenisSoal === 'pilihan_ganda_kompleks' ||
    jenisSoal === 'uraian'
  ) {
    return isQuestionPhrase ? `${text}?` : `${text}.`;
  }

  return text;
}

export function shouldUseTwoColumnOptions(opsi: string[]): boolean {
  if (!Array.isArray(opsi) || opsi.length === 0 || opsi.length > 4) {
    return false;
  }
  return opsi.every((opt) => {
    const trimmed = (opt || '').trim();
    return trimmed.length > 0 && trimmed.length <= 24 && !trimmed.includes('\n');
  });
}

export function normalizeQuestionToEducationalStandard(q: QuestionItem): QuestionItem {
  const { stimulus: rawStimulus, pertanyaan: rawStem } = splitStimulusAndQuestion(
    q.pertanyaan || '',
    q.stimulus
  );

  const stimulus = capitalizeFirstLetter(
    cleanEducationalText(rawStimulus, { preserveNewlines: true })
  );
  const pertanyaan = formatQuestionStemPunctuation(
    cleanEducationalText(rawStem, { preserveNewlines: true }),
    q.jenis_soal
  );

  let opsi = Array.isArray(q.opsi)
    ? q.opsi.map((opt) => cleanEducationalText(String(opt), { preserveNewlines: false }))
    : [];

  if (q.jenis_soal === 'pilihan_ganda') {
    opsi = opsi.map((opt) => capitalizeFirstLetter(stripLeadingOptionLetter(opt)));
  } else if (q.jenis_soal === 'pilihan_ganda_kompleks') {
    opsi = opsi.map((opt) => capitalizeFirstLetter(stripLeadingOptionLetter(opt)));
  } else if (q.jenis_soal === 'benar_salah') {
    opsi = ['Benar', 'Salah'];
  }

  const pasangan = Array.isArray(q.pasangan)
    ? q.pasangan.map((pair) => ({
        kiri: capitalizeFirstLetter(
          cleanEducationalText(pair.kiri, { preserveNewlines: false })
        ),
        kanan: capitalizeFirstLetter(
          cleanEducationalText(pair.kanan, { preserveNewlines: false })
        ),
      }))
    : [];

  const kunci_jawaban = cleanEducationalText(q.kunci_jawaban, { preserveNewlines: false });
  const pembahasan = capitalizeFirstLetter(
    cleanEducationalText(q.pembahasan, { preserveNewlines: true })
  );
  const indikator_soal = capitalizeFirstLetter(
    cleanEducationalText(q.indikator_soal, { preserveNewlines: false })
  );
  const ilustrasi_caption = capitalizeFirstLetter(
    cleanEducationalText(q.ilustrasi_caption || '', { preserveNewlines: false })
  );

  return {
    ...q,
    stimulus,
    pertanyaan,
    opsi,
    pasangan,
    kunci_jawaban,
    pembahasan,
    indikator_soal,
    ilustrasi_caption,
  };
}

export function normalizeWorksheetQuestions(questions: QuestionItem[]): {
  questions: QuestionItem[];
  changedCount: number;
} {
  let changedCount = 0;
  const normalized = questions.map((q, idx) => {
    const next = normalizeQuestionToEducationalStandard({ ...q, order: idx + 1 });
    const changed =
      (q.stimulus || '') !== (next.stimulus || '') ||
      q.pertanyaan !== next.pertanyaan ||
      JSON.stringify(q.opsi) !== JSON.stringify(next.opsi) ||
      JSON.stringify(q.pasangan) !== JSON.stringify(next.pasangan) ||
      q.kunci_jawaban !== next.kunci_jawaban ||
      q.pembahasan !== next.pembahasan ||
      q.indikator_soal !== next.indikator_soal;
    if (changed) changedCount += 1;
    return next;
  });

  return { questions: normalized, changedCount };
}

import type { DocumentMetadata, QuestionItem } from '../src/types';

const FLUX_MODEL = '@cf/black-forest-labs/flux-1-schnell';

function getCloudflareConfig(): { accountId: string; apiToken: string } {
  const accountId = (process.env.CF_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CF_API_TOKEN || '').trim();
  if (!accountId || !apiToken) {
    throw new Error(
      'Gambar AI Cloudflare belum dikonfigurasi di server (CF_ACCOUNT_ID / CF_API_TOKEN).'
    );
  }
  return { accountId, apiToken };
}

/**
 * FLUX paling bagus dengan prompt bahasa Inggris yang visual. Kalimat soal
 * TIDAK dikutip mentah-mentah — model cenderung menyalin teks itu ke dalam
 * gambar dan hasilnya garbled (apalagi bahasa Indonesia). Sebagai gantinya
 * gambar digambarkan dari topiknya saja, dengan larangan teks yang tegas.
 * Untuk soal hitungan, konsep operasinya diekstrak dari soal (angka +
 * kata operasi) supaya gambarnya nyambung — mis. "multiplication of 7
 * and 8" — tanpa mengutip kalimat soalnya.
 */
function describeMathConcept(question: string): string | null {
  const numbers = question.match(/\d+(?:[.,]\d+)?/g) ?? [];
  const lower = question.toLowerCase();
  const op =
    lower.includes('dikali') || lower.includes('kali') || lower.includes('×')
      ? 'multiplication'
      : lower.includes('ditambah') || lower.includes('tambah') || lower.includes('+')
        ? 'addition'
        : lower.includes('dikurangi') || lower.includes('kurang') || lower.includes('−')
          ? 'subtraction'
          : lower.includes('dibagi') || lower.includes('bagi') || lower.includes('÷')
            ? 'division'
            : null;
  if (op && numbers.length >= 2) {
    return `${op} of ${numbers[0]} and ${numbers[1]}, colorful number blocks and counting objects`;
  }
  if (numbers.length > 0) {
    return `numbers ${numbers.slice(0, 3).join(', ')}, colorful number blocks`;
  }
  return null;
}

function buildImagePrompt(
  metadata: DocumentMetadata,
  question: QuestionItem,
  customInstruction?: string
): string {
  const lines = [
    `Educational illustration for Indonesian ${metadata.jenjang} school students learning ${metadata.mapel}: ${metadata.materi_pokok}.`,
    'Show the concept with friendly cartoon characters and clear colorful objects, simple composition, suitable for a school worksheet.',
    'Absolutely no text, no words, no letters, no numbers, no symbols, no equations in the image - pure illustration only.',
  ];
  const concept = describeMathConcept(question.pertanyaan);
  if (concept) {
    lines.push(`Visual concept: ${concept}.`);
  }
  if (customInstruction?.trim()) {
    lines.push(`Style request: ${customInstruction.trim().slice(0, 200)}`);
  }
  return lines.join(' ');
}

export async function generateQuestionImage(params: {
  metadata: DocumentMetadata;
  question: QuestionItem;
  instruction?: string;
}): Promise<{ ilustrasi_image: string; ilustrasi_caption: string }> {
  const { accountId, apiToken } = getCloudflareConfig();
  const prompt = buildImagePrompt(params.metadata, params.question, params.instruction);

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${FLUX_MODEL}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      // Model ini hanya menerima prompt + steps (width/height ditolak 400);
      // hasilnya 1024x1024 (~58 Neurons).
      body: JSON.stringify({ prompt, steps: 4 }),
    }
  );

  // Cloudflare mengembalikan gambar dalam dua bentuk (keduanya pernah
  // teramati): biner image/* langsung, atau JSON {"result":{"image": base64}}.
  // Terima keduanya.
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let detail = '';
    try {
      const data = (await res.json()) as {
        errors?: Array<{ message?: string }>;
        messages?: Array<{ message?: string }>;
      };
      detail =
        data?.errors?.map((e) => e.message).filter(Boolean).join('; ') ||
        data?.messages?.map((m) => m.message).filter(Boolean).join('; ') ||
        '';
    } catch {
      // Bukan JSON — pakai status saja.
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        'Kunci Cloudflare ditolak (401/403). Periksa CF_API_TOKEN di server.'
      );
    }
    throw new Error(
      `Cloudflare gagal membuat gambar (${res.status}).${detail ? ` ${detail}` : ''}`
    );
  }

  let jpeg: Buffer | null = null;
  if (contentType.startsWith('image/')) {
    jpeg = Buffer.from(await res.arrayBuffer());
  } else {
    const data = (await res.json()) as { result?: { image?: string } };
    const b64 = (data?.result?.image || '').trim();
    if (b64) {
      jpeg = Buffer.from(b64, 'base64');
    }
  }
  if (!jpeg || jpeg.length < 1000) {
    throw new Error('Cloudflare mengembalikan gambar kosong.');
  }
  return {
    ilustrasi_image: `data:image/jpeg;base64,${jpeg.toString('base64')}`,
    ilustrasi_caption: `Ilustrasi AI: ${params.question.pertanyaan.slice(0, 80)}`,
  };
}

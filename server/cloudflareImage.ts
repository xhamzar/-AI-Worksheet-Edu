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
 * FLUX paling bagus dengan prompt bahasa Inggris yang visual. Teks di dalam
 * gambar diminta TIDAK ADA (model sering salah eja, apalagi bahasa Indonesia).
 */
function buildImagePrompt(
  metadata: DocumentMetadata,
  question: QuestionItem,
  customInstruction?: string
): string {
  const lines = [
    `Educational illustration for Indonesian ${metadata.jenjang} school students, subject ${metadata.mapel} (${metadata.materi_pokok}).`,
    `It should help understand this question: "${question.pertanyaan.slice(0, 200)}"`,
    'Clean, colorful, friendly flat illustration, clear and simple, suitable for a school worksheet.',
    'No text, no words, no letters, no numbers inside the image.',
  ];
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

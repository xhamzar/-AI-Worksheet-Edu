import type { DocumentMetadata, QuestionItem } from '../src/types';

const FLUX_MODEL = '@cf/black-forest-labs/flux-1-schnell';
/** 768px cukup untuk cetak A4 dan lebih hemat Neurons daripada 1024px. */
const IMAGE_SIZE = 768;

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
      body: JSON.stringify({
        prompt,
        steps: 4,
        width: IMAGE_SIZE,
        height: IMAGE_SIZE,
      }),
    }
  );

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.startsWith('image/')) {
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

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1000) {
    throw new Error('Cloudflare mengembalikan gambar kosong.');
  }
  return {
    ilustrasi_image: `data:image/jpeg;base64,${buf.toString('base64')}`,
    ilustrasi_caption: `Ilustrasi AI: ${params.question.pertanyaan.slice(0, 80)}`,
  };
}

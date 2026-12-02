import dns from 'dns/promises';
import net from 'net';
import { getUserApiKey } from './db.ts';

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrReservedIp(address: string): boolean {
  const lower = address.toLowerCase().trim();
  if (lower.startsWith('::ffff:')) {
    return isPrivateOrReservedIpv4(lower.slice(7));
  }
  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    return isPrivateOrReservedIpv4(lower);
  }
  if (ipVersion === 6) {
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // fc00::/7 ULA
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return true; // fe80::/10 link-local
    }
    return false;
  }
  return true;
}

export function validateProviderBaseUrlSync(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    throw new Error('Base URL provider tidak boleh kosong.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Format Base URL provider tidak valid. Gunakan URL lengkap seperti https://api.openai.com/v1');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Base URL provider harus menggunakan protokol aman HTTPS (https://).');
  }

  if (parsed.username || parsed.password) {
    throw new Error('Base URL provider tidak boleh mengandung username atau password.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Base URL provider tidak diizinkan mengarah ke alamat lokal atau internal.');
  }

  if (net.isIP(host) !== 0 && isPrivateOrReservedIp(host)) {
    throw new Error('Base URL provider tidak diizinkan mengarah ke alamat IP privat atau metadata.');
  }

  return parsed.toString().replace(/\/+$/, '');
}

async function validateProviderBaseUrlForFetch(rawUrl: string): Promise<string> {
  const cleanUrl = validateProviderBaseUrlSync(rawUrl);
  const hostname = new URL(cleanUrl).hostname;

  if (net.isIP(hostname) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Alamat IP tujuan provider tidak diizinkan.');
    }
    return cleanUrl;
  }

  let records: { address: string }[];
  try {
    records = await dns.lookup(hostname, { all: true });
  } catch {
    throw new Error(`Nama host provider (${hostname}) tidak dapat ditemukan. Periksa Base URL Anda.`);
  }

  if (!records || records.length === 0) {
    throw new Error(`Nama host provider (${hostname}) tidak dapat dijangkau.`);
  }

  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('Alamat jaringan provider mengarah ke IP internal dan diblokir demi keamanan.');
    }
  }

  return cleanUrl;
}

function extractJsonFromContent(rawContent: string): string {
  const trimmed = rawContent.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function buildChatCompletionsUrl(cleanBaseUrl: string): string {
  if (cleanBaseUrl.endsWith('/chat/completions')) {
    return cleanBaseUrl;
  }
  return `${cleanBaseUrl}/chat/completions`;
}

export async function callOpenAICompatibleJson<T>(
  params: {
    baseUrl: string;
    model: string;
    systemInstruction: string;
    userPrompt: string;
  },
  userId?: string | null,
  // Kunci sekali pakai (mis. dari tombol Tes sebelum disimpan) — tidak disimpan.
  overrideApiKey?: string | null
): Promise<T> {
  // Kunci sekali pakai diutamakan, lalu kunci milik guru, lalu kunci server (env).
  const apiKey =
    (overrideApiKey || '').trim() ||
    getUserApiKey(userId, 'openai') ||
    (process.env.OPENAI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error(
      'Kunci API provider belum diatur. Isi kunci Anda di Pengaturan > Penyedia AI (Kunci API Saya), atau atur OPENAI_API_KEY di server.'
    );
  }

  const cleanBaseUrl = await validateProviderBaseUrlForFetch(params.baseUrl);
  const endpoint = buildChatCompletionsUrl(cleanBaseUrl);
  const model = (params.model || '').trim();
  if (!model) {
    throw new Error('Nama model provider OpenAI wajib diisi.');
  }

  const sendRequest = async (useJsonFormat: boolean) => {
    const body: Record<string, unknown> = {
      model,
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.userPrompt },
      ],
      temperature: 0.4,
    };
    if (useJsonFormat) {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'User-Agent': 'ai-worksheet-sd/1.0',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(65000),
    });

    const text = await res.text();
    let parsedBody: Record<string, unknown> = {};
    try {
      parsedBody = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      parsedBody = {};
    }

    return { res, text, parsedBody };
  };

  let attempt = await sendRequest(true);
  if (
    attempt.res.status === 400 &&
    /response_format|json_object/i.test(attempt.text)
  ) {
    attempt = await sendRequest(false);
  }

  if (!attempt.res.ok) {
    const errObj = attempt.parsedBody.error as { message?: string } | undefined;
    const upstreamMsg = errObj?.message || attempt.text.slice(0, 220) || `HTTP ${attempt.res.status}`;
    if (attempt.res.status === 401 || attempt.res.status === 403) {
      throw new Error(
        `Kunci API provider ditolak (${attempt.res.status}). Periksa kembali kunci Anda di Pengaturan > Penyedia AI.`
      );
    }
    if (attempt.res.status === 404) {
      throw new Error(
        `Endpoint atau model "${model}" tidak ditemukan di provider (${upstreamMsg}). Periksa Base URL dan nama model.`
      );
    }
    if (attempt.res.status === 429) {
      throw new Error(
        `Batas penggunaan / kuota provider habis (429). Tunggu sebentar atau ganti model/provider.`
      );
    }
    throw new Error(`Gagal menghubungi provider OpenAI (${attempt.res.status}): ${upstreamMsg}`);
  }

  const choices = Array.isArray(attempt.parsedBody.choices) ? attempt.parsedBody.choices : [];
  const firstChoice = choices[0] as { message?: { content?: unknown } } | undefined;
  const rawContent = firstChoice?.message?.content;

  let textContent = '';
  if (typeof rawContent === 'string') {
    textContent = rawContent;
  } else if (Array.isArray(rawContent)) {
    textContent = rawContent
      .map((part: unknown) =>
        typeof part === 'object' && part && 'text' in part ? String((part as { text?: unknown }).text || '') : ''
      )
      .join('');
  }

  if (!textContent.trim()) {
    throw new Error('Provider AI tidak mengembalikan konten jawaban.');
  }

  const jsonString = extractJsonFromContent(textContent);
  try {
    return JSON.parse(jsonString) as T;
  } catch {
    throw new Error('Format JSON dari provider AI tidak valid. Coba ulangi atau pilih model lain yang mendukung JSON.');
  }
}

export async function testOpenAICompatibleConnection(
  params: {
    baseUrl: string;
    model: string;
  },
  userId?: string | null,
  overrideApiKey?: string | null
): Promise<{ model: string; latency_ms: number; message: string }> {
  const start = Date.now();
  const data = await callOpenAICompatibleJson<{ status?: string }>(
    {
      baseUrl: params.baseUrl,
      model: params.model,
      systemInstruction: 'Anda asisten pengujian koneksi. Balas hanya dalam format JSON: {"status":"ok"}.',
      userPrompt: 'Balas dengan JSON {"status":"ok"} sekarang.',
    },
    userId,
    overrideApiKey
  );
  const latency_ms = Date.now() - start;
  const okText = data?.status ? ` (${String(data.status)})` : '';
  return {
    model: params.model,
    latency_ms,
    message: `Berhasil terhubung ke ${params.baseUrl} menggunakan model ${params.model}${okText} dalam ${latency_ms} ms.`,
  };
}

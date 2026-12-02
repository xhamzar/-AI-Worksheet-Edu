import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

// Kunci API AI tiap guru disimpan terenkripsi (AES-256-GCM) di database,
// bukan teks biasa — dan tidak pernah dikembalikan utuh ke frontend.
// Kunci enkripsi: env AI_KEYS_ENCRYPTION_KEY (32 byte, hex 64 karakter atau
// base64) bila ada; kalau tidak, dibuat sekali dan disimpan di
// data/.encryption-key (chmod 600). GANTI/HILANGNYA file/kunci ini membuat
// kunci guru yang tersimpan tidak bisa didekripsi lagi (mereka harus isi ulang).

const KEY_FILE = path.resolve(process.cwd(), 'data', '.encryption-key');
let cachedKey: Buffer | null = null;

function loadEncryptionKey(): Buffer {
  if (cachedKey) return cachedKey;

  const envKey = (process.env.AI_KEYS_ENCRYPTION_KEY || '').trim();
  if (envKey) {
    const buf = /^[0-9a-fA-F]{64}$/.test(envKey)
      ? Buffer.from(envKey, 'hex')
      : Buffer.from(envKey, 'base64');
    if (buf.length === 32) {
      cachedKey = buf;
      return buf;
    }
  }

  try {
    if (fs.existsSync(KEY_FILE)) {
      const raw = fs.readFileSync(KEY_FILE, 'utf8').trim();
      if (/^[0-9a-fA-F]{64}$/.test(raw)) {
        cachedKey = Buffer.from(raw, 'hex');
        return cachedKey;
      }
    }
  } catch {
    // lanjut ke pembuatan kunci baru di bawah
  }

  const fresh = crypto.randomBytes(32);
  try {
    fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true });
    fs.writeFileSync(KEY_FILE, fresh.toString('hex'), { mode: 0o600 });
  } catch {
    // tidak bisa persist — kunci hanya hidup di memori proses ini
  }
  cachedKey = fresh;
  return fresh;
}

export function encryptApiKey(plain: string): string {
  const key = loadEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${ciphertext.toString('hex')}:${tag.toString('hex')}`;
}

export function decryptApiKey(enc: string): string | null {
  try {
    const parts = enc.split(':');
    if (parts.length !== 4 || parts[0] !== 'v1') return null;
    const key = loadEncryptionKey();
    const iv = Buffer.from(parts[1], 'hex');
    const ciphertext = Buffer.from(parts[2], 'hex');
    const tag = Buffer.from(parts[3], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

/** Tampilan aman untuk kunci: hanya 4 karakter terakhir, mis. ••••••••a1b2 */
export function maskApiKey(key: string): string {
  const clean = key.trim();
  if (clean.length <= 4) return '••••';
  return `••••••••${clean.slice(-4)}`;
}

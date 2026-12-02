import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  getDefaultBobotPoin,
  getJenjangForKelas,
  type ActivityLogItem,
  type AdoptCommunityTarget,
  type AiProviderPresetId,
  type AiProviderSettings,
  type AiProviderSettingsResponse,
  type AiProviderType,
  type ApiTokenInfo,
  type AuthorProfileResponse,
  type CommunityCommentItem,
  type CommunityQuestionItem,
  type DashboardData,
  type DocumentCommentItem,
  type DocumentMetadata,
  type DocumentShareMode,
  type DocumentType,
  type JenjangPendidikan,
  type KisiKisiContent,
  type LKPDContent,
  type LibraryKeyMode,
  type LibraryVisibility,
  type PublicLibraryDocumentDetail,
  type PublicLibraryDocumentSummary,
  type PublicSharedDocumentResponse,
  type QuestionBankItem,
  type QuestionItem,
  type SavedCollectionItem,
  type SavedDocument,
  type SchoolConfig,
  type ShareVisibility,
  type TeachingLevel,
  type UserProfile,
  type WorksheetContent,
} from '../src/types.ts';
import { normalizeQuestionToEducationalStandard } from '../src/utils/questionFormatter.ts';
import { sanitizeSvg } from '../src/utils/svgHelper.ts';
import { buildSeedDocuments } from './seedData.ts';
import { decryptApiKey, encryptApiKey, maskApiKey } from './secrets.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'worksheet_sd.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS school_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    nama_sekolah TEXT NOT NULL,
    npsn TEXT NOT NULL,
    alamat_sekolah TEXT NOT NULL,
    kepala_sekolah TEXT NOT NULL,
    nama_guru TEXT NOT NULL,
    tahun_pelajaran TEXT NOT NULL,
    logo_data_url TEXT NOT NULL DEFAULT '',
    kop_style TEXT NOT NULL DEFAULT 'resmi',
    margin_default_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    metadata_json TEXT NOT NULL,
    content_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS question_bank (
    id TEXT PRIMARY KEY,
    document_id TEXT,
    kelas INTEGER NOT NULL,
    fase TEXT NOT NULL,
    kurikulum TEXT NOT NULL,
    semester TEXT NOT NULL,
    mapel TEXT NOT NULL,
    materi TEXT NOT NULL,
    jenis_soal TEXT NOT NULL,
    tingkat_kesulitan TEXT NOT NULL,
    level_kognitif TEXT NOT NULL,
    stimulus TEXT NOT NULL DEFAULT '',
    pertanyaan TEXT NOT NULL,
    opsi_json TEXT NOT NULL DEFAULT '[]',
    pasangan_json TEXT NOT NULL DEFAULT '[]',
    kunci_jawaban TEXT NOT NULL DEFAULT '',
    pembahasan TEXT NOT NULL DEFAULT '',
    indikator_soal TEXT NOT NULL DEFAULT '',
    ilustrasi_svg TEXT NOT NULL DEFAULT '',
    ilustrasi_image TEXT NOT NULL DEFAULT '',
    ilustrasi_caption TEXT NOT NULL DEFAULT '',
    ruang_jawaban_baris INTEGER NOT NULL DEFAULT 2,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    detail TEXT NOT NULL,
    doc_type TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS api_tokens (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    token_hash TEXT NOT NULL,
    token_preview TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    rolled_at TEXT NOT NULL,
    last_used_at TEXT NOT NULL DEFAULT '',
    roll_count INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS ai_provider_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    active_provider TEXT NOT NULL DEFAULT 'gemini',
    preset_id TEXT NOT NULL DEFAULT 'openai',
    base_url TEXT NOT NULL DEFAULT 'https://api.openai.com/v1',
    model TEXT NOT NULL DEFAULT 'gpt-4o-mini',
    fallback_to_gemini INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    school_name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS community_questions (
    id TEXT PRIMARY KEY,
    author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    author_school TEXT NOT NULL DEFAULT '',
    source_question_id TEXT,
    visibility TEXT NOT NULL DEFAULT 'public_reuse',
    kelas INTEGER NOT NULL,
    fase TEXT NOT NULL,
    kurikulum TEXT NOT NULL,
    semester TEXT NOT NULL,
    mapel TEXT NOT NULL,
    materi TEXT NOT NULL,
    jenis_soal TEXT NOT NULL,
    tingkat_kesulitan TEXT NOT NULL,
    level_kognitif TEXT NOT NULL,
    stimulus TEXT NOT NULL DEFAULT '',
    pertanyaan TEXT NOT NULL,
    opsi_json TEXT NOT NULL DEFAULT '[]',
    pasangan_json TEXT NOT NULL DEFAULT '[]',
    kunci_jawaban TEXT NOT NULL DEFAULT '',
    pembahasan TEXT NOT NULL DEFAULT '',
    indikator_soal TEXT NOT NULL DEFAULT '',
    ilustrasi_svg TEXT NOT NULL DEFAULT '',
    ilustrasi_image TEXT NOT NULL DEFAULT '',
    ilustrasi_caption TEXT NOT NULL DEFAULT '',
    ruang_jawaban_baris INTEGER NOT NULL DEFAULT 2,
    reuse_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS community_likes (
    community_question_id TEXT NOT NULL REFERENCES community_questions(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (community_question_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS community_comments (
    id TEXT PRIMARY KEY,
    community_question_id TEXT NOT NULL REFERENCES community_questions(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    author_school TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_school_configs (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    nama_sekolah TEXT NOT NULL,
    npsn TEXT NOT NULL,
    alamat_sekolah TEXT NOT NULL,
    kepala_sekolah TEXT NOT NULL,
    nama_guru TEXT NOT NULL,
    tahun_pelajaran TEXT NOT NULL,
    logo_data_url TEXT NOT NULL DEFAULT '',
    kop_style TEXT NOT NULL DEFAULT 'resmi',
    margin_default_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS user_ai_settings (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    active_provider TEXT NOT NULL DEFAULT 'gemini',
    preset_id TEXT NOT NULL DEFAULT 'openai',
    base_url TEXT NOT NULL DEFAULT 'https://api.openai.com/v1',
    model TEXT NOT NULL DEFAULT 'gpt-4o-mini',
    fallback_to_gemini INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT ''
  );

  -- Kunci API AI per akun guru (terenkripsi, AES-256-GCM). Satu baris per
  -- guru per provider ('gemini' | 'openai'). Kosong = pakai kunci server
  -- (env GEMINI_API_KEY / OPENAI_API_KEY) bila ada.
  CREATE TABLE IF NOT EXISTS user_api_keys (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('gemini', 'openai')),
    key_enc TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (user_id, provider)
  );

  CREATE TABLE IF NOT EXISTS user_api_tokens (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL,
    token_preview TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    rolled_at TEXT NOT NULL,
    last_used_at TEXT NOT NULL DEFAULT '',
    roll_count INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS document_saves (
    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    collection_name TEXT NOT NULL DEFAULT 'Favorit',
    created_at TEXT NOT NULL,
    PRIMARY KEY (document_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS document_likes (
    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (document_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS document_comments (
    id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    author_school TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    category TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

const questionBankCols = db
  .prepare('PRAGMA table_info(question_bank)')
  .all() as { name: string }[];
if (!questionBankCols.some((c) => c.name === 'stimulus')) {
  db.exec("ALTER TABLE question_bank ADD COLUMN stimulus TEXT NOT NULL DEFAULT ''");
}
if (!questionBankCols.some((c) => c.name === 'owner_user_id')) {
  db.exec('ALTER TABLE question_bank ADD COLUMN owner_user_id TEXT');
}
if (!questionBankCols.some((c) => c.name === 'jenjang')) {
  db.exec("ALTER TABLE question_bank ADD COLUMN jenjang TEXT NOT NULL DEFAULT 'SD'");
  db.exec(
    "UPDATE question_bank SET jenjang = CASE WHEN kelas <= 6 THEN 'SD' WHEN kelas <= 9 THEN 'SMP' ELSE 'SMA' END"
  );
}
if (!questionBankCols.some((c) => c.name === 'bobot_poin')) {
  db.exec('ALTER TABLE question_bank ADD COLUMN bobot_poin INTEGER NOT NULL DEFAULT 2');
  db.exec(
    "UPDATE question_bank SET bobot_poin = CASE WHEN tingkat_kesulitan = 'Mudah' THEN 1 WHEN tingkat_kesulitan = 'Sulit' THEN 3 ELSE 2 END"
  );
}

const documentCols = db
  .prepare('PRAGMA table_info(documents)')
  .all() as { name: string }[];
if (!documentCols.some((c) => c.name === 'owner_user_id')) {
  db.exec('ALTER TABLE documents ADD COLUMN owner_user_id TEXT');
}
if (!documentCols.some((c) => c.name === 'share_token')) {
  db.exec('ALTER TABLE documents ADD COLUMN share_token TEXT');
}
if (!documentCols.some((c) => c.name === 'share_mode')) {
  db.exec("ALTER TABLE documents ADD COLUMN share_mode TEXT NOT NULL DEFAULT 'off'");
}
if (!documentCols.some((c) => c.name === 'library_visibility')) {
  db.exec("ALTER TABLE documents ADD COLUMN library_visibility TEXT NOT NULL DEFAULT 'private'");
}
if (!documentCols.some((c) => c.name === 'library_key_mode')) {
  db.exec("ALTER TABLE documents ADD COLUMN library_key_mode TEXT NOT NULL DEFAULT 'no_key'");
}
if (!documentCols.some((c) => c.name === 'allow_download')) {
  db.exec('ALTER TABLE documents ADD COLUMN allow_download INTEGER NOT NULL DEFAULT 1');
}
if (!documentCols.some((c) => c.name === 'description')) {
  db.exec("ALTER TABLE documents ADD COLUMN description TEXT NOT NULL DEFAULT ''");
}
if (!documentCols.some((c) => c.name === 'views_count')) {
  db.exec('ALTER TABLE documents ADD COLUMN views_count INTEGER NOT NULL DEFAULT 0');
}
if (!documentCols.some((c) => c.name === 'downloads_count')) {
  db.exec('ALTER TABLE documents ADD COLUMN downloads_count INTEGER NOT NULL DEFAULT 0');
}
if (!documentCols.some((c) => c.name === 'reuse_count')) {
  db.exec('ALTER TABLE documents ADD COLUMN reuse_count INTEGER NOT NULL DEFAULT 0');
}
if (!documentCols.some((c) => c.name === 'published_at')) {
  db.exec('ALTER TABLE documents ADD COLUMN published_at TEXT');
}
db.exec(
  'CREATE UNIQUE INDEX IF NOT EXISTS idx_documents_share_token ON documents(share_token) WHERE share_token IS NOT NULL'
);
db.exec(
  'CREATE INDEX IF NOT EXISTS idx_user_api_tokens_hash ON user_api_tokens(token_hash)'
);

const communityCols = db
  .prepare('PRAGMA table_info(community_questions)')
  .all() as { name: string }[];
if (!communityCols.some((c) => c.name === 'public_show_key')) {
  db.exec('ALTER TABLE community_questions ADD COLUMN public_show_key INTEGER NOT NULL DEFAULT 1');
}
if (!communityCols.some((c) => c.name === 'jenjang')) {
  db.exec("ALTER TABLE community_questions ADD COLUMN jenjang TEXT NOT NULL DEFAULT 'SD'");
  db.exec(
    "UPDATE community_questions SET jenjang = CASE WHEN kelas <= 6 THEN 'SD' WHEN kelas <= 9 THEN 'SMP' ELSE 'SMA' END"
  );
}
if (!communityCols.some((c) => c.name === 'bobot_poin')) {
  db.exec('ALTER TABLE community_questions ADD COLUMN bobot_poin INTEGER NOT NULL DEFAULT 2');
  db.exec(
    "UPDATE community_questions SET bobot_poin = CASE WHEN tingkat_kesulitan = 'Mudah' THEN 1 WHEN tingkat_kesulitan = 'Sulit' THEN 3 ELSE 2 END"
  );
}

const activityCols = db
  .prepare('PRAGMA table_info(activity_logs)')
  .all() as { name: string }[];
if (!activityCols.some((c) => c.name === 'owner_user_id')) {
  db.exec('ALTER TABLE activity_logs ADD COLUMN owner_user_id TEXT');
}

const userCols = db
  .prepare('PRAGMA table_info(users)')
  .all() as { name: string }[];
if (!userCols.some((c) => c.name === 'teaching_level')) {
  db.exec("ALTER TABLE users ADD COLUMN teaching_level TEXT NOT NULL DEFAULT 'SD'");
}
if (!userCols.some((c) => c.name === 'recovery_code_hash')) {
  db.exec("ALTER TABLE users ADD COLUMN recovery_code_hash TEXT NOT NULL DEFAULT ''");
}

const defaultMargin = JSON.stringify({ top: 15, right: 15, bottom: 15, left: 15 });
const existingSchool = db.prepare('SELECT id FROM school_config WHERE id = 1').get();
if (!existingSchool) {
  db.prepare(`
    INSERT INTO school_config (
      id, nama_sekolah, npsn, alamat_sekolah, kepala_sekolah,
      nama_guru, tahun_pelajaran, logo_data_url, kop_style, margin_default_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    1,
    'SD NEGERI 01 NUSANTARA',
    '20100001',
    'Jl. Pendidikan No. 12, Kec. Sukamaju, Kab. Harapan',
    'Drs. Hendra Wijaya, M.Pd.',
    'Siti Aminah, S.Pd.',
    '2026/2027',
    '',
    'resmi',
    defaultMargin
  );
}

const { documents: seedDocs, bankItems: seedBank } = buildSeedDocuments();
const baseTime = Date.now();
const insertSeedDoc = db.prepare(`
  INSERT OR IGNORE INTO documents (id, type, title, metadata_json, content_json, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);
const insertSeedQuestion = db.prepare(`
  INSERT OR IGNORE INTO question_bank (
    id, document_id, jenjang, kelas, fase, kurikulum, semester, mapel, materi,
    jenis_soal, tingkat_kesulitan, level_kognitif, bobot_poin, stimulus, pertanyaan,
    opsi_json, pasangan_json, kunci_jawaban, pembahasan, indikator_soal,
    ilustrasi_svg, ilustrasi_image, ilustrasi_caption, ruang_jawaban_baris,
    created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const existingDocsCount = db.prepare('SELECT COUNT(*) as cnt FROM documents').get() as { cnt: number };
const insertLog = db.prepare(
  'INSERT INTO activity_logs (action, detail, doc_type, created_at) VALUES (?, ?, ?, ?)'
);

const runSeed = db.transaction(() => {
  seedDocs.forEach((doc, idx) => {
    const ts = new Date(baseTime - idx * 60000).toISOString();
    const res = insertSeedDoc.run(
      doc.id,
      doc.type,
      doc.title,
      JSON.stringify(doc.metadata),
      JSON.stringify(doc.content),
      ts,
      ts
    );
    if (res.changes > 0 && existingDocsCount.cnt === 0) {
      insertLog.run('Menambahkan contoh siap pakai', doc.title, doc.type, ts);
    }
  });
  seedBank.forEach((item, idx) => {
    const ts = new Date(baseTime - idx * 1000).toISOString();
    insertSeedQuestion.run(
      item.id,
      item.document_id ?? null,
      item.jenjang ?? getJenjangForKelas(item.kelas),
      item.kelas,
      item.fase,
      item.kurikulum,
      item.semester,
      item.mapel,
      item.materi,
      item.jenis_soal,
      item.tingkat_kesulitan,
      item.level_kognitif,
      item.bobot_poin ?? getDefaultBobotPoin(item.tingkat_kesulitan),
      item.stimulus ?? '',
      item.pertanyaan,
      JSON.stringify(item.opsi ?? []),
      JSON.stringify(item.pasangan ?? []),
      item.kunci_jawaban ?? '',
      item.pembahasan ?? '',
      item.indikator_soal ?? '',
      item.ilustrasi_svg ?? '',
      item.ilustrasi_image ?? '',
      item.ilustrasi_caption ?? '',
      item.ruang_jawaban_baris ?? 2,
      ts,
      ts
    );
  });
});

runSeed();

const SEED_AUTHOR_ID = 'seed-author-kurikulum';
const seedAuthorExists = db.prepare('SELECT id FROM users WHERE id = ?').get(SEED_AUTHOR_ID);
if (!seedAuthorExists) {
  db.prepare(
    'INSERT INTO users (id, name, school_name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    SEED_AUTHOR_ID,
    'Siti Aminah, S.Pd.',
    'Tim Kontributor Kurikulum Nusantara',
    'kurikulum@sdnusantara.local',
    'disabled:locked',
    new Date().toISOString()
  );
}

const seedAuthorSchoolExists = db
  .prepare('SELECT user_id FROM user_school_configs WHERE user_id = ?')
  .get(SEED_AUTHOR_ID);
if (!seedAuthorSchoolExists) {
  db.prepare(`
    INSERT INTO user_school_configs (
      user_id, nama_sekolah, npsn, alamat_sekolah, kepala_sekolah,
      nama_guru, tahun_pelajaran, logo_data_url, kop_style, margin_default_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    SEED_AUTHOR_ID,
    'SEKOLAH NUSANTARA',
    '20100001',
    'Jl. Pendidikan No. 12, Kec. Sukamaju, Kab. Harapan',
    'Drs. Hendra Wijaya, M.Pd.',
    'Siti Aminah, S.Pd.',
    '2026/2027',
    '',
    'resmi',
    defaultMargin,
    new Date().toISOString()
  );
}

db.prepare(`
  UPDATE documents
  SET owner_user_id = ?,
      library_visibility = 'public_reuse',
      library_key_mode = 'with_key',
      allow_download = 1,
      description = CASE
        WHEN description = '' THEN 'Perangkat pembelajaran siap pakai lengkap dengan struktur kurikulum resmi dan bobot penilaian.'
        ELSE description
      END,
      published_at = COALESCE(published_at, updated_at)
  WHERE id LIKE 'seed-doc-%' AND owner_user_id IS NULL
`).run(SEED_AUTHOR_ID);

export function logActivity(
  action: string,
  detail: string,
  docType: string,
  ownerUserId: string | null = null
): void {
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO activity_logs (action, detail, doc_type, owner_user_id, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(action, detail, docType, ownerUserId, now);
}

function mapSchoolRow(row: Record<string, unknown>): SchoolConfig {
  let margin = { top: 15, right: 15, bottom: 15, left: 15 };
  try {
    margin = JSON.parse(String(row.margin_default_json || defaultMargin));
  } catch {
    // keep default
  }
  return {
    id: row.id !== undefined ? Number(row.id) : undefined,
    nama_sekolah: String(row.nama_sekolah ?? ''),
    npsn: String(row.npsn ?? ''),
    alamat_sekolah: String(row.alamat_sekolah ?? ''),
    kepala_sekolah: String(row.kepala_sekolah ?? ''),
    nama_guru: String(row.nama_guru ?? ''),
    tahun_pelajaran: String(row.tahun_pelajaran ?? ''),
    logo_data_url: String(row.logo_data_url ?? ''),
    kop_style: (row.kop_style as SchoolConfig['kop_style']) || 'resmi',
    margin_default: margin,
  };
}

function ensureUserSchoolConfig(userId: string): void {
  const existing = db
    .prepare('SELECT user_id FROM user_school_configs WHERE user_id = ?')
    .get(userId);
  if (existing) return;

  const userRow = db
    .prepare('SELECT name, school_name FROM users WHERE id = ?')
    .get(userId) as { name?: string; school_name?: string } | undefined;
  if (!userRow) return;

  db.prepare(`
    INSERT INTO user_school_configs (
      user_id, nama_sekolah, npsn, alamat_sekolah, kepala_sekolah,
      nama_guru, tahun_pelajaran, logo_data_url, kop_style, margin_default_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    (userRow.school_name || '').trim() || 'SEKOLAH NUSANTARA',
    '',
    '',
    '',
    (userRow.name || '').trim() || 'Pendidik',
    '2026/2027',
    '',
    'resmi',
    defaultMargin,
    new Date().toISOString()
  );
}

export function getSchoolConfig(userId?: string | null): SchoolConfig {
  if (userId) {
    ensureUserSchoolConfig(userId);
    const userRow = db
      .prepare('SELECT * FROM user_school_configs WHERE user_id = ?')
      .get(userId) as Record<string, unknown> | undefined;
    if (userRow) {
      return mapSchoolRow(userRow);
    }
  }
  const row = db.prepare('SELECT * FROM school_config WHERE id = 1').get() as Record<string, unknown>;
  return mapSchoolRow(row);
}

export function updateSchoolConfig(config: SchoolConfig, userId?: string | null): SchoolConfig {
  const marginJson = JSON.stringify(
    config.margin_default || { top: 15, right: 15, bottom: 15, left: 15 }
  );
  if (userId) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO user_school_configs (
        user_id, nama_sekolah, npsn, alamat_sekolah, kepala_sekolah,
        nama_guru, tahun_pelajaran, logo_data_url, kop_style, margin_default_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        nama_sekolah = excluded.nama_sekolah,
        npsn = excluded.npsn,
        alamat_sekolah = excluded.alamat_sekolah,
        kepala_sekolah = excluded.kepala_sekolah,
        nama_guru = excluded.nama_guru,
        tahun_pelajaran = excluded.tahun_pelajaran,
        logo_data_url = excluded.logo_data_url,
        kop_style = excluded.kop_style,
        margin_default_json = excluded.margin_default_json,
        updated_at = excluded.updated_at
    `).run(
      userId,
      config.nama_sekolah.trim(),
      config.npsn.trim(),
      config.alamat_sekolah.trim(),
      config.kepala_sekolah.trim(),
      config.nama_guru.trim(),
      config.tahun_pelajaran.trim(),
      config.logo_data_url || '',
      config.kop_style || 'resmi',
      marginJson,
      now
    );
    logActivity('Memperbarui pengaturan sekolah', config.nama_sekolah.trim(), 'settings', userId);
    return getSchoolConfig(userId);
  }

  db.prepare(`
    UPDATE school_config SET
      nama_sekolah = ?,
      npsn = ?,
      alamat_sekolah = ?,
      kepala_sekolah = ?,
      nama_guru = ?,
      tahun_pelajaran = ?,
      logo_data_url = ?,
      kop_style = ?,
      margin_default_json = ?
    WHERE id = 1
  `).run(
    config.nama_sekolah.trim(),
    config.npsn.trim(),
    config.alamat_sekolah.trim(),
    config.kepala_sekolah.trim(),
    config.nama_guru.trim(),
    config.tahun_pelajaran.trim(),
    config.logo_data_url || '',
    config.kop_style || 'resmi',
    marginJson
  );
  logActivity('Memperbarui pengaturan sekolah', config.nama_sekolah.trim(), 'settings');
  return getSchoolConfig();
}

function mapDocumentRow(row: Record<string, unknown>): SavedDocument {
  const rawShareMode = String(row.share_mode || 'off') as DocumentShareMode;
  const shareMode: DocumentShareMode =
    rawShareMode === 'view_no_key' || rawShareMode === 'view_full' ? rawShareMode : 'off';

  const rawLibVis = String(row.library_visibility || 'private') as LibraryVisibility;
  const libVis: LibraryVisibility =
    rawLibVis === 'public_reuse' || rawLibVis === 'public_view_only' ? rawLibVis : 'private';

  const rawKeyMode = String(row.library_key_mode || 'no_key') as LibraryKeyMode;
  const keyMode: LibraryKeyMode = rawKeyMode === 'with_key' ? 'with_key' : 'no_key';

  const parsedMeta = JSON.parse(String(row.metadata_json)) as DocumentMetadata;
  const normalizedMeta: DocumentMetadata = {
    ...parsedMeta,
    jenjang: parsedMeta.jenjang || getJenjangForKelas(Number(parsedMeta.kelas || 4)),
  };

  return {
    id: String(row.id),
    type: String(row.type) as DocumentType,
    title: String(row.title),
    metadata: normalizedMeta,
    content: JSON.parse(String(row.content_json)),
    share_token: row.share_token ? String(row.share_token) : null,
    share_mode: shareMode,
    library_visibility: libVis,
    library_key_mode: keyMode,
    allow_download: Number(row.allow_download ?? 1) === 1,
    description: String(row.description ?? ''),
    views_count: Number(row.views_count ?? 0),
    downloads_count: Number(row.downloads_count ?? 0),
    reuse_count: Number(row.reuse_count ?? 0),
    published_at: row.published_at ? String(row.published_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function listDocuments(
  typeFilter?: string,
  search?: string,
  ownerUserId: string | null = null
): SavedDocument[] {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (ownerUserId) {
    conditions.push('owner_user_id = ?');
    params.push(ownerUserId);
  } else {
    conditions.push('owner_user_id IS NULL');
  }

  if (typeFilter && typeFilter !== 'all') {
    conditions.push('type = ?');
    params.push(typeFilter);
  }
  if (search && search.trim()) {
    conditions.push('(title LIKE ? OR metadata_json LIKE ?)');
    const like = `%${search.trim()}%`;
    params.push(like, like);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM documents ${where} ORDER BY updated_at DESC`)
    .all(...params) as Record<string, unknown>[];

  return rows.map(mapDocumentRow);
}

export function getDocumentOwnerId(id: string): { exists: boolean; owner_user_id: string | null } {
  const row = db.prepare('SELECT owner_user_id FROM documents WHERE id = ?').get(id) as
    | { owner_user_id: string | null }
    | undefined;
  if (!row) return { exists: false, owner_user_id: null };
  return {
    exists: true,
    owner_user_id: row.owner_user_id ? String(row.owner_user_id) : null,
  };
}

export function getDocumentById(
  id: string,
  ownerUserId: string | null = null
): SavedDocument | null {
  const row = ownerUserId
    ? (db
        .prepare('SELECT * FROM documents WHERE id = ? AND owner_user_id = ?')
        .get(id, ownerUserId) as Record<string, unknown> | undefined)
    : (db
        .prepare('SELECT * FROM documents WHERE id = ? AND owner_user_id IS NULL')
        .get(id) as Record<string, unknown> | undefined);
  return row ? mapDocumentRow(row) : null;
}

export function createDocument(
  doc: Omit<SavedDocument, 'created_at' | 'updated_at'>,
  ownerUserId: string | null = null
): SavedDocument {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO documents (id, owner_user_id, type, title, metadata_json, content_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    doc.id,
    ownerUserId,
    doc.type,
    doc.title,
    JSON.stringify(doc.metadata),
    JSON.stringify(doc.content),
    now,
    now
  );
  logActivity('Menyimpan dokumen baru', doc.title, doc.type, ownerUserId);
  return getDocumentById(doc.id, ownerUserId)!;
}

export function updateDocument(
  id: string,
  patch: { title: string; metadata: DocumentMetadata; content: SavedDocument['content'] },
  ownerUserId: string | null = null
): SavedDocument | null {
  const existing = getDocumentById(id, ownerUserId);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE documents
    SET title = ?, metadata_json = ?, content_json = ?, updated_at = ?
    WHERE id = ?
  `).run(patch.title, JSON.stringify(patch.metadata), JSON.stringify(patch.content), now, id);
  logActivity('Memperbarui dokumen', patch.title, existing.type, ownerUserId);
  return getDocumentById(id, ownerUserId);
}

export function deleteDocument(id: string, ownerUserId: string | null = null): boolean {
  const existing = getDocumentById(id, ownerUserId);
  if (!existing) return false;
  const res = db.prepare('DELETE FROM documents WHERE id = ?').run(id);
  if (res.changes > 0) {
    logActivity('Menghapus dokumen', existing.title, existing.type, ownerUserId);
    return true;
  }
  return false;
}

export function updateDocumentShareSettings(
  id: string,
  shareMode: DocumentShareMode,
  ownerUserId: string,
  regenerateToken = false
): { status: 'ok'; document: SavedDocument } | { status: 'not_found' } | { status: 'forbidden' } {
  const ownerInfo = getDocumentOwnerId(id);
  if (!ownerInfo.exists) return { status: 'not_found' };
  if (ownerInfo.owner_user_id !== ownerUserId) return { status: 'forbidden' };

  const existing = getDocumentById(id, ownerUserId);
  if (!existing) return { status: 'not_found' };

  const cleanMode: DocumentShareMode =
    shareMode === 'view_no_key' || shareMode === 'view_full' ? shareMode : 'off';

  let shareToken = existing.share_token || null;
  if (cleanMode !== 'off' && (!shareToken || regenerateToken)) {
    shareToken = crypto.randomBytes(12).toString('hex');
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE documents SET share_token = ?, share_mode = ?, updated_at = ? WHERE id = ?').run(
    shareToken,
    cleanMode,
    now,
    id
  );

  logActivity(
    cleanMode === 'off'
      ? 'Menonaktifkan tautan berbagi dokumen'
      : 'Mengaktifkan tautan berbagi dokumen',
    existing.title,
    existing.type,
    ownerUserId
  );

  return { status: 'ok', document: getDocumentById(id, ownerUserId)! };
}

export function getPublicSharedDocumentByToken(
  shareToken: string
): PublicSharedDocumentResponse | null {
  if (!shareToken || typeof shareToken !== 'string') return null;
  const row = db
    .prepare(
      `SELECT d.*, u.name AS author_name, u.school_name AS author_school
       FROM documents d
       LEFT JOIN users u ON u.id = d.owner_user_id
       WHERE d.share_token = ? AND d.share_mode IN ('view_no_key', 'view_full')`
    )
    .get(shareToken.trim()) as Record<string, unknown> | undefined;

  if (!row) return null;

  const doc = mapDocumentRow(row);
  const shareMode: 'view_no_key' | 'view_full' =
    doc.share_mode === 'view_full' ? 'view_full' : 'view_no_key';

  if (shareMode === 'view_no_key') {
    if (doc.type === 'worksheet') {
      const ws = doc.content as WorksheetContent;
      doc.content = {
        ...ws,
        tampilkan_kunci_di_preview: false,
        tampilkan_pembahasan_di_preview: false,
        questions: (ws.questions || []).map((q) => ({
          ...q,
          kunci_jawaban: '',
          pembahasan: '',
        })),
      };
    } else if (doc.type === 'lkpd') {
      const lkpd = doc.content as LKPDContent;
      doc.content = {
        ...lkpd,
        pertanyaan_evaluasi: (lkpd.pertanyaan_evaluasi || []).map((ev) => ({
          ...ev,
          kunci_jawaban: '',
        })),
      };
    }
  }

  const ownerId = row.owner_user_id ? String(row.owner_user_id) : null;
  const school = getSchoolConfig(ownerId);
  return {
    document: doc,
    school,
    author_name: String(row.author_name || school.nama_guru || 'Pendidik'),
    author_school: String(row.author_school || school.nama_sekolah || ''),
    share_mode: shareMode,
  };
}

function mapQuestionRow(row: Record<string, unknown>): QuestionBankItem {
  const kelas = Number(row.kelas) as QuestionBankItem['kelas'];
  const tingkat = String(row.tingkat_kesulitan) as QuestionBankItem['tingkat_kesulitan'];
  const rawJenjang = row.jenjang ? String(row.jenjang) : '';
  const jenjang: JenjangPendidikan =
    rawJenjang === 'SD' || rawJenjang === 'SMP' || rawJenjang === 'SMA'
      ? rawJenjang
      : getJenjangForKelas(kelas);

  return {
    id: String(row.id),
    document_id: row.document_id ? String(row.document_id) : null,
    jenjang,
    kelas,
    fase: String(row.fase) as QuestionBankItem['fase'],
    kurikulum: String(row.kurikulum) as QuestionBankItem['kurikulum'],
    semester: String(row.semester) as QuestionBankItem['semester'],
    mapel: String(row.mapel),
    materi: String(row.materi),
    jenis_soal: String(row.jenis_soal) as QuestionBankItem['jenis_soal'],
    tingkat_kesulitan: tingkat,
    level_kognitif: String(row.level_kognitif) as QuestionBankItem['level_kognitif'],
    bobot_poin:
      row.bobot_poin !== undefined && row.bobot_poin !== null
        ? Number(row.bobot_poin)
        : getDefaultBobotPoin(tingkat),
    stimulus: String(row.stimulus ?? ''),
    pertanyaan: String(row.pertanyaan),
    opsi: JSON.parse(String(row.opsi_json || '[]')),
    pasangan: JSON.parse(String(row.pasangan_json || '[]')),
    kunci_jawaban: String(row.kunci_jawaban ?? ''),
    pembahasan: String(row.pembahasan ?? ''),
    indikator_soal: String(row.indikator_soal ?? ''),
    ilustrasi_svg: String(row.ilustrasi_svg ?? ''),
    ilustrasi_image: String(row.ilustrasi_image ?? ''),
    ilustrasi_caption: String(row.ilustrasi_caption ?? ''),
    ruang_jawaban_baris: Number(row.ruang_jawaban_baris ?? 2),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export interface QuestionFilterParams {
  jenjang?: string;
  kelas?: string;
  mapel?: string;
  materi?: string;
  semester?: string;
  jenis_soal?: string;
  tingkat_kesulitan?: string;
  search?: string;
}

export function listQuestions(
  filters: QuestionFilterParams,
  ownerUserId: string | null = null
): QuestionBankItem[] {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (ownerUserId) {
    conditions.push('owner_user_id = ?');
    params.push(ownerUserId);
  } else {
    conditions.push('owner_user_id IS NULL');
  }

  if (filters.jenjang && filters.jenjang !== 'all') {
    conditions.push('jenjang = ?');
    params.push(filters.jenjang);
  }
  if (filters.kelas && filters.kelas !== 'all') {
    conditions.push('kelas = ?');
    params.push(Number(filters.kelas));
  }
  if (filters.mapel && filters.mapel !== 'all') {
    conditions.push('mapel = ?');
    params.push(filters.mapel);
  }
  if (filters.materi && filters.materi.trim()) {
    conditions.push('materi LIKE ?');
    params.push(`%${filters.materi.trim()}%`);
  }
  if (filters.semester && filters.semester !== 'all') {
    conditions.push('semester = ?');
    params.push(filters.semester);
  }
  if (filters.jenis_soal && filters.jenis_soal !== 'all') {
    conditions.push('jenis_soal = ?');
    params.push(filters.jenis_soal);
  }
  if (filters.tingkat_kesulitan && filters.tingkat_kesulitan !== 'all') {
    conditions.push('tingkat_kesulitan = ?');
    params.push(filters.tingkat_kesulitan);
  }
  if (filters.search && filters.search.trim()) {
    conditions.push('(pertanyaan LIKE ? OR stimulus LIKE ? OR materi LIKE ? OR pembahasan LIKE ?)');
    const like = `%${filters.search.trim()}%`;
    params.push(like, like, like, like);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM question_bank ${where} ORDER BY created_at DESC`)
    .all(...params) as Record<string, unknown>[];

  return rows.map(mapQuestionRow);
}

export function saveQuestionsToBank(
  items: Omit<QuestionBankItem, 'created_at' | 'updated_at'>[],
  ownerUserId: string | null = null
): QuestionBankItem[] {
  const now = new Date().toISOString();
  const findExistingOwner = db.prepare('SELECT owner_user_id FROM question_bank WHERE id = ?');
  const upsert = db.prepare(`
    INSERT INTO question_bank (
      id, owner_user_id, document_id, jenjang, kelas, fase, kurikulum, semester, mapel, materi,
      jenis_soal, tingkat_kesulitan, level_kognitif, bobot_poin, stimulus, pertanyaan,
      opsi_json, pasangan_json, kunci_jawaban, pembahasan, indikator_soal,
      ilustrasi_svg, ilustrasi_image, ilustrasi_caption, ruang_jawaban_baris,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      jenjang = excluded.jenjang,
      kelas = excluded.kelas,
      fase = excluded.fase,
      kurikulum = excluded.kurikulum,
      semester = excluded.semester,
      mapel = excluded.mapel,
      materi = excluded.materi,
      jenis_soal = excluded.jenis_soal,
      tingkat_kesulitan = excluded.tingkat_kesulitan,
      level_kognitif = excluded.level_kognitif,
      bobot_poin = excluded.bobot_poin,
      stimulus = excluded.stimulus,
      pertanyaan = excluded.pertanyaan,
      opsi_json = excluded.opsi_json,
      pasangan_json = excluded.pasangan_json,
      kunci_jawaban = excluded.kunci_jawaban,
      pembahasan = excluded.pembahasan,
      indikator_soal = excluded.indikator_soal,
      ilustrasi_svg = excluded.ilustrasi_svg,
      ilustrasi_image = excluded.ilustrasi_image,
      ilustrasi_caption = excluded.ilustrasi_caption,
      ruang_jawaban_baris = excluded.ruang_jawaban_baris,
      updated_at = excluded.updated_at
  `);

  const savedIds: string[] = [];
  const insertMany = db.transaction((rows: Omit<QuestionBankItem, 'created_at' | 'updated_at'>[]) => {
    for (const item of rows) {
      let targetId = item.id || crypto.randomUUID();
      const existing = findExistingOwner.get(targetId) as { owner_user_id: string | null } | undefined;
      if (existing) {
        const existingOwner = existing.owner_user_id ? String(existing.owner_user_id) : null;
        if (existingOwner !== ownerUserId) {
          targetId = crypto.randomUUID();
        }
      }
      savedIds.push(targetId);
      const jenjang = item.jenjang || getJenjangForKelas(item.kelas);
      const bobotPoin = item.bobot_poin ?? getDefaultBobotPoin(item.tingkat_kesulitan);
      upsert.run(
        targetId,
        ownerUserId,
        item.document_id ?? null,
        jenjang,
        item.kelas,
        item.fase,
        item.kurikulum,
        item.semester,
        item.mapel,
        item.materi,
        item.jenis_soal,
        item.tingkat_kesulitan,
        item.level_kognitif,
        bobotPoin,
        item.stimulus ?? '',
        item.pertanyaan,
        JSON.stringify(item.opsi ?? []),
        JSON.stringify(item.pasangan ?? []),
        item.kunci_jawaban ?? '',
        item.pembahasan ?? '',
        item.indikator_soal ?? '',
        item.ilustrasi_svg ?? '',
        item.ilustrasi_image ?? '',
        item.ilustrasi_caption ?? '',
        item.ruang_jawaban_baris ?? 2,
        now,
        now
      );
    }
  });

  insertMany(items);
  if (items.length > 0) {
    logActivity(
      'Menyimpan ke Bank Soal',
      `${items.length} butir soal (${items[0].mapel} Kelas ${items[0].kelas})`,
      'bank_soal',
      ownerUserId
    );
  }

  return savedIds
    .map((savedId) => {
      const row = db.prepare('SELECT * FROM question_bank WHERE id = ?').get(savedId) as
        | Record<string, unknown>
        | undefined;
      return row ? mapQuestionRow(row) : null;
    })
    .filter((x): x is QuestionBankItem => x !== null);
}

export function updateQuestionInBank(
  id: string,
  patch: Partial<Omit<QuestionBankItem, 'id' | 'created_at' | 'updated_at'>>,
  ownerUserId: string | null = null
): QuestionBankItem | null {
  const existingRow = ownerUserId
    ? (db
        .prepare('SELECT * FROM question_bank WHERE id = ? AND owner_user_id = ?')
        .get(id, ownerUserId) as Record<string, unknown> | undefined)
    : (db
        .prepare('SELECT * FROM question_bank WHERE id = ? AND owner_user_id IS NULL')
        .get(id) as Record<string, unknown> | undefined);
  if (!existingRow) return null;
  const existing = mapQuestionRow(existingRow);
  const now = new Date().toISOString();
  const nextKelas = patch.kelas ?? existing.kelas;
  const nextJenjang = patch.jenjang ?? (patch.kelas ? getJenjangForKelas(nextKelas) : existing.jenjang) ?? getJenjangForKelas(nextKelas);
  const nextDiff = patch.tingkat_kesulitan ?? existing.tingkat_kesulitan;
  const nextBobot = patch.bobot_poin ?? existing.bobot_poin ?? getDefaultBobotPoin(nextDiff);

  db.prepare(`
    UPDATE question_bank SET
      jenjang = ?, kelas = ?, fase = ?, kurikulum = ?, semester = ?, mapel = ?, materi = ?,
      jenis_soal = ?, tingkat_kesulitan = ?, level_kognitif = ?, bobot_poin = ?, stimulus = ?, pertanyaan = ?,
      opsi_json = ?, pasangan_json = ?, kunci_jawaban = ?, pembahasan = ?,
      indikator_soal = ?, ilustrasi_svg = ?, ilustrasi_image = ?,
      ilustrasi_caption = ?, ruang_jawaban_baris = ?, updated_at = ?
    WHERE id = ?
  `).run(
    nextJenjang,
    nextKelas,
    patch.fase ?? existing.fase,
    patch.kurikulum ?? existing.kurikulum,
    patch.semester ?? existing.semester,
    patch.mapel ?? existing.mapel,
    patch.materi ?? existing.materi,
    patch.jenis_soal ?? existing.jenis_soal,
    nextDiff,
    patch.level_kognitif ?? existing.level_kognitif,
    nextBobot,
    patch.stimulus ?? existing.stimulus ?? '',
    patch.pertanyaan ?? existing.pertanyaan,
    JSON.stringify(patch.opsi ?? existing.opsi),
    JSON.stringify(patch.pasangan ?? existing.pasangan),
    patch.kunci_jawaban ?? existing.kunci_jawaban,
    patch.pembahasan ?? existing.pembahasan,
    patch.indikator_soal ?? existing.indikator_soal,
    patch.ilustrasi_svg ?? existing.ilustrasi_svg ?? '',
    patch.ilustrasi_image ?? existing.ilustrasi_image ?? '',
    patch.ilustrasi_caption ?? existing.ilustrasi_caption ?? '',
    patch.ruang_jawaban_baris ?? existing.ruang_jawaban_baris,
    now,
    id
  );

  logActivity(
    'Memperbarui butir Bank Soal',
    patch.materi ?? existing.materi,
    'bank_soal',
    ownerUserId
  );
  const updated = db.prepare('SELECT * FROM question_bank WHERE id = ?').get(id) as Record<
    string,
    unknown
  >;
  return mapQuestionRow(updated);
}

export function deleteQuestionFromBank(id: string, ownerUserId: string | null = null): boolean {
  const res = ownerUserId
    ? db.prepare('DELETE FROM question_bank WHERE id = ? AND owner_user_id = ?').run(id, ownerUserId)
    : db.prepare('DELETE FROM question_bank WHERE id = ? AND owner_user_id IS NULL').run(id);
  if (res.changes > 0) {
    logActivity('Menghapus butir Bank Soal', `ID ${id.slice(0, 8)}`, 'bank_soal', ownerUserId);
    return true;
  }
  return false;
}

export function getDashboardData(ownerUserId: string | null = null): DashboardData {
  const docOwnerClause = ownerUserId ? 'owner_user_id = ?' : 'owner_user_id IS NULL';
  const docParams = ownerUserId ? [ownerUserId] : [];

  const totalDocsRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM documents WHERE ${docOwnerClause}`)
    .get(...docParams) as { cnt: number };
  const totalLkpdRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM documents WHERE ${docOwnerClause} AND type = 'lkpd'`)
    .get(...docParams) as { cnt: number };
  const totalKisiRow = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM documents WHERE ${docOwnerClause} AND type = 'kisi_kisi'`
    )
    .get(...docParams) as { cnt: number };
  const totalQuestionsRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM question_bank WHERE ${docOwnerClause}`)
    .get(...docParams) as { cnt: number };

  const recentDocRows = db
    .prepare(`SELECT * FROM documents WHERE ${docOwnerClause} ORDER BY updated_at DESC LIMIT 6`)
    .all(...docParams) as Record<string, unknown>[];

  const activityRows = db
    .prepare(`SELECT id, action, detail, doc_type, created_at FROM activity_logs WHERE ${docOwnerClause} ORDER BY id DESC LIMIT 10`)
    .all(...docParams) as ActivityLogItem[];

  return {
    total_documents: totalDocsRow.cnt,
    total_questions: totalQuestionsRow.cnt,
    total_lkpd: totalLkpdRow.cnt,
    total_kisi_kisi: totalKisiRow.cnt,
    recent_documents: recentDocRows.map(mapDocumentRow),
    recent_activities: activityRows,
  };
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function getApiTokenInfo(userId?: string | null): ApiTokenInfo {
  const row = userId
    ? (db.prepare('SELECT * FROM user_api_tokens WHERE user_id = ?').get(userId) as
        | Record<string, unknown>
        | undefined)
    : (db.prepare('SELECT * FROM api_tokens WHERE id = 1').get() as
        | Record<string, unknown>
        | undefined);
  const aiSettings = getAiProviderSettings(userId);
  const aiConfigured =
    aiSettings.gemini_configured ||
    (aiSettings.active_provider === 'openai_compatible' && aiSettings.openai_key_configured);

  if (!row) {
    return {
      has_token: false,
      token_preview: '',
      is_active: false,
      rolled_at: '',
      last_used_at: '',
      roll_count: 0,
      ai_configured: aiConfigured,
    };
  }

  return {
    has_token: true,
    token_preview: String(row.token_preview ?? ''),
    is_active: Number(row.is_active ?? 0) === 1,
    rolled_at: String(row.rolled_at ?? ''),
    last_used_at: String(row.last_used_at ?? ''),
    roll_count: Number(row.roll_count ?? 1),
    ai_configured: aiConfigured,
  };
}

export function rollApiToken(userId: string): { token: string; info: ApiTokenInfo } {
  const existing = db
    .prepare('SELECT roll_count FROM user_api_tokens WHERE user_id = ?')
    .get(userId) as { roll_count?: number } | undefined;
  const nextCount = existing ? Number(existing.roll_count || 1) + 1 : 1;
  const rawToken = `ws_sd_${crypto.randomBytes(24).toString('hex')}`;
  const tokenHash = hashToken(rawToken);
  const preview = `ws_sd_${rawToken.slice(6, 10)}••••••${rawToken.slice(-4)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO user_api_tokens (user_id, token_hash, token_preview, is_active, rolled_at, last_used_at, roll_count)
    VALUES (?, ?, ?, 1, ?, '', ?)
    ON CONFLICT(user_id) DO UPDATE SET
      token_hash = excluded.token_hash,
      token_preview = excluded.token_preview,
      is_active = 1,
      rolled_at = excluded.rolled_at,
      last_used_at = '',
      roll_count = excluded.roll_count
  `).run(userId, tokenHash, preview, now, nextCount);

  logActivity(
    existing ? 'Memutar (roll) token akses API' : 'Membuat token akses API baru',
    preview,
    'settings',
    userId
  );

  return {
    token: rawToken,
    info: getApiTokenInfo(userId),
  };
}

export function setApiTokenStatus(active: boolean, userId: string): ApiTokenInfo | null {
  const existing = db
    .prepare('SELECT token_preview FROM user_api_tokens WHERE user_id = ?')
    .get(userId) as { token_preview?: string } | undefined;
  if (!existing) return null;

  db.prepare('UPDATE user_api_tokens SET is_active = ? WHERE user_id = ?').run(
    active ? 1 : 0,
    userId
  );
  logActivity(
    active ? 'Mengaktifkan akses API' : 'Menonaktifkan akses API',
    String(existing.token_preview || ''),
    'settings',
    userId
  );
  return getApiTokenInfo(userId);
}

export function verifyExternalApiToken(rawToken: string): string | null {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const cleanHash = hashToken(rawToken.trim());
  const row = db
    .prepare('SELECT user_id, token_hash, is_active FROM user_api_tokens WHERE token_hash = ?')
    .get(cleanHash) as
    | { user_id?: string; token_hash?: string; is_active?: number }
    | undefined;
  if (!row || Number(row.is_active ?? 0) !== 1 || !row.token_hash || !row.user_id) {
    return null;
  }

  const candidateBuf = Buffer.from(cleanHash, 'utf8');
  const storedBuf = Buffer.from(String(row.token_hash), 'utf8');
  if (candidateBuf.length !== storedBuf.length) return null;
  const valid = crypto.timingSafeEqual(candidateBuf, storedBuf);
  if (!valid) return null;

  db.prepare('UPDATE user_api_tokens SET last_used_at = ? WHERE user_id = ?').run(
    new Date().toISOString(),
    row.user_id
  );
  return String(row.user_id);
}

const VALID_AI_PRESETS: AiProviderPresetId[] = [
  'openai',
  'openrouter',
  'groq',
  'deepseek',
  'together',
  'mistral',
  'custom',
];

export function getAiProviderSettings(userId?: string | null): AiProviderSettingsResponse {
  const envBaseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').trim();
  const envModel = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  const keyStatus = getUserApiKeyStatus(userId);

  const row = userId
    ? (db.prepare('SELECT * FROM user_ai_settings WHERE user_id = ?').get(userId) as
        | Record<string, unknown>
        | undefined)
    : (db.prepare('SELECT * FROM ai_provider_settings WHERE id = 1').get() as
        | Record<string, unknown>
        | undefined);

  if (!row) {
    return {
      active_provider: 'gemini',
      preset_id: 'openai',
      base_url: envBaseUrl,
      model: envModel,
      fallback_to_gemini: true,
      updated_at: '',
      gemini_configured: keyStatus.gemini.configured,
      openai_key_configured: keyStatus.openai.configured,
      gemini_key_source: keyStatus.gemini.source,
      openai_key_source: keyStatus.openai.source,
      gemini_key_preview: keyStatus.gemini.preview,
      openai_key_preview: keyStatus.openai.preview,
      env_base_url: envBaseUrl,
      env_model: envModel,
    };
  }

  const rawProvider = String(row.active_provider || 'gemini');
  const activeProvider: AiProviderType =
    rawProvider === 'openai_compatible' ? 'openai_compatible' : 'gemini';
  const rawPreset = String(row.preset_id || 'openai') as AiProviderPresetId;
  const presetId: AiProviderPresetId = VALID_AI_PRESETS.includes(rawPreset) ? rawPreset : 'openai';

  return {
    active_provider: activeProvider,
    preset_id: presetId,
    base_url: String(row.base_url || envBaseUrl).trim(),
    model: String(row.model || envModel).trim(),
    fallback_to_gemini: Number(row.fallback_to_gemini ?? 1) === 1,
    updated_at: String(row.updated_at ?? ''),
    gemini_configured: keyStatus.gemini.configured,
    openai_key_configured: keyStatus.openai.configured,
    gemini_key_source: keyStatus.gemini.source,
    openai_key_source: keyStatus.openai.source,
    gemini_key_preview: keyStatus.gemini.preview,
    openai_key_preview: keyStatus.openai.preview,
    env_base_url: envBaseUrl,
    env_model: envModel,
  };
}

export function updateAiProviderSettings(
  patch: Pick<AiProviderSettings, 'active_provider' | 'preset_id' | 'base_url' | 'model' | 'fallback_to_gemini'>,
  userId?: string | null
): AiProviderSettingsResponse {
  const activeProvider: AiProviderType =
    patch.active_provider === 'openai_compatible' ? 'openai_compatible' : 'gemini';
  const presetId: AiProviderPresetId = VALID_AI_PRESETS.includes(patch.preset_id)
    ? patch.preset_id
    : 'custom';
  const cleanBaseUrl = patch.base_url.trim().replace(/\/+$/, '');
  const cleanModel = patch.model.trim();
  const fallback = patch.fallback_to_gemini ? 1 : 0;
  const now = new Date().toISOString();

  if (userId) {
    db.prepare(`
      INSERT INTO user_ai_settings (user_id, active_provider, preset_id, base_url, model, fallback_to_gemini, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        active_provider = excluded.active_provider,
        preset_id = excluded.preset_id,
        base_url = excluded.base_url,
        model = excluded.model,
        fallback_to_gemini = excluded.fallback_to_gemini,
        updated_at = excluded.updated_at
    `).run(userId, activeProvider, presetId, cleanBaseUrl, cleanModel, fallback, now);

    logActivity(
      'Memperbarui pengaturan provider AI',
      activeProvider === 'gemini' ? 'Google Gemini' : `${presetId.toUpperCase()} (${cleanModel})`,
      'settings',
      userId
    );

    return getAiProviderSettings(userId);
  }

  db.prepare(`
    INSERT INTO ai_provider_settings (id, active_provider, preset_id, base_url, model, fallback_to_gemini, updated_at)
    VALUES (1, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      active_provider = excluded.active_provider,
      preset_id = excluded.preset_id,
      base_url = excluded.base_url,
      model = excluded.model,
      fallback_to_gemini = excluded.fallback_to_gemini,
      updated_at = excluded.updated_at
  `).run(activeProvider, presetId, cleanBaseUrl, cleanModel, fallback, now);

  logActivity(
    'Memperbarui pengaturan provider AI',
    activeProvider === 'gemini' ? 'Google Gemini' : `${presetId.toUpperCase()} (${cleanModel})`,
    'settings'
  );

  return getAiProviderSettings();
}

// --- Kunci API AI per Akun Guru ---

export type ApiKeyProvider = 'gemini' | 'openai';

/** Simpan kunci API milik satu guru (terenkripsi). key null/kosong = hapus. */
export function setUserApiKey(
  userId: string,
  provider: ApiKeyProvider,
  key: string | null
): void {
  if (!key || !key.trim()) {
    db.prepare('DELETE FROM user_api_keys WHERE user_id = ? AND provider = ?').run(
      userId,
      provider
    );
    return;
  }
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO user_api_keys (user_id, provider, key_enc, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, provider) DO UPDATE SET
      key_enc = excluded.key_enc,
      updated_at = excluded.updated_at
  `).run(userId, provider, encryptApiKey(key.trim()), now);
}

/** Ambil kunci API milik satu guru (didekripsi). null bila tidak ada/gagal. */
export function getUserApiKey(
  userId: string | null | undefined,
  provider: ApiKeyProvider
): string | null {
  if (!userId) return null;
  const row = db
    .prepare('SELECT key_enc FROM user_api_keys WHERE user_id = ? AND provider = ?')
    .get(userId, provider) as { key_enc?: string } | undefined;
  if (!row?.key_enc) return null;
  const plain = decryptApiKey(String(row.key_enc));
  if (plain === null) {
    console.warn(
      `[AI Keys] Gagal mendekripsi kunci ${provider} — kunci enkripsi server kemungkinan berubah; guru perlu isi ulang.`
    );
  }
  return plain;
}

export type ApiKeySource = 'user' | 'server' | 'none';

export interface ApiKeyStatus {
  configured: boolean;
  source: ApiKeySource;
  /** Hanya 4 karakter terakhir kunci MILIK GURU; kunci server tidak pernah ditampilkan. */
  preview: string;
}

/** Status kunci per provider: kunci guru diutamakan, lalu kunci server (env). */
export function getUserApiKeyStatus(
  userId: string | null | undefined
): { gemini: ApiKeyStatus; openai: ApiKeyStatus } {
  const userGemini = getUserApiKey(userId, 'gemini');
  const userOpenai = getUserApiKey(userId, 'openai');
  const envGemini = Boolean((process.env.GEMINI_API_KEY || '').trim());
  const envOpenai = Boolean((process.env.OPENAI_API_KEY || '').trim());
  return {
    gemini: userGemini
      ? { configured: true, source: 'user', preview: maskApiKey(userGemini) }
      : envGemini
        ? { configured: true, source: 'server', preview: '' }
        : { configured: false, source: 'none', preview: '' },
    openai: userOpenai
      ? { configured: true, source: 'user', preview: maskApiKey(userOpenai) }
      : envOpenai
        ? { configured: true, source: 'server', preview: '' }
        : { configured: false, source: 'none', preview: '' },
  };
}

// --- Akun Guru & Sesi Autentikasi ---

const VALID_TEACHING_LEVELS: TeachingLevel[] = ['SD', 'SMP', 'SMA', 'Semua Jenjang'];

function normalizeTeachingLevel(raw?: string | null): TeachingLevel {
  const clean = String(raw || '').trim() as TeachingLevel;
  return VALID_TEACHING_LEVELS.includes(clean) ? clean : 'SD';
}

function generateRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = (len: number) => {
    let out = '';
    for (let i = 0; i < len; i++) {
      out += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    return out;
  };
  return `WS-${pick(4)}-${pick(4)}-${pick(4)}`;
}

function canonicalRecoveryCode(raw: string): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derivedBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, storedBuf);
}

function mapUserRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    name: String(row.name),
    school_name: String(row.school_name ?? ''),
    teaching_level: normalizeTeachingLevel(
      row.teaching_level !== undefined ? String(row.teaching_level) : 'SD'
    ),
    email: String(row.email),
    created_at: String(row.created_at),
  };
}

function createSessionForUser(userId: string, rememberMe = false): string {
  const rawToken = `usr_${crypto.randomBytes(32).toString('hex')}`;
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const ttlMs = rememberMe ? 14 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString();
  db.prepare(
    'INSERT INTO user_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(tokenHash, userId, expiresAt, now.toISOString());
  return rawToken;
}

export function registerUser(input: {
  name: string;
  school_name?: string;
  teaching_level?: string;
  email: string;
  password: string;
  remember_me?: boolean;
}): { user: UserProfile; token: string; recovery_code: string } {
  const cleanName = input.name.trim();
  const cleanSchool = (input.school_name || '').trim();
  const teachingLevel = normalizeTeachingLevel(input.teaching_level);
  const cleanEmail = input.email.trim().toLowerCase();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail) as
    | { id: string }
    | undefined;
  if (existing) {
    throw new Error('Email ini sudah terdaftar. Silakan masuk menggunakan akun tersebut.');
  }

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = hashPassword(input.password);
  const recoveryCode = generateRecoveryCode();
  const recoveryCodeHash = hashToken(canonicalRecoveryCode(recoveryCode));

  db.prepare(
    'INSERT INTO users (id, name, school_name, teaching_level, email, password_hash, recovery_code_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    userId,
    cleanName,
    cleanSchool,
    teachingLevel,
    cleanEmail,
    passwordHash,
    recoveryCodeHash,
    now
  );

  ensureUserSchoolConfig(userId);

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<
    string,
    unknown
  >;
  const token = createSessionForUser(userId, input.remember_me !== false);
  return {
    user: mapUserRow(row),
    token,
    recovery_code: recoveryCode,
  };
}

export function loginUser(input: {
  email: string;
  password: string;
  remember_me?: boolean;
}): { user: UserProfile; token: string } {
  const cleanEmail = input.email.trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail) as
    | Record<string, unknown>
    | undefined;
  if (!row || !verifyPassword(input.password, String(row.password_hash || ''))) {
    throw new Error('Email atau kata sandi tidak sesuai.');
  }

  const user = mapUserRow(row);
  const token = createSessionForUser(user.id, Boolean(input.remember_me));
  return { user, token };
}

export function resetPasswordWithRecoveryCode(input: {
  email: string;
  recovery_code: string;
  new_password: string;
}): { ok: true } {
  const cleanEmail = input.email.trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail) as
    | Record<string, unknown>
    | undefined;

  const storedHash = row ? String(row.recovery_code_hash || '') : '';
  const canonical = canonicalRecoveryCode(input.recovery_code);
  if (!row || !storedHash || !canonical || String(row.password_hash || '') === 'disabled:locked') {
    throw new Error('Email atau kode pemulihan akun tidak sesuai.');
  }

  const candidateHash = hashToken(canonical);
  const candidateBuf = Buffer.from(candidateHash, 'utf8');
  const storedBuf = Buffer.from(storedHash, 'utf8');
  if (candidateBuf.length !== storedBuf.length || !crypto.timingSafeEqual(candidateBuf, storedBuf)) {
    throw new Error('Email atau kode pemulihan akun tidak sesuai.');
  }

  const newHash = hashPassword(input.new_password);
  const userId = String(row.id);

  db.transaction(() => {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, userId);
    db.prepare('DELETE FROM user_sessions WHERE user_id = ?').run(userId);
  })();

  logActivity('Mengatur ulang kata sandi akun', cleanEmail, 'settings', userId);
  return { ok: true };
}

export function regenerateRecoveryCode(userId: string): { recovery_code: string } {
  const recoveryCode = generateRecoveryCode();
  const recoveryCodeHash = hashToken(canonicalRecoveryCode(recoveryCode));
  const res = db
    .prepare('UPDATE users SET recovery_code_hash = ? WHERE id = ?')
    .run(recoveryCodeHash, userId);
  if (res.changes === 0) {
    throw new Error('Akun pengguna tidak ditemukan.');
  }
  logActivity('Memperbarui kode pemulihan akun', 'Keamanan akun guru', 'settings', userId);
  return { recovery_code: recoveryCode };
}

export function getUserBySessionToken(rawToken: string): UserProfile | null {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const tokenHash = hashToken(rawToken.trim());
  const sessionRow = db
    .prepare('SELECT user_id, expires_at FROM user_sessions WHERE token_hash = ?')
    .get(tokenHash) as { user_id?: string; expires_at?: string } | undefined;

  if (!sessionRow || !sessionRow.user_id || !sessionRow.expires_at) return null;
  if (new Date(sessionRow.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(sessionRow.user_id) as
    | Record<string, unknown>
    | undefined;
  return userRow ? mapUserRow(userRow) : null;
}

export function logoutSession(rawToken: string): void {
  if (!rawToken || typeof rawToken !== 'string') return;
  db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(hashToken(rawToken.trim()));
}

// --- Forum Komunitas Soal ---

const VALID_VISIBILITIES: ShareVisibility[] = ['private', 'public_reuse', 'public_view_only'];

function mapCommunityRow(
  row: Record<string, unknown>,
  currentUserId: string | null
): CommunityQuestionItem {
  const rawVis = String(row.visibility || 'public_reuse') as ShareVisibility;
  const visibility: ShareVisibility = VALID_VISIBILITIES.includes(rawVis)
    ? rawVis
    : 'public_reuse';
  const publicShowKey = Number(row.public_show_key ?? 1) === 1;
  const isOwner = Boolean(currentUserId && String(row.author_user_id) === currentUserId);
  const canRevealKey = Boolean(currentUserId) || publicShowKey;
  const kelas = Number(row.kelas) as CommunityQuestionItem['kelas'];
  const tingkat = String(row.tingkat_kesulitan) as CommunityQuestionItem['tingkat_kesulitan'];
  const rawJenjang = row.jenjang ? String(row.jenjang) : '';
  const jenjang: JenjangPendidikan =
    rawJenjang === 'SD' || rawJenjang === 'SMP' || rawJenjang === 'SMA'
      ? rawJenjang
      : getJenjangForKelas(kelas);

  return {
    id: String(row.id),
    author_user_id: String(row.author_user_id),
    author_name: String(row.author_name),
    author_school: String(row.author_school ?? ''),
    source_question_id: row.source_question_id ? String(row.source_question_id) : null,
    visibility,
    jenjang,
    kelas,
    fase: String(row.fase) as CommunityQuestionItem['fase'],
    kurikulum: String(row.kurikulum) as CommunityQuestionItem['kurikulum'],
    semester: String(row.semester) as CommunityQuestionItem['semester'],
    mapel: String(row.mapel),
    materi: String(row.materi),
    jenis_soal: String(row.jenis_soal) as CommunityQuestionItem['jenis_soal'],
    tingkat_kesulitan: tingkat,
    level_kognitif: String(row.level_kognitif) as CommunityQuestionItem['level_kognitif'],
    bobot_poin:
      row.bobot_poin !== undefined && row.bobot_poin !== null
        ? Number(row.bobot_poin)
        : getDefaultBobotPoin(tingkat),
    stimulus: String(row.stimulus ?? ''),
    pertanyaan: String(row.pertanyaan),
    opsi: JSON.parse(String(row.opsi_json || '[]')),
    pasangan: JSON.parse(String(row.pasangan_json || '[]')),
    kunci_jawaban: canRevealKey ? String(row.kunci_jawaban ?? '') : '',
    pembahasan: canRevealKey ? String(row.pembahasan ?? '') : '',
    indikator_soal: String(row.indikator_soal ?? ''),
    ilustrasi_svg: String(row.ilustrasi_svg ?? ''),
    ilustrasi_image: String(row.ilustrasi_image ?? ''),
    ilustrasi_caption: String(row.ilustrasi_caption ?? ''),
    ruang_jawaban_baris: Number(row.ruang_jawaban_baris ?? 2),
    public_show_key: publicShowKey,
    like_count: Number(row.like_count ?? 0),
    comment_count: Number(row.comment_count ?? 0),
    reuse_count: Number(row.reuse_count ?? 0),
    liked_by_me: Boolean(currentUserId) && Number(row.liked_by_me ?? 0) === 1,
    is_owner: isOwner,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export interface CommunityFilterParams {
  scope?: string;
  jenjang?: string;
  kelas?: string;
  mapel?: string;
  jenis_soal?: string;
  visibility?: string;
  search?: string;
}

export function listCommunityQuestions(
  filters: CommunityFilterParams,
  currentUserId: string | null
): CommunityQuestionItem[] {
  const conditions: string[] = [];
  const params: unknown[] = [currentUserId || ''];

  if (filters.scope === 'mine' && currentUserId) {
    conditions.push('cq.author_user_id = ?');
    params.push(currentUserId);
    if (
      filters.visibility &&
      filters.visibility !== 'all' &&
      VALID_VISIBILITIES.includes(filters.visibility as ShareVisibility)
    ) {
      conditions.push('cq.visibility = ?');
      params.push(filters.visibility);
    }
  } else {
    if (
      filters.visibility === 'public_reuse' ||
      filters.visibility === 'public_view_only'
    ) {
      conditions.push('cq.visibility = ?');
      params.push(filters.visibility);
    } else {
      conditions.push("cq.visibility IN ('public_reuse', 'public_view_only')");
    }
  }

  if (filters.jenjang && filters.jenjang !== 'all') {
    conditions.push('cq.jenjang = ?');
    params.push(filters.jenjang);
  }
  if (filters.kelas && filters.kelas !== 'all') {
    conditions.push('cq.kelas = ?');
    params.push(Number(filters.kelas));
  }
  if (filters.mapel && filters.mapel !== 'all') {
    conditions.push('cq.mapel = ?');
    params.push(filters.mapel);
  }
  if (filters.jenis_soal && filters.jenis_soal !== 'all') {
    conditions.push('cq.jenis_soal = ?');
    params.push(filters.jenis_soal);
  }
  if (filters.search && filters.search.trim()) {
    conditions.push(
      '(cq.pertanyaan LIKE ? OR cq.stimulus LIKE ? OR cq.materi LIKE ? OR cq.author_name LIKE ?)'
    );
    const like = `%${filters.search.trim()}%`;
    params.push(like, like, like, like);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT cq.*,
        (SELECT COUNT(*) FROM community_likes cl WHERE cl.community_question_id = cq.id) AS like_count,
        (SELECT COUNT(*) FROM community_comments cc WHERE cc.community_question_id = cq.id) AS comment_count,
        EXISTS(SELECT 1 FROM community_likes cl2 WHERE cl2.community_question_id = cq.id AND cl2.user_id = ?) AS liked_by_me
      FROM community_questions cq
      ${where}
      ORDER BY cq.updated_at DESC`
    )
    .all(...params) as Record<string, unknown>[];

  return rows.map((row) => mapCommunityRow(row, currentUserId));
}

function getCommunityQuestionById(
  id: string,
  currentUserId: string
): CommunityQuestionItem | null {
  const row = db
    .prepare(
      `SELECT cq.*,
        (SELECT COUNT(*) FROM community_likes cl WHERE cl.community_question_id = cq.id) AS like_count,
        (SELECT COUNT(*) FROM community_comments cc WHERE cc.community_question_id = cq.id) AS comment_count,
        EXISTS(SELECT 1 FROM community_likes cl2 WHERE cl2.community_question_id = cq.id AND cl2.user_id = ?) AS liked_by_me
      FROM community_questions cq
      WHERE cq.id = ?`
    )
    .get(currentUserId, id) as Record<string, unknown> | undefined;
  return row ? mapCommunityRow(row, currentUserId) : null;
}

export function publishCommunityQuestion(
  user: UserProfile,
  payload: {
    source_question_id?: string | null;
    visibility: ShareVisibility;
    public_show_key?: boolean;
    jenjang?: JenjangPendidikan;
    kelas: CommunityQuestionItem['kelas'];
    fase: CommunityQuestionItem['fase'];
    kurikulum: CommunityQuestionItem['kurikulum'];
    semester: CommunityQuestionItem['semester'];
    mapel: string;
    materi: string;
    question: Omit<QuestionItem, 'order'> & { order?: number };
  }
): CommunityQuestionItem {
  const visibility: ShareVisibility = VALID_VISIBILITIES.includes(payload.visibility)
    ? payload.visibility
    : 'public_reuse';
  const publicShowKey = payload.public_show_key === false ? 0 : 1;

  const normalized = normalizeQuestionToEducationalStandard({
    ...payload.question,
    order: payload.question.order ?? 1,
  });

  const cleanSvg = sanitizeSvg(normalized.ilustrasi_svg);
  const now = new Date().toISOString();
  const jenjang = payload.jenjang || getJenjangForKelas(payload.kelas);
  const bobotPoin =
    payload.question.bobot_poin ?? getDefaultBobotPoin(normalized.tingkat_kesulitan);

  const existingBySource = payload.source_question_id
    ? (db
        .prepare(
          'SELECT id FROM community_questions WHERE author_user_id = ? AND source_question_id = ?'
        )
        .get(user.id, payload.source_question_id) as { id: string } | undefined)
    : undefined;

  const targetId = existingBySource?.id || crypto.randomUUID();

  if (existingBySource) {
    db.prepare(`
      UPDATE community_questions SET
        author_name = ?, author_school = ?, visibility = ?, public_show_key = ?,
        jenjang = ?, kelas = ?, fase = ?, kurikulum = ?, semester = ?, mapel = ?, materi = ?,
        jenis_soal = ?, tingkat_kesulitan = ?, level_kognitif = ?, bobot_poin = ?,
        stimulus = ?, pertanyaan = ?, opsi_json = ?, pasangan_json = ?,
        kunci_jawaban = ?, pembahasan = ?, indikator_soal = ?,
        ilustrasi_svg = ?, ilustrasi_image = ?, ilustrasi_caption = ?,
        ruang_jawaban_baris = ?, updated_at = ?
      WHERE id = ?
    `).run(
      user.name,
      user.school_name,
      visibility,
      publicShowKey,
      jenjang,
      payload.kelas,
      payload.fase,
      payload.kurikulum,
      payload.semester,
      payload.mapel,
      payload.materi,
      normalized.jenis_soal,
      normalized.tingkat_kesulitan,
      normalized.level_kognitif,
      bobotPoin,
      normalized.stimulus ?? '',
      normalized.pertanyaan,
      JSON.stringify(normalized.opsi ?? []),
      JSON.stringify(normalized.pasangan ?? []),
      normalized.kunci_jawaban ?? '',
      normalized.pembahasan ?? '',
      normalized.indikator_soal ?? '',
      cleanSvg,
      normalized.ilustrasi_image ?? '',
      normalized.ilustrasi_caption ?? '',
      normalized.ruang_jawaban_baris ?? 2,
      now,
      targetId
    );
  } else {
    db.prepare(`
      INSERT INTO community_questions (
        id, author_user_id, author_name, author_school, source_question_id, visibility, public_show_key,
        jenjang, kelas, fase, kurikulum, semester, mapel, materi,
        jenis_soal, tingkat_kesulitan, level_kognitif, bobot_poin, stimulus, pertanyaan,
        opsi_json, pasangan_json, kunci_jawaban, pembahasan, indikator_soal,
        ilustrasi_svg, ilustrasi_image, ilustrasi_caption, ruang_jawaban_baris,
        reuse_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      targetId,
      user.id,
      user.name,
      user.school_name,
      payload.source_question_id ?? null,
      visibility,
      publicShowKey,
      jenjang,
      payload.kelas,
      payload.fase,
      payload.kurikulum,
      payload.semester,
      payload.mapel,
      payload.materi,
      normalized.jenis_soal,
      normalized.tingkat_kesulitan,
      normalized.level_kognitif,
      bobotPoin,
      normalized.stimulus ?? '',
      normalized.pertanyaan,
      JSON.stringify(normalized.opsi ?? []),
      JSON.stringify(normalized.pasangan ?? []),
      normalized.kunci_jawaban ?? '',
      normalized.pembahasan ?? '',
      normalized.indikator_soal ?? '',
      cleanSvg,
      normalized.ilustrasi_image ?? '',
      normalized.ilustrasi_caption ?? '',
      normalized.ruang_jawaban_baris ?? 2,
      now,
      now
    );
  }

  logActivity(
    existingBySource ? 'Memperbarui soal di Forum Komunitas' : 'Membagikan soal ke Forum Komunitas',
    `${jenjang} · ${payload.mapel} Kelas ${payload.kelas} (${visibility})`,
    'community',
    user.id
  );

  return getCommunityQuestionById(targetId, user.id)!;
}

export function updateCommunityVisibility(
  id: string,
  visibility: ShareVisibility,
  userId: string,
  publicShowKey?: boolean
): { status: 'ok'; item: CommunityQuestionItem } | { status: 'not_found' } | { status: 'forbidden' } {
  const existing = db
    .prepare('SELECT author_user_id, public_show_key FROM community_questions WHERE id = ?')
    .get(id) as { author_user_id?: string; public_show_key?: number } | undefined;
  if (!existing) return { status: 'not_found' };
  if (String(existing.author_user_id) !== userId) return { status: 'forbidden' };

  const cleanVis: ShareVisibility = VALID_VISIBILITIES.includes(visibility)
    ? visibility
    : 'public_reuse';
  const showKeyInt =
    typeof publicShowKey === 'boolean'
      ? publicShowKey
        ? 1
        : 0
      : Number(existing.public_show_key ?? 1);

  db.prepare(
    'UPDATE community_questions SET visibility = ?, public_show_key = ?, updated_at = ? WHERE id = ?'
  ).run(cleanVis, showKeyInt, new Date().toISOString(), id);
  return { status: 'ok', item: getCommunityQuestionById(id, userId)! };
}

export function deleteCommunityQuestion(
  id: string,
  userId: string
): 'deleted' | 'not_found' | 'forbidden' {
  const existing = db
    .prepare('SELECT author_user_id FROM community_questions WHERE id = ?')
    .get(id) as { author_user_id?: string } | undefined;
  if (!existing) return 'not_found';
  if (String(existing.author_user_id) !== userId) return 'forbidden';

  db.prepare('DELETE FROM community_questions WHERE id = ?').run(id);
  return 'deleted';
}

export function toggleCommunityLike(
  id: string,
  userId: string
): { status: 'ok'; liked: boolean; like_count: number } | { status: 'not_found' } | { status: 'forbidden' } {
  const qRow = db
    .prepare('SELECT author_user_id, visibility FROM community_questions WHERE id = ?')
    .get(id) as { author_user_id?: string; visibility?: string } | undefined;
  if (!qRow) return { status: 'not_found' };
  if (qRow.visibility === 'private' && qRow.author_user_id !== userId) {
    return { status: 'forbidden' };
  }

  const existingLike = db
    .prepare('SELECT 1 FROM community_likes WHERE community_question_id = ? AND user_id = ?')
    .get(id, userId);

  let liked = false;
  if (existingLike) {
    db.prepare('DELETE FROM community_likes WHERE community_question_id = ? AND user_id = ?').run(
      id,
      userId
    );
    liked = false;
  } else {
    db.prepare(
      'INSERT INTO community_likes (community_question_id, user_id, created_at) VALUES (?, ?, ?)'
    ).run(id, userId, new Date().toISOString());
    liked = true;
  }

  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM community_likes WHERE community_question_id = ?')
    .get(id) as { cnt: number };

  return { status: 'ok', liked, like_count: countRow.cnt };
}

export function listCommunityComments(
  questionId: string,
  currentUserId: string
):
  | { status: 'ok'; comments: CommunityCommentItem[] }
  | { status: 'not_found' }
  | { status: 'forbidden' } {
  const qRow = db
    .prepare('SELECT author_user_id, visibility FROM community_questions WHERE id = ?')
    .get(questionId) as { author_user_id?: string; visibility?: string } | undefined;
  if (!qRow) return { status: 'not_found' };
  if (qRow.visibility === 'private' && qRow.author_user_id !== currentUserId) {
    return { status: 'forbidden' };
  }

  const rows = db
    .prepare('SELECT * FROM community_comments WHERE community_question_id = ? ORDER BY created_at ASC')
    .all(questionId) as Record<string, unknown>[];

  const comments: CommunityCommentItem[] = rows.map((r) => ({
    id: String(r.id),
    community_question_id: String(r.community_question_id),
    user_id: String(r.user_id),
    author_name: String(r.author_name),
    author_school: String(r.author_school ?? ''),
    content: String(r.content),
    is_owner:
      String(r.user_id) === currentUserId || String(qRow.author_user_id) === currentUserId,
    created_at: String(r.created_at),
  }));

  return { status: 'ok', comments };
}

export function addCommunityComment(
  questionId: string,
  user: UserProfile,
  content: string
):
  | { status: 'ok'; comment: CommunityCommentItem; comment_count: number }
  | { status: 'not_found' }
  | { status: 'forbidden' } {
  const qRow = db
    .prepare('SELECT author_user_id, visibility FROM community_questions WHERE id = ?')
    .get(questionId) as { author_user_id?: string; visibility?: string } | undefined;
  if (!qRow) return { status: 'not_found' };
  if (qRow.visibility === 'private' && qRow.author_user_id !== user.id) {
    return { status: 'forbidden' };
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO community_comments (id, community_question_id, user_id, author_name, author_school, content, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, questionId, user.id, user.name, user.school_name, content.trim(), now);

  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM community_comments WHERE community_question_id = ?')
    .get(questionId) as { cnt: number };

  return {
    status: 'ok',
    comment: {
      id,
      community_question_id: questionId,
      user_id: user.id,
      author_name: user.name,
      author_school: user.school_name,
      content: content.trim(),
      is_owner: true,
      created_at: now,
    },
    comment_count: countRow.cnt,
  };
}

export function deleteCommunityComment(
  commentId: string,
  currentUserId: string
): { status: 'deleted'; comment_count: number; question_id: string } | { status: 'not_found' } | { status: 'forbidden' } {
  const row = db
    .prepare(`
      SELECT cc.id, cc.user_id, cc.community_question_id, cq.author_user_id AS question_author_id
      FROM community_comments cc
      JOIN community_questions cq ON cq.id = cc.community_question_id
      WHERE cc.id = ?
    `)
    .get(commentId) as
    | {
        id: string;
        user_id: string;
        community_question_id: string;
        question_author_id: string;
      }
    | undefined;
  if (!row) return { status: 'not_found' };

  if (row.user_id !== currentUserId && row.question_author_id !== currentUserId) {
    return { status: 'forbidden' };
  }

  db.prepare('DELETE FROM community_comments WHERE id = ?').run(commentId);
  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM community_comments WHERE community_question_id = ?')
    .get(row.community_question_id) as { cnt: number };

  return {
    status: 'deleted',
    comment_count: countRow.cnt,
    question_id: row.community_question_id,
  };
}

export function adoptCommunityQuestion(
  questionId: string,
  user: UserProfile,
  target: AdoptCommunityTarget,
  documentId?: string
):
  | { status: 'ok'; bankItem?: QuestionBankItem; document?: SavedDocument; reuse_count: number }
  | { status: 'not_found' }
  | { status: 'forbidden'; message: string }
  | { status: 'bad_request'; message: string } {
  const cq = getCommunityQuestionById(questionId, user.id);
  if (!cq) return { status: 'not_found' };

  if (cq.visibility === 'private' && !cq.is_owner) {
    return { status: 'forbidden', message: 'Soal ini bersifat privat.' };
  }
  if (cq.visibility === 'public_view_only' && !cq.is_owner) {
    return {
      status: 'forbidden',
      message: 'Sesuai izin penulis, soal ini hanya dapat dilihat dan tidak dapat disalin.',
    };
  }

  if (target === 'document') {
    if (!documentId) {
      return { status: 'bad_request', message: 'ID dokumen tujuan wajib dipilih.' };
    }
    const existingDoc = getDocumentById(documentId, user.id);
    if (!existingDoc || existingDoc.type !== 'worksheet') {
      return {
        status: 'bad_request',
        message: 'Dokumen soal tujuan tidak ditemukan pada akun Anda.',
      };
    }

    const wsContent = existingDoc.content as WorksheetContent;
    const clonedQuestion: QuestionItem = {
      id: crypto.randomUUID(),
      order: wsContent.questions.length + 1,
      jenis_soal: cq.jenis_soal,
      tingkat_kesulitan: cq.tingkat_kesulitan,
      level_kognitif: cq.level_kognitif,
      bobot_poin: cq.bobot_poin ?? getDefaultBobotPoin(cq.tingkat_kesulitan),
      stimulus: cq.stimulus || '',
      pertanyaan: cq.pertanyaan,
      opsi: [...cq.opsi],
      pasangan: cq.pasangan.map((p) => ({ ...p })),
      kunci_jawaban: cq.kunci_jawaban,
      pembahasan: cq.pembahasan,
      indikator_soal: cq.indikator_soal,
      ilustrasi_svg: cq.ilustrasi_svg || '',
      ilustrasi_image: cq.ilustrasi_image || '',
      ilustrasi_caption: cq.ilustrasi_caption || '',
      ruang_jawaban_baris: cq.ruang_jawaban_baris,
    };

    const updatedDoc = updateDocument(
      existingDoc.id,
      {
        title: existingDoc.title,
        metadata: existingDoc.metadata,
        content: {
          ...wsContent,
          questions: [...wsContent.questions, clonedQuestion],
        },
      },
      user.id
    )!;

    if (!cq.is_owner) {
      db.prepare('UPDATE community_questions SET reuse_count = reuse_count + 1 WHERE id = ?').run(
        questionId
      );
    }
    const updatedCount = (
      db.prepare('SELECT reuse_count FROM community_questions WHERE id = ?').get(questionId) as {
        reuse_count: number;
      }
    ).reuse_count;

    return { status: 'ok', document: updatedDoc, reuse_count: updatedCount };
  }

  if (target === 'new_document') {
    const school = getSchoolConfig(user.id);
    const cqJenjang = cq.jenjang || getJenjangForKelas(cq.kelas);
    const clonedQuestion: QuestionItem = {
      id: crypto.randomUUID(),
      order: 1,
      jenis_soal: cq.jenis_soal,
      tingkat_kesulitan: cq.tingkat_kesulitan,
      level_kognitif: cq.level_kognitif,
      bobot_poin: cq.bobot_poin ?? getDefaultBobotPoin(cq.tingkat_kesulitan),
      stimulus: cq.stimulus || '',
      pertanyaan: cq.pertanyaan,
      opsi: [...cq.opsi],
      pasangan: cq.pasangan.map((p) => ({ ...p })),
      kunci_jawaban: cq.kunci_jawaban,
      pembahasan: cq.pembahasan,
      indikator_soal: cq.indikator_soal,
      ilustrasi_svg: cq.ilustrasi_svg || '',
      ilustrasi_image: cq.ilustrasi_image || '',
      ilustrasi_caption: cq.ilustrasi_caption || '',
      ruang_jawaban_baris: cq.ruang_jawaban_baris,
    };

    const newDoc = createDocument(
      {
        id: crypto.randomUUID(),
        type: 'worksheet',
        title: `Salinan Komunitas — ${cq.mapel} ${cqJenjang} Kelas ${cq.kelas} (${cq.materi})`,
        metadata: {
          jenjang: cqJenjang,
          kelas: cq.kelas,
          fase: cq.fase,
          kurikulum: cq.kurikulum,
          semester: cq.semester,
          mapel: cq.mapel,
          assessment_type: 'Latihan Harian',
          materi_pokok: cq.materi,
          tujuan_pembelajaran: '',
          capaian_pembelajaran: '',
        },
        content: {
          instruksi:
            'Berdoalah sebelum mengerjakan. Bacalah setiap soal dengan teliti sebelum menuliskan jawaban.',
          tampilkan_identitas_siswa: true,
          tampilkan_kop: school.kop_style !== 'polos',
          tampilkan_kunci_di_preview: true,
          tampilkan_pembahasan_di_preview: true,
          tampilkan_bobot_poin: true,
          jarak_antar_soal_px: 14,
          ukuran_font_pt: 11,
          margin_mm: { ...(school.margin_default || { top: 15, right: 15, bottom: 15, left: 15 }) },
          questions: [clonedQuestion],
        },
      },
      user.id
    );

    if (!cq.is_owner) {
      db.prepare('UPDATE community_questions SET reuse_count = reuse_count + 1 WHERE id = ?').run(
        questionId
      );
    }
    const updatedCount = (
      db.prepare('SELECT reuse_count FROM community_questions WHERE id = ?').get(questionId) as {
        reuse_count: number;
      }
    ).reuse_count;

    return { status: 'ok', document: newDoc, reuse_count: updatedCount };
  }

  // Default: target === 'bank'
  const [savedBankItem] = saveQuestionsToBank(
    [
      {
        id: crypto.randomUUID(),
        document_id: null,
        jenjang: cq.jenjang || getJenjangForKelas(cq.kelas),
        kelas: cq.kelas,
        fase: cq.fase,
        kurikulum: cq.kurikulum,
        semester: cq.semester,
        mapel: cq.mapel,
        materi: cq.materi,
        jenis_soal: cq.jenis_soal,
        tingkat_kesulitan: cq.tingkat_kesulitan,
        level_kognitif: cq.level_kognitif,
        bobot_poin: cq.bobot_poin ?? getDefaultBobotPoin(cq.tingkat_kesulitan),
        stimulus: cq.stimulus || '',
        pertanyaan: cq.pertanyaan,
        opsi: [...cq.opsi],
        pasangan: cq.pasangan.map((p) => ({ ...p })),
        kunci_jawaban: cq.kunci_jawaban,
        pembahasan: cq.pembahasan,
        indikator_soal: cq.indikator_soal,
        ilustrasi_svg: cq.ilustrasi_svg || '',
        ilustrasi_image: cq.ilustrasi_image || '',
        ilustrasi_caption: cq.ilustrasi_caption || '',
        ruang_jawaban_baris: cq.ruang_jawaban_baris,
      },
    ],
    user.id
  );

  if (!cq.is_owner) {
    db.prepare('UPDATE community_questions SET reuse_count = reuse_count + 1 WHERE id = ?').run(
      questionId
    );
  }
  const updatedCount = (
    db.prepare('SELECT reuse_count FROM community_questions WHERE id = ?').get(questionId) as {
      reuse_count: number;
    }
  ).reuse_count;

  return { status: 'ok', bankItem: savedBankItem, reuse_count: updatedCount };
}

// --- Perpustakaan Dokumen Soal Publik (Ala Scribd) ---

function buildLibraryDocPreview(
  type: DocumentType,
  content: SavedDocument['content'],
  description: string
): { questionCount: number; previewExcerpt: string } {
  let questionCount = 0;
  let excerpt = description.trim();

  if (type === 'worksheet') {
    const ws = content as WorksheetContent;
    const qs = Array.isArray(ws.questions) ? ws.questions : [];
    questionCount = qs.length;
    if (!excerpt && qs.length > 0) {
      const first = qs[0];
      excerpt = (first.stimulus || first.pertanyaan || '').trim();
    }
  } else if (type === 'lkpd') {
    const lkpd = content as LKPDContent;
    const actCount = Array.isArray(lkpd.aktivitas) ? lkpd.aktivitas.length : 0;
    const evalCount = Array.isArray(lkpd.pertanyaan_evaluasi)
      ? lkpd.pertanyaan_evaluasi.length
      : 0;
    questionCount = actCount + evalCount;
    if (!excerpt) {
      excerpt = (lkpd.tujuan_pembelajaran || lkpd.materi_singkat || lkpd.judul_kegiatan || '').trim();
    }
  } else if (type === 'kisi_kisi') {
    const kisi = content as KisiKisiContent;
    const rows = Array.isArray(kisi.rows) ? kisi.rows : [];
    questionCount = rows.length;
    if (!excerpt && rows.length > 0) {
      excerpt = (rows[0].indikator_soal || rows[0].materi || '').trim();
    }
  }

  return {
    questionCount,
    previewExcerpt: excerpt.slice(0, 180),
  };
}

function sanitizeLibraryContent(
  doc: SavedDocument,
  keysVisible: boolean
): SavedDocument {
  if (keysVisible) return doc;

  if (doc.type === 'worksheet') {
    const ws = doc.content as WorksheetContent;
    return {
      ...doc,
      content: {
        ...ws,
        tampilkan_kunci_di_preview: false,
        tampilkan_pembahasan_di_preview: false,
        questions: (ws.questions || []).map((q) => ({
          ...q,
          kunci_jawaban: '',
          pembahasan: '',
        })),
      },
    };
  }

  if (doc.type === 'lkpd') {
    const lkpd = doc.content as LKPDContent;
    return {
      ...doc,
      content: {
        ...lkpd,
        pertanyaan_evaluasi: (lkpd.pertanyaan_evaluasi || []).map((ev) => ({
          ...ev,
          kunci_jawaban: '',
        })),
      },
    };
  }

  return doc;
}

function mapLibrarySummaryRow(
  row: Record<string, unknown>,
  currentUserId: string | null
): PublicLibraryDocumentSummary {
  const doc = mapDocumentRow(row);
  const { questionCount, previewExcerpt } = buildLibraryDocPreview(
    doc.type,
    doc.content,
    doc.description || ''
  );
  const authorUserId = row.owner_user_id ? String(row.owner_user_id) : SEED_AUTHOR_ID;

  return {
    id: doc.id,
    type: doc.type,
    title: doc.title,
    metadata: doc.metadata,
    description: doc.description || '',
    library_visibility: doc.library_visibility || 'private',
    library_key_mode: doc.library_key_mode || 'no_key',
    allow_download: doc.allow_download !== false,
    question_count: questionCount,
    preview_excerpt: previewExcerpt,
    author_user_id: authorUserId,
    author_name: String(row.author_name || 'Pendidik'),
    author_school: String(row.author_school || ''),
    views_count: Number(row.views_count ?? 0),
    downloads_count: Number(row.downloads_count ?? 0),
    reuse_count: Number(row.reuse_count ?? 0),
    like_count: Number(row.like_count ?? 0),
    comment_count: Number(row.comment_count ?? 0),
    save_count: Number(row.save_count ?? 0),
    liked_by_me: Boolean(currentUserId) && Number(row.liked_by_me ?? 0) === 1,
    saved_by_me: Boolean(currentUserId) && Number(row.saved_by_me ?? 0) === 1,
    collection_name: row.collection_name ? String(row.collection_name) : '',
    is_owner: Boolean(currentUserId && authorUserId === currentUserId),
    published_at: doc.published_at ?? null,
    updated_at: doc.updated_at,
  };
}

export function updateDocumentPublishSettings(
  id: string,
  ownerUserId: string,
  input: {
    library_visibility: LibraryVisibility;
    library_key_mode?: LibraryKeyMode;
    allow_download?: boolean;
    description?: string;
  }
): { status: 'ok'; document: SavedDocument } | { status: 'not_found' } | { status: 'forbidden' } {
  const ownerInfo = getDocumentOwnerId(id);
  if (!ownerInfo.exists) return { status: 'not_found' };
  if (ownerInfo.owner_user_id !== ownerUserId) return { status: 'forbidden' };

  const existing = getDocumentById(id, ownerUserId);
  if (!existing) return { status: 'not_found' };

  const libVis: LibraryVisibility =
    input.library_visibility === 'public_reuse' || input.library_visibility === 'public_view_only'
      ? input.library_visibility
      : 'private';

  const keyMode: LibraryKeyMode =
    input.library_key_mode === 'with_key' ? 'with_key' : 'no_key';

  const allowDownload =
    typeof input.allow_download === 'boolean'
      ? input.allow_download
        ? 1
        : 0
      : existing.allow_download !== false
        ? 1
        : 0;

  const description =
    typeof input.description === 'string'
      ? input.description.trim().slice(0, 500)
      : existing.description || '';

  const now = new Date().toISOString();
  const publishedAt =
    libVis === 'private' ? existing.published_at ?? null : existing.published_at || now;

  db.prepare(`
    UPDATE documents
    SET library_visibility = ?,
        library_key_mode = ?,
        allow_download = ?,
        description = ?,
        published_at = ?,
        updated_at = ?
    WHERE id = ?
  `).run(libVis, keyMode, allowDownload, description, publishedAt, now, id);

  logActivity(
    libVis === 'private'
      ? 'Menarik dokumen dari Perpustakaan Publik'
      : 'Mempublikasikan dokumen ke Perpustakaan Publik',
    existing.title,
    existing.type,
    ownerUserId
  );

  return { status: 'ok', document: getDocumentById(id, ownerUserId)! };
}

export interface LibraryFilterParams {
  type?: string;
  jenjang?: string;
  mapel?: string;
  kelas?: string;
  kurikulum?: string;
  sort?: string;
  search?: string;
  author_user_id?: string;
}

export function listLibraryDocuments(
  filters: LibraryFilterParams,
  currentUserId: string | null
): PublicLibraryDocumentSummary[] {
  const conditions: string[] = [
    "d.library_visibility IN ('public_reuse', 'public_view_only')",
  ];
  const params: unknown[] = [currentUserId || '', currentUserId || '', currentUserId || ''];

  if (filters.type && filters.type !== 'all') {
    conditions.push('d.type = ?');
    params.push(filters.type);
  }
  if (filters.jenjang && filters.jenjang !== 'all') {
    conditions.push(
      "COALESCE(json_extract(d.metadata_json, '$.jenjang'), CASE WHEN CAST(json_extract(d.metadata_json, '$.kelas') AS INTEGER) <= 6 THEN 'SD' WHEN CAST(json_extract(d.metadata_json, '$.kelas') AS INTEGER) <= 9 THEN 'SMP' ELSE 'SMA' END) = ?"
    );
    params.push(filters.jenjang);
  }
  if (filters.mapel && filters.mapel !== 'all') {
    conditions.push("json_extract(d.metadata_json, '$.mapel') = ?");
    params.push(filters.mapel);
  }
  if (filters.kelas && filters.kelas !== 'all') {
    conditions.push("CAST(json_extract(d.metadata_json, '$.kelas') AS INTEGER) = ?");
    params.push(Number(filters.kelas));
  }
  if (filters.kurikulum && filters.kurikulum !== 'all') {
    conditions.push("json_extract(d.metadata_json, '$.kurikulum') = ?");
    params.push(filters.kurikulum);
  }
  if (filters.author_user_id) {
    conditions.push('d.owner_user_id = ?');
    params.push(filters.author_user_id);
  }
  if (filters.search && filters.search.trim()) {
    conditions.push(
      '(d.title LIKE ? OR d.description LIKE ? OR d.metadata_json LIKE ? OR u.name LIKE ? OR u.school_name LIKE ?)'
    );
    const like = `%${filters.search.trim()}%`;
    params.push(like, like, like, like, like);
  }

  let orderBy = 'COALESCE(d.published_at, d.updated_at) DESC';
  if (filters.sort === 'popular') {
    orderBy = '(d.views_count + like_count * 3 + d.reuse_count * 4) DESC, d.updated_at DESC';
  } else if (filters.sort === 'most_saved') {
    orderBy = 'save_count DESC, d.views_count DESC, d.updated_at DESC';
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const rows = db
    .prepare(
      `SELECT d.*,
        u.name AS author_name,
        u.school_name AS author_school,
        (SELECT COUNT(*) FROM document_likes dl WHERE dl.document_id = d.id) AS like_count,
        (SELECT COUNT(*) FROM document_comments dc WHERE dc.document_id = d.id) AS comment_count,
        (SELECT COUNT(*) FROM document_saves ds WHERE ds.document_id = d.id) AS save_count,
        EXISTS(SELECT 1 FROM document_likes dl2 WHERE dl2.document_id = d.id AND dl2.user_id = ?) AS liked_by_me,
        EXISTS(SELECT 1 FROM document_saves ds2 WHERE ds2.document_id = d.id AND ds2.user_id = ?) AS saved_by_me,
        COALESCE((SELECT ds3.collection_name FROM document_saves ds3 WHERE ds3.document_id = d.id AND ds3.user_id = ? LIMIT 1), '') AS collection_name
      FROM documents d
      LEFT JOIN users u ON u.id = d.owner_user_id
      ${where}
      ORDER BY ${orderBy}`
    )
    .all(...params) as Record<string, unknown>[];

  return rows.map((row) => mapLibrarySummaryRow(row, currentUserId));
}

export function getLibraryDocumentDetail(
  docId: string,
  currentUserId: string | null,
  incrementView = true
):
  | { status: 'ok'; detail: PublicLibraryDocumentDetail }
  | { status: 'not_found' }
  | { status: 'forbidden' } {
  const existing = db
    .prepare('SELECT id, owner_user_id, library_visibility FROM documents WHERE id = ?')
    .get(docId) as
    | { id: string; owner_user_id: string | null; library_visibility: string }
    | undefined;
  if (!existing) return { status: 'not_found' };

  const isOwner = Boolean(currentUserId && existing.owner_user_id === currentUserId);
  const isPublic =
    existing.library_visibility === 'public_reuse' ||
    existing.library_visibility === 'public_view_only';

  if (!isPublic && !isOwner) {
    return { status: 'forbidden' };
  }

  if (incrementView && !isOwner) {
    db.prepare('UPDATE documents SET views_count = views_count + 1 WHERE id = ?').run(docId);
  }

  const row = db
    .prepare(
      `SELECT d.*,
        u.name AS author_name,
        u.school_name AS author_school,
        (SELECT COUNT(*) FROM document_likes dl WHERE dl.document_id = d.id) AS like_count,
        (SELECT COUNT(*) FROM document_comments dc WHERE dc.document_id = d.id) AS comment_count,
        (SELECT COUNT(*) FROM document_saves ds WHERE ds.document_id = d.id) AS save_count,
        EXISTS(SELECT 1 FROM document_likes dl2 WHERE dl2.document_id = d.id AND dl2.user_id = ?) AS liked_by_me,
        EXISTS(SELECT 1 FROM document_saves ds2 WHERE ds2.document_id = d.id AND ds2.user_id = ?) AS saved_by_me,
        COALESCE((SELECT ds3.collection_name FROM document_saves ds3 WHERE ds3.document_id = d.id AND ds3.user_id = ? LIMIT 1), '') AS collection_name
      FROM documents d
      LEFT JOIN users u ON u.id = d.owner_user_id
      WHERE d.id = ?`
    )
    .get(currentUserId || '', currentUserId || '', currentUserId || '', docId) as Record<
    string,
    unknown
  >;

  const rawDoc = mapDocumentRow(row);
  const keysVisible = isOwner || rawDoc.library_key_mode === 'with_key';
  const cleanDoc = sanitizeLibraryContent(rawDoc, keysVisible);
  const authorUserId = row.owner_user_id ? String(row.owner_user_id) : SEED_AUTHOR_ID;
  const school = getSchoolConfig(authorUserId);

  const canCopy = isOwner || rawDoc.library_visibility === 'public_reuse';
  const canDownload = isOwner || rawDoc.allow_download !== false;

  return {
    status: 'ok',
    detail: {
      document: cleanDoc,
      school,
      author_user_id: authorUserId,
      author_name: String(row.author_name || school.nama_guru || 'Pendidik'),
      author_school: String(row.author_school || school.nama_sekolah || ''),
      views_count: Number(row.views_count ?? 0),
      downloads_count: Number(row.downloads_count ?? 0),
      reuse_count: Number(row.reuse_count ?? 0),
      like_count: Number(row.like_count ?? 0),
      comment_count: Number(row.comment_count ?? 0),
      save_count: Number(row.save_count ?? 0),
      liked_by_me: Boolean(currentUserId) && Number(row.liked_by_me ?? 0) === 1,
      saved_by_me: Boolean(currentUserId) && Number(row.saved_by_me ?? 0) === 1,
      collection_name: row.collection_name ? String(row.collection_name) : '',
      is_owner: isOwner,
      can_copy: canCopy,
      can_download: canDownload,
      keys_visible: keysVisible,
    },
  };
}

export function recordLibraryDownload(
  docId: string,
  currentUserId: string | null
):
  | { status: 'ok'; downloads_count: number }
  | { status: 'not_found' }
  | { status: 'forbidden'; message: string } {
  const row = db
    .prepare(
      'SELECT id, owner_user_id, library_visibility, allow_download, downloads_count FROM documents WHERE id = ?'
    )
    .get(docId) as
    | {
        id: string;
        owner_user_id: string | null;
        library_visibility: string;
        allow_download: number;
        downloads_count: number;
      }
    | undefined;
  if (!row) return { status: 'not_found' };

  const isOwner = Boolean(currentUserId && row.owner_user_id === currentUserId);
  const isPublic =
    row.library_visibility === 'public_reuse' || row.library_visibility === 'public_view_only';
  if (!isPublic && !isOwner) {
    return { status: 'forbidden', message: 'Dokumen ini bersifat privat.' };
  }
  if (!isOwner && Number(row.allow_download ?? 1) !== 1) {
    return {
      status: 'forbidden',
      message: 'Penulis menonaktifkan unduhan PDF/Word untuk dokumen ini.',
    };
  }

  db.prepare('UPDATE documents SET downloads_count = downloads_count + 1 WHERE id = ?').run(docId);
  const updated = db
    .prepare('SELECT downloads_count FROM documents WHERE id = ?')
    .get(docId) as { downloads_count: number };
  return { status: 'ok', downloads_count: updated.downloads_count };
}

export function toggleDocumentSave(
  docId: string,
  userId: string,
  collectionName?: string,
  setCollectionOnly = false
):
  | {
      status: 'ok';
      saved: boolean;
      collection_name: string;
      save_count: number;
    }
  | { status: 'not_found' }
  | { status: 'forbidden' } {
  const docRow = db
    .prepare('SELECT owner_user_id, library_visibility FROM documents WHERE id = ?')
    .get(docId) as { owner_user_id: string | null; library_visibility: string } | undefined;
  if (!docRow) return { status: 'not_found' };

  const isPublic =
    docRow.library_visibility === 'public_reuse' ||
    docRow.library_visibility === 'public_view_only';
  if (!isPublic && docRow.owner_user_id !== userId) {
    return { status: 'forbidden' };
  }

  const cleanCollection = (collectionName || 'Favorit').trim().slice(0, 60) || 'Favorit';
  const existing = db
    .prepare('SELECT collection_name FROM document_saves WHERE document_id = ? AND user_id = ?')
    .get(docId, userId) as { collection_name?: string } | undefined;

  let saved = false;
  let resultCollection = '';

  if (existing && !setCollectionOnly) {
    db.prepare('DELETE FROM document_saves WHERE document_id = ? AND user_id = ?').run(
      docId,
      userId
    );
    saved = false;
    resultCollection = '';
  } else if (existing && setCollectionOnly) {
    db.prepare(
      'UPDATE document_saves SET collection_name = ? WHERE document_id = ? AND user_id = ?'
    ).run(cleanCollection, docId, userId);
    saved = true;
    resultCollection = cleanCollection;
  } else {
    db.prepare(
      'INSERT INTO document_saves (document_id, user_id, collection_name, created_at) VALUES (?, ?, ?, ?)'
    ).run(docId, userId, cleanCollection, new Date().toISOString());
    saved = true;
    resultCollection = cleanCollection;
  }

  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM document_saves WHERE document_id = ?')
    .get(docId) as { cnt: number };

  return {
    status: 'ok',
    saved,
    collection_name: resultCollection,
    save_count: countRow.cnt,
  };
}

export function listSavedDocuments(
  userId: string,
  collectionFilter?: string
): SavedCollectionItem[] {
  const conditions: string[] = [
    'ds.user_id = ?',
    "(d.library_visibility IN ('public_reuse', 'public_view_only') OR d.owner_user_id = ?)",
  ];
  const params: unknown[] = [userId, userId, userId];

  if (collectionFilter && collectionFilter !== 'all') {
    conditions.push('ds.collection_name = ?');
    params.push(collectionFilter);
  }

  const rows = db
    .prepare(
      `SELECT d.*,
        ds.collection_name AS saved_collection_name,
        ds.created_at AS saved_at,
        u.name AS author_name,
        u.school_name AS author_school,
        (SELECT COUNT(*) FROM document_likes dl WHERE dl.document_id = d.id) AS like_count,
        (SELECT COUNT(*) FROM document_comments dc WHERE dc.document_id = d.id) AS comment_count,
        (SELECT COUNT(*) FROM document_saves ds_all WHERE ds_all.document_id = d.id) AS save_count,
        EXISTS(SELECT 1 FROM document_likes dl2 WHERE dl2.document_id = d.id AND dl2.user_id = ?) AS liked_by_me,
        1 AS saved_by_me,
        ds.collection_name AS collection_name
      FROM document_saves ds
      JOIN documents d ON d.id = ds.document_id
      LEFT JOIN users u ON u.id = d.owner_user_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY ds.created_at DESC`
    )
    .all(...params) as Record<string, unknown>[];

  return rows.map((row) => ({
    collection_name: String(row.saved_collection_name || 'Favorit'),
    saved_at: String(row.saved_at),
    document: mapLibrarySummaryRow(row, userId),
  }));
}

export function toggleDocumentLike(
  docId: string,
  userId: string
):
  | { status: 'ok'; liked: boolean; like_count: number }
  | { status: 'not_found' }
  | { status: 'forbidden' } {
  const docRow = db
    .prepare('SELECT owner_user_id, library_visibility FROM documents WHERE id = ?')
    .get(docId) as { owner_user_id: string | null; library_visibility: string } | undefined;
  if (!docRow) return { status: 'not_found' };

  const isPublic =
    docRow.library_visibility === 'public_reuse' ||
    docRow.library_visibility === 'public_view_only';
  if (!isPublic && docRow.owner_user_id !== userId) {
    return { status: 'forbidden' };
  }

  const existingLike = db
    .prepare('SELECT 1 FROM document_likes WHERE document_id = ? AND user_id = ?')
    .get(docId, userId);

  let liked = false;
  if (existingLike) {
    db.prepare('DELETE FROM document_likes WHERE document_id = ? AND user_id = ?').run(
      docId,
      userId
    );
    liked = false;
  } else {
    db.prepare(
      'INSERT INTO document_likes (document_id, user_id, created_at) VALUES (?, ?, ?)'
    ).run(docId, userId, new Date().toISOString());
    liked = true;
  }

  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM document_likes WHERE document_id = ?')
    .get(docId) as { cnt: number };

  return { status: 'ok', liked, like_count: countRow.cnt };
}

export function listDocumentComments(
  docId: string,
  currentUserId: string | null
):
  | { status: 'ok'; comments: DocumentCommentItem[] }
  | { status: 'not_found' }
  | { status: 'forbidden' } {
  const docRow = db
    .prepare('SELECT owner_user_id, library_visibility FROM documents WHERE id = ?')
    .get(docId) as { owner_user_id: string | null; library_visibility: string } | undefined;
  if (!docRow) return { status: 'not_found' };

  const isPublic =
    docRow.library_visibility === 'public_reuse' ||
    docRow.library_visibility === 'public_view_only';
  if (!isPublic && docRow.owner_user_id !== currentUserId) {
    return { status: 'forbidden' };
  }

  const rows = db
    .prepare('SELECT * FROM document_comments WHERE document_id = ? ORDER BY created_at ASC')
    .all(docId) as Record<string, unknown>[];

  const comments: DocumentCommentItem[] = rows.map((r) => ({
    id: String(r.id),
    document_id: String(r.document_id),
    user_id: String(r.user_id),
    author_name: String(r.author_name),
    author_school: String(r.author_school ?? ''),
    content: String(r.content),
    is_owner: Boolean(
      currentUserId &&
        (String(r.user_id) === currentUserId || String(docRow.owner_user_id) === currentUserId)
    ),
    created_at: String(r.created_at),
  }));

  return { status: 'ok', comments };
}

export function addDocumentComment(
  docId: string,
  user: UserProfile,
  content: string
):
  | { status: 'ok'; comment: DocumentCommentItem; comment_count: number }
  | { status: 'not_found' }
  | { status: 'forbidden' } {
  const docRow = db
    .prepare('SELECT owner_user_id, library_visibility FROM documents WHERE id = ?')
    .get(docId) as { owner_user_id: string | null; library_visibility: string } | undefined;
  if (!docRow) return { status: 'not_found' };

  const isPublic =
    docRow.library_visibility === 'public_reuse' ||
    docRow.library_visibility === 'public_view_only';
  if (!isPublic && docRow.owner_user_id !== user.id) {
    return { status: 'forbidden' };
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO document_comments (id, document_id, user_id, author_name, author_school, content, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, docId, user.id, user.name, user.school_name, content.trim(), now);

  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM document_comments WHERE document_id = ?')
    .get(docId) as { cnt: number };

  return {
    status: 'ok',
    comment: {
      id,
      document_id: docId,
      user_id: user.id,
      author_name: user.name,
      author_school: user.school_name,
      content: content.trim(),
      is_owner: true,
      created_at: now,
    },
    comment_count: countRow.cnt,
  };
}

export function deleteDocumentComment(
  commentId: string,
  currentUserId: string
):
  | { status: 'deleted'; comment_count: number; document_id: string }
  | { status: 'not_found' }
  | { status: 'forbidden' } {
  const row = db
    .prepare(`
      SELECT dc.id, dc.user_id, dc.document_id, d.owner_user_id AS doc_owner_id
      FROM document_comments dc
      JOIN documents d ON d.id = dc.document_id
      WHERE dc.id = ?
    `)
    .get(commentId) as
    | { id: string; user_id: string; document_id: string; doc_owner_id: string | null }
    | undefined;
  if (!row) return { status: 'not_found' };

  if (row.user_id !== currentUserId && row.doc_owner_id !== currentUserId) {
    return { status: 'forbidden' };
  }

  db.prepare('DELETE FROM document_comments WHERE id = ?').run(commentId);
  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM document_comments WHERE document_id = ?')
    .get(row.document_id) as { cnt: number };

  return {
    status: 'deleted',
    comment_count: countRow.cnt,
    document_id: row.document_id,
  };
}

export function cloneLibraryDocument(
  docId: string,
  user: UserProfile
):
  | { status: 'ok'; document: SavedDocument; reuse_count: number }
  | { status: 'not_found' }
  | { status: 'forbidden'; message: string } {
  const row = db
    .prepare('SELECT * FROM documents WHERE id = ?')
    .get(docId) as Record<string, unknown> | undefined;
  if (!row) return { status: 'not_found' };

  const sourceDoc = mapDocumentRow(row);
  const isOwner = Boolean(row.owner_user_id && String(row.owner_user_id) === user.id);

  if (sourceDoc.library_visibility === 'private' && !isOwner) {
    return { status: 'forbidden', message: 'Dokumen ini bersifat privat.' };
  }
  if (sourceDoc.library_visibility === 'public_view_only' && !isOwner) {
    return {
      status: 'forbidden',
      message: 'Sesuai izin penulis, dokumen ini hanya dapat dibaca online dan tidak dapat disalin.',
    };
  }

  const keysVisible = isOwner || sourceDoc.library_key_mode === 'with_key';
  const sanitized = sanitizeLibraryContent(sourceDoc, keysVisible);
  const userSchool = getSchoolConfig(user.id);

  let clonedContent = sanitized.content;
  if (sanitized.type === 'worksheet') {
    const ws = sanitized.content as WorksheetContent;
    clonedContent = {
      ...ws,
      tampilkan_kop: userSchool.kop_style !== 'polos',
      margin_mm: { ...(userSchool.margin_default || ws.margin_mm) },
      questions: (ws.questions || []).map((q, idx) => ({
        ...q,
        id: crypto.randomUUID(),
        order: idx + 1,
      })),
    };
  } else if (sanitized.type === 'lkpd') {
    const lkpd = sanitized.content as LKPDContent;
    clonedContent = {
      ...lkpd,
      tampilkan_kop: userSchool.kop_style !== 'polos',
      margin_mm: { ...(userSchool.margin_default || lkpd.margin_mm) },
      aktivitas: (lkpd.aktivitas || []).map((a) => ({ ...a, id: crypto.randomUUID() })),
      pertanyaan_evaluasi: (lkpd.pertanyaan_evaluasi || []).map((ev, idx) => ({
        ...ev,
        id: crypto.randomUUID(),
        nomor: idx + 1,
      })),
    };
  } else if (sanitized.type === 'kisi_kisi') {
    const kisi = sanitized.content as KisiKisiContent;
    clonedContent = {
      ...kisi,
      tampilkan_kop: userSchool.kop_style !== 'polos',
      margin_mm: { ...(userSchool.margin_default || kisi.margin_mm) },
      rows: (kisi.rows || []).map((r, idx) => ({ ...r, id: crypto.randomUUID(), nomor: idx + 1 })),
    };
  }

  const newDoc = createDocument(
    {
      id: crypto.randomUUID(),
      type: sourceDoc.type,
      title: `${sourceDoc.title} (Salinan)`,
      metadata: sourceDoc.metadata,
      content: clonedContent,
    },
    user.id
  );

  if (!isOwner) {
    db.prepare('UPDATE documents SET reuse_count = reuse_count + 1 WHERE id = ?').run(docId);
  }
  const updatedCount = (
    db.prepare('SELECT reuse_count FROM documents WHERE id = ?').get(docId) as {
      reuse_count: number;
    }
  ).reuse_count;

  return { status: 'ok', document: newDoc, reuse_count: updatedCount };
}

export function getAuthorProfile(
  authorUserId: string,
  currentUserId: string | null
): AuthorProfileResponse | null {
  const userRow = db
    .prepare('SELECT id, name, school_name, created_at FROM users WHERE id = ?')
    .get(authorUserId) as
    | { id: string; name: string; school_name: string; created_at: string }
    | undefined;
  if (!userRow) return null;

  const docs = listLibraryDocuments({ author_user_id: authorUserId, sort: 'latest' }, currentUserId);
  const questions = listCommunityQuestions({ scope: 'public' }, currentUserId).filter(
    (q) => q.author_user_id === authorUserId
  );

  const totalViews = docs.reduce((sum, d) => sum + d.views_count, 0);
  const totalLikes =
    docs.reduce((sum, d) => sum + d.like_count, 0) +
    questions.reduce((sum, q) => sum + q.like_count, 0);
  const totalSaves = docs.reduce((sum, d) => sum + d.save_count, 0);
  const totalReuses =
    docs.reduce((sum, d) => sum + d.reuse_count, 0) +
    questions.reduce((sum, q) => sum + q.reuse_count, 0);

  return {
    author: {
      id: String(userRow.id),
      name: String(userRow.name),
      school_name: String(userRow.school_name ?? ''),
      created_at: String(userRow.created_at),
    },
    stats: {
      total_documents: docs.length,
      total_questions: questions.length,
      total_views: totalViews,
      total_likes: totalLikes,
      total_saves: totalSaves,
      total_reuses: totalReuses,
    },
    documents: docs,
    questions,
  };
}

export function saveContactMessage(input: {
  userId?: string | null;
  name: string;
  email: string;
  category: string;
  subject: string;
  message: string;
}): { id: string; created_at: string } {
  const id = crypto.randomUUID();
  const created_at = new Date().toISOString();
  db.prepare(
    `INSERT INTO contact_messages (id, user_id, name, email, category, subject, message, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.userId ?? null,
    input.name.trim(),
    input.email.trim().toLowerCase(),
    input.category.trim(),
    input.subject.trim(),
    input.message.trim(),
    created_at
  );
  return { id, created_at };
}

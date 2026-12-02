export type JenjangPendidikan = 'SD' | 'SMP' | 'SMA';
export type KelasLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type KelasSD = KelasLevel;
export type FaseKurikulum = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export type KurikulumType = 'Kurikulum Merdeka' | 'K13';
export type SemesterType = 'Ganjil' | 'Genap';

export interface DifficultyWeights {
  mudah: number;
  sedang: number;
  sulit: number;
}

export interface DifficultyPointMap {
  Mudah: number;
  Sedang: number;
  Sulit: number;
}

export const DEFAULT_DIFFICULTY_WEIGHTS: DifficultyWeights = {
  mudah: 30,
  sedang: 50,
  sulit: 20,
};

export const DEFAULT_DIFFICULTY_POINTS: DifficultyPointMap = {
  Mudah: 1,
  Sedang: 2,
  Sulit: 3,
};

export type MataPelajaranSD =
  | 'Bahasa Indonesia'
  | 'Matematika'
  | 'IPAS'
  | 'Pendidikan Pancasila'
  | 'Pendidikan Agama'
  | 'PJOK'
  | 'Seni Budaya'
  | 'Bahasa Inggris'
  | 'Muatan Lokal';

export type AssessmentType =
  | 'Latihan Harian'
  | 'Ulangan Harian'
  | 'Penilaian Tengah Semester (PTS)'
  | 'Penilaian Akhir Semester (PAS)'
  | 'Soal Literasi dan Numerasi'
  | 'Soal HOTS';

export type QuestionType =
  | 'pilihan_ganda'
  | 'pilihan_ganda_kompleks'
  | 'isian_singkat'
  | 'uraian'
  | 'benar_salah'
  | 'menjodohkan';

export type DifficultyLevel = 'Mudah' | 'Sedang' | 'Sulit' | 'Campuran';
export type CognitiveLevel = 'LOTS' | 'MOTS' | 'HOTS' | 'Campuran';

export interface MarginConfig {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface SchoolConfig {
  id?: number;
  nama_sekolah: string;
  npsn: string;
  alamat_sekolah: string;
  kepala_sekolah: string;
  nama_guru: string;
  tahun_pelajaran: string;
  logo_data_url: string;
  kop_style: 'resmi' | 'ringkas' | 'polos';
  margin_default: MarginConfig;
}

export interface MatchingPair {
  kiri: string;
  kanan: string;
}

export interface QuestionItem {
  id: string;
  order: number;
  jenis_soal: QuestionType;
  tingkat_kesulitan: 'Mudah' | 'Sedang' | 'Sulit';
  level_kognitif: 'LOTS' | 'MOTS' | 'HOTS';
  bobot_poin?: number;
  stimulus?: string;
  pertanyaan: string;
  opsi: string[];
  pasangan: MatchingPair[];
  kunci_jawaban: string;
  pembahasan: string;
  indikator_soal: string;
  ilustrasi_svg?: string;
  ilustrasi_image?: string;
  ilustrasi_caption?: string;
  /** AI yang memutuskan: apakah soal ini butuh gambar? (undefined = belum diputuskan, anggap butuh) */
  butuh_gambar?: boolean;
  /** Saran AI soal jenis gambar: 'svg' = diagram/grafik, 'gambar' = ilustrasi nyata, 'keduanya' = keduanya. */
  jenis_gambar?: 'svg' | 'gambar' | 'keduanya';
  ruang_jawaban_baris: number;
}

export interface DocumentMetadata {
  jenjang: JenjangPendidikan;
  kelas: KelasLevel;
  fase: FaseKurikulum;
  kurikulum: KurikulumType;
  semester: SemesterType;
  mapel: string;
  assessment_type?: AssessmentType | 'LKPD' | 'Kisi-Kisi';
  materi_pokok: string;
  tujuan_pembelajaran: string;
  capaian_pembelajaran: string;
  alokasi_waktu?: string;
  bobot_kesulitan?: DifficultyWeights;
}

export interface WorksheetContent {
  instruksi: string;
  tampilkan_identitas_siswa: boolean;
  tampilkan_kop: boolean;
  tampilkan_kunci_di_preview: boolean;
  tampilkan_pembahasan_di_preview: boolean;
  tampilkan_bobot_poin?: boolean;
  jarak_antar_soal_px: number;
  ukuran_font_pt: number;
  margin_mm: MarginConfig;
  questions: QuestionItem[];
}

export interface LKPDActivityBlock {
  id: string;
  tipe: 'teks' | 'tabel' | 'aktivitas' | 'gambar';
  judul: string;
  konten: string;
  tabel_headers?: string[];
  tabel_rows?: string[][];
  langkah?: string[];
  ilustrasi_svg?: string;
  ilustrasi_image?: string;
  ruang_jawaban_baris?: number;
}

export interface LKPDEvaluationQuestion {
  id: string;
  nomor: number;
  pertanyaan: string;
  ruang_baris: number;
  kunci_jawaban?: string;
}

export interface LKPDContent {
  judul_kegiatan: string;
  tampilkan_identitas_siswa: boolean;
  tampilkan_kop: boolean;
  tujuan_pembelajaran: string;
  alat_bahan: string[];
  petunjuk_kegiatan: string[];
  materi_singkat: string;
  aktivitas: LKPDActivityBlock[];
  pertanyaan_evaluasi: LKPDEvaluationQuestion[];
  refleksi_siswa: string[];
  margin_mm: MarginConfig;
  ukuran_font_pt: number;
}

export interface KisiKisiRow {
  id: string;
  nomor: number;
  capaian_pembelajaran: string;
  tujuan_pembelajaran: string;
  materi: string;
  indikator_soal: string;
  level_kognitif: 'LOTS' | 'MOTS' | 'HOTS';
  tingkat_kesulitan?: 'Mudah' | 'Sedang' | 'Sulit';
  bobot_poin?: number;
  bentuk_soal: string;
  nomor_soal: string;
}

export interface KisiKisiContent {
  source_document_id?: string;
  source_document_title?: string;
  tampilkan_kop: boolean;
  margin_mm: MarginConfig;
  rows: KisiKisiRow[];
}

export type DocumentType = 'worksheet' | 'lkpd' | 'kisi_kisi';

export type DocumentShareMode = 'off' | 'view_no_key' | 'view_full';

export const DOCUMENT_SHARE_MODE_LABELS: Record<DocumentShareMode, string> = {
  off: 'Privat (Tautan Nonaktif)',
  view_no_key: 'Publik · Tanpa Kunci (Siswa)',
  view_full: 'Publik · Lengkap (Guru)',
};

export type LibraryVisibility = 'private' | 'public_reuse' | 'public_view_only';
export type LibraryKeyMode = 'no_key' | 'with_key';

export const LIBRARY_VISIBILITY_LABELS: Record<LibraryVisibility, string> = {
  private: 'Privat (Tidak di Katalog)',
  public_view_only: 'Publik · Baca Saja',
  public_reuse: 'Publik · Bisa Salin & Pakai',
};

export const LIBRARY_KEY_MODE_LABELS: Record<LibraryKeyMode, string> = {
  no_key: 'Tanpa Kunci Jawaban (Mode Siswa)',
  with_key: 'Dengan Kunci & Pembahasan (Mode Guru)',
};

export interface SavedDocument {
  id: string;
  type: DocumentType;
  title: string;
  metadata: DocumentMetadata;
  content: WorksheetContent | LKPDContent | KisiKisiContent;
  share_token?: string | null;
  share_mode?: DocumentShareMode;
  library_visibility?: LibraryVisibility;
  library_key_mode?: LibraryKeyMode;
  allow_download?: boolean;
  description?: string;
  views_count?: number;
  downloads_count?: number;
  reuse_count?: number;
  published_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicSharedDocumentResponse {
  document: SavedDocument;
  school: SchoolConfig;
  author_name: string;
  author_school: string;
  share_mode: 'view_no_key' | 'view_full';
}

export interface PublicLibraryDocumentSummary {
  id: string;
  type: DocumentType;
  title: string;
  metadata: DocumentMetadata;
  description: string;
  library_visibility: LibraryVisibility;
  library_key_mode: LibraryKeyMode;
  allow_download: boolean;
  question_count: number;
  preview_excerpt: string;
  author_user_id: string;
  author_name: string;
  author_school: string;
  views_count: number;
  downloads_count: number;
  reuse_count: number;
  like_count: number;
  comment_count: number;
  save_count: number;
  liked_by_me: boolean;
  saved_by_me: boolean;
  collection_name: string;
  is_owner: boolean;
  published_at: string | null;
  updated_at: string;
}

export interface PublicLibraryDocumentDetail {
  document: SavedDocument;
  school: SchoolConfig;
  author_user_id: string;
  author_name: string;
  author_school: string;
  views_count: number;
  downloads_count: number;
  reuse_count: number;
  like_count: number;
  comment_count: number;
  save_count: number;
  liked_by_me: boolean;
  saved_by_me: boolean;
  collection_name: string;
  is_owner: boolean;
  can_copy: boolean;
  can_download: boolean;
  keys_visible: boolean;
}

export interface DocumentCommentItem {
  id: string;
  document_id: string;
  user_id: string;
  author_name: string;
  author_school: string;
  content: string;
  is_owner: boolean;
  created_at: string;
}

export interface SavedCollectionItem {
  collection_name: string;
  saved_at: string;
  document: PublicLibraryDocumentSummary;
}

export interface AuthorProfileResponse {
  author: {
    id: string;
    name: string;
    school_name: string;
    created_at: string;
  };
  stats: {
    total_documents: number;
    total_questions: number;
    total_views: number;
    total_likes: number;
    total_saves: number;
    total_reuses: number;
  };
  documents: PublicLibraryDocumentSummary[];
  questions: CommunityQuestionItem[];
}

export interface QuestionBankItem {
  id: string;
  document_id?: string | null;
  jenjang?: JenjangPendidikan;
  kelas: KelasLevel;
  fase: FaseKurikulum;
  kurikulum: KurikulumType;
  semester: SemesterType;
  mapel: string;
  materi: string;
  jenis_soal: QuestionType;
  tingkat_kesulitan: 'Mudah' | 'Sedang' | 'Sulit';
  level_kognitif: 'LOTS' | 'MOTS' | 'HOTS';
  bobot_poin?: number;
  stimulus?: string;
  pertanyaan: string;
  opsi: string[];
  pasangan: MatchingPair[];
  kunci_jawaban: string;
  pembahasan: string;
  indikator_soal: string;
  ilustrasi_svg?: string;
  ilustrasi_image?: string;
  ilustrasi_caption?: string;
  ruang_jawaban_baris: number;
  created_at: string;
  updated_at: string;
}

export interface ActivityLogItem {
  id: number;
  action: string;
  detail: string;
  doc_type: string;
  created_at: string;
}

export interface DashboardData {
  total_documents: number;
  total_questions: number;
  total_lkpd: number;
  total_kisi_kisi: number;
  recent_documents: SavedDocument[];
  recent_activities: ActivityLogItem[];
}

export interface ApiTokenInfo {
  has_token: boolean;
  token_preview: string;
  is_active: boolean;
  rolled_at: string;
  last_used_at: string;
  roll_count: number;
  ai_configured: boolean;
}

export interface ApiTokenRollResponse {
  token: string;
  info: ApiTokenInfo;
}

export type AiProviderType = 'gemini' | 'openai_compatible';

export type AiProviderPresetId =
  | 'openai'
  | 'openrouter'
  | 'groq'
  | 'deepseek'
  | 'together'
  | 'mistral'
  | 'custom';

export interface AiProviderSettings {
  active_provider: AiProviderType;
  preset_id: AiProviderPresetId;
  base_url: string;
  model: string;
  fallback_to_gemini: boolean;
  updated_at: string;
  /** Kunci API milik guru (hanya untuk dikirim saat menyimpan; tidak pernah diisi dari server). */
  gemini_api_key?: string;
  openai_api_key?: string;
}

export interface AiProviderSettingsResponse extends AiProviderSettings {
  gemini_configured: boolean;
  openai_key_configured: boolean;
  /** Asal kunci aktif: 'user' (kunci guru sendiri) | 'server' (env/Secrets) | 'none'. */
  gemini_key_source: 'user' | 'server' | 'none';
  openai_key_source: 'user' | 'server' | 'none';
  /** Hanya 4 karakter terakhir kunci milik guru; kunci server tidak pernah ditampilkan. */
  gemini_key_preview: string;
  openai_key_preview: string;
  env_base_url: string;
  env_model: string;
}

export interface AiProviderTestResult {
  ok: boolean;
  provider: AiProviderType;
  model: string;
  latency_ms: number;
  message: string;
}

export type ShareVisibility = 'private' | 'public_reuse' | 'public_view_only';

export const SHARE_VISIBILITY_LABELS: Record<ShareVisibility, string> = {
  private: 'Privat',
  public_reuse: 'Publik · Bisa Pakai',
  public_view_only: 'Publik · Lihat Saja',
};

export type TeachingLevel = JenjangPendidikan | 'Semua Jenjang';

export interface UserProfile {
  id: string;
  name: string;
  school_name: string;
  teaching_level?: TeachingLevel;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  user: UserProfile;
  token: string;
  recovery_code?: string;
}

export interface CommunityQuestionItem {
  id: string;
  author_user_id: string;
  author_name: string;
  author_school: string;
  source_question_id?: string | null;
  visibility: ShareVisibility;
  jenjang?: JenjangPendidikan;
  kelas: KelasLevel;
  fase: FaseKurikulum;
  kurikulum: KurikulumType;
  semester: SemesterType;
  mapel: string;
  materi: string;
  jenis_soal: QuestionType;
  tingkat_kesulitan: 'Mudah' | 'Sedang' | 'Sulit';
  level_kognitif: 'LOTS' | 'MOTS' | 'HOTS';
  bobot_poin?: number;
  stimulus?: string;
  pertanyaan: string;
  opsi: string[];
  pasangan: MatchingPair[];
  kunci_jawaban: string;
  pembahasan: string;
  indikator_soal: string;
  ilustrasi_svg?: string;
  ilustrasi_image?: string;
  ilustrasi_caption?: string;
  ruang_jawaban_baris: number;
  public_show_key: boolean;
  like_count: number;
  comment_count: number;
  reuse_count: number;
  liked_by_me: boolean;
  is_owner: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommunityCommentItem {
  id: string;
  community_question_id: string;
  user_id: string;
  author_name: string;
  author_school: string;
  content: string;
  is_owner: boolean;
  created_at: string;
}

export type AdoptCommunityTarget = 'bank' | 'new_document' | 'document';

export interface GenerateQuestionsPayload {
  jenjang: JenjangPendidikan;
  kelas: KelasLevel;
  fase: FaseKurikulum;
  kurikulum: KurikulumType;
  semester: SemesterType;
  mapel: string;
  assessment_type: AssessmentType;
  materi_pokok: string;
  tujuan_pembelajaran: string;
  capaian_pembelajaran: string;
  jenis_soal_dipilih: QuestionType[];
  jumlah_soal: number;
  tingkat_kesulitan: DifficultyLevel;
  bobot_kesulitan?: DifficultyWeights;
  bobot_poin_map?: DifficultyPointMap;
  level_kognitif: CognitiveLevel;
  sertakan_gambar: boolean;
  sertakan_kunci_jawaban: boolean;
  sertakan_pembahasan: boolean;
  acak_urutan: boolean;
  /** Ringkasan soal yang sudah dibuat di panggilan sebelumnya (hindari duplikat saat generate per soal). */
  soal_sebelumnya?: string[];
}

export interface GenerateLKPDPayload {
  judul_kegiatan: string;
  jenjang: JenjangPendidikan;
  kelas: KelasLevel;
  fase: FaseKurikulum;
  kurikulum: KurikulumType;
  semester: SemesterType;
  mapel: string;
  materi_pokok: string;
  tujuan_pembelajaran: string;
  capaian_pembelajaran: string;
  fokus_aktivitas: 'eksperimen_pengamatan' | 'literasi_diskusi' | 'latihan_terbimbing' | 'proyek_sederhana';
  sertakan_tabel: boolean;
  sertakan_gambar: boolean;
  jumlah_evaluasi: number;
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  pilihan_ganda: 'Pilihan Ganda',
  pilihan_ganda_kompleks: 'Pilihan Ganda Kompleks',
  isian_singkat: 'Isian Singkat',
  uraian: 'Uraian',
  benar_salah: 'Benar / Salah',
  menjodohkan: 'Menjodohkan',
};

export const JENJANG_LIST: JenjangPendidikan[] = ['SD', 'SMP', 'SMA'];

export const JENJANG_LABELS: Record<JenjangPendidikan, string> = {
  SD: 'SD (Kelas 1–6)',
  SMP: 'SMP (Kelas 7–9)',
  SMA: 'SMA (Kelas 10–12)',
};

export const KELAS_BY_JENJANG: Record<JenjangPendidikan, KelasLevel[]> = {
  SD: [1, 2, 3, 4, 5, 6],
  SMP: [7, 8, 9],
  SMA: [10, 11, 12],
};

export const ALL_KELAS_LIST: KelasLevel[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export const FASE_BY_JENJANG: Record<JenjangPendidikan, FaseKurikulum[]> = {
  SD: ['A', 'B', 'C'],
  SMP: ['D'],
  SMA: ['E', 'F'],
};

export const MAPEL_BY_JENJANG: Record<JenjangPendidikan, string[]> = {
  SD: [
    'Bahasa Indonesia',
    'Matematika',
    'IPAS',
    'Pendidikan Pancasila',
    'Pendidikan Agama',
    'PJOK',
    'Seni Budaya',
    'Bahasa Inggris',
    'Muatan Lokal',
  ],
  SMP: [
    'Bahasa Indonesia',
    'Matematika',
    'IPA',
    'IPS',
    'Bahasa Inggris',
    'Pendidikan Pancasila',
    'Informatika',
    'Pendidikan Agama',
    'PJOK',
    'Seni Budaya',
    'Prakarya',
  ],
  SMA: [
    'Bahasa Indonesia',
    'Matematika',
    'Matematika Lanjut',
    'Fisika',
    'Kimia',
    'Biologi',
    'Ekonomi',
    'Geografi',
    'Sosiologi',
    'Sejarah',
    'Bahasa Inggris',
    'Pendidikan Pancasila',
    'Informatika',
    'Pendidikan Agama',
    'PJOK',
    'Seni Budaya',
  ],
};

export const MATA_PELAJARAN_LIST: string[] = Array.from(
  new Set([
    ...MAPEL_BY_JENJANG.SD,
    ...MAPEL_BY_JENJANG.SMP,
    ...MAPEL_BY_JENJANG.SMA,
  ])
);

export function getMapelForJenjang(jenjang: JenjangPendidikan | 'all'): string[] {
  if (jenjang === 'all') return MATA_PELAJARAN_LIST;
  return MAPEL_BY_JENJANG[jenjang] || MAPEL_BY_JENJANG.SD;
}

export function getJenjangForKelas(kelas: number): JenjangPendidikan {
  if (kelas <= 6) return 'SD';
  if (kelas <= 9) return 'SMP';
  return 'SMA';
}

export function getDefaultKelasForJenjang(jenjang: JenjangPendidikan): KelasLevel {
  if (jenjang === 'SMP') return 7;
  if (jenjang === 'SMA') return 10;
  return 4;
}

export function getDefaultFaseForKelas(kelas: number): FaseKurikulum {
  if (kelas <= 2) return 'A';
  if (kelas <= 4) return 'B';
  if (kelas <= 6) return 'C';
  if (kelas <= 9) return 'D';
  if (kelas <= 10) return 'E';
  return 'F';
}

export function getDefaultBobotPoin(
  tingkat: 'Mudah' | 'Sedang' | 'Sulit' | string | undefined,
  pointMap: DifficultyPointMap = DEFAULT_DIFFICULTY_POINTS
): number {
  if (tingkat === 'Mudah') return Math.max(1, Math.round(pointMap.Mudah || 1));
  if (tingkat === 'Sulit') return Math.max(1, Math.round(pointMap.Sulit || 3));
  return Math.max(1, Math.round(pointMap.Sedang || 2));
}

export function normalizeDifficultyWeights(weights?: Partial<DifficultyWeights> | null): DifficultyWeights {
  const m = Math.max(0, Number(weights?.mudah ?? 30));
  const s = Math.max(0, Number(weights?.sedang ?? 50));
  const su = Math.max(0, Number(weights?.sulit ?? 20));
  const sum = m + s + su;
  if (sum <= 0) return { ...DEFAULT_DIFFICULTY_WEIGHTS };
  if (Math.round(sum) === 100) {
    const rm = Math.round(m);
    const rs = Math.round(s);
    return { mudah: rm, sedang: rs, sulit: Math.max(0, 100 - rm - rs) };
  }
  const rm = Math.round((m / sum) * 100);
  const rs = Math.round((s / sum) * 100);
  return { mudah: rm, sedang: rs, sulit: Math.max(0, 100 - rm - rs) };
}

export function computeDifficultyCounts(
  total: number,
  weights: DifficultyWeights
): { mudah: number; sedang: number; sulit: number } {
  const safeTotal = Math.max(0, Math.round(total));
  if (safeTotal === 0) return { mudah: 0, sedang: 0, sulit: 0 };
  const norm = normalizeDifficultyWeights(weights);
  const keys = ['mudah', 'sedang', 'sulit'] as const;
  const exact = keys.map((k) => ({
    key: k,
    val: (safeTotal * norm[k]) / 100,
    floor: Math.floor((safeTotal * norm[k]) / 100),
    rem: ((safeTotal * norm[k]) / 100) % 1,
  }));

  const result = {
    mudah: exact[0].floor,
    sedang: exact[1].floor,
    sulit: exact[2].floor,
  };

  let leftover = safeTotal - (result.mudah + result.sedang + result.sulit);
  const sorted = [...exact].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < sorted.length && leftover > 0; i++) {
    result[sorted[i].key] += 1;
    leftover -= 1;
  }
  return result;
}

export type InfoPageSlug =
  | 'tentang-kami'
  | 'syarat-ketentuan'
  | 'kebijakan-privasi'
  | 'kebijakan-cookie'
  | 'lisensi'
  | 'hak-cipta'
  | 'penyangkalan'
  | 'aturan-penggunaan'
  | 'pedoman-komunitas'
  | 'perlindungan-data'
  | 'hubungi-kami';

export type ContactCategory =
  | 'Pertanyaan Umum'
  | 'Bantuan Teknis'
  | 'Hak Cipta & Lisensi'
  | 'Laporan Konten Komunitas'
  | 'Privasi & Penghapusan Data'
  | 'Masukan Fitur';

export interface ContactMessagePayload {
  name: string;
  email: string;
  category: ContactCategory;
  subject: string;
  message: string;
}


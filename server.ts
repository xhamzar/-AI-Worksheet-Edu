import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import crypto from 'crypto';
import {
  addCommunityComment,
  addDocumentComment,
  adoptCommunityQuestion,
  cloneLibraryDocument,
  createDocument,
  deleteCommunityComment,
  deleteCommunityQuestion,
  deleteDocument,
  deleteDocumentComment,
  deleteQuestionFromBank,
  getAiProviderSettings,
  getApiTokenInfo,
  getAuthorProfile,
  getDashboardData,
  getDocumentById,
  getDocumentOwnerId,
  getLibraryDocumentDetail,
  getPublicSharedDocumentByToken,
  getSchoolConfig,
  getUserBySessionToken,
  listCommunityComments,
  listCommunityQuestions,
  listDocumentComments,
  listDocuments,
  listLibraryDocuments,
  listQuestions,
  listSavedDocuments,
  logActivity,
  loginUser,
  logoutSession,
  publishCommunityQuestion,
  recordLibraryDownload,
  regenerateRecoveryCode,
  registerUser,
  resetPasswordWithRecoveryCode,
  rollApiToken,
  saveContactMessage,
  saveQuestionsToBank,
  setApiTokenStatus,
  setUserApiKey,
  toggleCommunityLike,
  toggleDocumentLike,
  toggleDocumentSave,
  updateAiProviderSettings,
  updateCommunityVisibility,
  updateDocument,
  updateDocumentPublishSettings,
  updateDocumentShareSettings,
  updateQuestionInBank,
  updateSchoolConfig,
  verifyExternalApiToken,
} from './server/db.ts';
import {
  generateKisiKisiRows,
  generateLKPDContent,
  generateQuestionIllustration,
  generateWorksheetQuestions,
  regenerateSingleQuestion,
  testAiProviderConnection,
} from './server/gemini.ts';
import { validateProviderBaseUrlSync } from './server/openaiClient.ts';
import { generateQuestionImage } from './server/cloudflareImage.ts';
import type {
  AdoptCommunityTarget,
  AiProviderPresetId,
  AiProviderType,
  DocumentShareMode,
  FaseKurikulum,
  GenerateLKPDPayload,
  GenerateQuestionsPayload,
  JenjangPendidikan,
  KelasLevel,
  LibraryKeyMode,
  LibraryVisibility,
  QuestionBankItem,
  QuestionItem,
  SavedDocument,
  SchoolConfig,
  ShareVisibility,
  UserProfile,
} from './src/types.ts';
import { getDefaultFaseForKelas, getJenjangForKelas } from './src/types.ts';

type AuthedRequest = Request & {
  user?: UserProfile | null;
  sessionToken?: string | null;
  authViaCookie?: boolean;
  tokenOwnerId?: string | null;
};

const SESSION_COOKIE_NAME = 'ws_edu_session';
const SESSION_REMEMBER_SECONDS = 14 * 24 * 60 * 60;
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_FAILURES_PER_ACCOUNT = 10;
const AUTH_MAX_FAILURES_PER_IP = 30;
const authFailureBuckets = new Map<string, { count: number; resetAt: number }>();

function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return Boolean(req.secure || forwardedProto === 'https');
}

function setSessionCookie(
  res: Response,
  req: Request,
  token: string,
  rememberMe: boolean
): void {
  const attrs = [`${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly'];
  if (rememberMe) {
    attrs.push(`Max-Age=${SESSION_REMEMBER_SECONDS}`);
  }
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(res: Response, req: Request): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function isSameOriginMutation(req: Request): boolean {
  if (String(req.headers['x-requested-with'] || '') === 'XMLHttpRequest') {
    return true;
  }
  const originHeader = String(req.headers.origin || '').trim();
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
  if (!originHeader || !hostHeader) return false;
  try {
    const parsedOrigin = new URL(originHeader);
    return parsedOrigin.host === hostHeader;
  } catch {
    return false;
  }
}

function getClientIp(req: Request): string {
  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',')[0]
    .trim();
  return forwarded || req.ip || 'unknown';
}

function isAuthRateLimited(key: string, maxAttempts: number): boolean {
  const entry = authFailureBuckets.get(key);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    authFailureBuckets.delete(key);
    return false;
  }
  return entry.count >= maxAttempts;
}

function recordAuthFailure(key: string): void {
  const now = Date.now();
  if (authFailureBuckets.size > 2000) {
    for (const [k, v] of authFailureBuckets.entries()) {
      if (now > v.resetAt) authFailureBuckets.delete(k);
    }
  }
  const existing = authFailureBuckets.get(key);
  if (!existing || now > existing.resetAt) {
    authFailureBuckets.set(key, { count: 1, resetAt: now + AUTH_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

function clearAuthFailures(keys: string[]): void {
  for (const key of keys) {
    authFailureBuckets.delete(key);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '15mb' }));

  app.use('/api', (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/v1')) {
      const authHeader = req.headers.authorization || '';
      const match = authHeader.match(/^Bearer\s+(.+)$/i);
      const bearerToken = match ? match[1].trim() : '';

      if (bearerToken.startsWith('usr_')) {
        req.sessionToken = bearerToken;
        req.authViaCookie = false;
        req.user = getUserBySessionToken(bearerToken);
      } else {
        const cookies = parseCookies(req.headers.cookie);
        const cookieToken = cookies[SESSION_COOKIE_NAME] || '';
        if (cookieToken.startsWith('usr_')) {
          req.sessionToken = cookieToken;
          req.authViaCookie = true;
          req.user = getUserBySessionToken(cookieToken);
        } else {
          req.sessionToken = null;
          req.authViaCookie = false;
          req.user = null;
        }
      }

      if (
        req.user &&
        req.authViaCookie &&
        ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
        !isSameOriginMutation(req)
      ) {
        res.status(403).json({ error: 'Permintaan lintas situs ditolak demi keamanan sesi.' });
        return;
      }
    }
    next();
  });

  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    if (!req.user) {
      res.status(401).json({ error: 'Silakan masuk menggunakan akun guru terlebih dahulu.' });
      return;
    }
    next();
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const body = req.body as {
      name?: string;
      school_name?: string;
      teaching_level?: string;
      email?: string;
      password?: string;
      remember_me?: boolean;
    };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const schoolName = typeof body?.school_name === 'string' ? body.school_name.trim() : '';
    const teachingLevel =
      typeof body?.teaching_level === 'string' ? body.teaching_level.trim() : 'SD';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const rememberMe = body?.remember_me !== false;

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Nama lengkap minimal 2 karakter.' });
      return;
    }
    if (schoolName.length > 150) {
      res.status(400).json({ error: 'Nama sekolah maksimal 150 karakter.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Format alamat email tidak valid.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi harus terdiri dari 6 sampai 128 karakter.' });
      return;
    }

    try {
      const result = registerUser({
        name,
        school_name: schoolName,
        teaching_level: teachingLevel,
        email,
        password,
        remember_me: rememberMe,
      });
      setSessionCookie(res, req, result.token, rememberMe);
      res.status(201).json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mendaftarkan akun.';
      res.status(409).json({ error: message });
    }
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as { email?: string; password?: string; remember_me?: boolean };
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const rememberMe = Boolean(body?.remember_me);

    if (!email || !password) {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      return;
    }

    const clientIp = getClientIp(req);
    const accountKey = `login:${clientIp}:${email}`;
    const ipKey = `login:${clientIp}`;
    if (
      isAuthRateLimited(accountKey, AUTH_MAX_FAILURES_PER_ACCOUNT) ||
      isAuthRateLimited(ipKey, AUTH_MAX_FAILURES_PER_IP)
    ) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan masuk yang gagal. Silakan tunggu 15 menit lalu coba lagi.',
      });
      return;
    }

    try {
      const result = loginUser({ email, password, remember_me: rememberMe });
      clearAuthFailures([accountKey, ipKey]);
      setSessionCookie(res, req, result.token, rememberMe);
      res.json(result);
    } catch (err) {
      recordAuthFailure(accountKey);
      recordAuthFailure(ipKey);
      const message = err instanceof Error ? err.message : 'Email atau kata sandi tidak sesuai.';
      res.status(401).json({ error: message });
    }
  });

  app.post('/api/auth/reset-password', (req: Request, res: Response) => {
    const body = req.body as {
      email?: string;
      recovery_code?: string;
      new_password?: string;
    };
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const recoveryCode = typeof body?.recovery_code === 'string' ? body.recovery_code.trim() : '';
    const newPassword = typeof body?.new_password === 'string' ? body.new_password : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Masukkan alamat email yang valid.' });
      return;
    }
    if (recoveryCode.length < 6) {
      res.status(400).json({ error: 'Masukkan Kode Pemulihan Akun yang valid.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'Kata sandi baru harus terdiri dari 6 sampai 128 karakter.' });
      return;
    }

    const clientIp = getClientIp(req);
    const accountKey = `reset:${clientIp}:${email}`;
    const ipKey = `reset:${clientIp}`;
    if (
      isAuthRateLimited(accountKey, AUTH_MAX_FAILURES_PER_ACCOUNT) ||
      isAuthRateLimited(ipKey, AUTH_MAX_FAILURES_PER_IP)
    ) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan reset yang gagal. Silakan tunggu 15 menit lalu coba lagi.',
      });
      return;
    }

    try {
      resetPasswordWithRecoveryCode({
        email,
        recovery_code: recoveryCode,
        new_password: newPassword,
      });
      clearAuthFailures([accountKey, ipKey]);
      clearSessionCookie(res, req);
      res.json({
        ok: true,
        message: 'Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru Anda.',
      });
    } catch (err) {
      recordAuthFailure(accountKey);
      recordAuthFailure(ipKey);
      const message =
        err instanceof Error ? err.message : 'Email atau kode pemulihan akun tidak sesuai.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/auth/recovery-code/regenerate', requireAuth, (req: AuthedRequest, res: Response) => {
    try {
      const result = regenerateRecoveryCode(req.user!.id);
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal membuat kode pemulihan akun baru.';
      res.status(400).json({ error: message });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/logout', (req: AuthedRequest, res: Response) => {
    if (req.sessionToken) {
      logoutSession(req.sessionToken);
    }
    clearSessionCookie(res, req);
    res.json({ ok: true });
  });

  app.get('/api/dashboard', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json(getDashboardData(req.user!.id));
  });

  app.get('/api/school', (req: AuthedRequest, res: Response) => {
    res.json(getSchoolConfig(req.user?.id ?? null));
  });

  app.put('/api/school', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as SchoolConfig;
    if (!body || !body.nama_sekolah || typeof body.nama_sekolah !== 'string') {
      res.status(400).json({ error: 'Nama sekolah wajib diisi.' });
      return;
    }
    const updated = updateSchoolConfig(body, req.user!.id);
    res.json(updated);
  });

  app.get('/api/settings/api-token', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json(getApiTokenInfo(req.user!.id));
  });

  app.post('/api/settings/api-token/roll', requireAuth, (req: AuthedRequest, res: Response) => {
    const result = rollApiToken(req.user!.id);
    res.json(result);
  });

  app.patch('/api/settings/api-token/status', requireAuth, (req: AuthedRequest, res: Response) => {
    const { is_active } = req.body as { is_active?: boolean };
    if (typeof is_active !== 'boolean') {
      res.status(400).json({ error: 'Status aktif harus berupa boolean.' });
      return;
    }
    const updated = setApiTokenStatus(is_active, req.user!.id);
    if (!updated) {
      res.status(400).json({ error: 'Token API belum dibuat. Silakan buat token terlebih dahulu.' });
      return;
    }
    res.json(updated);
  });

  app.get('/api/settings/ai-provider', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json(getAiProviderSettings(req.user!.id));
  });

  app.put('/api/settings/ai-provider', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as {
      active_provider?: AiProviderType;
      preset_id?: AiProviderPresetId;
      base_url?: string;
      model?: string;
      fallback_to_gemini?: boolean;
      // Kunci API milik guru (opsional): hanya diproses bila field-nya dikirim.
      // String kosong = hapus kunci milik guru (kembali ke kunci server).
      gemini_api_key?: string;
      openai_api_key?: string;
    };

    // Validasi kunci bila dikirim: minimal 10 karakter, maksimal 512.
    for (const field of ['gemini_api_key', 'openai_api_key'] as const) {
      const value = body?.[field];
      if (typeof value === 'string' && value.trim() !== '') {
        if (value.trim().length < 10 || value.trim().length > 512) {
          res.status(400).json({ error: 'Kunci API tidak valid (panjang 10–512 karakter).' });
          return;
        }
      } else if (value !== undefined && value !== null && typeof value !== 'string') {
        res.status(400).json({ error: 'Kunci API harus berupa teks.' });
        return;
      }
    }

    if (typeof body?.gemini_api_key === 'string') {
      setUserApiKey(req.user!.id, 'gemini', body.gemini_api_key);
    }
    if (typeof body?.openai_api_key === 'string') {
      setUserApiKey(req.user!.id, 'openai', body.openai_api_key);
    }

    const activeProvider: AiProviderType =
      body?.active_provider === 'openai_compatible' ? 'openai_compatible' : 'gemini';
    const rawBaseUrl = typeof body?.base_url === 'string' ? body.base_url.trim() : '';
    const rawModel = typeof body?.model === 'string' ? body.model.trim() : '';

    let cleanBaseUrl = rawBaseUrl || 'https://api.openai.com/v1';
    try {
      cleanBaseUrl = validateProviderBaseUrlSync(cleanBaseUrl);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Base URL provider tidak valid.',
      });
      return;
    }

    if (activeProvider === 'openai_compatible' && !rawModel) {
      res.status(400).json({ error: 'Nama model wajib diisi saat memilih provider OpenAI.' });
      return;
    }

    const updated = updateAiProviderSettings(
      {
        active_provider: activeProvider,
        preset_id: body?.preset_id || 'openai',
        base_url: cleanBaseUrl,
        model: rawModel || 'gpt-4o-mini',
        fallback_to_gemini: body?.fallback_to_gemini !== false,
      },
      req.user!.id
    );
    res.json(updated);
  });

  app.post('/api/settings/ai-provider/test', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const body = req.body as {
        active_provider?: AiProviderType;
        base_url?: string;
        model?: string;
        // Kunci sekali pakai dari formulir (belum disimpan) — hanya untuk tes ini.
        gemini_api_key?: string;
        openai_api_key?: string;
      };
      const result = await testAiProviderConnection(
        {
          active_provider: body?.active_provider,
          base_url: body?.base_url,
          model: body?.model,
        },
        req.user!.id,
        {
          gemini_api_key:
            typeof body?.gemini_api_key === 'string' && body.gemini_api_key.trim()
              ? body.gemini_api_key.trim()
              : undefined,
          openai_api_key:
            typeof body?.openai_api_key === 'string' && body.openai_api_key.trim()
              ? body.openai_api_key.trim()
              : undefined,
        }
      );
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menghubungi layanan AI yang dipilih.';
      res.status(400).json({ error: message });
    }
  });

  function requireExternalApiToken(req: AuthedRequest, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const token = match ? match[1].trim() : '';
    const ownerId = verifyExternalApiToken(token);
    if (!ownerId) {
      res.status(401).json({
        error: 'Token akses API tidak valid, belum dibuat, atau sedang dinonaktifkan.',
      });
      return;
    }
    req.tokenOwnerId = ownerId;
    next();
  }

  app.get('/api/v1/school', requireExternalApiToken, (req: AuthedRequest, res: Response) => {
    const school = getSchoolConfig(req.tokenOwnerId!);
    res.json({
      nama_sekolah: school.nama_sekolah,
      npsn: school.npsn,
      alamat_sekolah: school.alamat_sekolah,
      kepala_sekolah: school.kepala_sekolah,
      tahun_pelajaran: school.tahun_pelajaran,
    });
  });

  app.get('/api/v1/documents', requireExternalApiToken, (req: AuthedRequest, res: Response) => {
    const type = typeof req.query.type === 'string' ? req.query.type : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    res.json({ documents: listDocuments(type, search, req.tokenOwnerId!) });
  });

  app.get('/api/v1/questions', requireExternalApiToken, (req: AuthedRequest, res: Response) => {
    const items = listQuestions(
      {
        jenjang: typeof req.query.jenjang === 'string' ? req.query.jenjang : undefined,
        kelas: typeof req.query.kelas === 'string' ? req.query.kelas : undefined,
        mapel: typeof req.query.mapel === 'string' ? req.query.mapel : undefined,
        semester: typeof req.query.semester === 'string' ? req.query.semester : undefined,
        jenis_soal: typeof req.query.jenis_soal === 'string' ? req.query.jenis_soal : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
      },
      req.tokenOwnerId!
    );
    res.json({ questions: items });
  });

  app.get('/api/share/:token', (req: Request, res: Response) => {
    const token = String(req.params.token || '').trim();
    if (!/^[a-f0-9]{16,64}$/i.test(token)) {
      res.status(404).json({ error: 'Tautan dokumen tidak valid atau tidak ditemukan.' });
      return;
    }
    const payload = getPublicSharedDocumentByToken(token);
    if (!payload) {
      res.status(404).json({
        error: 'Tautan dokumen tidak ditemukan atau sudah dinonaktifkan oleh guru pembuatnya.',
      });
      return;
    }
    res.json(payload);
  });

  app.get('/api/documents', requireAuth, (req: AuthedRequest, res: Response) => {
    const ownerUserId = req.user!.id;
    const type = typeof req.query.type === 'string' ? req.query.type : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    res.json(listDocuments(type, search, ownerUserId));
  });

  app.get('/api/documents/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const ownerUserId = req.user!.id;
    const id = String(req.params.id);
    const ownerInfo = getDocumentOwnerId(id);
    if (!ownerInfo.exists) {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    if (ownerInfo.owner_user_id !== ownerUserId) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke dokumen ini.' });
      return;
    }
    const doc = getDocumentById(id, ownerUserId);
    if (!doc) {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    res.json(doc);
  });

  app.post('/api/documents', requireAuth, (req: AuthedRequest, res: Response) => {
    const ownerUserId = req.user!.id;
    const body = req.body as Partial<SavedDocument>;
    if (!body.title || !body.type || !body.metadata || !body.content) {
      res.status(400).json({ error: 'Data dokumen tidak lengkap.' });
      return;
    }
    const id = body.id || crypto.randomUUID();
    const ownerInfo = getDocumentOwnerId(id);
    if (ownerInfo.exists) {
      if (ownerInfo.owner_user_id !== ownerUserId) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengubah dokumen milik akun lain.' });
        return;
      }
      const updated = updateDocument(
        id,
        {
          title: body.title,
          metadata: body.metadata,
          content: body.content,
        },
        ownerUserId
      );
      res.json(updated);
      return;
    }
    const created = createDocument(
      {
        id,
        type: body.type,
        title: body.title,
        metadata: body.metadata,
        content: body.content,
      },
      ownerUserId
    );
    res.status(201).json(created);
  });

  app.put('/api/documents/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const ownerUserId = req.user!.id;
    const id = String(req.params.id);
    const body = req.body as Partial<SavedDocument>;
    if (!body.title || !body.metadata || !body.content) {
      res.status(400).json({ error: 'Data pembaruan dokumen tidak lengkap.' });
      return;
    }
    const ownerInfo = getDocumentOwnerId(id);
    if (!ownerInfo.exists) {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    if (ownerInfo.owner_user_id !== ownerUserId) {
      res.status(403).json({ error: 'Anda tidak memiliki izin mengubah dokumen ini.' });
      return;
    }
    const updated = updateDocument(
      id,
      {
        title: body.title,
        metadata: body.metadata,
        content: body.content,
      },
      ownerUserId
    );
    if (!updated) {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    res.json(updated);
  });

  app.patch('/api/documents/:id/share', requireAuth, (req: AuthedRequest, res: Response) => {
    const { share_mode, regenerate_token } = req.body as {
      share_mode?: DocumentShareMode;
      regenerate_token?: boolean;
    };
    if (
      share_mode !== 'off' &&
      share_mode !== 'view_no_key' &&
      share_mode !== 'view_full'
    ) {
      res.status(400).json({ error: 'Mode berbagi tautan dokumen tidak valid.' });
      return;
    }

    const result = updateDocumentShareSettings(
      String(req.params.id),
      share_mode,
      req.user!.id,
      Boolean(regenerate_token)
    );
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Anda tidak memiliki izin mengatur berbagi dokumen ini.' });
      return;
    }
    res.json(result.document);
  });

  app.patch('/api/documents/:id/publish', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as {
      library_visibility?: LibraryVisibility;
      library_key_mode?: LibraryKeyMode;
      allow_download?: boolean;
      description?: string;
    };

    if (
      body?.library_visibility !== 'private' &&
      body?.library_visibility !== 'public_reuse' &&
      body?.library_visibility !== 'public_view_only'
    ) {
      res.status(400).json({ error: 'Pilihan visibilitas perpustakaan tidak valid.' });
      return;
    }

    const result = updateDocumentPublishSettings(String(req.params.id), req.user!.id, {
      library_visibility: body.library_visibility,
      library_key_mode: body.library_key_mode,
      allow_download: body.allow_download,
      description: body.description,
    });

    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Anda tidak memiliki izin mempublikasikan dokumen ini.' });
      return;
    }
    res.json(result.document);
  });

  app.delete('/api/documents/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const ownerUserId = req.user!.id;
    const id = String(req.params.id);
    const ownerInfo = getDocumentOwnerId(id);
    if (!ownerInfo.exists) {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    if (ownerInfo.owner_user_id !== ownerUserId) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menghapus dokumen ini.' });
      return;
    }
    const ok = deleteDocument(id, ownerUserId);
    if (!ok) {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.get('/api/questions', requireAuth, (req: AuthedRequest, res: Response) => {
    const ownerUserId = req.user!.id;
    const items = listQuestions(
      {
        jenjang: typeof req.query.jenjang === 'string' ? req.query.jenjang : undefined,
        kelas: typeof req.query.kelas === 'string' ? req.query.kelas : undefined,
        mapel: typeof req.query.mapel === 'string' ? req.query.mapel : undefined,
        materi: typeof req.query.materi === 'string' ? req.query.materi : undefined,
        semester: typeof req.query.semester === 'string' ? req.query.semester : undefined,
        jenis_soal: typeof req.query.jenis_soal === 'string' ? req.query.jenis_soal : undefined,
        tingkat_kesulitan:
          typeof req.query.tingkat_kesulitan === 'string' ? req.query.tingkat_kesulitan : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
      },
      ownerUserId
    );
    res.json(items);
  });

  app.post('/api/questions', requireAuth, (req: AuthedRequest, res: Response) => {
    const ownerUserId = req.user!.id;
    const body = req.body as { items?: Omit<QuestionBankItem, 'created_at' | 'updated_at'>[] };
    const items = Array.isArray(body?.items) ? body.items : [];
    if (items.length === 0) {
      res.status(400).json({ error: 'Daftar soal yang akan disimpan kosong.' });
      return;
    }
    const normalized = items.map((it) => ({
      ...it,
      id: it.id || crypto.randomUUID(),
    }));
    const saved = saveQuestionsToBank(normalized, ownerUserId);
    res.status(201).json(saved);
  });

  app.put('/api/questions/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const ownerUserId = req.user!.id;
    const updated = updateQuestionInBank(String(req.params.id), req.body, ownerUserId);
    if (!updated) {
      res.status(404).json({ error: 'Soal tidak ditemukan di Bank Soal akun Anda.' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/questions/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const ownerUserId = req.user!.id;
    const ok = deleteQuestionFromBank(String(req.params.id), ownerUserId);
    if (!ok) {
      res.status(404).json({ error: 'Soal tidak ditemukan di Bank Soal akun Anda.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.post('/api/activity', requireAuth, (req: AuthedRequest, res: Response) => {
    const ownerUserId = req.user!.id;
    const { action, detail, doc_type } = req.body as {
      action?: string;
      detail?: string;
      doc_type?: string;
    };
    if (action && detail) {
      logActivity(action, detail, doc_type || 'export', ownerUserId);
    }
    res.json({ ok: true });
  });

  // --- Katalog Publik & Forum Komunitas Soal ---

  app.get('/api/community/questions', (req: AuthedRequest, res: Response) => {
    const scope = typeof req.query.scope === 'string' ? req.query.scope : 'public';
    if (scope === 'mine' && !req.user) {
      res.status(401).json({ error: 'Silakan masuk akun guru untuk melihat daftar publikasi Anda.' });
      return;
    }
    const items = listCommunityQuestions(
      {
        scope,
        jenjang: typeof req.query.jenjang === 'string' ? req.query.jenjang : undefined,
        kelas: typeof req.query.kelas === 'string' ? req.query.kelas : undefined,
        mapel: typeof req.query.mapel === 'string' ? req.query.mapel : undefined,
        jenis_soal: typeof req.query.jenis_soal === 'string' ? req.query.jenis_soal : undefined,
        visibility: typeof req.query.visibility === 'string' ? req.query.visibility : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
      },
      req.user?.id ?? null
    );
    res.json(items);
  });

  app.post('/api/community/questions', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as {
      source_question_id?: string | null;
      visibility?: ShareVisibility;
      public_show_key?: boolean;
      jenjang?: JenjangPendidikan;
      kelas?: number;
      fase?: FaseKurikulum;
      kurikulum?: 'Kurikulum Merdeka' | 'K13';
      semester?: 'Ganjil' | 'Genap';
      mapel?: string;
      materi?: string;
      question?: QuestionItem;
    };

    if (!body?.question || !body.question.pertanyaan?.trim()) {
      res.status(400).json({ error: 'Teks pertanyaan soal tidak boleh kosong.' });
      return;
    }
    const kelasNum = Number(body.kelas);
    if (!body.mapel || !Number.isInteger(kelasNum) || kelasNum < 1 || kelasNum > 12 || !body.question.jenis_soal) {
      res.status(400).json({ error: 'Metadata mata pelajaran, kelas (1-12), dan bentuk soal wajib diisi.' });
      return;
    }

    const validVis: ShareVisibility =
      body.visibility === 'private' ||
      body.visibility === 'public_view_only' ||
      body.visibility === 'public_reuse'
        ? body.visibility
        : 'public_reuse';

    const resolvedJenjang = body.jenjang || getJenjangForKelas(kelasNum);

    const created = publishCommunityQuestion(req.user!, {
      source_question_id: body.source_question_id ?? null,
      visibility: validVis,
      public_show_key: body.public_show_key !== false,
      jenjang: resolvedJenjang,
      kelas: kelasNum as KelasLevel,
      fase: body.fase || getDefaultFaseForKelas(kelasNum),
      kurikulum: body.kurikulum || 'Kurikulum Merdeka',
      semester: body.semester || 'Ganjil',
      mapel: body.mapel,
      materi: (body.materi || 'Materi Umum').trim(),
      question: body.question,
    });
    res.status(201).json(created);
  });

  app.patch(
    '/api/community/questions/:id/visibility',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const { visibility, public_show_key } = req.body as {
        visibility?: ShareVisibility;
        public_show_key?: boolean;
      };
      if (
        visibility !== 'private' &&
        visibility !== 'public_reuse' &&
        visibility !== 'public_view_only'
      ) {
        res.status(400).json({ error: 'Pilihan izin berbagi tidak valid.' });
        return;
      }
      const result = updateCommunityVisibility(
        String(req.params.id),
        visibility,
        req.user!.id,
        typeof public_show_key === 'boolean' ? public_show_key : undefined
      );
      if (result.status === 'not_found') {
        res.status(404).json({ error: 'Soal komunitas tidak ditemukan.' });
        return;
      }
      if (result.status === 'forbidden') {
        res.status(403).json({ error: 'Hanya penulis yang dapat mengubah izin berbagi soal ini.' });
        return;
      }
      res.json(result.item);
    }
  );

  app.delete('/api/community/questions/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const result = deleteCommunityQuestion(String(req.params.id), req.user!.id);
    if (result === 'not_found') {
      res.status(404).json({ error: 'Soal komunitas tidak ditemukan.' });
      return;
    }
    if (result === 'forbidden') {
      res.status(403).json({ error: 'Hanya penulis yang dapat menghapus publikasi soal ini.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.post('/api/community/questions/:id/like', requireAuth, (req: AuthedRequest, res: Response) => {
    const result = toggleCommunityLike(String(req.params.id), req.user!.id);
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Soal komunitas tidak ditemukan.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke soal privat ini.' });
      return;
    }
    res.json({ liked: result.liked, like_count: result.like_count });
  });

  app.get(
    '/api/community/questions/:id/comments',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const result = listCommunityComments(String(req.params.id), req.user!.id);
      if (result.status === 'not_found') {
        res.status(404).json({ error: 'Soal komunitas tidak ditemukan.' });
        return;
      }
      if (result.status === 'forbidden') {
        res.status(403).json({ error: 'Anda tidak memiliki akses ke komentar soal privat ini.' });
        return;
      }
      res.json(result.comments);
    }
  );

  app.post(
    '/api/community/questions/:id/comments',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const { content } = req.body as { content?: string };
      const cleanContent = typeof content === 'string' ? content.trim() : '';
      if (!cleanContent) {
        res.status(400).json({ error: 'Komentar tidak boleh kosong.' });
        return;
      }
      if (cleanContent.length > 1000) {
        res.status(400).json({ error: 'Komentar maksimal 1000 karakter.' });
        return;
      }
      const result = addCommunityComment(String(req.params.id), req.user!, cleanContent);
      if (result.status === 'not_found') {
        res.status(404).json({ error: 'Soal komunitas tidak ditemukan.' });
        return;
      }
      if (result.status === 'forbidden') {
        res.status(403).json({ error: 'Anda tidak dapat mengomentari soal privat ini.' });
        return;
      }
      res.status(201).json({ comment: result.comment, comment_count: result.comment_count });
    }
  );

  app.delete(
    '/api/community/comments/:commentId',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const result = deleteCommunityComment(String(req.params.commentId), req.user!.id);
      if (result.status === 'not_found') {
        res.status(404).json({ error: 'Komentar tidak ditemukan.' });
        return;
      }
      if (result.status === 'forbidden') {
        res.status(403).json({ error: 'Anda tidak memiliki izin menghapus komentar ini.' });
        return;
      }
      res.json({ deleted: true, comment_count: result.comment_count, question_id: result.question_id });
    }
  );

  app.post(
    '/api/community/questions/:id/adopt',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const { target, documentId } = req.body as {
        target?: AdoptCommunityTarget;
        documentId?: string;
      };
      const cleanTarget: AdoptCommunityTarget =
        target === 'new_document' || target === 'document' ? target : 'bank';

      const result = adoptCommunityQuestion(
        String(req.params.id),
        req.user!,
        cleanTarget,
        documentId
      );
      if (result.status === 'not_found') {
        res.status(404).json({ error: 'Soal komunitas tidak ditemukan.' });
        return;
      }
      if (result.status === 'forbidden') {
        res.status(403).json({ error: result.message });
        return;
      }
      if (result.status === 'bad_request') {
        res.status(400).json({ error: result.message });
        return;
      }
      res.status(201).json({
        bankItem: result.bankItem,
        document: result.document,
        reuse_count: result.reuse_count,
      });
    }
  );

  // --- Perpustakaan Dokumen Soal Publik (Ala Scribd) & Profil Penulis ---

  app.get('/api/library/documents', (req: AuthedRequest, res: Response) => {
    const items = listLibraryDocuments(
      {
        type: typeof req.query.type === 'string' ? req.query.type : undefined,
        jenjang: typeof req.query.jenjang === 'string' ? req.query.jenjang : undefined,
        mapel: typeof req.query.mapel === 'string' ? req.query.mapel : undefined,
        kelas: typeof req.query.kelas === 'string' ? req.query.kelas : undefined,
        kurikulum: typeof req.query.kurikulum === 'string' ? req.query.kurikulum : undefined,
        sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        author_user_id:
          typeof req.query.author_user_id === 'string' ? req.query.author_user_id : undefined,
      },
      req.user?.id ?? null
    );
    res.json(items);
  });

  app.get('/api/library/documents/:id', (req: AuthedRequest, res: Response) => {
    const incrementView = req.query.noview !== '1';
    const result = getLibraryDocumentDetail(
      String(req.params.id),
      req.user?.id ?? null,
      incrementView
    );
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Dokumen perpustakaan tidak ditemukan.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Dokumen ini bersifat privat.' });
      return;
    }
    res.json(result.detail);
  });

  app.post('/api/library/documents/:id/download', (req: AuthedRequest, res: Response) => {
    const result = recordLibraryDownload(String(req.params.id), req.user?.id ?? null);
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: result.message });
      return;
    }
    res.json({ ok: true, downloads_count: result.downloads_count });
  });

  app.post('/api/library/documents/:id/save', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as { collection_name?: string; set_collection_only?: boolean };
    const result = toggleDocumentSave(
      String(req.params.id),
      req.user!.id,
      body?.collection_name,
      Boolean(body?.set_collection_only)
    );
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke dokumen privat ini.' });
      return;
    }
    res.json({
      saved: result.saved,
      collection_name: result.collection_name,
      save_count: result.save_count,
    });
  });

  app.get('/api/library/saved', requireAuth, (req: AuthedRequest, res: Response) => {
    const collection = typeof req.query.collection === 'string' ? req.query.collection : undefined;
    res.json(listSavedDocuments(req.user!.id, collection));
  });

  app.post('/api/library/documents/:id/like', requireAuth, (req: AuthedRequest, res: Response) => {
    const result = toggleDocumentLike(String(req.params.id), req.user!.id);
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke dokumen privat ini.' });
      return;
    }
    res.json({ liked: result.liked, like_count: result.like_count });
  });

  app.get('/api/library/documents/:id/comments', (req: AuthedRequest, res: Response) => {
    const result = listDocumentComments(String(req.params.id), req.user?.id ?? null);
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Komentar dokumen privat tidak dapat diakses.' });
      return;
    }
    res.json(result.comments);
  });

  app.post('/api/library/documents/:id/comments', requireAuth, (req: AuthedRequest, res: Response) => {
    const { content } = req.body as { content?: string };
    const cleanContent = typeof content === 'string' ? content.trim() : '';
    if (!cleanContent) {
      res.status(400).json({ error: 'Komentar tidak boleh kosong.' });
      return;
    }
    if (cleanContent.length > 1000) {
      res.status(400).json({ error: 'Komentar maksimal 1000 karakter.' });
      return;
    }
    const result = addDocumentComment(String(req.params.id), req.user!, cleanContent);
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Anda tidak dapat mengomentari dokumen privat ini.' });
      return;
    }
    res.status(201).json({ comment: result.comment, comment_count: result.comment_count });
  });

  app.delete('/api/library/comments/:commentId', requireAuth, (req: AuthedRequest, res: Response) => {
    const result = deleteDocumentComment(String(req.params.commentId), req.user!.id);
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Komentar tidak ditemukan.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Anda tidak memiliki izin menghapus komentar ini.' });
      return;
    }
    res.json({
      deleted: true,
      comment_count: result.comment_count,
      document_id: result.document_id,
    });
  });

  app.post('/api/library/documents/:id/clone', requireAuth, (req: AuthedRequest, res: Response) => {
    const result = cloneLibraryDocument(String(req.params.id), req.user!);
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: result.message });
      return;
    }
    res.status(201).json({
      document: result.document,
      reuse_count: result.reuse_count,
    });
  });

  app.get('/api/authors/:userId', (req: AuthedRequest, res: Response) => {
    const profile = getAuthorProfile(String(req.params.userId), req.user?.id ?? null);
    if (!profile) {
      res.status(404).json({ error: 'Profil penulis tidak ditemukan.' });
      return;
    }
    res.json(profile);
  });

  app.post('/api/ai/generate-questions', requireAuth, async (req: AuthedRequest, res: Response, next: NextFunction) => {
    try {
      const payload = req.body as GenerateQuestionsPayload;
      if (!payload || !payload.materi_pokok?.trim()) {
        res.status(400).json({ error: 'Materi pokok wajib diisi.' });
        return;
      }
      if (!payload.jenis_soal_dipilih || payload.jenis_soal_dipilih.length === 0) {
        res.status(400).json({ error: 'Pilih minimal satu jenis soal.' });
        return;
      }
      if (payload.jumlah_soal < 1 || payload.jumlah_soal > 50) {
        res.status(400).json({ error: 'Jumlah soal harus antara 1 sampai 50 butir.' });
        return;
      }

      const questions = await generateWorksheetQuestions(payload, req.user!.id);
      res.json({ questions });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/ai/regenerate-question', requireAuth, async (req: AuthedRequest, res: Response, next: NextFunction) => {
    try {
      const { metadata, existingQuestion, otherQuestionsSummary, instruction, includeSvg } =
        req.body;
      if (!metadata || !existingQuestion) {
        res.status(400).json({ error: 'Data soal yang akan dibuat ulang tidak lengkap.' });
        return;
      }
      const question = await regenerateSingleQuestion(
        {
          metadata,
          existingQuestion,
          otherQuestionsSummary: Array.isArray(otherQuestionsSummary) ? otherQuestionsSummary : [],
          instruction,
          includeSvg,
        },
        req.user!.id
      );
      res.json({ question });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/ai/generate-lkpd', requireAuth, async (req: AuthedRequest, res: Response, next: NextFunction) => {
    try {
      const payload = req.body as GenerateLKPDPayload;
      if (!payload || !payload.materi_pokok?.trim()) {
        res.status(400).json({ error: 'Materi pokok LKPD wajib diisi.' });
        return;
      }
      const lkpd = await generateLKPDContent(payload, req.user!.id);
      res.json({ lkpd });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/ai/generate-kisi-kisi', requireAuth, async (req: AuthedRequest, res: Response, next: NextFunction) => {
    try {
      const { metadata, questions } = req.body;
      if (!metadata || !Array.isArray(questions) || questions.length === 0) {
        res.status(400).json({ error: 'Dokumen harus memiliki minimal 1 soal untuk dibuat kisi-kisi.' });
        return;
      }
      const rows = await generateKisiKisiRows(metadata, questions, req.user!.id);
      res.json({ rows });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/ai/generate-illustration', requireAuth, async (req: AuthedRequest, res: Response, next: NextFunction) => {
    try {
      const { metadata, question, instruction } = req.body;
      if (!metadata || !question || !question.pertanyaan?.trim()) {
        res.status(400).json({ error: 'Isi pertanyaan soal terlebih dahulu sebelum membuat gambar AI.' });
        return;
      }
      const result = await generateQuestionIllustration(
        { metadata, question, instruction },
        req.user!.id
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Gambar AI nyata via Cloudflare Workers AI (FLUX.1 Schnell). Token + akun
  // dibaca dari env server (CF_API_TOKEN / CF_ACCOUNT_ID), tidak pernah dari
  // repo atau dari client. Hasil: data URL JPEG yang langsung bisa tampil di
  // preview & cetak A4 (field ilustrasi_image).
  app.post('/api/ai/generate-image', requireAuth, async (req: AuthedRequest, res: Response, next: NextFunction) => {
    try {
      const { metadata, question, instruction } = req.body;
      if (!metadata || !question || !question.pertanyaan?.trim()) {
        res.status(400).json({ error: 'Isi pertanyaan soal terlebih dahulu sebelum membuat gambar AI.' });
        return;
      }
      const result = await generateQuestionImage({ metadata, question, instruction });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/contact', (req: AuthedRequest, res: Response) => {
    const body = req.body as {
      name?: string;
      email?: string;
      category?: string;
      subject?: string;
      message?: string;
    };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const category = typeof body?.category === 'string' ? body.category.trim() : 'Pertanyaan Umum';
    const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
    const message = typeof body?.message === 'string' ? body.message.trim() : '';

    if (name.length < 2 || name.length > 120) {
      res.status(400).json({ error: 'Nama lengkap harus diisi (2–120 karakter).' });
      return;
    }
    if (!email || email.length > 180 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Masukkan alamat email yang valid.' });
      return;
    }
    if (subject.length < 3 || subject.length > 180) {
      res.status(400).json({ error: 'Subjek pesan minimal 3 karakter.' });
      return;
    }
    if (message.length < 10 || message.length > 4000) {
      res.status(400).json({ error: 'Isi pesan minimal 10 karakter (maksimal 4.000 karakter).' });
      return;
    }

    const saved = saveContactMessage({
      userId: req.user?.id ?? null,
      name,
      email,
      category: category.slice(0, 80) || 'Pertanyaan Umum',
      subject,
      message,
    });
    res.status(201).json({
      ok: true,
      id: saved.id,
      created_at: saved.created_at,
    });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message =
      err instanceof Error ? err.message : 'Terjadi kesalahan pada server saat memproses permintaan.';
    console.error('[Server Error]', err);
    res.status(500).json({ error: message });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Worksheet Edu running on http://localhost:${PORT}`);
  });
}

startServer();

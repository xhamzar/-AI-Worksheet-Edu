import type {
  AdoptCommunityTarget,
  AiProviderSettings,
  AiProviderSettingsResponse,
  AiProviderTestResult,
  AiProviderType,
  ApiTokenInfo,
  ApiTokenRollResponse,
  AuthResponse,
  AuthorProfileResponse,
  CommunityCommentItem,
  CommunityQuestionItem,
  ContactMessagePayload,
  DashboardData,
  DocumentCommentItem,
  DocumentMetadata,
  DocumentShareMode,
  FaseKurikulum,
  GenerateLKPDPayload,
  GenerateQuestionsPayload,
  JenjangPendidikan,
  KelasLevel,
  KisiKisiRow,
  KurikulumType,
  LKPDContent,
  LibraryKeyMode,
  LibraryVisibility,
  PublicLibraryDocumentDetail,
  PublicLibraryDocumentSummary,
  PublicSharedDocumentResponse,
  QuestionBankItem,
  QuestionItem,
  SavedCollectionItem,
  SavedDocument,
  SchoolConfig,
  SemesterType,
  ShareVisibility,
  TeachingLevel,
  UserProfile,
} from '../types';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token ? token.trim() : null;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const { headers: optionHeaders, ...restOptions } = options ?? {};
  const mergedHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...((optionHeaders as Record<string, string> | undefined) ?? {}),
  };

  if (authToken && !mergedHeaders.Authorization && !mergedHeaders.authorization) {
    mergedHeaders.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(url, {
    credentials: 'same-origin',
    ...restOptions,
    headers: mergedHeaders,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (data as { error?: string })?.error ||
      `Permintaan gagal dengan kode status ${res.status}.`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getDashboard: () => requestJson<DashboardData>('/api/dashboard'),

  getSchool: () => requestJson<SchoolConfig>('/api/school'),
  updateSchool: (config: SchoolConfig) =>
    requestJson<SchoolConfig>('/api/school', {
      method: 'PUT',
      body: JSON.stringify(config),
    }),

  listDocuments: (type = 'all', search = '') => {
    const params = new URLSearchParams();
    if (type && type !== 'all') params.set('type', type);
    if (search.trim()) params.set('search', search.trim());
    const qs = params.toString();
    return requestJson<SavedDocument[]>(`/api/documents${qs ? `?${qs}` : ''}`);
  },

  getDocument: (id: string) => requestJson<SavedDocument>(`/api/documents/${encodeURIComponent(id)}`),

  saveDocument: (doc: Omit<SavedDocument, 'created_at' | 'updated_at'>) =>
    requestJson<SavedDocument>('/api/documents', {
      method: 'POST',
      body: JSON.stringify(doc),
    }),

  deleteDocument: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/documents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  updateDocumentShare: (
    id: string,
    share_mode: DocumentShareMode,
    regenerate_token = false
  ) =>
    requestJson<SavedDocument>(`/api/documents/${encodeURIComponent(id)}/share`, {
      method: 'PATCH',
      body: JSON.stringify({ share_mode, regenerate_token }),
    }),

  publishDocumentToLibrary: (
    id: string,
    payload: {
      library_visibility: LibraryVisibility;
      library_key_mode?: LibraryKeyMode;
      allow_download?: boolean;
      description?: string;
    }
  ) =>
    requestJson<SavedDocument>(`/api/documents/${encodeURIComponent(id)}/publish`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getPublicSharedDocument: (shareToken: string) =>
    requestJson<PublicSharedDocumentResponse>(
      `/api/share/${encodeURIComponent(shareToken)}`
    ),

  listLibraryDocuments: (filters: Record<string, string>) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'all') params.set(k, v);
    });
    const qs = params.toString();
    return requestJson<PublicLibraryDocumentSummary[]>(
      `/api/library/documents${qs ? `?${qs}` : ''}`
    );
  },

  getLibraryDocumentDetail: (docId: string, noview = false) =>
    requestJson<PublicLibraryDocumentDetail>(
      `/api/library/documents/${encodeURIComponent(docId)}${noview ? '?noview=1' : ''}`
    ),

  recordLibraryDownload: (docId: string) =>
    requestJson<{ ok: boolean; downloads_count: number }>(
      `/api/library/documents/${encodeURIComponent(docId)}/download`,
      { method: 'POST' }
    ),

  toggleDocumentSave: (
    docId: string,
    collection_name?: string,
    set_collection_only = false
  ) =>
    requestJson<{ saved: boolean; collection_name: string; save_count: number }>(
      `/api/library/documents/${encodeURIComponent(docId)}/save`,
      {
        method: 'POST',
        body: JSON.stringify({ collection_name, set_collection_only }),
      }
    ),

  listSavedDocuments: (collection = 'all') => {
    const qs = collection && collection !== 'all' ? `?collection=${encodeURIComponent(collection)}` : '';
    return requestJson<SavedCollectionItem[]>(`/api/library/saved${qs}`);
  },

  toggleDocumentLike: (docId: string) =>
    requestJson<{ liked: boolean; like_count: number }>(
      `/api/library/documents/${encodeURIComponent(docId)}/like`,
      { method: 'POST' }
    ),

  listDocumentComments: (docId: string) =>
    requestJson<DocumentCommentItem[]>(
      `/api/library/documents/${encodeURIComponent(docId)}/comments`
    ),

  addDocumentComment: (docId: string, content: string) =>
    requestJson<{ comment: DocumentCommentItem; comment_count: number }>(
      `/api/library/documents/${encodeURIComponent(docId)}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({ content }),
      }
    ),

  deleteDocumentComment: (commentId: string) =>
    requestJson<{ deleted: boolean; comment_count: number; document_id: string }>(
      `/api/library/comments/${encodeURIComponent(commentId)}`,
      { method: 'DELETE' }
    ),

  cloneLibraryDocument: (docId: string) =>
    requestJson<{ document: SavedDocument; reuse_count: number }>(
      `/api/library/documents/${encodeURIComponent(docId)}/clone`,
      { method: 'POST' }
    ),

  getAuthorProfile: (userId: string) =>
    requestJson<AuthorProfileResponse>(`/api/authors/${encodeURIComponent(userId)}`),

  listQuestions: (filters: Record<string, string>) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'all') params.set(k, v);
    });
    const qs = params.toString();
    return requestJson<QuestionBankItem[]>(`/api/questions${qs ? `?${qs}` : ''}`);
  },

  saveQuestionsToBank: (items: Omit<QuestionBankItem, 'created_at' | 'updated_at'>[]) =>
    requestJson<QuestionBankItem[]>('/api/questions', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  updateQuestionInBank: (id: string, patch: Partial<QuestionBankItem>) =>
    requestJson<QuestionBankItem>(`/api/questions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  deleteQuestionFromBank: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/questions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  logActivity: (action: string, detail: string, doc_type = 'export') =>
    requestJson<{ ok: boolean }>('/api/activity', {
      method: 'POST',
      body: JSON.stringify({ action, detail, doc_type }),
    }).catch(() => ({ ok: false })),

  generateQuestions: (payload: GenerateQuestionsPayload) =>
    requestJson<{ questions: QuestionItem[] }>('/api/ai/generate-questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  regenerateQuestion: (body: {
    metadata: DocumentMetadata;
    existingQuestion: QuestionItem;
    otherQuestionsSummary: string[];
    instruction?: string;
    includeSvg?: boolean;
  }) =>
    requestJson<{ question: QuestionItem }>('/api/ai/regenerate-question', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  generateLKPD: (payload: GenerateLKPDPayload) =>
    requestJson<{ lkpd: LKPDContent }>('/api/ai/generate-lkpd', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateKisiKisi: (metadata: DocumentMetadata, questions: QuestionItem[]) =>
    requestJson<{ rows: KisiKisiRow[] }>('/api/ai/generate-kisi-kisi', {
      method: 'POST',
      body: JSON.stringify({ metadata, questions }),
    }),

  generateIllustration: (body: {
    metadata: DocumentMetadata;
    question: QuestionItem;
    instruction?: string;
  }) =>
    requestJson<{ ilustrasi_svg: string; ilustrasi_caption: string }>(
      '/api/ai/generate-illustration',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  // Gambar AI nyata (Cloudflare FLUX) — token dipegang server, bukan client.
  generateQuestionImage: (body: {
    metadata: DocumentMetadata;
    question: QuestionItem;
    instruction?: string;
  }) =>
    requestJson<{ ilustrasi_image: string; ilustrasi_caption: string }>(
      '/api/ai/generate-image',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  getApiTokenInfo: () => requestJson<ApiTokenInfo>('/api/settings/api-token'),

  rollApiToken: () =>
    requestJson<ApiTokenRollResponse>('/api/settings/api-token/roll', {
      method: 'POST',
    }),

  setApiTokenStatus: (is_active: boolean) =>
    requestJson<ApiTokenInfo>('/api/settings/api-token/status', {
      method: 'PATCH',
      body: JSON.stringify({ is_active }),
    }),

  testExternalApi: (token: string) =>
    requestJson<{ nama_sekolah: string; npsn: string; tahun_pelajaran: string }>(
      '/api/v1/school',
      {
        headers: {
          Authorization: `Bearer ${token.trim()}`,
        },
      }
    ),

  getAiProviderSettings: () =>
    requestJson<AiProviderSettingsResponse>('/api/settings/ai-provider'),

  updateAiProviderSettings: (
    payload: Pick<
      AiProviderSettings,
      | 'active_provider'
      | 'preset_id'
      | 'base_url'
      | 'model'
      | 'fallback_to_gemini'
      | 'gemini_api_key'
      | 'openai_api_key'
    >
  ) =>
    requestJson<AiProviderSettingsResponse>('/api/settings/ai-provider', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  testAiProviderSettings: (payload?: {
    active_provider?: AiProviderType;
    base_url?: string;
    model?: string;
    gemini_api_key?: string;
    openai_api_key?: string;
  }) =>
    requestJson<AiProviderTestResult>('/api/settings/ai-provider/test', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),

  register: (payload: {
    name: string;
    school_name?: string;
    teaching_level?: TeachingLevel;
    email: string;
    password: string;
    remember_me?: boolean;
  }) =>
    requestJson<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string; remember_me?: boolean }) =>
    requestJson<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetPassword: (payload: {
    email: string;
    recovery_code: string;
    new_password: string;
  }) =>
    requestJson<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  regenerateRecoveryCode: () =>
    requestJson<{ recovery_code: string }>('/api/auth/recovery-code/regenerate', {
      method: 'POST',
    }),

  getMe: () => requestJson<{ user: UserProfile }>('/api/auth/me'),

  logout: () =>
    requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  listCommunityQuestions: (filters: Record<string, string>) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'all') params.set(k, v);
    });
    const qs = params.toString();
    return requestJson<CommunityQuestionItem[]>(`/api/community/questions${qs ? `?${qs}` : ''}`);
  },

  publishCommunityQuestion: (payload: {
    source_question_id?: string | null;
    visibility: ShareVisibility;
    public_show_key?: boolean;
    jenjang?: JenjangPendidikan;
    kelas: KelasLevel;
    fase: FaseKurikulum;
    kurikulum: KurikulumType;
    semester: SemesterType;
    mapel: string;
    materi: string;
    question: QuestionItem;
  }) =>
    requestJson<CommunityQuestionItem>('/api/community/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCommunityVisibility: (
    id: string,
    visibility: ShareVisibility,
    public_show_key?: boolean
  ) =>
    requestJson<CommunityQuestionItem>(
      `/api/community/questions/${encodeURIComponent(id)}/visibility`,
      {
        method: 'PATCH',
        body: JSON.stringify({ visibility, public_show_key }),
      }
    ),

  deleteCommunityQuestion: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/community/questions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  toggleCommunityLike: (id: string) =>
    requestJson<{ liked: boolean; like_count: number }>(
      `/api/community/questions/${encodeURIComponent(id)}/like`,
      {
        method: 'POST',
      }
    ),

  listCommunityComments: (questionId: string) =>
    requestJson<CommunityCommentItem[]>(
      `/api/community/questions/${encodeURIComponent(questionId)}/comments`
    ),

  addCommunityComment: (questionId: string, content: string) =>
    requestJson<{ comment: CommunityCommentItem; comment_count: number }>(
      `/api/community/questions/${encodeURIComponent(questionId)}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({ content }),
      }
    ),

  deleteCommunityComment: (commentId: string) =>
    requestJson<{ deleted: boolean; comment_count: number; question_id: string }>(
      `/api/community/comments/${encodeURIComponent(commentId)}`,
      {
        method: 'DELETE',
      }
    ),

  adoptCommunityQuestion: (
    questionId: string,
    target: AdoptCommunityTarget,
    documentId?: string
  ) =>
    requestJson<{
      bankItem?: QuestionBankItem;
      document?: SavedDocument;
      reuse_count: number;
    }>(`/api/community/questions/${encodeURIComponent(questionId)}/adopt`, {
      method: 'POST',
      body: JSON.stringify({ target, documentId }),
    }),

  submitContactMessage: (payload: ContactMessagePayload) =>
    requestJson<{ ok: boolean; id: string; created_at: string }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

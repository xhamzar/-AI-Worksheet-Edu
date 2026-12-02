import React, { useEffect, useState } from 'react';
import { Loader2, LogIn, Menu, Sparkles } from 'lucide-react';
import type {
  DashboardData,
  InfoPageSlug,
  SavedDocument,
  SchoolConfig,
  UserProfile,
} from './types';
import { INFO_PAGE_MAP, isValidInfoPageSlug } from './data/infoPages';
import { api, setAuthToken } from './utils/api';
import { AiNoticeButton } from './components/AiNoticeButton';
import { type AuthMode, AuthView } from './components/AuthView';
import { AuthorProfileView } from './components/AuthorProfileView';
import { BankSoalView } from './components/BankSoalView';
import { DashboardView } from './components/DashboardView';
import { DocumentEditorView } from './components/DocumentEditorView';
import { DocumentReaderView } from './components/DocumentReaderView';
import { DokumenSayaView } from './components/DokumenSayaView';
import { GeneratorKisiKisiView } from './components/GeneratorKisiKisiView';
import { GeneratorLKPDView } from './components/GeneratorLKPDView';
import { GeneratorSoalView } from './components/GeneratorSoalView';
import { InfoPolicyView } from './components/InfoPolicyView';
import { LibraryHomeView } from './components/LibraryHomeView';
import { PengaturanSekolahView } from './components/PengaturanSekolahView';
import { PublicDocumentView } from './components/PublicDocumentView';
import { SavedCollectionsView } from './components/SavedCollectionsView';
import { type NavMenuId, Sidebar } from './components/Sidebar';
import { SiteFooter } from './components/SiteFooter';
import { ToastContainer, type ToastMessage } from './components/Toast';

const DEFAULT_SCHOOL: SchoolConfig = {
  nama_sekolah: 'SEKOLAH NUSANTARA',
  npsn: '20100001',
  alamat_sekolah: 'Jl. Pendidikan No. 12, Kec. Sukamaju',
  kepala_sekolah: 'Drs. Hendra Wijaya, M.Pd.',
  nama_guru: 'Siti Aminah, S.Pd.',
  tahun_pelajaran: '2026/2027',
  logo_data_url: '',
  kop_style: 'resmi',
  margin_default: { top: 15, right: 15, bottom: 15, left: 15 },
};

type LibraryTab = 'documents' | 'questions' | 'saved';
type CreateTab = 'soal' | 'lkpd' | 'kisi_kisi' | 'editor';
type ArchiveTab = 'dokumen' | 'bank_soal';
type SubOverlayView = 'main' | 'reader_dokumen' | 'profil_penulis' | 'info_page' | 'auth';

function readShareTokenFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('share');
  return raw && /^[a-f0-9]{16,64}$/i.test(raw.trim()) ? raw.trim() : null;
}

function readLibraryDocIdFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('doc');
  return raw && raw.trim() ? raw.trim() : null;
}

function readAuthorIdFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('author');
  return raw && raw.trim() ? raw.trim() : null;
}

function readInfoPageFromUrl(): InfoPageSlug | null {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('page');
  return isValidInfoPageSlug(raw) ? raw : null;
}

function readAuthModeFromUrl(): AuthMode | null {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('auth');
  if (raw === 'login' || raw === 'register' || raw === 'reset') {
    return raw;
  }
  return null;
}

export default function App() {
  const [activeShareToken, setActiveShareToken] = useState<string | null>(() =>
    readShareTokenFromUrl()
  );
  const [selectedLibraryDocId, setSelectedLibraryDocId] = useState<string | null>(() =>
    readLibraryDocIdFromUrl()
  );
  const [selectedAuthorId, setSelectedAuthorId] = useState<string | null>(() =>
    readAuthorIdFromUrl()
  );
  const [activeInfoPage, setActiveInfoPage] = useState<InfoPageSlug | null>(() =>
    readInfoPageFromUrl()
  );

  const [activeMenu, setActiveMenu] = useState<NavMenuId>('perpustakaan');
  const [subOverlay, setSubOverlay] = useState<SubOverlayView>(() => {
    if (readLibraryDocIdFromUrl()) return 'reader_dokumen';
    if (readAuthorIdFromUrl()) return 'profil_penulis';
    if (readInfoPageFromUrl()) return 'info_page';
    if (readAuthModeFromUrl()) return 'auth';
    return 'main';
  });

  const [libraryTab, setLibraryTab] = useState<LibraryTab>('documents');
  const [createTab, setCreateTab] = useState<CreateTab>('soal');
  const [archiveTab, setArchiveTab] = useState<ArchiveTab>('dokumen');

  const [pendingMenuAfterAuth, setPendingMenuAfterAuth] = useState<NavMenuId | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [authMode, setAuthMode] = useState<AuthMode>(() => readAuthModeFromUrl() ?? 'login');

  const [school, setSchool] = useState<SchoolConfig>(DEFAULT_SCHOOL);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);

  const [activeWorksheetDoc, setActiveWorksheetDoc] = useState<SavedDocument | null>(null);
  const [activeLKPDoc, setActiveLKPDoc] = useState<SavedDocument | null>(null);
  const [activeKisiDoc, setActiveKisiDoc] = useState<SavedDocument | null>(null);
  const [kisiSourceDoc, setKisiSourceDoc] = useState<SavedDocument | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = (type: ToastMessage['type'], text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  };

  const refreshDashboard = async () => {
    setLoadingDashboard(true);
    try {
      const data = await api.getDashboard();
      setDashboard(data);
    } catch {
      // handled silently on init
    } finally {
      setLoadingDashboard(false);
    }
  };

  const refreshSchoolConfig = () => {
    api
      .getSchool()
      .then((cfg) => setSchool(cfg))
      .catch(() => setSchool(DEFAULT_SCHOOL));
  };

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        const res = await api.getMe();
        if (!active) return;
        setCurrentUser(res.user);
        if (readAuthModeFromUrl()) {
          window.history.replaceState({}, '', '/');
          setSubOverlay('main');
          setActiveMenu('dashboard');
        } else if (!readShareTokenFromUrl() && !readLibraryDocIdFromUrl() && !readAuthorIdFromUrl() && !readInfoPageFromUrl()) {
          setActiveMenu('dashboard');
        }
        refreshDashboard();
      } catch {
        // guest mode
      } finally {
        refreshSchoolConfig();
        if (active) setCheckingSession(false);
      }
    };
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const share = readShareTokenFromUrl();
      setActiveShareToken(share);
      if (share) return;

      const docId = readLibraryDocIdFromUrl();
      const authorId = readAuthorIdFromUrl();
      const pageSlug = readInfoPageFromUrl();
      const nextAuthMode = readAuthModeFromUrl();
      if (docId) {
        setActiveInfoPage(null);
        setSelectedLibraryDocId(docId);
        setSubOverlay('reader_dokumen');
      } else if (authorId) {
        setActiveInfoPage(null);
        setSelectedAuthorId(authorId);
        setSubOverlay('profil_penulis');
      } else if (pageSlug) {
        setSelectedLibraryDocId(null);
        setSelectedAuthorId(null);
        setActiveInfoPage(pageSlug);
        setSubOverlay('info_page');
      } else if (nextAuthMode) {
        setSelectedLibraryDocId(null);
        setSelectedAuthorId(null);
        setActiveInfoPage(null);
        setAuthMode(nextAuthMode);
        setSubOverlay('auth');
      } else if (subOverlay !== 'main') {
        setSelectedLibraryDocId(null);
        setSelectedAuthorId(null);
        setActiveInfoPage(null);
        setSubOverlay('main');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [subOverlay]);

  const clearUrlQueryIfNeeded = () => {
    if (window.location.search) {
      window.history.pushState({}, '', '/');
    }
  };

  const openSharePreview = (token: string) => {
    setActiveInfoPage(null);
    window.history.pushState({}, '', `/?share=${encodeURIComponent(token)}`);
    setActiveShareToken(token);
  };

  const exitSharePreview = () => {
    window.history.pushState({}, '', '/');
    setActiveShareToken(null);
  };

  const openLibraryDoc = (docId: string) => {
    setActiveInfoPage(null);
    setSelectedLibraryDocId(docId);
    setSubOverlay('reader_dokumen');
    window.history.pushState({}, '', `/?doc=${encodeURIComponent(docId)}`);
  };

  const openAuthorProfile = (authorId: string) => {
    setActiveInfoPage(null);
    setSelectedAuthorId(authorId);
    setSubOverlay('profil_penulis');
    window.history.pushState({}, '', `/?author=${encodeURIComponent(authorId)}`);
  };

  const openInfoPage = (slug: InfoPageSlug) => {
    setActiveShareToken(null);
    setSelectedLibraryDocId(null);
    setSelectedAuthorId(null);
    setActiveInfoPage(slug);
    setSubOverlay('info_page');
    window.history.pushState({}, '', `/?page=${encodeURIComponent(slug)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeInfoPage = () => {
    setActiveInfoPage(null);
    setSubOverlay('main');
    clearUrlQueryIfNeeded();
  };

  const backToLibrary = (tab: LibraryTab = libraryTab === 'saved' ? 'saved' : 'documents') => {
    setSelectedLibraryDocId(null);
    setSelectedAuthorId(null);
    setActiveInfoPage(null);
    setPendingMenuAfterAuth(null);
    setSubOverlay('main');
    setActiveMenu('perpustakaan');
    setLibraryTab(currentUser ? tab : tab === 'saved' ? 'documents' : tab);
    clearUrlQueryIfNeeded();
  };

  const openAuthView = (mode: AuthMode = 'login') => {
    setAuthMode(mode);
    setSubOverlay('auth');
    if (!activeShareToken) {
      window.history.pushState({}, '', `/?auth=${encodeURIComponent(mode)}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthModeChange = (mode: AuthMode) => {
    setAuthMode(mode);
    if (!activeShareToken) {
      window.history.replaceState({}, '', `/?auth=${encodeURIComponent(mode)}`);
    }
  };

  const closeAuthView = () => {
    if (activeShareToken) {
      setSubOverlay('main');
      return;
    }
    if (selectedLibraryDocId) {
      setSubOverlay('reader_dokumen');
      window.history.pushState({}, '', `/?doc=${encodeURIComponent(selectedLibraryDocId)}`);
      return;
    }
    if (selectedAuthorId) {
      setSubOverlay('profil_penulis');
      window.history.pushState({}, '', `/?author=${encodeURIComponent(selectedAuthorId)}`);
      return;
    }
    backToLibrary('documents');
  };

  const handleSelectMenu = (menu: NavMenuId) => {
    if (!currentUser) {
      setPendingMenuAfterAuth(menu);
      openAuthView('login');
      return;
    }
    clearUrlQueryIfNeeded();
    setSelectedLibraryDocId(null);
    setSelectedAuthorId(null);
    setActiveInfoPage(null);
    setSubOverlay('main');
    setActiveMenu(menu);
    if (menu === 'dashboard') {
      refreshDashboard();
    }
  };

  const handleAuthenticated = (user: UserProfile, token: string) => {
    setAuthToken(token);
    setCurrentUser(user);
    setActiveWorksheetDoc(null);
    setActiveLKPDoc(null);
    setActiveKisiDoc(null);
    setKisiSourceDoc(null);

    if (activeShareToken) {
      setSubOverlay('main');
    } else if (pendingMenuAfterAuth) {
      const target = pendingMenuAfterAuth;
      setPendingMenuAfterAuth(null);
      setActiveInfoPage(null);
      setSubOverlay('main');
      clearUrlQueryIfNeeded();
      setActiveMenu(target);
    } else if (selectedLibraryDocId) {
      setSubOverlay('reader_dokumen');
      window.history.replaceState({}, '', `/?doc=${encodeURIComponent(selectedLibraryDocId)}`);
      setActiveMenu('perpustakaan');
    } else if (selectedAuthorId) {
      setSubOverlay('profil_penulis');
      window.history.replaceState({}, '', `/?author=${encodeURIComponent(selectedAuthorId)}`);
      setActiveMenu('perpustakaan');
    } else {
      setActiveInfoPage(null);
      setSubOverlay('main');
      clearUrlQueryIfNeeded();
      setActiveMenu('dashboard');
    }

    refreshSchoolConfig();
    refreshDashboard();
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setAuthToken(null);
    setCurrentUser(null);
    setPendingMenuAfterAuth(null);
    setActiveWorksheetDoc(null);
    setActiveLKPDoc(null);
    setActiveKisiDoc(null);
    setKisiSourceDoc(null);
    setDashboard(null);
    setSelectedLibraryDocId(null);
    setSelectedAuthorId(null);
    setActiveInfoPage(null);
    setSubOverlay('main');
    setActiveMenu('perpustakaan');
    setLibraryTab('documents');
    clearUrlQueryIfNeeded();
    refreshSchoolConfig();
    notify('info', 'Anda telah keluar dari akun guru.');
  };

  const handleOpenDocument = (doc: SavedDocument) => {
    clearUrlQueryIfNeeded();
    setActiveInfoPage(null);
    setSubOverlay('main');
    setActiveMenu('buat_materi');
    if (doc.type === 'worksheet') {
      setActiveWorksheetDoc(doc);
      setCreateTab('editor');
    } else if (doc.type === 'lkpd') {
      setActiveLKPDoc(doc);
      setCreateTab('lkpd');
    } else if (doc.type === 'kisi_kisi') {
      setActiveKisiDoc(doc);
      setCreateTab('kisi_kisi');
    }
  };

  const openQuickCreate = (tab: CreateTab) => {
    if (!currentUser) {
      setPendingMenuAfterAuth('buat_materi');
      setCreateTab(tab);
      openAuthView('login');
      return;
    }
    clearUrlQueryIfNeeded();
    setActiveInfoPage(null);
    setSubOverlay('main');
    setActiveMenu('buat_materi');
    setCreateTab(tab);
  };

  const accountScopeKey = currentUser?.id ?? 'guest';

  const pageTitle =
    subOverlay === 'auth'
      ? authMode === 'register'
        ? 'Daftar Akun Guru'
        : authMode === 'reset'
          ? 'Reset Kata Sandi'
          : 'Masuk Akun Guru'
      : subOverlay === 'info_page' && activeInfoPage
        ? INFO_PAGE_MAP[activeInfoPage].title
        : subOverlay === 'reader_dokumen'
          ? 'Baca Dokumen'
          : subOverlay === 'profil_penulis'
            ? 'Profil Penulis'
            : activeMenu === 'dashboard'
              ? 'Dashboard'
              : activeMenu === 'perpustakaan'
                ? 'Perpustakaan Soal'
                : activeMenu === 'buat_materi'
                  ? 'Buat Materi AI'
                  : activeMenu === 'arsip'
                    ? 'Arsip Saya'
                    : 'Pengaturan';

  if (checkingSession) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-600 gap-2.5">
        <Loader2 className="w-5 h-5 animate-spin text-[#0284C7]" />
        <p className="text-xs font-medium">Memuat ruang kerja...</p>
      </div>
    );
  }

  if (activeShareToken) {
    return (
      <>
        {subOverlay === 'auth' && !currentUser ? (
          <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
            <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 no-print shrink-0">
              <div className="max-w-[1280px] h-full mx-auto flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={closeAuthView}
                  className="font-display text-base font-bold tracking-tight text-[#0F294A] whitespace-nowrap shrink-0 text-left"
                >
                  AI Worksheet Edu
                </button>
              </div>
            </header>
            <main className="flex-1 p-4 sm:p-6 max-w-[1280px] w-full mx-auto flex items-center">
              <div className="w-full">
                <AuthView
                  initialMode={authMode}
                  onBack={closeAuthView}
                  onModeChange={handleAuthModeChange}
                  onAuthenticated={handleAuthenticated}
                  onOpenInfoPage={openInfoPage}
                  onNotify={notify}
                />
              </div>
            </main>
            <SiteFooter activeSlug={null} onSelectPage={openInfoPage} />
          </div>
        ) : (
          <PublicDocumentView
            shareToken={activeShareToken}
            currentUser={currentUser}
            onExitShare={exitSharePreview}
            onOpenAuth={openAuthView}
            onOpenInfoPage={openInfoPage}
            onNotify={notify}
          />
        )}
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  // GUEST MODE: Compact 3-zone top bar without any locked sidebar
  if (!currentUser) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 no-print shrink-0">
          <div className="max-w-[1280px] h-full mx-auto flex items-center justify-between gap-4 sm:gap-8">
            <button
              type="button"
              onClick={() => backToLibrary('documents')}
              className="font-display text-base font-bold tracking-tight text-[#0F294A] whitespace-nowrap shrink-0 text-left"
            >
              AI Worksheet Edu
            </button>

            <nav className="flex items-center gap-3 sm:gap-6 text-xs sm:text-sm font-medium overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => backToLibrary('documents')}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  subOverlay === 'main' && libraryTab === 'documents'
                    ? 'text-[#0F294A] font-semibold underline underline-offset-4 decoration-[#0284C7] decoration-2'
                    : 'text-slate-600 hover:text-[#0F294A] hover:underline underline-offset-4'
                }`}
              >
                Dokumen Publik
              </button>
              <button
                type="button"
                onClick={() => backToLibrary('questions')}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  subOverlay === 'main' && libraryTab === 'questions'
                    ? 'text-[#0F294A] font-semibold underline underline-offset-4 decoration-[#0284C7] decoration-2'
                    : 'text-slate-600 hover:text-[#0F294A] hover:underline underline-offset-4'
                }`}
              >
                Butir Soal
              </button>
              <button
                type="button"
                onClick={() => openAuthView('register')}
                className={`hidden sm:inline-block whitespace-nowrap shrink-0 transition-colors ${
                  subOverlay === 'auth' && authMode === 'register'
                    ? 'text-[#0F294A] font-semibold underline underline-offset-4 decoration-[#0284C7] decoration-2'
                    : 'text-slate-600 hover:text-[#0F294A] hover:underline underline-offset-4'
                }`}
              >
                Daftar Guru
              </button>
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => openAuthView('login')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                Masuk Akun
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1280px] w-full mx-auto">
          {subOverlay === 'auth' ? (
            <div className="py-2 sm:py-4">
              <AuthView
                initialMode={authMode}
                onBack={closeAuthView}
                onModeChange={handleAuthModeChange}
                onAuthenticated={handleAuthenticated}
                onOpenInfoPage={openInfoPage}
                onNotify={notify}
              />
            </div>
          ) : subOverlay === 'info_page' && activeInfoPage ? (
            <InfoPolicyView
              slug={activeInfoPage}
              currentUser={null}
              onSelectPage={openInfoPage}
              onBack={closeInfoPage}
              onNotify={notify}
            />
          ) : subOverlay === 'reader_dokumen' && selectedLibraryDocId ? (
            <DocumentReaderView
              docId={selectedLibraryDocId}
              currentUser={null}
              onBack={() => backToLibrary('documents')}
              onOpenAuthor={openAuthorProfile}
              onOpenClonedDocument={handleOpenDocument}
              onRequireAuth={openAuthView}
              onNotify={notify}
            />
          ) : subOverlay === 'profil_penulis' && selectedAuthorId ? (
            <AuthorProfileView
              authorUserId={selectedAuthorId}
              currentUser={null}
              onBack={() => backToLibrary('documents')}
              onOpenLibraryDoc={openLibraryDoc}
              onRequireAuth={openAuthView}
              onNotify={notify}
            />
          ) : (
            <LibraryHomeView
              currentUser={null}
              section={libraryTab === 'questions' ? 'questions' : 'documents'}
              onRequireAuth={openAuthView}
              onOpenLibraryDoc={openLibraryDoc}
              onOpenAuthor={openAuthorProfile}
              onOpenAdoptedDocument={handleOpenDocument}
              onNotify={notify}
            />
          )}
        </main>

        <SiteFooter
          activeSlug={subOverlay === 'info_page' ? activeInfoPage : null}
          onSelectPage={openInfoPage}
        />

        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </div>
    );
  }

  // LOGGED-IN MODE: Slim 5-item sidebar + compact header + hairline underline sub-tabs
  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeMenu={activeMenu}
        onSelectMenu={handleSelectMenu}
        schoolName={school.nama_sekolah}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 rounded-md text-slate-600 hover:bg-slate-100"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-base font-bold text-[#0F294A] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <AiNoticeButton />
            {!(activeMenu === 'buat_materi' && subOverlay === 'main') && (
              <button
                type="button"
                onClick={() => openQuickCreate('soal')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Buat Soal AI
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1360px] w-full mx-auto space-y-5">
          {subOverlay === 'info_page' && activeInfoPage && (
            <InfoPolicyView
              slug={activeInfoPage}
              currentUser={currentUser}
              onSelectPage={openInfoPage}
              onBack={closeInfoPage}
              onNotify={notify}
            />
          )}

          {subOverlay === 'reader_dokumen' && selectedLibraryDocId && (
            <DocumentReaderView
              docId={selectedLibraryDocId}
              currentUser={currentUser}
              onBack={() => backToLibrary('documents')}
              onOpenAuthor={openAuthorProfile}
              onOpenClonedDocument={(doc) => {
                handleOpenDocument(doc);
                refreshDashboard();
              }}
              onRequireAuth={openAuthView}
              onNotify={notify}
            />
          )}

          {subOverlay === 'profil_penulis' && selectedAuthorId && (
            <AuthorProfileView
              authorUserId={selectedAuthorId}
              currentUser={currentUser}
              onBack={() => backToLibrary('documents')}
              onOpenLibraryDoc={openLibraryDoc}
              onRequireAuth={openAuthView}
              onNotify={notify}
            />
          )}

          {subOverlay === 'main' && activeMenu === 'dashboard' && (
            <DashboardView
              key={accountScopeKey}
              data={dashboard}
              school={school}
              loading={loadingDashboard}
              onCreateWorksheet={() => openQuickCreate('soal')}
              onCreateLKPD={() => {
                setActiveLKPDoc(null);
                openQuickCreate('lkpd');
              }}
              onCreateKisiKisi={() => openQuickCreate('kisi_kisi')}
              onOpenLibrary={() => {
                setActiveMenu('perpustakaan');
                setLibraryTab('documents');
              }}
              onOpenDocument={handleOpenDocument}
              onNavigateDocuments={() => {
                setActiveMenu('arsip');
                setArchiveTab('dokumen');
              }}
              onNotify={notify}
            />
          )}

          {subOverlay === 'main' && activeMenu === 'perpustakaan' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 flex items-center gap-6 overflow-x-auto no-print">
                {[
                  { id: 'documents', label: 'Dokumen Publik' },
                  { id: 'questions', label: 'Butir Soal Komunitas' },
                  { id: 'saved', label: 'Koleksi Tersimpan' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLibraryTab(tab.id as LibraryTab)}
                    className={`-mb-px pb-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      libraryTab === tab.id
                        ? 'border-[#0F294A] text-[#0F294A]'
                        : 'border-transparent text-slate-500 hover:text-[#0F294A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {libraryTab === 'saved' ? (
                <SavedCollectionsView
                  key={accountScopeKey}
                  onOpenLibraryDoc={openLibraryDoc}
                  onOpenAuthor={openAuthorProfile}
                  onExploreLibrary={() => setLibraryTab('documents')}
                  onNotify={notify}
                />
              ) : (
                <LibraryHomeView
                  currentUser={currentUser}
                  section={libraryTab === 'questions' ? 'questions' : 'documents'}
                  onRequireAuth={openAuthView}
                  onOpenLibraryDoc={openLibraryDoc}
                  onOpenAuthor={openAuthorProfile}
                  onOpenAdoptedDocument={(doc) => {
                    handleOpenDocument(doc);
                    refreshDashboard();
                  }}
                  onNotify={notify}
                />
              )}
            </div>
          )}

          {subOverlay === 'main' && activeMenu === 'buat_materi' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 flex items-center gap-6 overflow-x-auto no-print">
                <button
                  type="button"
                  onClick={() => setCreateTab('soal')}
                  className={`-mb-px pb-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    createTab === 'soal'
                      ? 'border-[#0F294A] text-[#0F294A]'
                      : 'border-transparent text-slate-500 hover:text-[#0F294A]'
                  }`}
                >
                  Generator Soal AI
                </button>
                <button
                  type="button"
                  onClick={() => setCreateTab('lkpd')}
                  className={`-mb-px pb-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    createTab === 'lkpd'
                      ? 'border-[#0F294A] text-[#0F294A]'
                      : 'border-transparent text-slate-500 hover:text-[#0F294A]'
                  }`}
                >
                  Generator LKPD
                </button>
                <button
                  type="button"
                  onClick={() => setCreateTab('kisi_kisi')}
                  className={`-mb-px pb-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    createTab === 'kisi_kisi'
                      ? 'border-[#0F294A] text-[#0F294A]'
                      : 'border-transparent text-slate-500 hover:text-[#0F294A]'
                  }`}
                >
                  Generator Kisi-Kisi
                </button>
                {activeWorksheetDoc && (
                  <button
                    type="button"
                    onClick={() => setCreateTab('editor')}
                    className={`-mb-px pb-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      createTab === 'editor'
                        ? 'border-[#0284C7] text-[#0F294A]'
                        : 'border-transparent text-[#0284C7] hover:text-[#0F294A]'
                    }`}
                  >
                    Editor Dokumen A4
                  </button>
                )}
              </div>

              {createTab === 'soal' && (
                <GeneratorSoalView
                  key={accountScopeKey}
                  school={school}
                  onGenerated={(doc) => {
                    setActiveWorksheetDoc(doc);
                    setCreateTab('editor');
                    refreshDashboard();
                  }}
                  onNotify={notify}
                />
              )}

              {createTab === 'editor' && activeWorksheetDoc && (
                <DocumentEditorView
                  key={`${accountScopeKey}-${activeWorksheetDoc.id}`}
                  document={activeWorksheetDoc}
                  school={school}
                  currentUser={currentUser}
                  onRequireAuth={() => openAuthView('login')}
                  onDocumentUpdated={(doc) => {
                    setActiveWorksheetDoc(doc);
                    refreshDashboard();
                  }}
                  onCreateKisiKisi={(doc) => {
                    setKisiSourceDoc(doc);
                    setActiveKisiDoc(null);
                    setCreateTab('kisi_kisi');
                  }}
                  onPreviewShare={openSharePreview}
                  onNotify={notify}
                />
              )}

              {createTab === 'lkpd' && (
                <GeneratorLKPDView
                  key={accountScopeKey}
                  school={school}
                  initialDocument={activeLKPDoc}
                  onDocumentSaved={(doc) => {
                    setActiveLKPDoc(doc);
                    refreshDashboard();
                  }}
                  onNotify={notify}
                />
              )}

              {createTab === 'kisi_kisi' && (
                <GeneratorKisiKisiView
                  key={accountScopeKey}
                  school={school}
                  sourceWorksheet={kisiSourceDoc}
                  initialKisiKisi={activeKisiDoc}
                  onSaved={(doc) => {
                    setActiveKisiDoc(doc);
                    refreshDashboard();
                  }}
                  onNotify={notify}
                />
              )}
            </div>
          )}

          {subOverlay === 'main' && activeMenu === 'arsip' && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 flex items-center gap-6 overflow-x-auto no-print">
                <button
                  type="button"
                  onClick={() => setArchiveTab('dokumen')}
                  className={`-mb-px pb-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    archiveTab === 'dokumen'
                      ? 'border-[#0F294A] text-[#0F294A]'
                      : 'border-transparent text-slate-500 hover:text-[#0F294A]'
                  }`}
                >
                  Dokumen Saya
                </button>
                <button
                  type="button"
                  onClick={() => setArchiveTab('bank_soal')}
                  className={`-mb-px pb-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    archiveTab === 'bank_soal'
                      ? 'border-[#0F294A] text-[#0F294A]'
                      : 'border-transparent text-slate-500 hover:text-[#0F294A]'
                  }`}
                >
                  Bank Soal
                </button>
              </div>

              {archiveTab === 'dokumen' ? (
                <DokumenSayaView
                  key={accountScopeKey}
                  school={school}
                  onOpenDocument={handleOpenDocument}
                  onPreviewShare={openSharePreview}
                  onNotify={notify}
                />
              ) : (
                <BankSoalView
                  key={accountScopeKey}
                  school={school}
                  currentUser={currentUser}
                  onRequireAuth={() => openAuthView('login')}
                  onCreateDocumentFromQuestions={(doc) => {
                    handleOpenDocument(doc);
                    refreshDashboard();
                  }}
                  onNotify={notify}
                />
              )}
            </div>
          )}

          {subOverlay === 'main' && activeMenu === 'pengaturan' && (
            <PengaturanSekolahView
              key={accountScopeKey}
              school={school}
              currentUser={currentUser}
              onUpdated={(updated) => {
                setSchool(updated);
                refreshDashboard();
              }}
              onNotify={notify}
            />
          )}
        </main>

        <SiteFooter
          activeSlug={subOverlay === 'info_page' ? activeInfoPage : null}
          onSelectPage={openInfoPage}
        />
      </div>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

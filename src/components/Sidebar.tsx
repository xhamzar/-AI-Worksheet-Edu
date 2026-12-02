import React from 'react';
import {
  Building2,
  FolderOpen,
  LayoutDashboard,
  Library,
  LogOut,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { UserProfile } from '../types';

export type NavMenuId =
  | 'dashboard'
  | 'perpustakaan'
  | 'buat_materi'
  | 'arsip'
  | 'pengaturan';

interface SidebarProps {
  activeMenu: NavMenuId;
  onSelectMenu: (menu: NavMenuId) => void;
  schoolName: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  currentUser: UserProfile;
  onLogout: () => void;
}

const MENU_ITEMS: { id: NavMenuId; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'perpustakaan', label: 'Perpustakaan', icon: Library },
  { id: 'buat_materi', label: 'Buat Materi', icon: Sparkles },
  { id: 'arsip', label: 'Arsip Saya', icon: FolderOpen },
  { id: 'pengaturan', label: 'Pengaturan', icon: Building2 },
];

export function Sidebar({
  activeMenu,
  onSelectMenu,
  schoolName,
  mobileOpen,
  onCloseMobile,
  currentUser,
  onLogout,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between px-4 h-14 border-b border-slate-200 shrink-0">
        <div className="min-w-0">
          <p className="font-display text-sm font-bold tracking-tight text-[#0F294A] truncate">
            AI Worksheet Edu
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            {schoolName || currentUser.school_name || 'Asesmen SD · SMP · SMA'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto" aria-label="Menu Utama">
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeMenu === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectMenu(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-[#0F294A]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-200' : 'text-slate-500'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="px-3.5 py-3 border-t border-slate-200 space-y-2.5 bg-slate-50/60">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md bg-[#0F294A] text-white flex items-center justify-center shrink-0">
            <User className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#0F294A] truncate">{currentUser.name}</p>
            <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            onLogout();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar Akun
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-56 shrink-0 no-print">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-60 max-w-[80vw] h-full z-10">{navContent}</aside>
        </div>
      )}
    </>
  );
}

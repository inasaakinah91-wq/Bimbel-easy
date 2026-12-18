import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Settings,
  TrendingUp,
  UserCircle,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ROLE_LABELS } from '../lib/utils';
import { UserAccount, WorkspaceTab } from '../types/bimbel';

interface NavItem {
  id: WorkspaceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV: NavItem[] = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'students', label: 'Data Siswa', icon: GraduationCap },
  { id: 'attendance', label: 'Absensi Siswa', icon: CalendarCheck },
  { id: 'tutorAttendance', label: 'Absensi Tutor (QR)', icon: QrCode },
  { id: 'assessments', label: 'Laporan Nilai', icon: Award },
  { id: 'progress', label: 'Perkembangan Siswa', icon: TrendingUp },
  { id: 'spp', label: 'Pembukuan SPP', icon: Wallet },
  { id: 'programs', label: 'Program Bimbel', icon: BookOpen },
  { id: 'tutors', label: 'Data Tutor', icon: Users },
  { id: 'settings', label: 'Pengaturan & Akses', icon: Settings },
  { id: 'profile', label: 'Profil Saya', icon: UserCircle },
];

const TUTOR_NAV: NavItem[] = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'students', label: 'Siswa & Pendaftaran', icon: GraduationCap },
  { id: 'attendance', label: 'Absensi Siswa', icon: CalendarCheck },
  { id: 'tutorAttendance', label: 'Absensi Tutor (QR)', icon: QrCode },
  { id: 'assessments', label: 'Laporan Nilai', icon: Award },
  { id: 'progress', label: 'Perkembangan Siswa', icon: TrendingUp },
  { id: 'spp', label: 'SPP Siswa', icon: Wallet },
  { id: 'tutors', label: 'Daftar Tutor', icon: Users },
  { id: 'profile', label: 'Profil & WA Saya', icon: UserCircle },
];

const PARENT_NAV: NavItem[] = [
  { id: 'overview', label: 'Ringkasan Anak', icon: LayoutDashboard },
  { id: 'attendance', label: 'Kehadiran Anak', icon: CalendarCheck },
  { id: 'assessments', label: 'Laporan Nilai', icon: Award },
  { id: 'progress', label: 'Perkembangan Anak', icon: TrendingUp },
  { id: 'spp', label: 'Pembukuan SPP', icon: Wallet },
  { id: 'profile', label: 'Profil & Kontak WA', icon: UserCircle },
];

interface WorkspaceLayoutProps {
  bimbelName: string;
  userProfile: UserAccount;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onSignOut: () => Promise<void>;
  children: React.ReactNode;
}

export function WorkspaceLayout({
  bimbelName,
  userProfile,
  activeTab,
  onSelectTab,
  onSignOut,
  children,
}: WorkspaceLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems =
    userProfile.role === 'admin'
      ? ADMIN_NAV
      : userProfile.role === 'tutor'
      ? TUTOR_NAV
      : PARENT_NAV;

  const activeNav = navItems.find((n) => n.id === activeTab) || navItems[0];

  const handleNavClick = (tab: WorkspaceTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-16 px-5 flex items-center border-b border-slate-200 bg-sky-50/50">
          <span className="font-display text-lg font-bold tracking-tight text-sky-700 truncate">
            {bimbelName}
          </span>
        </div>

        <div className="px-5 py-3.5 border-b border-slate-100">
          <div className="text-xs font-semibold text-sky-700">
            {ROLE_LABELS[userProfile.role]}
          </div>
          <div className="text-sm font-semibold text-slate-900 truncate">
            {userProfile.displayName}
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left ${
                  isActive
                    ? 'bg-sky-50 text-sky-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-sky-600' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-50">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 bg-sky-50/50">
              <span className="font-display text-base font-bold text-sky-700 truncate">
                {bimbelName}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-4 py-3 border-b border-slate-100">
              <div className="text-xs font-semibold text-sky-700">
                {ROLE_LABELS[userProfile.role]}
              </div>
              <div className="text-sm font-semibold text-slate-900 truncate">
                {userProfile.displayName}
              </div>
            </div>
            <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left ${
                      isActive
                        ? 'bg-sky-50 text-sky-800 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-sky-600' : 'text-slate-500'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onSignOut}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-50 rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar Akun</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 print-reset-layout">
        <header className="no-print sticky top-0 z-20 h-14 lg:h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 truncate">{bimbelName}</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-slate-900 truncate">{activeNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600 shrink-0">
            <span className="hidden sm:inline truncate max-w-[200px]">{userProfile.email}</span>
            <span className="hidden sm:inline text-slate-300">·</span>
            <span className="font-semibold text-sky-700 whitespace-nowrap">
              {ROLE_LABELS[userProfile.role]}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

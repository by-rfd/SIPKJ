import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ClipboardCheck,
  Copy,
  Check,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderDown,
  Home,
  LayoutDashboard,
  Lock,
  Menu,
  PackageCheck,
  Plus,
  QrCode,
  Search,
  Settings,
  Trash2,
  Truck,
  Unlock,
  UserCheck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { AdminMenuKey } from '../types/sipkj';
import { useSipkjStore } from '../store/useSipkjStore';

interface AdminLayoutProps {
  activeMenu: AdminMenuKey;
  onSelectMenu: (key: AdminMenuKey) => void;
  onOpenVolunteerRoute: (route: '#/relawan/penerimaan-barang' | '#/relawan/limbah') => void;
  children: React.ReactNode;
}

interface NavGroup {
  label: string;
  items: { key: AdminMenuKey; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Ringkasan',
    items: [{ key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Layanan & Distribusi',
    items: [
      { key: 'penerima', label: 'Penerima Manfaat', icon: Users },
      { key: 'bnba', label: 'Data PM (BNBA)', icon: FileSpreadsheet },
      { key: 'pop', label: 'Pengisian POP', icon: ClipboardCheck },
      { key: 'driver', label: 'Driver & Surat Jalan', icon: Truck },
      { key: 'pic', label: 'PIC Sekolah & Posyandu', icon: UserCheck },
    ],
  },
  {
    label: 'Logistik & Limbah',
    items: [
      { key: 'penerimaan-barang', label: 'Penerimaan Barang', icon: PackageCheck },
      { key: 'limbah', label: 'Data Limbah', icon: Trash2 },
      { key: 'menu-harian', label: 'Jadwal Menu Harian', icon: UtensilsCrossed },
    ],
  },
  {
    label: 'Administrasi & Arsip',
    items: [
      { key: 'surat', label: 'Pembuatan Surat', icon: FileText },
      { key: 'pusat-laporan', label: 'Pusat Laporan', icon: FolderDown },
      { key: 'pengaturan', label: 'Profil & Pengaturan', icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const MENU_TITLE_MAP: Record<AdminMenuKey, string> = {
  dashboard: 'Dashboard',
  penerima: 'Data Penerima Manfaat',
  bnba: 'Data PM (By Name By Address)',
  pop: 'Pengisian POP Sekolah & Posyandu',
  driver: 'Data Driver, PM & Surat Jalan',
  'penerimaan-barang': 'Penerimaan Barang',
  limbah: 'Data & Laporan Limbah',
  pic: 'Data PIC Sekolah & Posyandu',
  surat: 'Pembuatan Surat Resmi',
  'menu-harian': 'Jadwal & Siklus Menu Harian',
  'pusat-laporan': 'Pusat Laporan Terpadu',
  pengaturan: 'Profil SPPG & Pengaturan',
};

function getSapaanWaktu(): string {
  const jam = new Date().getHours();
  if (jam >= 4 && jam < 11) return 'Selamat Pagi,';
  if (jam >= 11 && jam < 15) return 'Selamat Siang,';
  if (jam >= 15 && jam < 19) return 'Selamat Sore,';
  return 'Selamat Malam,';
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  activeMenu,
  onSelectMenu,
  onOpenVolunteerRoute,
  children,
}) => {
  const { db, supabaseSync, unlockSync, claimSyncPasscode } = useSipkjStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [plusSheetOpen, setPlusSheetOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [quickQuery, setQuickQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [quickPasscode, setQuickPasscode] = useState('');
  const [quickAuthError, setQuickAuthError] = useState<string | null>(null);

  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const urlPenerimaan = `${baseUrl}#/relawan/penerimaan-barang`;
  const urlLimbah = `${baseUrl}#/relawan/limbah`;

  const volunteerCount =
    db.penerimaanBarang.filter((x) => x.sumber === 'Relawan').length +
    db.dataLimbah.filter((x) => x.sumber === 'Relawan').length;

  const quickSuggestions = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    return ALL_NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        MENU_TITLE_MAP[item.key].toLowerCase().includes(q)
    ).slice(0, 6);
  }, [quickQuery]);

  const copyLink = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const renderSidebarContent = (collapsed = false) => (
    <div className="relative flex flex-col h-full bg-gradient-to-b from-[#0F296B] via-[#1E40AF] to-[#1D4ED8] text-white select-none overflow-hidden">
      {/* Subtle decorative radial highlights */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-16 w-64 h-64 rounded-full bg-sky-400/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 -right-12 w-52 h-52 rounded-full bg-cyan-300/10 blur-2xl"
      />

      {/* Brand Header */}
      <div className="relative z-10 px-5 pt-6 pb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {db.profil.logoDataUrl ? (
            <img
              src={db.profil.logoDataUrl}
              alt="Logo"
              className="w-10 h-10 rounded-full object-contain bg-white p-0.5 shrink-0 shadow-md"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-white text-[#1D4ED8] flex items-center justify-center font-display font-extrabold text-lg shrink-0 shadow-md">
              S
            </div>
          )}
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-display font-bold text-lg tracking-tight text-white truncate leading-tight">
                SIPKJ
              </div>
              <div className="text-[11px] text-sky-100/80 truncate">
                {db.profil.namaInstansi}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation List */}
      <nav className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden pl-3.5 pr-0 py-2 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <div className="px-3.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-sky-200/60">
                {group.label}
              </div>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeMenu === item.key;
                return (
                  <motion.button
                    key={item.key}
                    type="button"
                    whileHover={active ? undefined : { x: 3 }}
                    whileTap={{ scale: 0.98 }}
                    title={collapsed ? item.label : undefined}
                    onClick={() => onSelectMenu(item.key)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-[13px] transition-colors duration-200 text-left ${
                      active
                        ? 'sidebar-tab-active rounded-l-full font-semibold shadow-sm'
                        : 'rounded-l-full text-blue-100/85 hover:bg-white/12 hover:text-white font-medium'
                    }`}
                  >
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 transition-transform duration-200 ${
                        active ? 'text-[#1D4ED8] scale-105' : 'text-sky-200/85'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </motion.button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Footer & QR Button */}
      <div className="relative z-10 p-4 space-y-3 border-t border-white/15">
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => setQrModalOpen(true)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition-all whitespace-nowrap backdrop-blur-xs"
        >
          <QrCode className="w-4 h-4 shrink-0 text-emerald-300" />
          {!collapsed && <span>Link & QR Relawan</span>}
        </motion.button>
        {!collapsed && (
          <div className="text-[11px] text-sky-100/70 px-1 leading-relaxed">
            <div className="font-semibold text-white/90">SIPKJ Admin Portal</div>
            <div>ID SPPG: {db.profil.idSppg || 'GGT329QB'}</div>
          </div>
        )}
      </div>
    </div>
  );

  const initials = (db.profil.kepalaSppg || 'SP')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const plusActions: {
    label: string;
    desc: string;
    menu: AdminMenuKey;
    icon: React.ComponentType<{ className?: string }>;
    tint: string;
  }[] = [
    {
      label: 'Isi POP Hari Ini',
      desc: 'Input porsi sekolah & posyandu',
      menu: 'pop',
      icon: ClipboardCheck,
      tint: 'bg-blue-50 text-[#1D4ED8]',
    },
    {
      label: 'Surat Jalan & Driver',
      desc: 'Berita Acara & Data PM Driver',
      menu: 'driver',
      icon: Truck,
      tint: 'bg-emerald-50 text-[#059669]',
    },
    {
      label: 'Penerimaan Barang',
      desc: 'Catat bahan baku & foto',
      menu: 'penerimaan-barang',
      icon: PackageCheck,
      tint: 'bg-sky-50 text-[#0284C7]',
    },
    {
      label: 'Input Data Limbah',
      desc: 'Timbang 5 kategori limbah',
      menu: 'limbah',
      icon: Trash2,
      tint: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Data PM (BNBA)',
      desc: 'Upload Excel / PDF atau tambah',
      menu: 'bnba',
      icon: FileSpreadsheet,
      tint: 'bg-cyan-50 text-[#0891B2]',
    },
    {
      label: 'Pembuatan Surat',
      desc: 'Surat tugas & keterangan resmi',
      menu: 'surat',
      icon: FileText,
      tint: 'bg-teal-50 text-[#0D9488]',
    },
  ];

  return (
    <div className="min-h-screen flex bg-[#F4F8FF] lg:bg-[#0F296B] text-[#0F172A]">
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen no-print transition-all duration-300 ${
          sidebarCollapsed ? 'w-[84px]' : 'w-[258px]'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Main Rounded Content Surface */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#F4F8FF] lg:rounded-l-[32px] lg:shadow-[-12px_0_32px_rgba(15,41,107,0.16)] min-h-screen">
        {/* Mobile Sticky Top Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#F4F8FF]/95 backdrop-blur-md px-4 h-16 flex items-center justify-between gap-2 border-b border-blue-100/70 no-print">
          {activeMenu === 'dashboard' ? (
            <button
              type="button"
              onClick={() => setMoreSheetOpen(true)}
              className="min-w-0 text-left py-1 active:opacity-75 transition-opacity"
            >
              <div className="text-xs font-medium text-slate-500 leading-tight">
                {getSapaanWaktu()}
              </div>
              <div className="font-display text-base font-bold text-[#0F172A] flex items-center gap-1 leading-tight truncate">
                <span className="truncate">{db.profil.namaInstansi}</span>
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
              </div>
            </button>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => onSelectMenu('dashboard')}
                className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-[#0F172A] active:bg-blue-100/70"
                aria-label="Kembali ke Beranda"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-base font-bold text-[#0F172A] truncate leading-tight">
                  {MENU_TITLE_MAP[activeMenu]}
                </h1>
                <p className="text-[11px] text-slate-500 truncate">{db.profil.namaInstansi}</p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="relative min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-700 hover:bg-white active:scale-95 transition-all"
              aria-label="Link & QR Code Relawan"
            >
              <QrCode className="w-5 h-5" />
              {volunteerCount > 0 && (
                <span className="absolute top-2 right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] text-white text-[9px] font-bold flex items-center justify-center font-tabular">
                  {volunteerCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onSelectMenu('pengaturan')}
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-all active:scale-95 ${
                activeMenu === 'pengaturan'
                  ? 'bg-blue-100 text-[#1D4ED8]'
                  : 'text-slate-700 hover:bg-white'
              }`}
              aria-label="Pengaturan"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Desktop Sticky Top Header */}
        <header className="hidden lg:flex sticky top-0 z-30 bg-[#F4F8FF]/92 backdrop-blur-md rounded-tl-[32px] border-b border-blue-100/80 px-8 h-[72px] items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#0F172A] hover:bg-blue-100/70 transition-colors"
              aria-label="Toggle navigasi"
            >
              <Menu className="w-5 h-5" />
            </motion.button>
            <div className="min-w-0">
              <h1 className="font-display text-[22px] font-bold text-[#0F172A] truncate leading-tight">
                {MENU_TITLE_MAP[activeMenu]}
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                {db.profil.namaInstansi} · ID {db.profil.idSppg || 'GGT329QB'}
              </p>
            </div>
          </div>

          {/* Search Pill */}
          <div className="relative flex-1 max-w-sm">
            <div className="relative flex items-center">
              <input
                type="text"
                value={quickQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Cari menu atau fitur SIPKJ..."
                className="w-full pl-5 pr-10 py-2.5 text-xs bg-[#EAF1FF] text-[#0F172A] placeholder:text-slate-500 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:bg-white transition-all"
              />
              <Search className="w-4 h-4 text-slate-500 absolute right-4 pointer-events-none" />
            </div>

            {searchFocused && quickSuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-blue-100 overflow-hidden z-40">
                {quickSuggestions.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onMouseDown={() => {
                        onSelectMenu(item.key);
                        setQuickQuery('');
                      }}
                      className="w-full px-4 py-2.5 text-left text-xs hover:bg-blue-50/80 flex items-center gap-2.5 text-[#0F172A] font-medium"
                    >
                      <Icon className="w-4 h-4 text-[#1D4ED8]" />
                      <span>{MENU_TITLE_MAP[item.key]}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => setQrModalOpen(true)}
              title="Link & QR Code Relawan"
              className="relative w-10 h-10 rounded-full bg-white hover:bg-blue-50 border border-blue-100 flex items-center justify-center text-[#1D4ED8] shadow-xs transition-colors"
            >
              <QrCode className="w-4 h-4" />
              {volunteerCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] text-white text-[10px] font-bold flex items-center justify-center font-tabular">
                  {volunteerCount}
                </span>
              )}
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onSelectMenu('pusat-laporan')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full btn-blue-gradient text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Unduh Laporan</span>
            </motion.button>

            <button
              type="button"
              onClick={() => onSelectMenu('pengaturan')}
              className="hidden xl:flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-full bg-white border border-blue-100 hover:border-blue-200 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2563EB] to-[#0F296B] text-white text-xs font-bold flex items-center justify-center">
                {initials}
              </div>
              <div className="text-left leading-tight">
                <div className="text-xs font-bold text-[#0F172A] max-w-[120px] truncate">
                  {db.profil.kepalaSppg}
                </div>
                <div className="text-[10px] text-slate-500">Kepala SPPG</div>
              </div>
            </button>
          </div>
        </header>

        {/* Animated Page Container (extra pb-24 on mobile to clear fixed bottom bar) */}
        <main className="flex-1 px-4 pt-3 pb-24 lg:p-8 max-w-[1480px] w-full mx-auto">
          {supabaseSync.configured &&
            supabaseSync.tableReady &&
            supabaseSync.authRequired &&
            !supabaseSync.unlocked && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setQuickAuthError(null);
                  const res =
                    supabaseSync.authMode === 'unclaimed'
                      ? await claimSyncPasscode(quickPasscode)
                      : await unlockSync(quickPasscode);
                  if (!res.ok) {
                    setQuickAuthError(res.message);
                  } else {
                    setQuickPasscode('');
                  }
                }}
                className="mb-5 rounded-2xl border border-blue-200 bg-white/95 px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3 no-print"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0F296B]">
                      {supabaseSync.authMode === 'unclaimed'
                        ? 'Buat Passcode Admin Cloud (Min. 6 Karakter)'
                        : 'Sinkronisasi Cloud Terkunci'}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {quickAuthError ||
                        (supabaseSync.authMode === 'unclaimed'
                          ? 'Atur passcode pertama kali untuk mengaktifkan sinkronisasi Supabase.'
                          : 'Masukkan passcode admin agar perubahan otomatis tersimpan ke Supabase.')}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="password"
                    value={quickPasscode}
                    onChange={(e) => setQuickPasscode(e.target.value)}
                    placeholder={
                      supabaseSync.authMode === 'unclaimed'
                        ? 'Buat passcode baru...'
                        : 'Passcode admin...'
                    }
                    className="w-44 px-3 py-1.5 text-xs border border-blue-200 rounded-xl bg-[#F4F8FF]"
                  />
                  <button
                    type="submit"
                    disabled={supabaseSync.syncing}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl btn-blue-gradient text-xs font-semibold disabled:opacity-50"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>
                      {supabaseSync.authMode === 'unclaimed' ? 'Aktifkan' : 'Buka'}
                    </span>
                  </button>
                </div>
              </form>
            )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeMenu}
              initial={{ opacity: 0, y: 14, scale: 0.995 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar with Raised Center + FAB */}
      <nav
        aria-label="Navigasi Utama Mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-blue-100/90 shadow-[0_-6px_24px_rgba(15,41,107,0.08)] px-1 pb-[env(safe-area-inset-bottom)] no-print"
      >
        <div className="grid grid-cols-5 items-end h-16 max-w-lg mx-auto">
          {/* 1. Beranda */}
          <button
            type="button"
            onClick={() => onSelectMenu('dashboard')}
            className={`relative min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors whitespace-nowrap ${
              activeMenu === 'dashboard'
                ? 'text-[#1D4ED8] font-bold'
                : 'text-slate-500 font-medium hover:text-[#0F172A]'
            }`}
          >
            {activeMenu === 'dashboard' && (
              <motion.span
                layoutId="mobileNavBar"
                className="absolute top-0 w-8 h-1 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#0284C7]"
              />
            )}
            <Home className="w-5 h-5" />
            <span>Beranda</span>
          </button>

          {/* 2. Data PM */}
          <button
            type="button"
            onClick={() => onSelectMenu('penerima')}
            className={`relative min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors whitespace-nowrap ${
              activeMenu === 'penerima' || activeMenu === 'bnba'
                ? 'text-[#1D4ED8] font-bold'
                : 'text-slate-500 font-medium hover:text-[#0F172A]'
            }`}
          >
            {(activeMenu === 'penerima' || activeMenu === 'bnba') && (
              <motion.span
                layoutId="mobileNavBar"
                className="absolute top-0 w-8 h-1 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#0284C7]"
              />
            )}
            <Users className="w-5 h-5" />
            <span>Data PM</span>
          </button>

          {/* 3. Center Raised + FAB */}
          <div className="flex flex-col items-center justify-end pb-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              whileHover={{ scale: 1.05 }}
              onClick={() => setPlusSheetOpen(true)}
              aria-label="Menu Aksi Cepat Input"
              className="w-13 h-13 -mt-6 rounded-full bg-gradient-to-br from-[#2563EB] via-[#1D4ED8] to-[#0284C7] text-white shadow-[0_10px_24px_rgba(29,78,216,0.42)] ring-4 ring-white flex items-center justify-center"
            >
              <Plus className="w-6 h-6 stroke-[2.5]" />
            </motion.button>
          </div>

          {/* 4. Laporan */}
          <button
            type="button"
            onClick={() => onSelectMenu('pusat-laporan')}
            className={`relative min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors whitespace-nowrap ${
              activeMenu === 'pusat-laporan'
                ? 'text-[#1D4ED8] font-bold'
                : 'text-slate-500 font-medium hover:text-[#0F172A]'
            }`}
          >
            {activeMenu === 'pusat-laporan' && (
              <motion.span
                layoutId="mobileNavBar"
                className="absolute top-0 w-8 h-1 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#0284C7]"
              />
            )}
            <FolderDown className="w-5 h-5" />
            <span>Laporan</span>
          </button>

          {/* 5. Lainnya */}
          <button
            type="button"
            onClick={() => setMoreSheetOpen(true)}
            className={`relative min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors whitespace-nowrap ${
              moreSheetOpen
                ? 'text-[#1D4ED8] font-bold'
                : 'text-slate-500 font-medium hover:text-[#0F172A]'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span>Lainnya</span>
          </button>
        </div>
      </nav>

      {/* Bottom Sheet: Aksi Cepat (+) */}
      <AnimatePresence>
        {plusSheetOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex items-end justify-center no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPlusSheetOpen(false)}
              className="fixed inset-0 bg-[#0F296B]/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 310 }}
              className="relative z-10 w-full max-w-lg bg-white rounded-t-[28px] px-5 pt-3 pb-7 shadow-2xl max-h-[82vh] overflow-y-auto"
            >
              <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    Aksi Cepat Input SIPKJ
                  </h3>
                  <p className="text-xs text-slate-500">Pilih formulir atau dokumen yang ingin dibuat</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPlusSheetOpen(false)}
                  className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {plusActions.map((act) => {
                  const Icon = act.icon;
                  return (
                    <button
                      key={act.menu}
                      type="button"
                      onClick={() => {
                        setPlusSheetOpen(false);
                        onSelectMenu(act.menu);
                      }}
                      className="min-h-[68px] p-3 rounded-2xl border border-blue-100/80 bg-[#F4F8FF] hover:bg-blue-50 text-left flex items-start gap-2.5 active:scale-[0.98] transition-all"
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${act.tint}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0F172A] leading-tight">
                          {act.label}
                        </div>
                        <div className="text-[10.5px] text-slate-500 mt-0.5 leading-snug">
                          {act.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setPlusSheetOpen(false);
                    onOpenVolunteerRoute('#/relawan/penerimaan-barang');
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-blue-200 bg-white text-xs font-semibold text-[#1D4ED8] flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Relawan Barang</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlusSheetOpen(false);
                    onOpenVolunteerRoute('#/relawan/limbah');
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-emerald-200 bg-white text-xs font-semibold text-[#059669] flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Relawan Limbah</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bottom Sheet: Semua Menu (Lainnya) */}
      <AnimatePresence>
        {moreSheetOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex items-end justify-center no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreSheetOpen(false)}
              className="fixed inset-0 bg-[#0F296B]/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 310 }}
              className="relative z-10 w-full max-w-lg bg-white rounded-t-[28px] px-5 pt-3 pb-7 shadow-2xl max-h-[85vh] overflow-y-auto"
            >
              <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    Semua Menu SIPKJ
                  </h3>
                  <p className="text-xs text-slate-500">
                    {db.profil.namaInstansi} · ID {db.profil.idSppg || 'GGT329QB'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreSheetOpen(false)}
                  className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                {NAV_GROUPS.map((group) => (
                  <div key={group.label}>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      {group.label}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeMenu === item.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => {
                              setMoreSheetOpen(false);
                              onSelectMenu(item.key);
                            }}
                            className={`min-h-[76px] p-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center transition-all active:scale-95 ${
                              isActive
                                ? 'bg-blue-50 border-blue-300 text-[#1D4ED8]'
                                : 'bg-[#F4F8FF] border-blue-100/70 text-[#0F172A] hover:bg-blue-50/70'
                            }`}
                          >
                            <Icon
                              className={`w-5 h-5 ${
                                isActive ? 'text-[#1D4ED8]' : 'text-[#0284C7]'
                              }`}
                            />
                            <span className="text-[11px] font-semibold leading-tight line-clamp-2">
                              {item.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setMoreSheetOpen(false);
                    setQrModalOpen(true);
                  }}
                  className="w-full min-h-[46px] rounded-2xl btn-blue-gradient text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <QrCode className="w-4 h-4 text-emerald-300" />
                  <span>Buka Link & QR Code Relawan</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Link & QR Code Relawan */}
      <AnimatePresence>
        {qrModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F296B]/50 backdrop-blur-xs no-print"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="bg-white border border-blue-100 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0F172A]">
                    Link Khusus & QR Code Relawan Lapangan
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Halaman mobile-first tanpa menu admin untuk pengisian cepat oleh relawan.
                    {db.profil.pinRelawanEnabled
                      ? ` PIN Keamanan Aktif (${db.profil.pinRelawan}).`
                      : ' Akses langsung tanpa PIN (dapat diaktifkan di Pengaturan).'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQrModalOpen(false)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
                <div className="border border-blue-100 rounded-2xl p-4 flex flex-col items-center text-center bg-[#F4F8FF]">
                  <div className="font-display text-sm font-bold text-[#0F172A]">
                    Relawan Penerimaan Barang
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 mb-3">
                    Input barang datang & foto kamera
                  </div>
                  <div className="bg-white p-3 rounded-2xl border border-blue-100 shadow-xs">
                    <QRCodeSVG value={urlPenerimaan} size={136} />
                  </div>
                  <div className="mt-3 w-full text-[11px] font-tabular text-slate-600 bg-white border border-blue-100 rounded-xl px-2.5 py-1.5 truncate">
                    #/relawan/penerimaan-barang
                  </div>
                  <div className="grid grid-cols-2 gap-2 w-full mt-3">
                    <button
                      type="button"
                      onClick={() => copyLink(urlPenerimaan, 'pb')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-blue-100 bg-white hover:bg-blue-50 text-xs font-medium text-[#0F172A]"
                    >
                      {copiedKey === 'pb' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#059669]" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Link</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQrModalOpen(false);
                        onOpenVolunteerRoute('#/relawan/penerimaan-barang');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Buka Pratinjau</span>
                    </button>
                  </div>
                </div>

                <div className="border border-blue-100 rounded-2xl p-4 flex flex-col items-center text-center bg-[#F4F8FF]">
                  <div className="font-display text-sm font-bold text-[#0F172A]">
                    Relawan Data Limbah
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 mb-3">
                    Timbang 5 kategori limbah & foto
                  </div>
                  <div className="bg-white p-3 rounded-2xl border border-blue-100 shadow-xs">
                    <QRCodeSVG value={urlLimbah} size={136} />
                  </div>
                  <div className="mt-3 w-full text-[11px] font-tabular text-slate-600 bg-white border border-blue-100 rounded-xl px-2.5 py-1.5 truncate">
                    #/relawan/limbah
                  </div>
                  <div className="grid grid-cols-2 gap-2 w-full mt-3">
                    <button
                      type="button"
                      onClick={() => copyLink(urlLimbah, 'lmb')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-blue-100 bg-white hover:bg-blue-50 text-xs font-medium text-[#0F172A]"
                    >
                      {copiedKey === 'lmb' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#059669]" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Link</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQrModalOpen(false);
                        onOpenVolunteerRoute('#/relawan/limbah');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Buka Pratinjau</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Cetak halaman ini untuk menempelkan QR Code di gudang & area dapur.</span>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 rounded-xl border border-blue-100 bg-white hover:bg-blue-50 text-[#1D4ED8] font-semibold"
                >
                  Cetak QR Code
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

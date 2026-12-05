import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  ChevronLeft,
  ClipboardCheck,
  Cloud,
  CloudOff,
  Copy,
  Check,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderDown,
  Home,
  LayoutDashboard,
  Menu,
  PackageCheck,
  QrCode,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Truck,
  UserCheck,
  UserCircle2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { AdminMenuKey } from '../types/sipkj';
import { useSipkjStore } from '../store/useSipkjStore';
import { ScrollProgressBar } from './ScrollEffects';

interface AdminLayoutProps {
  activeMenu: AdminMenuKey;
  onSelectMenu: (key: AdminMenuKey) => void;
  onOpenVolunteerRoute: (route: '#/relawan/penerimaan-barang' | '#/relawan/limbah') => void;
  moreSheetOpen?: boolean;
  onMoreSheetOpenChange?: (open: boolean) => void;
  qrModalOpen?: boolean;
  onQrModalOpenChange?: (open: boolean) => void;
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

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  activeMenu,
  onSelectMenu,
  onOpenVolunteerRoute,
  moreSheetOpen: controlledMoreOpen,
  onMoreSheetOpenChange,
  qrModalOpen: controlledQrOpen,
  onQrModalOpenChange,
  children,
}) => {
  const { db, supabaseSync, pullFromSupabase, pushToSupabase } = useSipkjStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [internalMoreOpen, setInternalMoreOpen] = useState(false);
  const [internalQrOpen, setInternalQrOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [quickQuery, setQuickQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const moreSheetOpen = controlledMoreOpen ?? internalMoreOpen;
  const setMoreSheetOpen = (val: boolean) => {
    setInternalMoreOpen(val);
    onMoreSheetOpenChange?.(val);
  };

  const qrModalOpen = controlledQrOpen ?? internalQrOpen;
  const setQrModalOpen = (val: boolean) => {
    setInternalQrOpen(val);
    onQrModalOpenChange?.(val);
  };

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
        className="pointer-events-none absolute -top-24 -left-16 w-64 h-64 rounded-full bg-sky-400/15 blur-3xl animate-sipkj-float"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 -right-12 w-52 h-52 rounded-full bg-cyan-300/12 blur-2xl animate-sipkj-float"
      />

      {/* Brand Header */}
      <div className="relative z-10 px-5 pt-6 pb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <motion.img
            whileHover={{ rotate: 8, scale: 1.06 }}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            src={db.profil.logoDataUrl || '/bgn-logo.svg'}
            alt="Logo BGN"
            className="w-10 h-10 rounded-full object-contain bg-white p-0.5 shrink-0 shadow-md"
          />
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-display font-bold text-xl tracking-tight text-white truncate leading-tight">
                SIPKJ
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
                    whileHover={active ? undefined : { x: 4 }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    title={collapsed ? item.label : undefined}
                    onClick={() => onSelectMenu(item.key)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-[13px] transition-colors duration-200 text-left ${
                      active
                        ? 'sidebar-tab-active rounded-l-full font-semibold shadow-sm'
                        : 'rounded-l-full text-blue-100/85 hover:bg-white/12 hover:text-white font-medium'
                    }`}
                  >
                    <motion.span
                      animate={active ? { scale: [1, 1.18, 1.06], rotate: [0, -6, 0] } : { scale: 1, rotate: 0 }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      className="inline-flex shrink-0"
                    >
                      <Icon
                        className={`w-[18px] h-[18px] ${
                          active ? 'text-[#1D4ED8]' : 'text-sky-200/85'
                        }`}
                      />
                    </motion.span>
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
            <div className="font-semibold text-white/90">SIPKJ</div>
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

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex bg-[#F4F8FF] lg:bg-[#0F296B] text-[#0F172A]">
      <ScrollProgressBar />
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen self-start no-print transition-[width] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          sidebarCollapsed ? 'w-[84px]' : 'w-[258px]'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Main Rounded Content Surface */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full bg-[#F4F8FF] lg:rounded-l-[32px] lg:shadow-[-12px_0_32px_rgba(15,41,107,0.16)] min-h-screen">
        {/* Mobile Sticky Compact Header (< lg) */}
        <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-blue-100/80 px-3.5 h-14 flex items-center justify-between gap-2 shadow-[0_2px_10px_rgba(15,41,107,0.04)] no-print">
          {activeMenu === 'dashboard' ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={db.profil.logoDataUrl || '/bgn-logo.svg'}
                alt="Logo BGN"
                className="w-9 h-9 rounded-full object-contain bg-white border border-blue-100 p-0.5 shrink-0 shadow-xs"
              />
              <div className="min-w-0">
                <div className="font-display text-base font-bold text-[#0F172A] truncate leading-tight">
                  SIPKJ
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={() => onSelectMenu('dashboard')}
                className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-[#0F172A] hover:bg-blue-50 active:scale-95 transition-all shrink-0"
                aria-label="Kembali ke Beranda"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-[15px] font-bold text-[#0F172A] truncate leading-tight">
                  {MENU_TITLE_MAP[activeMenu]}
                </h1>
                <p className="text-[10.5px] text-slate-500 truncate">
                  SIPKJ
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="relative min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#1D4ED8] hover:bg-blue-50 active:scale-95 transition-all"
              aria-label="Link & QR Code Relawan"
              title="Link & QR Relawan"
            >
              <QrCode className="w-[18px] h-[18px]" />
              {volunteerCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] text-white text-[9px] font-bold flex items-center justify-center font-tabular">
                  {volunteerCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={async () => {
                if (supabaseSync.configured && supabaseSync.tableReady && supabaseSync.unlocked) {
                  const res = await pullFromSupabase();
                  setSyncNotice(res.message);
                  setTimeout(() => setSyncNotice(null), 2600);
                } else {
                  onSelectMenu('pengaturan');
                }
              }}
              title={
                supabaseSync.configured && supabaseSync.tableReady && supabaseSync.unlocked
                  ? 'Tarik data terbaru dari Cloud'
                  : 'Pengaturan Sinkronisasi Cloud'
              }
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#1D4ED8] hover:bg-blue-50 transition-all"
            >
              {supabaseSync.configured && supabaseSync.tableReady && supabaseSync.unlocked ? (
                <RefreshCw className={`w-[18px] h-[18px] ${supabaseSync.syncing ? 'animate-spin' : ''}`} />
              ) : (
                <CloudOff className="w-[18px] h-[18px] text-amber-600" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMoreSheetOpen(true)}
              className="min-w-[44px] min-h-[44px] -mr-1.5 rounded-xl flex items-center justify-center text-[#0F172A] hover:bg-blue-50 active:scale-95 transition-all"
              aria-label="Semua Menu SIPKJ"
            >
              <Menu className="w-5 h-5" />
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

        {/* Animated Page Container (extra pb-28 on mobile to clear curved notched nav bar) */}
        <main className="flex-1 min-w-0 max-w-full px-3.5 sm:px-5 pt-4 pb-28 lg:p-8 lg:max-w-[1480px] w-full mx-auto">
          {syncNotice && (
            <div className="mb-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center justify-between gap-2 no-print">
              <span>{syncNotice}</span>
              <button type="button" onClick={() => setSyncNotice(null)} className="text-emerald-700">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {!supabaseSync.configured && (
            <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 no-print">
              <div className="flex items-center gap-2 min-w-0">
                <CloudOff className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="leading-snug">
                  <strong>Mode Lokal:</strong> Data HP & komputer terpisah sampai Environment Variable Supabase diatur di Vercel.
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSelectMenu('pengaturan')}
                className="px-3 py-1 rounded-lg bg-amber-600 text-white font-semibold text-[11px] shrink-0"
              >
                Cek Status Cloud
              </button>
            </div>
          )}

          {supabaseSync.configured && supabaseSync.tableReady && (
            <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-white/90 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs no-print">
              <div className="flex items-center gap-2 min-w-0 text-emerald-800">
                <Cloud className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate font-medium">
                  Cloud Terhubung ({supabaseSync.workspaceId})
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={supabaseSync.syncing}
                  onClick={async () => {
                    const res = await pullFromSupabase();
                    setSyncNotice(res.message);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50/60 hover:bg-blue-50 text-[11px] font-semibold text-[#1D4ED8] disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${supabaseSync.syncing ? 'animate-spin' : ''}`} />
                  <span>Tarik Data</span>
                </button>
                <button
                  type="button"
                  disabled={supabaseSync.syncing}
                  onClick={async () => {
                    const res = await pushToSupabase();
                    setSyncNotice(res.message);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[11px] font-semibold text-white disabled:opacity-50"
                >
                  <Cloud className="w-3 h-3" />
                  <span>Kirim</span>
                </button>
              </div>
            </div>
          )}

          <motion.div
            key={activeMenu}
            initial={{ opacity: 0, y: 18, scale: 0.986 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 310, damping: 28, mass: 0.72 }}
            className="min-w-0 max-w-full will-change-transform"
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Floating Curved-Notch Bottom Navigation Bar (5 Tabs) */}
      {(() => {
        const mobileTabs: {
          id: string;
          label: string;
          icon: React.ComponentType<{ className?: string }>;
          onClick: () => void;
        }[] = [
          {
            id: 'beranda',
            label: 'Beranda',
            icon: Home,
            onClick: () => onSelectMenu('dashboard'),
          },
          {
            id: 'data-pm',
            label: 'Data PM',
            icon: Users,
            onClick: () => onSelectMenu('penerima'),
          },
          {
            id: 'isi-pop',
            label: 'Isi POP',
            icon: ClipboardCheck,
            onClick: () => onSelectMenu('pop'),
          },
          {
            id: 'laporan',
            label: 'Laporan',
            icon: FolderDown,
            onClick: () => onSelectMenu('pusat-laporan'),
          },
          {
            id: 'profil',
            label: 'Profil',
            icon: UserCircle2,
            onClick: () => onSelectMenu('pengaturan'),
          },
        ];

        const activeTabIdx =
          activeMenu === 'dashboard'
            ? 0
            : activeMenu === 'penerima' || activeMenu === 'bnba'
              ? 1
              : activeMenu === 'pop' ||
                  activeMenu === 'driver' ||
                  activeMenu === 'penerimaan-barang' ||
                  activeMenu === 'limbah' ||
                  activeMenu === 'menu-harian'
                ? 2
                : activeMenu === 'pusat-laporan' ||
                    activeMenu === 'surat' ||
                    activeMenu === 'pic'
                  ? 3
                  : 4;

        const ActiveIcon = mobileTabs[activeTabIdx].icon;

        return (
          <nav
            aria-label="Navigasi Utama Mobile"
            className="lg:hidden fixed bottom-2.5 left-3 right-3 z-40 max-w-lg mx-auto no-print"
            style={{
              filter: 'drop-shadow(0 8px 22px rgba(30, 41, 59, 0.14))',
              paddingBottom: 'env(safe-area-inset-bottom)',
            }}
          >
            <div className="relative h-[64px]">
              {/* Sliding SVG Concave Notch Surface — 100% GPU translate3d */}
              <div className="absolute inset-0 rounded-[22px] overflow-hidden pointer-events-none">
                <motion.div
                  className="relative w-full h-full will-change-transform"
                  initial={false}
                  animate={{ x: `${activeTabIdx * 20 + 10}%` }}
                  transition={{ type: 'spring', stiffness: 460, damping: 28, mass: 0.68 }}
                >
                  <div
                    className="absolute top-0 bottom-0 flex"
                    style={{
                      left: 'calc(-100% - 35px)',
                      width: 'calc(200% + 70px)',
                    }}
                  >
                    <div className="flex-1 h-full bg-white" />
                    <svg
                      width="70"
                      height="64"
                      viewBox="0 0 70 64"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="shrink-0 h-full block"
                      aria-hidden="true"
                    >
                      <path
                        d="M0 0H3C8 0 10.5 3.5 12 9.5C15 21.5 23.5 28.5 35 28.5C46.5 28.5 55 21.5 58 9.5C59.5 3.5 62 0 67 0H70V64H0V0Z"
                        fill="#FFFFFF"
                      />
                    </svg>
                    <div className="flex-1 h-full bg-white" />
                  </div>
                </motion.div>
              </div>

              {/* Floating Circular Active Bubble — 100% GPU translate3d */}
              <motion.div
                className="pointer-events-none absolute -top-[19px] left-0 w-full z-20 will-change-transform"
                initial={false}
                animate={{ x: `${activeTabIdx * 20 + 10}%` }}
                transition={{ type: 'spring', stiffness: 460, damping: 28, mass: 0.68 }}
              >
                <div className="-ml-[22px] w-[44px] h-[44px] rounded-full bg-white border-[2.5px] border-[#4338CA] shadow-[0_8px_20px_rgba(67,56,202,0.32)] flex items-center justify-center">
                  <motion.div
                    key={activeTabIdx}
                    initial={{ scale: 0.45, y: 7, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 22 }}
                  >
                    <ActiveIcon className="w-5 h-5 text-[#4338CA] stroke-[2.2] fill-[#4338CA]/15" />
                  </motion.div>
                </div>
              </motion.div>

              {/* 5 Interactive Tab Destinations */}
              <div className="relative z-10 grid grid-cols-5 h-full">
                {mobileTabs.map((tab, idx) => {
                  const Icon = tab.icon;
                  const isActive = idx === activeTabIdx;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={tab.onClick}
                      className="min-h-[56px] flex flex-col items-center justify-end pb-2.5 gap-1 whitespace-nowrap focus:outline-none active:scale-95 transition-transform"
                    >
                      {isActive ? (
                        <span className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Icon className="w-5 h-5 text-slate-500 stroke-[1.75]" />
                      )}
                      <span
                        className={`text-[10.5px] leading-none transition-colors ${
                          isActive ? 'font-bold text-[#0F172A]' : 'font-medium text-slate-500'
                        }`}
                      >
                        {tab.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </nav>
        );
      })()}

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

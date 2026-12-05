import React, { useMemo, useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  ClipboardCheck,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderDown,
  PackageCheck,
  QrCode,
  Settings,
  Trash2,
  Truck,
  UserCheck,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { useSipkjStore } from '../store/useSipkjStore';
import {
  AdminMenuKey,
  KATEGORI_LIMBAH_LIST,
  KATEGORI_SASARAN_LIST,
  hitungPorsiDariRincian,
} from '../types/sipkj';
import {
  currentMonthISO,
  formatAngka,
  formatDesimal,
  formatTanggalSingkatID,
  todayISO,
} from '../utils/formatters';
import { AnimatedNumber, ParallaxContainer, ScrollReveal } from '../components/ScrollEffects';

interface DashboardPageProps {
  onNavigate: (menu: AdminMenuKey) => void;
  onOpenVolunteer: (route: '#/relawan/penerimaan-barang' | '#/relawan/limbah') => void;
  onOpenAllMenus?: () => void;
  onOpenQrModal?: () => void;
}

const RingProgress: React.FC<{ percent: number; color: string; label: string }> = ({
  percent,
  color,
  label,
}) => {
  const r = 24;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const offset = c - (clamped / 100) * c;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative w-14 h-14 flex items-center justify-center">
        <svg className="w-14 h-14 -rotate-90" viewBox="0 0 60 60">
          <circle cx="30" cy="30" r={r} fill="none" stroke="#EAF1FF" strokeWidth="5.5" />
          <motion.circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          />
        </svg>
        <span className="absolute text-xs font-bold font-tabular text-[#0F172A]">
          {clamped}%
        </span>
      </div>
      <span className="text-[11px] font-medium text-slate-600 text-center">{label}</span>
    </div>
  );
};

const IsometricSppgSvg: React.FC = () => (
  <motion.svg
    viewBox="0 0 120 92"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-[72px] h-[56px] shrink-0 select-none"
    aria-hidden="true"
    animate={{ y: [0, -3, 0] }}
    transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
  >
    <path d="M60 84L10 60L60 36L110 60L60 84Z" fill="white" fillOpacity="0.18" />
    <path d="M60 79L18 59L60 39L102 59L60 79Z" fill="white" fillOpacity="0.28" />
    <path d="M38 56V22L56 13V47L38 56Z" fill="#DBEAFE" />
    <path d="M56 13L74 22V56L56 47V13Z" fill="#BFDBFE" />
    <path d="M56 13L74 22L56 31L38 22L56 13Z" fill="#FFFFFF" />
    <path d="M43 27L52 22.5V27L43 31.5V27Z" fill="#2563EB" fillOpacity="0.6" />
    <path d="M43 35L52 30.5V35L43 39.5V35Z" fill="#2563EB" fillOpacity="0.6" />
    <path d="M43 43L52 38.5V43L43 47.5V43Z" fill="#2563EB" fillOpacity="0.6" />
    <path d="M60 22.5L69 27V31.5L60 27V22.5Z" fill="#1D4ED8" fillOpacity="0.5" />
    <path d="M60 30.5L69 35V39.5L60 35V30.5Z" fill="#1D4ED8" fillOpacity="0.5" />
    <path d="M60 38.5L69 43V47.5L60 43V38.5Z" fill="#1D4ED8" fillOpacity="0.5" />
    <path d="M68 62V36L82 29V55L68 62Z" fill="#F8FAFC" />
    <path d="M82 29L94 35V61L82 55V29Z" fill="#BAE6FD" />
    <path d="M82 29L94 35L82 41L68 35L82 29Z" fill="#FFFFFF" />
    <circle cx="28" cy="54" r="6" fill="#4ADE80" />
    <circle cx="25" cy="57" r="4.5" fill="#22C55E" />
    <circle cx="96" cy="56" r="5.5" fill="#4ADE80" />
    <circle cx="99" cy="59" r="4" fill="#22C55E" />
  </motion.svg>
);

function getSapaanWaktu(): string {
  const jam = new Date().getHours();
  if (jam >= 4 && jam < 11) return 'Selamat Pagi,';
  if (jam >= 11 && jam < 15) return 'Selamat Siang,';
  if (jam >= 15 && jam < 19) return 'Selamat Sore,';
  return 'Selamat Malam,';
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onOpenVolunteer,
  onOpenAllMenus,
  onOpenQrModal,
}) => {
  const { db } = useSipkjStore();
  const [trendMode, setTrendMode] = useState<'harian' | 'bulanan'>('harian');
  const [showBesar, setShowBesar] = useState(true);
  const [showKecil, setShowKecil] = useState(true);

  const mobileHeroRef = useRef<HTMLElement>(null);
  const { scrollYProgress: heroScroll } = useScroll({
    target: mobileHeroRef,
    offset: ['start start', 'end start'],
  });
  const heroArtY = useSpring(useTransform(heroScroll, [0, 1], [0, 28]), {
    stiffness: 180,
    damping: 26,
  });
  const heroArtScale = useSpring(useTransform(heroScroll, [0, 1], [1, 0.9]), {
    stiffness: 180,
    damping: 26,
  });
  const heroTextY = useSpring(useTransform(heroScroll, [0, 1], [0, 14]), {
    stiffness: 200,
    damping: 28,
  });
  const heroGlowScale = useTransform(heroScroll, [0, 1], [1, 1.35]);
  const heroGlowY = useTransform(heroScroll, [0, 1], [0, -24]);

  const today = todayISO();
  const currentMonth = currentMonthISO();

  const summary = useMemo(() => {
    let totalBesar = 0;
    let totalKecil = 0;
    let totalSekolah = 0;
    let totalPosyandu = 0;
    let sekolahUnitCount = 0;
    let posyanduUnitCount = 0;

    db.instansi.forEach((inst) => {
      const calc = hitungPorsiDariRincian(inst.rincian);
      totalBesar += calc.porsiBesar;
      totalKecil += calc.porsiKecil;
      if (inst.jenis === 'Sekolah') {
        totalSekolah += calc.totalPenerima;
        sekolahUnitCount += 1;
      } else {
        totalPosyandu += calc.totalPenerima;
        posyanduUnitCount += 1;
      }
    });

    const totalPenerima = totalBesar + totalKecil;
    const pctBesar = totalPenerima > 0 ? (totalBesar / totalPenerima) * 100 : 0;
    const pctKecil = totalPenerima > 0 ? (totalKecil / totalPenerima) * 100 : 0;
    const pctSekolah = totalPenerima > 0 ? (totalSekolah / totalPenerima) * 100 : 0;

    const driverAktif = db.drivers.filter((d) => d.aktif).length;
    const suratJalanHariIni = db.suratJalan.filter((s) => s.tanggal === today).length;
    const penerimaanBulanIni = db.penerimaanBarang.filter((p) =>
      p.tanggal.startsWith(currentMonth)
    ).length;
    const limbahBulanIniKg = db.dataLimbah
      .filter((l) => l.tanggal.startsWith(currentMonth))
      .reduce((acc, item) => acc + item.totalBeratKg, 0);

    return {
      totalPenerima,
      totalBesar,
      totalKecil,
      totalSekolah,
      totalPosyandu,
      sekolahUnitCount,
      posyanduUnitCount,
      pctBesar,
      pctKecil,
      pctSekolah,
      driverAktif,
      suratJalanHariIni,
      penerimaanBulanIni,
      limbahBulanIniKg,
    };
  }, [db.instansi, db.drivers, db.suratJalan, db.penerimaanBarang, db.dataLimbah, today, currentMonth]);

  const chartKategoriData = useMemo(() => {
    return KATEGORI_SASARAN_LIST.map((kat) => {
      const jumlah = db.instansi.reduce((acc, inst) => acc + (inst.rincian[kat.kode] || 0), 0);
      return {
        kategori: kat.label.replace(' (Ibu Hamil)', '').replace(' (Ibu Menyusui)', ''),
        porsiBesar: kat.porsi === 'Besar' ? jumlah : 0,
        porsiKecil: kat.porsi === 'Kecil' ? jumlah : 0,
      };
    });
  }, [db.instansi]);

  const chartTrenData = useMemo(() => {
    const map = new Map<string, { label: string; porsiBesar: number; porsiKecil: number }>();
    const sorted = [...db.popRecords].sort((a, b) =>
      (a.tanggal || '').localeCompare(b.tanggal || '')
    );

    sorted.forEach((rec) => {
      const tgl = rec.tanggal || today;
      const key = trendMode === 'harian' ? tgl : tgl.slice(0, 7);
      const existing = map.get(key) || {
        label: trendMode === 'harian' ? formatTanggalSingkatID(key) : key,
        porsiBesar: 0,
        porsiKecil: 0,
      };
      existing.porsiBesar += rec.porsiBesar;
      existing.porsiKecil += rec.porsiKecil;
      map.set(key, existing);
    });

    return Array.from(map.values());
  }, [db.popRecords, trendMode, today]);

  const chartLimbahData = useMemo(() => {
    const bulanItems = db.dataLimbah.filter((l) => l.tanggal.startsWith(currentMonth));
    return KATEGORI_LIMBAH_LIST.map((kat) => {
      const totalKg = bulanItems.reduce(
        (acc, item) => acc + (item.kategori[kat.key]?.beratKg || 0),
        0
      );
      return {
        kategori: kat.label,
        beratKg: Number(totalKg.toFixed(1)),
      };
    });
  }, [db.dataLimbah, currentMonth]);

  const aktivitasTerbaru = useMemo(() => {
    const barang = db.penerimaanBarang.map((b) => ({
      id: b.id,
      tipe: 'Penerimaan Barang' as const,
      tanggal: b.tanggal,
      waktu: b.createdAt,
      judul: b.deskripsi,
      detail: `${b.jumlah} ${b.satuan} · ${b.petugas || 'Relawan'}`,
      sumber: b.sumber,
      menu: 'penerimaan-barang' as AdminMenuKey,
    }));
    const limbah = db.dataLimbah.map((l) => ({
      id: l.id,
      tipe: 'Data Limbah' as const,
      tanggal: l.tanggal,
      waktu: l.createdAt,
      judul: `Total Limbah ${formatDesimal(l.totalBeratKg, 1)} kg`,
      detail: `${l.petugas || 'Relawan Kebersihan'} · 5 kategori tercatat`,
      sumber: l.sumber,
      menu: 'limbah' as AdminMenuKey,
    }));
    return [...barang, ...limbah]
      .sort((a, b) => (b.waktu || b.tanggal).localeCompare(a.waktu || a.tanggal))
      .slice(0, 5);
  }, [db.penerimaanBarang, db.dataLimbah]);

  const kpiCards = [
    {
      title: 'Total Penerima Manfaat',
      mobileTitle: 'Penerima Manfaat',
      renderValue: () => <AnimatedNumber value={summary.totalPenerima} formatter={formatAngka} />,
      sub: `Besar ${formatAngka(summary.totalBesar)} · Kecil ${formatAngka(summary.totalKecil)}`,
      bg: 'bg-gradient-to-br from-[#1E40AF] via-[#1D4ED8] to-[#3B82F6]',
      shadow: 'shadow-[0_12px_28px_rgba(29,78,216,0.28)]',
      mobileTint: 'bg-blue-50 text-[#1D4ED8]',
      icon: Users,
      onClick: () => onNavigate('penerima'),
    },
    {
      title: 'Sekolah vs Posyandu',
      mobileTitle: 'Sekolah & Posyandu',
      renderValue: () => (
        <>
          <AnimatedNumber value={summary.totalSekolah} formatter={formatAngka} /> /{' '}
          <AnimatedNumber value={summary.totalPosyandu} formatter={formatAngka} />
        </>
      ),
      sub: `${summary.sekolahUnitCount} Sekolah · ${summary.posyanduUnitCount} Posyandu`,
      bg: 'bg-gradient-to-br from-[#0284C7] via-[#0EA5E9] to-[#38BDF8]',
      shadow: 'shadow-[0_12px_28px_rgba(2,132,199,0.26)]',
      mobileTint: 'bg-sky-50 text-[#0284C7]',
      icon: ClipboardCheck,
      onClick: () => onNavigate('pop'),
    },
    {
      title: 'Surat Jalan & Driver',
      mobileTitle: 'Surat Jalan',
      renderValue: () => (
        <>
          <AnimatedNumber value={summary.suratJalanHariIni} formatter={formatAngka} /> Surat
        </>
      ),
      sub: `${summary.driverAktif} driver aktif bertugas`,
      bg: 'bg-gradient-to-br from-[#059669] via-[#10B981] to-[#34D399]',
      shadow: 'shadow-[0_12px_28px_rgba(5,150,105,0.26)]',
      mobileTint: 'bg-emerald-50 text-[#059669]',
      icon: Truck,
      onClick: () => onNavigate('driver'),
    },
    {
      title: 'Logistik & Limbah',
      mobileTitle: 'Logistik & Limbah',
      renderValue: () => (
        <>
          <AnimatedNumber value={summary.penerimaanBulanIni} formatter={formatAngka} /> Masuk
        </>
      ),
      sub: `Limbah bulan ini ${formatDesimal(summary.limbahBulanIniKg, 1)} kg`,
      bg: 'bg-gradient-to-br from-[#0D9488] via-[#14B8A6] to-[#2DD4BF]',
      shadow: 'shadow-[0_12px_28px_rgba(13,148,136,0.25)]',
      mobileTint: 'bg-teal-50 text-[#0D9488]',
      icon: PackageCheck,
      onClick: () => onNavigate('penerimaan-barang'),
    },
  ];

  const mobileMenuShortcuts: {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    tint: string;
    onClick: () => void;
  }[] = [
    {
      label: 'Data PM',
      icon: Users,
      tint: 'bg-blue-50 text-[#1D4ED8]',
      onClick: () => onNavigate('penerima'),
    },
    {
      label: 'Data BNBA',
      icon: FileSpreadsheet,
      tint: 'bg-cyan-50 text-[#0891B2]',
      onClick: () => onNavigate('bnba'),
    },
    {
      label: 'Isi POP',
      icon: ClipboardCheck,
      tint: 'bg-sky-50 text-[#0284C7]',
      onClick: () => onNavigate('pop'),
    },
    {
      label: 'Surat Jalan',
      icon: Truck,
      tint: 'bg-emerald-50 text-[#059669]',
      onClick: () => onNavigate('driver'),
    },
    {
      label: 'Barang',
      icon: PackageCheck,
      tint: 'bg-indigo-50 text-[#4338CA]',
      onClick: () => onNavigate('penerimaan-barang'),
    },
    {
      label: 'Limbah',
      icon: Trash2,
      tint: 'bg-amber-50 text-amber-600',
      onClick: () => onNavigate('limbah'),
    },
    {
      label: 'Data PIC',
      icon: UserCheck,
      tint: 'bg-rose-50 text-rose-600',
      onClick: () => onNavigate('pic'),
    },
    {
      label: 'Menu Harian',
      icon: UtensilsCrossed,
      tint: 'bg-teal-50 text-[#0D9488]',
      onClick: () => onNavigate('menu-harian'),
    },
    {
      label: 'Buat Surat',
      icon: FileText,
      tint: 'bg-violet-50 text-violet-600',
      onClick: () => onNavigate('surat'),
    },
    {
      label: 'Laporan',
      icon: FolderDown,
      tint: 'bg-blue-50 text-[#1E40AF]',
      onClick: () => onNavigate('pusat-laporan'),
    },
    {
      label: 'QR Relawan',
      icon: QrCode,
      tint: 'bg-emerald-50 text-[#059669]',
      onClick: () => (onOpenQrModal ? onOpenQrModal() : onOpenVolunteer('#/relawan/penerimaan-barang')),
    },
    {
      label: 'Pengaturan',
      icon: Settings,
      tint: 'bg-slate-100 text-slate-700',
      onClick: () => onNavigate('pengaturan'),
    },
  ];

  return (
    <>
      {/* =================================================================
          MOBILE DASHBOARD (< lg) — Original SIPKJ Ocean-Blue Mobile View
         ================================================================= */}
      <div className="lg:hidden space-y-2.5 min-w-0">
        {/* Compact Ocean-Blue Hero Banner with Isometric SPPG SVG & Scroll Parallax */}
        <motion.section
          ref={mobileHeroRef}
          initial={{ opacity: 0, y: 12, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="relative overflow-hidden rounded-[18px] bg-gradient-to-br from-[#0F296B] via-[#1D4ED8] to-[#0284C7] text-white px-3.5 py-3 shadow-[0_10px_24px_rgba(29,78,216,0.24)]"
        >
          <motion.div
            aria-hidden="true"
            style={{ scale: heroGlowScale, y: heroGlowY }}
            className="pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full bg-sky-300/25 blur-2xl will-change-transform animate-sipkj-float"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 -left-10 w-32 h-32 rounded-full bg-cyan-300/15 blur-2xl animate-sipkj-float"
          />
          <div className="relative z-10 flex items-center justify-between gap-2.5">
            <motion.div style={{ y: heroTextY }} className="min-w-0 flex-1 will-change-transform">
              <div className="text-[10.5px] font-medium text-sky-100/90 leading-none">
                {getSapaanWaktu()}
              </div>
              <h2 className="font-display text-[15px] font-bold text-white leading-tight truncate mt-0.5">
                {db.profil.kepalaSppg}
              </h2>
              <p className="text-[10px] text-blue-100/90 truncate mt-0.5">
                {db.profil.namaInstansi} · ID {db.profil.idSppg || 'GGT329QB'}
              </p>

              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.93 }}
                  onClick={() => onNavigate('pop')}
                  className="px-2.5 py-1.5 rounded-lg bg-white text-[#1D4ED8] text-[11px] font-bold shadow-xs whitespace-nowrap"
                >
                  Isi POP Hari Ini
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.93 }}
                  onClick={() => onNavigate('driver')}
                  className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold backdrop-blur-xs whitespace-nowrap"
                >
                  Surat Jalan
                </motion.button>
              </div>
            </motion.div>

            <motion.div style={{ y: heroArtY, scale: heroArtScale }} className="will-change-transform">
              <IsometricSppgSvg />
            </motion.div>
          </div>
        </motion.section>

        {/* Seamless Compact 2x2 KPI Summary Cards */}
        <section className="grid grid-cols-2 gap-2">
          {kpiCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.button
                key={card.title}
                type="button"
                onClick={card.onClick}
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 340,
                  damping: 26,
                  delay: 0.04 + idx * 0.035,
                }}
                whileHover={{ y: -2, scale: 1.015 }}
                whileTap={{ scale: 0.96 }}
                className="bg-white border border-blue-100/80 shadow-[0_3px_12px_rgba(15,41,107,0.04)] rounded-2xl px-2.5 py-2 flex items-center gap-2 text-left hover:bg-blue-50/40 min-w-0 will-change-transform"
              >
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${card.mobileTint}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-medium text-slate-500 truncate leading-tight">
                    {card.mobileTitle}
                  </div>
                  <div className="font-display text-[14.5px] font-bold tracking-tight text-[#0F172A] font-tabular leading-tight truncate mt-0.5">
                    {card.renderValue()}
                  </div>
                  <div className="text-[9.5px] text-slate-400 font-tabular truncate leading-tight">
                    {card.sub}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </section>

        {/* Menu SIPKJ (Above Komposisi, Visible Immediately Without Scrolling) */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 26, delay: 0.14 }}
          className="sipkj-card p-3"
        >
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-display text-[13px] font-bold text-[#0F172A]">Menu SIPKJ</h3>
            <button
              type="button"
              onClick={() => (onOpenAllMenus ? onOpenAllMenus() : onNavigate('pusat-laporan'))}
              className="text-[11px] font-semibold text-[#1D4ED8]"
            >
              Lihat Semua
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {mobileMenuShortcuts.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 380,
                    damping: 25,
                    delay: 0.12 + Math.min(idx * 0.018, 0.18),
                  }}
                  whileHover={{ y: -2, scale: 1.03 }}
                  whileTap={{ scale: 0.92 }}
                  className="min-h-[56px] p-1.5 rounded-xl bg-[#F4F8FF] hover:bg-blue-50 border border-blue-100/70 flex flex-col items-center justify-center gap-1 text-center will-change-transform"
                >
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${item.tint}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[9.5px] font-semibold text-[#0F172A] leading-tight line-clamp-1">
                    {item.label}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </motion.section>

        {/* Komposisi Porsi Rings */}
        <section className="sipkj-card p-3.5">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0F172A]">
                Komposisi Porsi &amp; Layanan
              </h3>
              <p className="text-[11px] text-slate-500">
                Total {formatAngka(summary.totalPenerima)} jiwa ({summary.sekolahUnitCount} Sek ·{' '}
                {summary.posyanduUnitCount} Pos)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('penerima')}
              className="text-[11px] font-semibold text-[#1D4ED8] whitespace-nowrap"
            >
              Kelola PM
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <RingProgress percent={summary.pctBesar} color="#1D4ED8" label="Porsi Besar" />
            <RingProgress percent={summary.pctKecil} color="#0EA5E9" label="Porsi Kecil" />
            <RingProgress percent={summary.pctSekolah} color="#10B981" label="Sekolah" />
          </div>
        </section>

        {/* Statistik Distribusi POP (Mobile) */}
        <ScrollReveal yOffset={16}>
        <section className="sipkj-card p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0F172A]">
                Statistik Distribusi POP
              </h3>
              <p className="text-[11px] text-slate-500">
                Porsi Besar &amp; Kecil ({trendMode === 'harian' ? 'Harian' : 'Bulanan'})
              </p>
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-[#EAF1FF] rounded-full">
              <button
                type="button"
                onClick={() => setTrendMode('harian')}
                className={`px-2.5 py-1 text-[10.5px] font-semibold rounded-full transition-all whitespace-nowrap ${
                  trendMode === 'harian'
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Harian
              </button>
              <button
                type="button"
                onClick={() => setTrendMode('bulanan')}
                className={`px-2.5 py-1 text-[10.5px] font-semibold rounded-full transition-all whitespace-nowrap ${
                  trendMode === 'bulanan'
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Bulanan
              </button>
            </div>
          </div>
          <div className="h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartTrenData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="mobGradBesar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.26} />
                    <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="mobGradKecil" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #DBEAFE',
                    fontSize: '11px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="porsiBesar"
                  name="Porsi Besar"
                  stroke="#1D4ED8"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#mobGradBesar)"
                />
                <Area
                  type="monotone"
                  dataKey="porsiKecil"
                  name="Porsi Kecil"
                  stroke="#0EA5E9"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#mobGradKecil)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        </ScrollReveal>

        {/* Aktivitas Terbaru & Shortcut Relawan */}
        <ScrollReveal yOffset={18} delay={0.04}>
        <section className="sipkj-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-bold text-[#0F172A]">Aktivitas Terbaru</h3>
            <button
              type="button"
              onClick={() => onNavigate('penerimaan-barang')}
              className="text-[11px] font-semibold text-[#1D4ED8]"
            >
              Lihat Semua
            </button>
          </div>

          <div className="space-y-3">
            {aktivitasTerbaru.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400">
                Belum ada aktivitas tercatat.
              </div>
            ) : (
              aktivitasTerbaru.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => onNavigate(act.menu)}
                  className="w-full flex items-start gap-2.5 text-left"
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      act.tipe === 'Penerimaan Barang'
                        ? 'bg-blue-50 text-[#1D4ED8]'
                        : 'bg-emerald-50 text-[#059669]'
                    }`}
                  >
                    {act.tipe === 'Penerimaan Barang' ? (
                      <PackageCheck className="w-4 h-4" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#0F172A] truncate">{act.judul}</div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">{act.detail}</div>
                  </div>
                  <span className="text-[10px] font-tabular text-slate-400 whitespace-nowrap shrink-0 mt-0.5">
                    {formatTanggalSingkatID(act.tanggal)}
                  </span>
                </button>
              ))
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenVolunteer('#/relawan/penerimaan-barang')}
              className="min-h-[44px] px-3 rounded-xl border border-blue-100 bg-[#F4F8FF] text-[11px] font-semibold text-[#1D4ED8] flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Relawan Barang</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenVolunteer('#/relawan/limbah')}
              className="min-h-[44px] px-3 rounded-xl border border-emerald-100 bg-emerald-50/50 text-[11px] font-semibold text-[#059669] flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Relawan Limbah</span>
            </button>
          </div>
        </section>
        </ScrollReveal>
      </div>

      {/* =================================================================
          DESKTOP DASHBOARD (lg+)
         ================================================================= */}
      <div className="hidden lg:block space-y-6">
        {/* 4 Gradient KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {kpiCards.map((card, index) => {
            const Icon = card.icon;
            return (
              <motion.button
                key={card.title}
                type="button"
                onClick={card.onClick}
                initial={{ opacity: 0, y: 20, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 320,
                  damping: 25,
                  delay: index * 0.055,
                }}
                whileHover={{ y: -6, scale: 1.02, transition: { type: 'spring', stiffness: 400, damping: 22 } }}
                whileTap={{ scale: 0.975 }}
                className={`group relative overflow-hidden ${card.bg} ${card.shadow} text-white rounded-[22px] p-5 flex items-center gap-4 text-left cursor-pointer will-change-transform`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-white/15 blur-xl group-hover:scale-150 transition-transform duration-500"
                />
                <div className="relative z-10 w-13 h-13 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0 group-hover:scale-108 transition-transform duration-300">
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <div className="relative z-10 min-w-0 flex-1">
                  <div className="text-xs font-medium text-white/85 truncate">{card.title}</div>
                  <div className="font-display text-2xl sm:text-[26px] font-bold tracking-tight mt-0.5 font-tabular leading-tight truncate">
                    {card.renderValue()}
                  </div>
                  <div className="text-[11px] text-white/90 mt-1 font-tabular truncate">
                    {card.sub}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </section>

        {/* Main Middle Section */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left Card */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 26, delay: 0.14 }}
            className="xl:col-span-4 sipkj-card p-6 flex flex-col justify-between gap-5 will-change-transform"
          >
            <div className="text-center space-y-3">
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                <motion.div
                  aria-hidden="true"
                  animate={{ scale: [1, 1.12, 1], opacity: [0.35, 0.75, 0.35] }}
                  transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute inset-0 rounded-full bg-blue-400/20 blur-md will-change-transform"
                />
                <svg className="relative w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                  <circle cx="40" cy="40" r="35" fill="none" stroke="#EAF1FF" strokeWidth="5" />
                  <motion.circle
                    cx="40"
                    cy="40"
                    r="35"
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray="220"
                    initial={{ strokeDashoffset: 220 }}
                    animate={{ strokeDashoffset: 44 }}
                    transition={{ duration: 1, ease: 'easeOut' }}
                  />
                </svg>
                <img
                  src={db.profil.logoDataUrl || '/bgn-logo.svg'}
                  alt="Logo BGN"
                  className="absolute w-14 h-14 rounded-full object-contain bg-white p-1 shadow-md"
                />
              </div>

              <div>
                <h2 className="font-display text-base font-bold text-[#0F172A]">SIPKJ</h2>
                <p className="text-xs text-slate-500">
                  {db.profil.kepalaSppg} · ID {db.profil.idSppg || 'GGT329QB'}
                </p>
              </div>

              {/* 3 Mini Progress Rings */}
              <div className="grid grid-cols-3 gap-2 pt-2">
                <RingProgress percent={summary.pctBesar} color="#1D4ED8" label="Porsi Besar" />
                <RingProgress percent={summary.pctKecil} color="#0EA5E9" label="Porsi Kecil" />
                <RingProgress percent={summary.pctSekolah} color="#10B981" label="Sekolah" />
              </div>
            </div>

            {/* Recent Activities */}
            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-sm font-bold text-[#0F172A]">Aktivitas Terbaru</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('penerimaan-barang')}
                  className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                >
                  Lihat Semua
                </button>
              </div>

              <div className="space-y-3">
                {aktivitasTerbaru.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Belum ada aktivitas tercatat.
                  </div>
                ) : (
                  aktivitasTerbaru.map((act) => (
                    <div key={act.id} className="flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          act.tipe === 'Penerimaan Barang'
                            ? 'bg-blue-50 text-[#1D4ED8]'
                            : 'bg-emerald-50 text-[#059669]'
                        }`}
                      >
                        {act.tipe === 'Penerimaan Barang' ? (
                          <PackageCheck className="w-4 h-4" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[#0F172A] truncate">
                          {act.judul}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {act.detail}
                        </div>
                      </div>
                      <span className="text-[10px] font-tabular text-slate-400 whitespace-nowrap shrink-0 mt-0.5">
                        {formatTanggalSingkatID(act.tanggal)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </motion.div>

          {/* Right Card: Smooth Spline Area Chart */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.24 }}
            className="xl:col-span-8 sipkj-card p-6 flex flex-col justify-between"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="font-display text-base font-bold text-[#0F172A]">
                  Statistik Distribusi POP
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tren penyaluran Porsi Besar & Porsi Kecil ke Sekolah dan Posyandu
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowBesar((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700"
                >
                  <span>Porsi Besar</span>
                  <span
                    className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                      showBesar ? 'bg-[#1D4ED8] justify-end' : 'bg-slate-200 justify-start'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowKecil((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700"
                >
                  <span>Porsi Kecil</span>
                  <span
                    className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                      showKecil ? 'bg-[#0EA5E9] justify-end' : 'bg-slate-200 justify-start'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                  </span>
                </button>

                <div className="flex items-center gap-1 p-1 bg-[#EAF1FF] rounded-full">
                  <button
                    type="button"
                    onClick={() => setTrendMode('harian')}
                    className={`px-3 py-1 text-xs font-semibold rounded-full transition-all whitespace-nowrap ${
                      trendMode === 'harian'
                        ? 'bg-white text-[#1D4ED8] shadow-xs'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    Harian
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendMode('bulanan')}
                    className={`px-3 py-1 text-xs font-semibold rounded-full transition-all whitespace-nowrap ${
                      trendMode === 'bulanan'
                        ? 'bg-white text-[#1D4ED8] shadow-xs'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    Bulanan
                  </button>
                </div>
              </div>
            </div>

            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartTrenData} margin={{ top: 10, right: 14, left: 0, bottom: 10 }}>
                  <defs>
                    <linearGradient id="gradBesar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.26} />
                      <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradKecil" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.24} />
                      <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid #DBEAFE',
                      boxShadow: '0 10px 25px rgba(15,41,107,0.08)',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {showBesar && (
                    <Area
                      type="monotone"
                      dataKey="porsiBesar"
                      name="Porsi Besar"
                      stroke="#1D4ED8"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#gradBesar)"
                      dot={{ r: 4, fill: '#1D4ED8', strokeWidth: 2, stroke: '#fff' }}
                      activeDot={{ r: 6 }}
                    />
                  )}
                  {showKecil && (
                    <Area
                      type="monotone"
                      dataKey="porsiKecil"
                      name="Porsi Kecil"
                      stroke="#0EA5E9"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#gradKecil)"
                      dot={{ r: 4, fill: '#0EA5E9', strokeWidth: 2, stroke: '#fff' }}
                      activeDot={{ r: 6 }}
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </motion.div>
        </section>

        {/* Bottom Row with Scroll Reveal & Gentle Parallax Layering */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7">
            <ScrollReveal yOffset={24}>
              <ParallaxContainer offset={16} scaleEffect>
                <div className="sipkj-card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="font-display text-base font-bold text-[#0F172A]">
                        Perbandingan Porsi Besar vs Kecil per Jenjang
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        TK, SD 1–3 & Balita = Porsi Kecil · SD 4–6 ke atas, Guru, Bumil & Busui = Porsi Besar
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('penerima')}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <span>Kelola PM</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="h-[280px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartKategoriData} margin={{ top: 10, right: 12, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis
                          dataKey="kategori"
                          tick={{ fontSize: 11, fill: '#64748B' }}
                          interval={0}
                          angle={-15}
                          textAnchor="end"
                          height={50}
                        />
                        <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '14px',
                            border: '1px solid #DBEAFE',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar dataKey="porsiBesar" name="Porsi Besar" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="porsiKecil" name="Porsi Kecil" fill="#0EA5E9" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </ParallaxContainer>
            </ScrollReveal>
          </div>

          <div className="xl:col-span-5">
            <ScrollReveal yOffset={28} delay={0.06}>
              <ParallaxContainer offset={-16} scaleEffect>
                <div className="sipkj-card p-6 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div>
                        <h2 className="font-display text-base font-bold text-[#0F172A]">
                          Data Limbah Bulanan (kg)
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Akumulasi penimbangan 5 kategori limbah bulan ini
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('limbah')}
                        className="text-xs font-semibold text-[#1D4ED8] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <span>Detail</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="h-[210px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartLimbahData} margin={{ top: 8, right: 10, left: 0, bottom: 6 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                          <XAxis dataKey="kategori" tick={{ fontSize: 10.5, fill: '#64748B' }} />
                          <YAxis tick={{ fontSize: 10.5, fill: '#64748B' }} unit=" kg" />
                          <Tooltip
                            formatter={(value) => [`${formatDesimal(Number(value) || 0, 1)} kg`, 'Total Berat']}
                            contentStyle={{
                              borderRadius: '14px',
                              border: '1px solid #DBEAFE',
                              fontSize: '12px',
                            }}
                          />
                          <Bar dataKey="beratKg" name="Berat (kg)" fill="#10B981" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Aksi Cepat */}
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('pop')}
                      className="px-3.5 py-2 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
                    >
                      Isi POP Hari Ini
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('driver')}
                      className="px-3.5 py-2 rounded-xl border border-blue-100 bg-[#F4F8FF] hover:bg-blue-50 text-xs font-semibold text-[#0F172A] transition-colors whitespace-nowrap"
                    >
                      Surat Jalan & Driver
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenVolunteer('#/relawan/penerimaan-barang')}
                      className="px-3 py-2 rounded-xl border border-blue-100 bg-white hover:bg-blue-50 text-xs font-medium text-[#1D4ED8] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Relawan Barang</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenVolunteer('#/relawan/limbah')}
                      className="px-3 py-2 rounded-xl border border-emerald-100 bg-white hover:bg-emerald-50 text-xs font-medium text-[#059669] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Relawan Limbah</span>
                    </button>
                  </div>
                </div>
              </ParallaxContainer>
            </ScrollReveal>
          </div>
        </section>
      </div>
    </>
  );
};

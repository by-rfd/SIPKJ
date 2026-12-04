import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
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
  Building2,
  ClipboardCheck,
  ExternalLink,
  FileSpreadsheet,
  FolderDown,
  PackageCheck,
  Trash2,
  Truck,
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
  formatHariTanggalID,
  formatTanggalSingkatID,
  todayISO,
} from '../utils/formatters';

interface DashboardPageProps {
  onNavigate: (menu: AdminMenuKey) => void;
  onOpenVolunteer: (route: '#/relawan/penerimaan-barang' | '#/relawan/limbah') => void;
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
    className="w-28 h-22 shrink-0 select-none"
    aria-hidden="true"
    animate={{ y: [0, -3.5, 0] }}
    transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
  >
    {/* Ground Diamond Base */}
    <path d="M60 84L10 60L60 36L110 60L60 84Z" fill="white" fillOpacity="0.18" />
    <path d="M60 79L18 59L60 39L102 59L60 79Z" fill="white" fillOpacity="0.28" />
    {/* Main Tall Building Left */}
    <path d="M38 56V22L56 13V47L38 56Z" fill="#DBEAFE" />
    <path d="M56 13L74 22V56L56 47V13Z" fill="#BFDBFE" />
    <path d="M56 13L74 22L56 31L38 22L56 13Z" fill="#FFFFFF" />
    {/* Windows Main Building */}
    <path d="M43 27L52 22.5V27L43 31.5V27Z" fill="#2563EB" fillOpacity="0.6" />
    <path d="M43 35L52 30.5V35L43 39.5V35Z" fill="#2563EB" fillOpacity="0.6" />
    <path d="M43 43L52 38.5V43L43 47.5V43Z" fill="#2563EB" fillOpacity="0.6" />
    <path d="M60 22.5L69 27V31.5L60 27V22.5Z" fill="#1D4ED8" fillOpacity="0.5" />
    <path d="M60 30.5L69 35V39.5L60 35V30.5Z" fill="#1D4ED8" fillOpacity="0.5" />
    <path d="M60 38.5L69 43V47.5L60 43V38.5Z" fill="#1D4ED8" fillOpacity="0.5" />
    {/* Side Wing Building */}
    <path d="M68 62V36L82 29V55L68 62Z" fill="#F8FAFC" />
    <path d="M82 29L94 35V61L82 55V29Z" fill="#BAE6FD" />
    <path d="M82 29L94 35L82 41L68 35L82 29Z" fill="#FFFFFF" />
    {/* Trees */}
    <circle cx="28" cy="54" r="6" fill="#4ADE80" />
    <circle cx="25" cy="57" r="4.5" fill="#22C55E" />
    <circle cx="96" cy="56" r="5.5" fill="#4ADE80" />
    <circle cx="99" cy="59" r="4" fill="#22C55E" />
  </motion.svg>
);

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate, onOpenVolunteer }) => {
  const { db } = useSipkjStore();
  const [trendMode, setTrendMode] = useState<'harian' | 'bulanan'>('harian');
  const [showBesar, setShowBesar] = useState(true);
  const [showKecil, setShowKecil] = useState(true);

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
    const sorted = [...db.popRecords].sort((a, b) => a.tanggal.localeCompare(b.tanggal));

    sorted.forEach((rec) => {
      const key = trendMode === 'harian' ? rec.tanggal : rec.tanggal.slice(0, 7);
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
  }, [db.popRecords, trendMode]);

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
      value: formatAngka(summary.totalPenerima),
      sub: `Besar ${formatAngka(summary.totalBesar)} · Kecil ${formatAngka(summary.totalKecil)}`,
      bg: 'bg-gradient-to-br from-[#1E40AF] via-[#1D4ED8] to-[#3B82F6]',
      shadow: 'shadow-[0_12px_28px_rgba(29,78,216,0.28)]',
      icon: Users,
      onClick: () => onNavigate('penerima'),
    },
    {
      title: 'Sekolah vs Posyandu',
      value: `${formatAngka(summary.totalSekolah)} / ${formatAngka(summary.totalPosyandu)}`,
      sub: `${summary.sekolahUnitCount} Sekolah · ${summary.posyanduUnitCount} Posyandu`,
      bg: 'bg-gradient-to-br from-[#0284C7] via-[#0EA5E9] to-[#38BDF8]',
      shadow: 'shadow-[0_12px_28px_rgba(2,132,199,0.26)]',
      icon: ClipboardCheck,
      onClick: () => onNavigate('pop'),
    },
    {
      title: 'Surat Jalan & Driver',
      value: `${formatAngka(summary.suratJalanHariIni)} Surat`,
      sub: `${summary.driverAktif} driver aktif bertugas`,
      bg: 'bg-gradient-to-br from-[#059669] via-[#10B981] to-[#34D399]',
      shadow: 'shadow-[0_12px_28px_rgba(5,150,105,0.26)]',
      icon: Truck,
      onClick: () => onNavigate('driver'),
    },
    {
      title: 'Logistik & Limbah',
      value: `${formatAngka(summary.penerimaanBulanIni)} Masuk`,
      sub: `Limbah bulan ini ${formatDesimal(summary.limbahBulanIniKg, 1)} kg`,
      bg: 'bg-gradient-to-br from-[#0D9488] via-[#14B8A6] to-[#2DD4BF]',
      shadow: 'shadow-[0_12px_28px_rgba(13,148,136,0.25)]',
      icon: PackageCheck,
      onClick: () => onNavigate('penerimaan-barang'),
    },
  ];

  const mobileQuickActions: {
    label: string;
    menu: AdminMenuKey;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
  }[] = [
    { label: 'Data PM', menu: 'penerima', icon: Users, iconColor: 'text-[#1D4ED8]' },
    { label: 'BNBA', menu: 'bnba', icon: FileSpreadsheet, iconColor: 'text-[#0284C7]' },
    { label: 'Isi POP', menu: 'pop', icon: ClipboardCheck, iconColor: 'text-amber-500' },
    { label: 'Surat Jalan', menu: 'driver', icon: Truck, iconColor: 'text-[#2563EB]' },
    { label: 'Barang', menu: 'penerimaan-barang', icon: PackageCheck, iconColor: 'text-[#059669]' },
    { label: 'Limbah', menu: 'limbah', icon: Trash2, iconColor: 'text-orange-500' },
    { label: 'Menu', menu: 'menu-harian', icon: UtensilsCrossed, iconColor: 'text-[#0D9488]' },
    { label: 'Laporan', menu: 'pusat-laporan', icon: FolderDown, iconColor: 'text-[#0F296B]' },
  ];

  return (
    <>
      {/* =================================================================
          MOBILE DASHBOARD (< lg)
         ================================================================= */}
      <div className="lg:hidden space-y-5">
        {/* Hero Welcome Banner Card */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0F296B] via-[#1D4ED8] to-[#0284C7] p-4 text-white shadow-[0_14px_30px_rgba(29,78,216,0.3)] flex items-center justify-between gap-2"
        >
          <div className="min-w-0 flex-1 z-10">
            <h2 className="font-display text-lg font-bold tracking-tight leading-snug">
              Selamat Datang!
            </h2>
            <p className="text-xs text-sky-100/95 mt-1 leading-relaxed">
              {formatHariTanggalID(today)}
            </p>
            <p className="text-[11px] text-sky-100/85 mt-0.5 font-tabular">
              {formatAngka(summary.totalPenerima)} porsi siap didistribusikan.
            </p>
          </div>
          <IsometricSppgSvg />
        </motion.section>

        {/* 2x2 Compact Metric Cards */}
        <section className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('penerima')}
            className="bg-white rounded-2xl p-3.5 border border-blue-100/80 shadow-[0_4px_16px_rgba(15,41,107,0.05)] flex items-center justify-between gap-2 text-left active:scale-[0.98] transition-transform"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 truncate">Total PM</div>
              <div className="font-display text-xl font-extrabold text-[#0F172A] font-tabular mt-0.5 leading-tight">
                {formatAngka(summary.totalPenerima)}
              </div>
              <div className="text-[10.5px] font-medium text-[#059669] font-tabular mt-0.5 truncate">
                +{formatAngka(summary.totalBesar)} besar
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('pop')}
            className="bg-white rounded-2xl p-3.5 border border-blue-100/80 shadow-[0_4px_16px_rgba(15,41,107,0.05)] flex items-center justify-between gap-2 text-left active:scale-[0.98] transition-transform"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 truncate">Unit Layanan</div>
              <div className="font-display text-xl font-extrabold text-[#0F172A] font-tabular mt-0.5 leading-tight">
                {formatAngka(summary.sekolahUnitCount + summary.posyanduUnitCount)}
              </div>
              <div className="text-[10.5px] font-medium text-[#059669] font-tabular mt-0.5 truncate">
                {summary.sekolahUnitCount} Sek · {summary.posyanduUnitCount} Pos
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#059669] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('driver')}
            className="bg-white rounded-2xl p-3.5 border border-blue-100/80 shadow-[0_4px_16px_rgba(15,41,107,0.05)] flex items-center justify-between gap-2 text-left active:scale-[0.98] transition-transform"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 truncate">Surat Jalan</div>
              <div className="font-display text-xl font-extrabold text-[#0F172A] font-tabular mt-0.5 leading-tight">
                {formatAngka(summary.suratJalanHariIni)}
              </div>
              <div className="text-[10.5px] font-medium text-amber-600 font-tabular mt-0.5 truncate">
                {summary.driverAktif} driver aktif
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('penerimaan-barang')}
            className="bg-white rounded-2xl p-3.5 border border-blue-100/80 shadow-[0_4px_16px_rgba(15,41,107,0.05)] flex items-center justify-between gap-2 text-left active:scale-[0.98] transition-transform"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 truncate">Barang Masuk</div>
              <div className="font-display text-xl font-extrabold text-[#0F172A] font-tabular mt-0.5 leading-tight">
                {formatAngka(summary.penerimaanBulanIni)}
              </div>
              <div className="text-[10.5px] font-medium text-[#0284C7] font-tabular mt-0.5 truncate">
                Limbah {formatDesimal(summary.limbahBulanIniKg, 1)} kg
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0284C7] flex items-center justify-center shrink-0">
              <PackageCheck className="w-5 h-5" />
            </div>
          </button>
        </section>

        {/* Quick Actions 4x2 Grid */}
        <section>
          <h3 className="font-display text-[15px] font-bold text-[#0F172A] mb-2.5">
            Aksi Cepat
          </h3>
          <div className="grid grid-cols-4 gap-2.5">
            {mobileQuickActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.menu}
                  type="button"
                  onClick={() => onNavigate(act.menu)}
                  className="min-h-[78px] bg-white rounded-2xl border border-blue-100/80 shadow-[0_4px_14px_rgba(15,41,107,0.04)] p-2 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-transform"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#EAF1FF] flex items-center justify-center">
                    <Icon className={`w-[18px] h-[18px] ${act.iconColor}`} />
                  </div>
                  <span className="text-[11px] font-medium text-[#0F172A] text-center leading-tight whitespace-nowrap">
                    {act.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent Activity List */}
        <section>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="font-display text-[15px] font-bold text-[#0F172A]">
              Aktivitas Terbaru
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('penerimaan-barang')}
              className="text-xs font-semibold text-[#1D4ED8] py-1 px-1"
            >
              Lihat Semua
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-blue-100/80 shadow-[0_4px_16px_rgba(15,41,107,0.05)] divide-y divide-slate-100 overflow-hidden">
            {aktivitasTerbaru.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Belum ada aktivitas tercatat.
              </div>
            ) : (
              aktivitasTerbaru.slice(0, 4).map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => onNavigate(act.menu)}
                  className="w-full min-h-[62px] px-3.5 py-3 flex items-center gap-3 text-left active:bg-slate-50 transition-colors"
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      act.tipe === 'Penerimaan Barang'
                        ? 'bg-emerald-50 text-[#059669]'
                        : 'bg-amber-50 text-amber-600'
                    }`}
                  >
                    {act.tipe === 'Penerimaan Barang' ? (
                      <PackageCheck className="w-5 h-5" />
                    ) : (
                      <Trash2 className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#0F172A] truncate">{act.judul}</div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">{act.detail}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-[10.5px] font-semibold whitespace-nowrap ${
                        act.tipe === 'Penerimaan Barang' ? 'text-[#059669]' : 'text-amber-600'
                      }`}
                    >
                      {act.tipe === 'Penerimaan Barang' ? 'Masuk' : 'Limbah'}
                    </div>
                    <div className="text-[10px] font-tabular text-slate-400 whitespace-nowrap mt-0.5">
                      {formatTanggalSingkatID(act.tanggal)}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </section>

        {/* Compact Mobile POP Distribution Trend Card */}
        <section className="bg-white rounded-2xl border border-blue-100/80 shadow-[0_4px_16px_rgba(15,41,107,0.05)] p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0F172A]">
                Tren Distribusi POP
              </h3>
              <p className="text-[11px] text-slate-500">Porsi Besar vs Kecil</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pop')}
              className="text-xs font-semibold text-[#1D4ED8]"
            >
              Detail
            </button>
          </div>
          <div className="h-[175px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartTrenData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="mobGradBesar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="mobGradKecil" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.22} />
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
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: index * 0.06 }}
                whileHover={{ y: -4, scale: 1.01, transition: { duration: 0.18 } }}
                whileTap={{ scale: 0.985 }}
                className={`${card.bg} ${card.shadow} text-white rounded-[22px] p-5 flex items-center gap-4 text-left transition-shadow cursor-pointer`}
              >
                <div className="w-13 h-13 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0">
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-white/85 truncate">{card.title}</div>
                  <div className="font-display text-2xl sm:text-[26px] font-bold tracking-tight mt-0.5 font-tabular leading-tight truncate">
                    {card.value}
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
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.18 }}
            className="xl:col-span-4 sipkj-card p-6 flex flex-col justify-between gap-5"
          >
            <div className="text-center space-y-3">
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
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
                <div className="absolute w-14 h-14 rounded-full bg-gradient-to-br from-[#0F296B] via-[#1D4ED8] to-[#0284C7] text-white font-display font-bold text-lg flex items-center justify-center shadow-md">
                  KJ
                </div>
              </div>

              <div>
                <h2 className="font-display text-base font-bold text-[#0F172A]">
                  {db.profil.namaInstansi}
                </h2>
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

        {/* Bottom Row */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.28 }}
            className="xl:col-span-7 sipkj-card p-6"
          >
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
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.32 }}
            className="xl:col-span-5 sipkj-card p-6 flex flex-col justify-between gap-4"
          >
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
          </motion.div>
        </section>
      </div>
    </>
  );
};

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Download, ExternalLink, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { PhotoUploadControl } from '../components/PhotoUploadControl';
import { useSipkjStore } from '../store/useSipkjStore';
import {
  KATEGORI_LIMBAH_LIST,
  KategoriLimbahKey,
  LimbahKategoriEntry,
} from '../types/sipkj';
import {
  BULAN_OPTIONS,
  currentMonthISO,
  formatDesimal,
  formatTanggalID,
  todayISO,
} from '../utils/formatters';
import { exportLimbahPDF } from '../utils/pdfGenerator';

interface LimbahPageProps {
  onOpenVolunteer: (route: '#/relawan/limbah') => void;
}

function emptyKategoriMap(): Record<KategoriLimbahKey, LimbahKategoriEntry> {
  return {
    karbohidrat: { beratKg: 0, keterangan: '', fotoDataUrl: '' },
    proteinHewani: { beratKg: 0, keterangan: '', fotoDataUrl: '' },
    proteinNabati: { beratKg: 0, keterangan: '', fotoDataUrl: '' },
    sayuran: { beratKg: 0, keterangan: '', fotoDataUrl: '' },
    buahBuahan: { beratKg: 0, keterangan: '', fotoDataUrl: '' },
  };
}

export const LimbahPage: React.FC<LimbahPageProps> = ({ onOpenVolunteer }) => {
  const { db, addDataLimbah, deleteDataLimbah } = useSipkjStore();
  const [activeTab, setActiveTab] = useState<'laporan' | 'input'>('laporan');

  const curMonth = currentMonthISO();
  const [filterTahun, setFilterTahun] = useState(curMonth.slice(0, 4));
  const [filterBulan, setFilterBulan] = useState(curMonth.slice(5, 7));
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  // Form Input Limbah 5 Kategori
  const [tanggal, setTanggal] = useState(todayISO());
  const [petugas, setPetugas] = useState('');
  const [kategoriForm, setKategoriForm] =
    useState<Record<KategoriLimbahKey, LimbahKategoriEntry>>(emptyKategoriMap);
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedPeriod = `${filterTahun}-${filterBulan}`;

  const filteredLimbah = useMemo(() => {
    return db.dataLimbah
      .filter((item) => item.tanggal.startsWith(selectedPeriod))
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [db.dataLimbah, selectedPeriod]);

  const monthlyTotals = useMemo(() => {
    const byCat: Record<KategoriLimbahKey, number> = {
      karbohidrat: 0,
      proteinHewani: 0,
      proteinNabati: 0,
      sayuran: 0,
      buahBuahan: 0,
    };
    let grand = 0;
    filteredLimbah.forEach((d) => {
      grand += d.totalBeratKg;
      KATEGORI_LIMBAH_LIST.forEach((k) => {
        byCat[k.key] += d.kategori[k.key]?.beratKg || 0;
      });
    });
    return { byCat, grand };
  }, [filteredLimbah]);

  const chartData = useMemo(() => {
    return KATEGORI_LIMBAH_LIST.map((k) => ({
      kategori: k.label,
      beratKg: Number(monthlyTotals.byCat[k.key].toFixed(1)),
    }));
  }, [monthlyTotals]);

  const formTotalKg = useMemo(() => {
    return KATEGORI_LIMBAH_LIST.reduce(
      (acc, k) => acc + (Number(kategoriForm[k.key].beratKg) || 0),
      0
    );
  }, [kategoriForm]);

  const updateKategoriField = (
    key: KategoriLimbahKey,
    patch: Partial<LimbahKategoriEntry>
  ) => {
    setKategoriForm((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addDataLimbah({
      tanggal,
      petugas: petugas.trim() || 'Admin SPPG',
      kategori: kategoriForm,
      totalBeratKg: Number(formTotalKg.toFixed(2)),
      sumber: 'Admin',
    });
    setKategoriForm(emptyKategoriMap());
    setSavedNotice(true);
    setTimeout(() => {
      setSavedNotice(false);
      setActiveTab('laporan');
    }, 1200);
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* Header Tabs & Volunteer Button */}
      <div className="sipkj-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#EAF1FF] rounded-xl max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('laporan')}
            className={`px-3 sm:px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'laporan'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Laporan & Grafik Limbah ({filteredLimbah.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('input')}
            className={`px-3 sm:px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'input'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Input Data Limbah Harian
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenVolunteer('#/relawan/limbah')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-[#EAF1FF]/70 hover:bg-[#EAF1FF] text-xs font-semibold text-[#1D4ED8] whitespace-nowrap transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Buka Halaman Relawan Limbah</span>
        </button>
      </div>

      {activeTab === 'input' ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="sipkj-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Relawan / Petugas Pencatat (Opsional)
              </label>
              <input
                type="text"
                value={petugas}
                onChange={(e) => setPetugas(e.target.value)}
                placeholder="Misal: Siti Komariah"
                className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
              />
            </div>
            <div className="bg-[#EAF1FF]/80 border border-blue-200/70 rounded-xl px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1D4ED8]">Total Berat Harian</span>
              <span className="text-base font-extrabold text-[#1D4ED8] font-tabular">
                {formatDesimal(formTotalKg, 1)} kg
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {KATEGORI_LIMBAH_LIST.map((kat, idx) => {
              const entry = kategoriForm[kat.key];
              return (
                <motion.div
                  key={kat.key}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.04 }}
                  className="sipkj-card p-4 space-y-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      0{idx + 1}. {kat.label}
                    </h3>
                    <span className="text-xs font-tabular font-semibold text-[#1D4ED8]">
                      {formatDesimal(entry.beratKg, 1)} kg
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Berat Limbah (kg)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      value={entry.beratKg}
                      onChange={(e) =>
                        updateKategoriField(kat.key, {
                          beratKg: Math.max(0, parseFloat(e.target.value) || 0),
                        })
                      }
                      className="w-full px-3 py-2 text-xs border border-blue-100 rounded-lg font-mono-tabular"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Keterangan
                    </label>
                    <input
                      type="text"
                      value={entry.keterangan}
                      onChange={(e) =>
                        updateKategoriField(kat.key, { keterangan: e.target.value })
                      }
                      placeholder={`Catatan sisa ${kat.label.toLowerCase()}...`}
                      className="w-full px-3 py-2 text-xs border border-blue-100 rounded-lg"
                    />
                  </div>

                  <PhotoUploadControl
                    compact
                    value={entry.fotoDataUrl}
                    onChange={(dataUrl) =>
                      updateKategoriField(kat.key, { fotoDataUrl: dataUrl })
                    }
                    label={`Foto ${kat.label}`}
                  />
                </motion.div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl btn-blue-gradient text-xs font-semibold"
            >
              {savedNotice ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{savedNotice ? 'Data Limbah Tersimpan' : 'Simpan Data Limbah Harian'}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-5">
          {/* Filter + Generate PDF */}
          <div className="sipkj-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterBulan}
                onChange={(e) => setFilterBulan(e.target.value)}
                className="px-3 py-2 text-xs font-medium border border-blue-100 rounded-xl bg-[#F4F8FF]"
              >
                {BULAN_OPTIONS.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
              <select
                value={filterTahun}
                onChange={(e) => setFilterTahun(e.target.value)}
                className="px-3 py-2 text-xs font-medium border border-blue-100 rounded-xl bg-[#F4F8FF] font-tabular"
              >
                {['2025', '2026', '2027'].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => exportLimbahPDF(db.profil, filteredLimbah, selectedPeriod)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Generate PDF Laporan Limbah Bulanan</span>
            </button>
          </div>

          {/* Summary 5 Categories + Total */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {KATEGORI_LIMBAH_LIST.map((k, idx) => (
              <motion.div
                key={k.key}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                className="sipkj-card p-4"
              >
                <div className="text-[11px] font-medium text-slate-500">{k.label}</div>
                <div className="mt-1 text-lg font-extrabold text-slate-900 font-tabular">
                  {formatDesimal(monthlyTotals.byCat[k.key], 1)} kg
                </div>
              </motion.div>
            ))}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: 0.2 }}
              className="rounded-[20px] bg-gradient-to-br from-[#1E40AF] via-[#1D4ED8] to-[#0284C7] text-white p-4 shadow-[0_10px_24px_rgba(29,78,216,0.24)]"
            >
              <div className="text-[11px] font-medium text-white/85">Total Bulanan</div>
              <div className="mt-1 text-lg font-extrabold font-tabular">
                {formatDesimal(monthlyTotals.grand, 1)} kg
              </div>
            </motion.div>
          </div>

          {/* Chart */}
          <div className="sipkj-card p-5">
            <h3 className="font-display text-sm font-bold text-slate-900 mb-3">
              Grafik Total Limbah per Kategori Bulan Terpilih (kg)
            </h3>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <defs>
                    <linearGradient id="limbahBlueBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1D4ED8" />
                      <stop offset="100%" stopColor="#38BDF8" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2ECFF" vertical={false} />
                  <XAxis dataKey="kategori" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} unit=" kg" />
                  <Tooltip
                    formatter={(val) => [`${formatDesimal(Number(val) || 0, 1)} kg`, 'Berat']}
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid #DBEAFE',
                      boxShadow: '0 10px 25px rgba(15,41,107,0.1)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="beratKg" name="Total (kg)" fill="url(#limbahBlueBar)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Table */}
          <div className="sipkj-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F4F8FF] border-b border-blue-100 text-[11px] font-bold text-slate-600">
                    <th className="py-3.5 px-4">Tanggal & Petugas</th>
                    <th className="py-3.5 px-3 text-right">Karbo</th>
                    <th className="py-3.5 px-3 text-right">Hewani</th>
                    <th className="py-3.5 px-3 text-right">Nabati</th>
                    <th className="py-3.5 px-3 text-right">Sayur</th>
                    <th className="py-3.5 px-3 text-right">Buah</th>
                    <th className="py-3.5 px-3 text-right">Total (kg)</th>
                    <th className="py-3.5 px-3">Foto</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredLimbah.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-slate-500">
                        Belum ada data limbah tercatat pada bulan ini.
                      </td>
                    </tr>
                  ) : (
                    filteredLimbah.map((item) => {
                      const photos = KATEGORI_LIMBAH_LIST.map((k) => ({
                        label: k.label,
                        url: item.kategori[k.key]?.fotoDataUrl,
                      })).filter((p) => Boolean(p.url));

                      return (
                        <tr key={item.id} className="hover:bg-[#F4F8FF]/80 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-tabular font-semibold text-slate-900">
                              {formatTanggalID(item.tanggal)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {item.petugas} · Input {item.sumber}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-tabular">
                            {formatDesimal(item.kategori.karbohidrat?.beratKg || 0, 1)}
                          </td>
                          <td className="py-3 px-3 text-right font-tabular">
                            {formatDesimal(item.kategori.proteinHewani?.beratKg || 0, 1)}
                          </td>
                          <td className="py-3 px-3 text-right font-tabular">
                            {formatDesimal(item.kategori.proteinNabati?.beratKg || 0, 1)}
                          </td>
                          <td className="py-3 px-3 text-right font-tabular">
                            {formatDesimal(item.kategori.sayuran?.beratKg || 0, 1)}
                          </td>
                          <td className="py-3 px-3 text-right font-tabular">
                            {formatDesimal(item.kategori.buahBuahan?.beratKg || 0, 1)}
                          </td>
                          <td className="py-3 px-3 text-right font-tabular font-bold text-[#1D4ED8]">
                            {formatDesimal(item.totalBeratKg, 1)} kg
                          </td>
                          <td className="py-3 px-3">
                            {photos.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {photos.map((p, idx) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setPreviewPhoto(p.url)}
                                    className="inline-flex items-center gap-1 text-[11px] text-[#1D4ED8] hover:underline font-medium"
                                  >
                                    <ImageIcon className="w-3 h-3" />
                                    <span>{p.label.split(' ')[0]}</span>
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => deleteDataLimbah(item.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md"
                              title="Hapus"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75"
          onClick={() => setPreviewPhoto(null)}
        >
          <img
            src={previewPhoto}
            alt="Preview Foto Limbah"
            className="max-w-full max-h-[85vh] rounded-xl bg-white p-1"
          />
        </div>
      )}
    </div>
  );
};

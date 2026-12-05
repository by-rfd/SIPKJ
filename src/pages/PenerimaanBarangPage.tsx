import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Download, ExternalLink, Image as ImageIcon, Plus, Trash2, Check } from 'lucide-react';
import { PhotoUploadControl } from '../components/PhotoUploadControl';
import { useSipkjStore } from '../store/useSipkjStore';
import { BULAN_OPTIONS, currentMonthISO, formatTanggalID, todayISO } from '../utils/formatters';
import { exportPenerimaanBarangPDF } from '../utils/pdfGenerator';

interface PenerimaanBarangPageProps {
  onOpenVolunteer: (route: '#/relawan/penerimaan-barang') => void;
}

export const PenerimaanBarangPage: React.FC<PenerimaanBarangPageProps> = ({ onOpenVolunteer }) => {
  const { db, addPenerimaanBarang, deletePenerimaanBarang } = useSipkjStore();

  const curMonth = currentMonthISO();
  const [filterTahun, setFilterTahun] = useState(curMonth.slice(0, 4));
  const [filterBulan, setFilterBulan] = useState(curMonth.slice(5, 7));
  const [viewMode, setViewMode] = useState<'tabel' | 'galeri'>('tabel');
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  // Form state
  const [tanggal, setTanggal] = useState(todayISO());
  const [deskripsi, setDeskripsi] = useState('');
  const [jumlah, setJumlah] = useState('');
  const [satuan, setSatuan] = useState('kg');
  const [kondisi, setKondisi] = useState<'Baik' | 'Cukup' | 'Kurang Baik'>('Baik');
  const [keterangan, setKeterangan] = useState('');
  const [petugas, setPetugas] = useState('');
  const [fotoDataUrl, setFotoDataUrl] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedPeriod = `${filterTahun}-${filterBulan}`;

  const filteredItems = useMemo(() => {
    return db.penerimaanBarang
      .filter((item) => item.tanggal.startsWith(selectedPeriod))
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [db.penerimaanBarang, selectedPeriod]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deskripsi.trim()) return;
    addPenerimaanBarang({
      tanggal,
      deskripsi: deskripsi.trim(),
      jumlah: jumlah.trim() || '1',
      satuan: satuan.trim() || 'unit',
      kondisi,
      keterangan: keterangan.trim(),
      fotoDataUrl,
      petugas: petugas.trim() || 'Admin SPPG',
      sumber: 'Admin',
    });
    setDeskripsi('');
    setJumlah('');
    setKeterangan('');
    setFotoDataUrl('');
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* Form Input */}
      <form
        onSubmit={handleSubmit}
        className="sipkj-card p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Catat Penerimaan Barang & Bahan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Input dari admin maupun link khusus relawan akan otomatis masuk ke laporan bulanan
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenVolunteer('#/relawan/penerimaan-barang')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-[#EAF1FF]/70 hover:bg-[#EAF1FF] text-xs font-semibold text-[#1D4ED8] whitespace-nowrap transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Buka Halaman Relawan</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Petugas / Relawan Penerima
              </label>
              <input
                type="text"
                value={petugas}
                onChange={(e) => setPetugas(e.target.value)}
                placeholder="Misal: Rina Marlina"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Deskripsi Barang / Bahan Makanan
              </label>
              <input
                type="text"
                required
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Misal: Beras Premium Grade A, Ayam Fillet Segar, Sayur Bayam..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Jumlah</label>
                <input
                  type="text"
                  required
                  value={jumlah}
                  onChange={(e) => setJumlah(e.target.value)}
                  placeholder="100"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Satuan</label>
                <input
                  type="text"
                  value={satuan}
                  onChange={(e) => setSatuan(e.target.value)}
                  placeholder="kg / tray / ikat"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kondisi Barang</label>
              <select
                value={kondisi}
                onChange={(e) =>
                  setKondisi(e.target.value as 'Baik' | 'Cukup' | 'Kurang Baik')
                }
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="Baik">Baik / Layak</option>
                <option value="Cukup">Cukup</option>
                <option value="Kurang Baik">Kurang Baik / Catatan Khusus</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Keterangan Tambahan
              </label>
              <input
                type="text"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Catatan kualitas, kemasan, atau nama pemasok..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col justify-between gap-3">
            <PhotoUploadControl
              value={fotoDataUrl}
              onChange={setFotoDataUrl}
              label="Foto Barang (Kamera / Galeri)"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
            >
              {savedNotice ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{savedNotice ? 'Penerimaan Tersimpan' : 'Simpan Penerimaan Barang'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Filter Bulan/Tahun + Generate PDF */}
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

          <div className="flex items-center gap-1 p-1 bg-[#EAF1FF] rounded-xl ml-1">
            <button
              type="button"
              onClick={() => setViewMode('tabel')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                viewMode === 'tabel'
                  ? 'bg-white text-[#1D4ED8] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tabel ({filteredItems.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('galeri')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                viewMode === 'galeri'
                  ? 'bg-white text-[#1D4ED8] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Galeri Foto
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => exportPenerimaanBarangPDF(db.profil, filteredItems, selectedPeriod)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Generate PDF Bulanan</span>
        </button>
      </div>

      {/* Data Display */}
      {viewMode === 'tabel' ? (
        <div className="sipkj-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F4F8FF] border-b border-blue-100 text-[11px] font-bold text-slate-600">
                  <th className="py-3.5 px-4">Tanggal</th>
                  <th className="py-3.5 px-4">Deskripsi Barang</th>
                  <th className="py-3.5 px-3">Jumlah</th>
                  <th className="py-3.5 px-3">Kondisi</th>
                  <th className="py-3.5 px-3">Petugas & Sumber</th>
                  <th className="py-3.5 px-3">Foto</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      Belum ada data penerimaan barang pada periode ini.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-mono-tabular text-slate-600 whitespace-nowrap">
                        {formatTanggalID(item.tanggal)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{item.deskripsi}</div>
                        {item.keterangan && (
                          <div className="text-[11px] text-slate-500 mt-0.5">{item.keterangan}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular font-medium text-slate-800 whitespace-nowrap">
                        {item.jumlah} {item.satuan}
                      </td>
                      <td className="py-3 px-3 text-slate-700">{item.kondisi}</td>
                      <td className="py-3 px-3">
                        <div className="text-slate-800">{item.petugas}</div>
                        <div className="text-[11px] text-slate-500">Input {item.sumber}</div>
                      </td>
                      <td className="py-3 px-3">
                        {item.fotoDataUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto(item.fotoDataUrl)}
                            className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-semibold"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>Lihat</span>
                          </button>
                        ) : (
                          <span className="text-slate-400">Tanpa foto</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => deletePenerimaanBarang(item.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.length === 0 ? (
            <div className="col-span-full sipkj-card p-10 text-center text-xs text-slate-500">
              Belum ada dokumentasi pada periode ini.
            </div>
          ) : (
            filteredItems.map((item, idx) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.2) }}
                className="sipkj-card overflow-hidden flex flex-col"
              >
                {item.fotoDataUrl ? (
                  <img
                    src={item.fotoDataUrl}
                    alt={item.deskripsi}
                    className="w-full h-44 object-cover cursor-pointer"
                    onClick={() => setPreviewPhoto(item.fotoDataUrl)}
                  />
                ) : (
                  <div className="w-full h-44 bg-[#F4F8FF] flex flex-col items-center justify-center text-slate-400 text-xs">
                    <ImageIcon className="w-7 h-7 mb-1.5" />
                    <span>Tidak ada foto terlampir</span>
                  </div>
                )}
                <div className="p-4 space-y-1 flex-1">
                  <div className="text-[11px] font-tabular text-slate-500">
                    {formatTanggalID(item.tanggal)} · {item.jumlah} {item.satuan} · {item.kondisi}
                  </div>
                  <div className="font-display text-sm font-bold text-slate-900">
                    {item.deskripsi}
                  </div>
                  {item.keterangan && (
                    <p className="text-xs text-slate-600">{item.keterangan}</p>
                  )}
                  <div className="pt-2 text-[11px] text-slate-500">
                    Petugas: {item.petugas} ({item.sumber})
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* Photo Preview Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75"
          onClick={() => setPreviewPhoto(null)}
        >
          <img
            src={previewPhoto}
            alt="Preview Foto Barang"
            className="max-w-full max-h-[85vh] rounded-xl bg-white p-1"
          />
        </div>
      )}
    </div>
  );
};

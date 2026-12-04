import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, Lock, PackageCheck } from 'lucide-react';
import { PhotoUploadControl } from '../components/PhotoUploadControl';
import { useSipkjStore } from '../store/useSipkjStore';
import { formatTanggalID, todayISO } from '../utils/formatters';

interface RelawanPenerimaanPageProps {
  onBackToAdmin: () => void;
}

export const RelawanPenerimaanPage: React.FC<RelawanPenerimaanPageProps> = ({ onBackToAdmin }) => {
  const { db, addPenerimaanBarang } = useSipkjStore();

  const [unlocked, setUnlocked] = useState(!db.profil.pinRelawanEnabled);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [tanggal, setTanggal] = useState(todayISO());
  const [petugas, setPetugas] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [jumlah, setJumlah] = useState('');
  const [satuan, setSatuan] = useState('kg');
  const [kondisi, setKondisi] = useState<'Baik' | 'Cukup' | 'Kurang Baik'>('Baik');
  const [keterangan, setKeterangan] = useState('');
  const [fotoDataUrl, setFotoDataUrl] = useState('');
  const [submittedOk, setSubmittedOk] = useState(false);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === db.profil.pinRelawan) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('PIN salah. Silakan cek PIN dengan admin SPPG.');
    }
  };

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
      petugas: petugas.trim() || 'Relawan Lapangan',
      sumber: 'Relawan',
    });
    setDeskripsi('');
    setJumlah('');
    setKeterangan('');
    setFotoDataUrl('');
    setSubmittedOk(true);
    setTimeout(() => setSubmittedOk(false), 3500);
  };

  const todayLogs = db.penerimaanBarang.filter((x) => x.tanggal === tanggal).slice(0, 5);

  return (
    <div className="min-h-screen bg-[#F4F8FF] text-slate-900 pb-10">
      {/* Mobile-First Sticky Header */}
      <header className="sticky top-0 z-30 h-16 bg-gradient-to-r from-[#0F296B] via-[#1D4ED8] to-[#0284C7] text-white px-4 flex items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
            <PackageCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold truncate">
              Relawan Penerimaan Barang
            </div>
            <div className="text-[11px] text-white/80 truncate">{db.profil.namaInstansi}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onBackToAdmin}
          className="min-h-[40px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Admin</span>
        </button>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-5 space-y-5">
        {!unlocked ? (
          <motion.form
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handlePinSubmit}
            className="sipkj-card p-6 space-y-4 text-center"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#EAF1FF] text-[#1D4ED8] flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-base font-bold text-slate-900">
                Masukkan PIN Relawan
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Halaman ini dilindungi PIN keamanan oleh admin SPPG Kramatjaya
              </p>
            </div>
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Masukkan PIN..."
              className="w-full max-w-xs mx-auto text-center px-4 py-3 text-base font-tabular border border-blue-100 rounded-xl"
            />
            {pinError && <div className="text-xs text-rose-600 font-medium">{pinError}</div>}
            <button
              type="submit"
              className="w-full max-w-xs min-h-[48px] rounded-xl btn-blue-gradient text-sm font-semibold"
            >
              Buka Form Relawan
            </button>
          </motion.form>
        ) : (
          <>
            {submittedOk && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-2.5 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
                <span>Data penerimaan barang berhasil disimpan dan masuk ke laporan admin.</span>
              </div>
            )}

            <motion.form
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              onSubmit={handleSubmit}
              className="sipkj-card p-5 space-y-4"
            >
              <div>
                <h1 className="font-display text-base font-bold text-slate-900">
                  Form Penerimaan Barang Datang
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Isi rincian barang masuk dan ambil foto langsung dengan kamera HP
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Relawan Penerima
                  </label>
                  <input
                    type="text"
                    required
                    value={petugas}
                    onChange={(e) => setPetugas(e.target.value)}
                    placeholder="Nama Anda..."
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Deskripsi Barang / Bahan Pangan
                </label>
                <input
                  type="text"
                  required
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Contoh: Beras 25kg, Telur Ayam, Sayur Bayam..."
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jumlah</label>
                  <input
                    type="text"
                    required
                    value={jumlah}
                    onChange={(e) => setJumlah(e.target.value)}
                    placeholder="50"
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Satuan</label>
                  <input
                    type="text"
                    value={satuan}
                    onChange={(e) => setSatuan(e.target.value)}
                    placeholder="kg / ikat"
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kondisi</label>
                  <select
                    value={kondisi}
                    onChange={(e) =>
                      setKondisi(e.target.value as 'Baik' | 'Cukup' | 'Kurang Baik')
                    }
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="Baik">Baik</option>
                    <option value="Cukup">Cukup</option>
                    <option value="Kurang Baik">Kurang Baik</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Keterangan Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Nama pemasok atau catatan kondisi..."
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <PhotoUploadControl
                value={fotoDataUrl}
                onChange={setFotoDataUrl}
                label="Foto Barang Datang (Kamera / Galeri)"
              />

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl btn-blue-gradient text-sm font-semibold"
              >
                Kirim Data Penerimaan Barang
              </button>
            </motion.form>

            {/* Daftar Ringkas Hari Ini */}
            <div className="sipkj-card p-5 space-y-3">
              <div className="font-display text-xs font-bold text-slate-800">
                Penerimaan Tanggal {formatTanggalID(tanggal)} ({todayLogs.length})
              </div>
              {todayLogs.length === 0 ? (
                <div className="text-xs text-slate-400">Belum ada catatan pada tanggal ini.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {todayLogs.map((item) => (
                    <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {item.deskripsi}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.jumlah} {item.satuan} · {item.kondisi} · {item.petugas}
                        </div>
                      </div>
                      {item.fotoDataUrl && (
                        <img
                          src={item.fotoDataUrl}
                          alt={item.deskripsi}
                          className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
};

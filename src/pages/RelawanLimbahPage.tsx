import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, Lock } from 'lucide-react';
import { PhotoUploadControl } from '../components/PhotoUploadControl';
import { useSipkjStore } from '../store/useSipkjStore';
import {
  KATEGORI_LIMBAH_LIST,
  KategoriLimbahKey,
  LimbahKategoriEntry,
} from '../types/sipkj';
import { formatDesimal, formatTanggalID, todayISO } from '../utils/formatters';

interface RelawanLimbahPageProps {
  onBackToAdmin: () => void;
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

export const RelawanLimbahPage: React.FC<RelawanLimbahPageProps> = ({ onBackToAdmin }) => {
  const { db, addDataLimbah } = useSipkjStore();

  const [unlocked, setUnlocked] = useState(!db.profil.pinRelawanEnabled);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [tanggal, setTanggal] = useState(todayISO());
  const [petugas, setPetugas] = useState('');
  const [kategoriForm, setKategoriForm] =
    useState<Record<KategoriLimbahKey, LimbahKategoriEntry>>(emptyKategoriMap);
  const [submittedOk, setSubmittedOk] = useState(false);

  const totalBerat = useMemo(() => {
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
    addDataLimbah({
      tanggal,
      petugas: petugas.trim() || 'Relawan Kebersihan',
      kategori: kategoriForm,
      totalBeratKg: Number(totalBerat.toFixed(2)),
      sumber: 'Relawan',
    });
    setKategoriForm(emptyKategoriMap());
    setSubmittedOk(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => setSubmittedOk(false), 4000);
  };

  const todayLogs = db.dataLimbah.filter((x) => x.tanggal === tanggal).slice(0, 3);

  return (
    <div className="min-h-screen bg-[#F4F8FF] text-slate-900 pb-12">
      <header className="sticky top-0 z-30 h-16 bg-gradient-to-r from-[#0F296B] via-[#1D4ED8] to-[#0284C7] text-white px-4 flex items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={db.profil.logoDataUrl || '/bgn-logo.svg'}
            alt="Logo BGN"
            className="w-9 h-9 rounded-full object-contain bg-white p-0.5 shrink-0 shadow-xs"
          />
          <div className="min-w-0">
            <div className="font-display text-sm font-bold truncate">Relawan Data Limbah</div>
            <div className="text-[11px] text-white/80 truncate">SIPKJ</div>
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

      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-5">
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
              Buka Form Limbah
            </button>
          </motion.form>
        ) : (
          <>
            {submittedOk && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-2.5 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
                <span>Data limbah 5 kategori berhasil disimpan dan masuk ke laporan bulanan.</span>
              </div>
            )}

            <motion.form
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              <div className="sipkj-card p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h1 className="font-display text-base font-bold text-slate-900">
                      Input Timbangan Limbah Harian
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Catat berat (kg), keterangan, dan foto untuk 5 kategori limbah
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] text-slate-500">Total Hari Ini</div>
                    <div className="text-lg font-extrabold text-[#1D4ED8] font-tabular">
                      {formatDesimal(totalBerat, 1)} kg
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                      Nama Relawan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={petugas}
                      onChange={(e) => setPetugas(e.target.value)}
                      placeholder="Nama pencatat..."
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>
              </div>

              {/* 5 Kategori Limbah */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {KATEGORI_LIMBAH_LIST.map((kat, idx) => {
                  const entry = kategoriForm[kat.key];
                  return (
                    <div
                      key={kat.key}
                      className="sipkj-card p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <h2 className="font-display text-sm font-bold text-slate-900">
                          0{idx + 1}. {kat.label}
                        </h2>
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
                          inputMode="decimal"
                          value={entry.beratKg}
                          onChange={(e) =>
                            updateKategoriField(kat.key, {
                              beratKg: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-full min-h-[44px] px-3 py-2 text-sm border border-blue-100 rounded-xl font-tabular"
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
                          className="w-full min-h-[44px] px-3 py-2 text-sm border border-blue-100 rounded-xl"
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
                    </div>
                  );
                })}
              </div>

              <button
                type="submit"
                className="w-full min-h-[50px] rounded-xl btn-blue-gradient text-sm font-semibold"
              >
                Simpan Data Limbah ({formatDesimal(totalBerat, 1)} kg)
              </button>
            </motion.form>

            {todayLogs.length > 0 && (
              <div className="sipkj-card p-5 space-y-2.5">
                <div className="font-display text-xs font-bold text-slate-800">
                  Tercatat Tanggal {formatTanggalID(tanggal)}
                </div>
                {todayLogs.map((log) => (
                  <div
                    key={log.id}
                    className="py-2 border-t border-slate-100 flex items-center justify-between text-xs"
                  >
                    <span className="text-slate-700">{log.petugas}</span>
                    <span className="font-tabular font-bold text-[#1D4ED8]">
                      {formatDesimal(log.totalBeratKg, 1)} kg
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};

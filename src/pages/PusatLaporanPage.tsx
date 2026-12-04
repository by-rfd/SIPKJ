import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Download, FileSpreadsheet, FileText, Truck } from 'lucide-react';
import { useSipkjStore } from '../store/useSipkjStore';
import { BULAN_OPTIONS, currentMonthISO, todayISO } from '../utils/formatters';
import {
  exportBnbaByInstansiExcel,
  exportBnbaExcel,
  exportDataPmDriverExcel,
  exportPenerimaManfaatExcel,
  exportPopExcel,
} from '../utils/excelHelper';
import {
  exportBnbaByInstansiPDF,
  exportBnbaListPDF,
  exportDataPmDriverPDF,
  exportLimbahPDF,
  exportPenerimaManfaatPDF,
  exportPenerimaanBarangPDF,
  exportPopPDF,
  exportSuratJalanPDF,
} from '../utils/pdfGenerator';

export const PusatLaporanPage: React.FC = () => {
  const { db } = useSipkjStore();
  const curMonth = currentMonthISO();
  const [bulan, setBulan] = useState(curMonth.slice(5, 7));
  const [tahun, setTahun] = useState(curMonth.slice(0, 4));
  const [tanggalPop, setTanggalPop] = useState(todayISO());
  const [selectedDriverId, setSelectedDriverId] = useState<string>('ALL');
  const [selectedBnbaInstansiId, setSelectedBnbaInstansiId] = useState<string>('ALL');

  const sekolahList = db.instansi.filter((i) => i.jenis === 'Sekolah');
  const posyanduList = db.instansi.filter((i) => i.jenis === 'Posyandu');

  const selectedPeriod = `${tahun}-${bulan}`;
  const barangBulanIni = db.penerimaanBarang.filter((x) => x.tanggal.startsWith(selectedPeriod));
  const limbahBulanIni = db.dataLimbah.filter((x) => x.tanggal.startsWith(selectedPeriod));
  const popFilter = tanggalPop
    ? db.popRecords.filter((p) => p.tanggal === tanggalPop)
    : db.popRecords;

  return (
    <div className="space-y-5">
      <div className="sipkj-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Pusat Laporan Terpadu SPPG Kramatjaya
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Semua dokumen PDF resmi berstandar A4 Portrait — pilih periode atau driver lalu unduh laporan
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={bulan}
            onChange={(e) => setBulan(e.target.value)}
            className="px-3 py-2 text-xs font-medium border border-blue-100 rounded-xl bg-[#F4F8FF]"
          >
            {BULAN_OPTIONS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
          <select
            value={tahun}
            onChange={(e) => setTahun(e.target.value)}
            className="px-3 py-2 text-xs font-medium border border-blue-100 rounded-xl bg-[#F4F8FF] font-tabular"
          >
            {['2025', '2026', '2027'].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Laporan Penerima Manfaat Master */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.04 }}
          className="sipkj-card p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="text-xs font-semibold text-[#1D4ED8]">
              Rekap Sekolah & Posyandu (A4 Portrait)
            </div>
            <h3 className="font-display text-sm font-bold text-slate-900 mt-0.5">
              Laporan Data PM (Sekolah, Posyandu & Rekap)
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Mencakup {db.instansi.length} unit Sekolah/Posyandu dikelompokkan per wilayah dengan
              rincian Porsi Kecil, Porsi Besar, Guru, dan Balita/Bumil/Busui.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportPenerimaManfaatPDF(db.profil, db.instansi, db.individu)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Unduh PDF Data PM</span>
            </button>
            <button
              type="button"
              onClick={() => exportPenerimaManfaatExcel(db.instansi, db.individu)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#059669]" />
              <span>Unduh Excel (.xlsx)</span>
            </button>
          </div>
        </motion.div>

        {/* Laporan Data PM per Driver */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.08 }}
          className="sipkj-card p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="text-xs font-semibold text-[#0284C7] flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5" />
              <span>Distribusi & Rute Pengantar (A4 Portrait)</span>
            </div>
            <h3 className="font-display text-sm font-bold text-slate-900 mt-0.5">
              Laporan Data PM per Driver
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Rincian daftar Sekolah/Posyandu, kontak PIC, PK, PB, dan Total PM sesuai alokasi
              masing-masing driver.
            </p>
            <div className="mt-2.5">
              <select
                value={selectedDriverId}
                onChange={(e) => setSelectedDriverId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-blue-100 rounded-xl bg-[#F4F8FF] text-slate-800"
              >
                <option value="ALL">Semua Driver ({db.drivers.length} Driver)</option>
                {db.drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nama} ({d.noPolisi} · {d.instansiIds.length} Titik)
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                exportDataPmDriverPDF(
                  db.profil,
                  db.drivers,
                  db.instansi,
                  db.picList,
                  selectedDriverId
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh PDF Data PM Driver</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportDataPmDriverExcel(db.drivers, db.instansi, db.picList, selectedDriverId)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#059669]" />
              <span>Unduh Excel Driver</span>
            </button>
          </div>
        </motion.div>

        {/* Laporan Data PM BNBA */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.12 }}
          className="sipkj-card p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="text-xs font-semibold text-[#0284C7]">
              By Name By Address — Formulir BGN (A4 Portrait)
            </div>
            <h3 className="font-display text-sm font-bold text-slate-900 mt-0.5">
              Laporan Data PM Individu (BNBA)
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Daftar {db.individu.length} penerima manfaat BNBA. Pilih per Sekolah atau per Posyandu
              untuk mengunduh format Formulir Pendataan BGN lengkap dengan lampiran.
            </p>
            <div className="mt-2.5">
              <select
                value={selectedBnbaInstansiId}
                onChange={(e) => setSelectedBnbaInstansiId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-blue-100 rounded-xl bg-[#F4F8FF] text-slate-800"
              >
                <option value="ALL">Semua Sekolah & Posyandu ({db.individu.length} Jiwa)</option>
                {sekolahList.length > 0 && (
                  <optgroup label="Per Sekolah">
                    {sekolahList.map((s) => (
                      <option key={s.id} value={s.id}>
                        Sekolah: {s.nama}
                      </option>
                    ))}
                  </optgroup>
                )}
                {posyanduList.length > 0 && (
                  <optgroup label="Per Posyandu">
                    {posyanduList.map((p) => (
                      <option key={p.id} value={p.id}>
                        Posyandu: {p.nama}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (selectedBnbaInstansiId !== 'ALL') {
                  const target = db.instansi.find((x) => x.id === selectedBnbaInstansiId);
                  if (target) {
                    exportBnbaByInstansiPDF(db.profil, target, db.individu, db.picList);
                    return;
                  }
                }
                exportBnbaListPDF(db.profil, db.individu);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>
                {selectedBnbaInstansiId === 'ALL' ? 'Unduh PDF BNBA' : 'Unduh PDF Formulir BNBA'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedBnbaInstansiId !== 'ALL') {
                  const target = db.instansi.find((x) => x.id === selectedBnbaInstansiId);
                  if (target) {
                    exportBnbaByInstansiExcel(db.profil, target, db.individu, db.picList);
                    return;
                  }
                }
                exportBnbaExcel(db.individu);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#059669]" />
              <span>Unduh Excel BNBA</span>
            </button>
          </div>
        </motion.div>

        {/* Laporan POP */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.16 }}
          className="sipkj-card p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="text-xs font-semibold text-[#1D4ED8]">
              Harian Sekolah & Posyandu (A4 Portrait)
            </div>
            <h3 className="font-display text-sm font-bold text-slate-900 mt-0.5">
              Laporan Pengisian POP (PB, PK & Driver)
            </h3>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="date"
                value={tanggalPop}
                onChange={(e) => setTanggalPop(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-blue-100 rounded-xl bg-[#F4F8FF] font-tabular"
              />
              <button
                type="button"
                onClick={() => setTanggalPop('')}
                className="text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Semua ({db.popRecords.length})
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportPopPDF(db.profil, popFilter, tanggalPop, db.drivers)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh PDF POP ({popFilter.length})</span>
            </button>
            <button
              type="button"
              onClick={() => exportPopExcel(popFilter, tanggalPop, db.drivers)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#059669]" />
              <span>Unduh Excel POP</span>
            </button>
          </div>
        </motion.div>

        {/* Laporan Penerimaan Barang */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.2 }}
          className="sipkj-card p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="text-xs font-semibold text-[#059669]">Periode {selectedPeriod}</div>
            <h3 className="font-display text-sm font-bold text-slate-900 mt-0.5">
              Laporan Penerimaan Barang Bulanan
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Terdapat {barangBulanIni.length} catatan barang masuk pada periode terpilih beserta
              lampiran grid foto dokumentasi per tanggal.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => exportPenerimaanBarangPDF(db.profil, barangBulanIni, selectedPeriod)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh PDF Penerimaan Barang</span>
            </button>
          </div>
        </motion.div>

        {/* Laporan Data Limbah */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.24 }}
          className="sipkj-card p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="text-xs font-semibold text-amber-600">Periode {selectedPeriod}</div>
            <h3 className="font-display text-sm font-bold text-slate-900 mt-0.5">
              Laporan Data Limbah Bulanan (5 Kategori & Foto)
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Terdapat {limbahBulanIni.length} catatan penimbangan harian pada periode terpilih
              lengkap dengan foto dalam sel tabel & blok tanda tangan.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => exportLimbahPDF(db.profil, limbahBulanIni, selectedPeriod)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh PDF Laporan Limbah</span>
            </button>
          </div>
        </motion.div>
      </div>

      {/* Cetak Surat Jalan Terbaru */}
      {db.suratJalan.length > 0 && (
        <div className="sipkj-card p-5 space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Cetak Ulang Berita Acara & Surat Jalan Terbaru
          </h3>
          <div className="divide-y divide-slate-100 text-xs">
            {db.suratJalan.slice(0, 5).map((sj) => (
              <div key={sj.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-tabular font-semibold text-slate-900">
                    {sj.nomorSurat}
                  </span>
                  <span className="text-slate-500 ml-2 font-tabular">
                    · {sj.driverNama} ({sj.noPolisi}) · Besar {sj.totalPorsiBesar} / Kecil{' '}
                    {sj.totalPorsiKecil}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => exportSuratJalanPDF(db.profil, sj, db.drivers, db.picList)}
                  className="text-[#1D4ED8] hover:underline font-semibold"
                >
                  Download PDF
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Download,
  Edit2,
  FileCheck2,
  FileSpreadsheet,
  Plus,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useSipkjStore } from '../store/useSipkjStore';
import {
  Driver,
  StatusSuratJalan,
  SuratJalan,
  TujuanSuratJalan,
  hitungPorsiDariRincian,
} from '../types/sipkj';
import { formatAngka, formatTanggalID, toRomanMonth, todayISO } from '../utils/formatters';
import { exportDataPmDriverExcel } from '../utils/excelHelper';
import { exportDataPmDriverPDF, exportSuratJalanPDF } from '../utils/pdfGenerator';

export const DriverSuratJalanPage: React.FC = () => {
  const { db, upsertDriver, deleteDriver, upsertSuratJalan, deleteSuratJalan } = useSipkjStore();
  const [activeTab, setActiveTab] = useState<'surat-jalan' | 'driver'>('surat-jalan');

  // Driver Modal
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [driverForm, setDriverForm] = useState<Omit<Driver, 'id'>>({
    nama: '',
    noHp: '',
    noPolisi: '',
    rute: '',
    instansiIds: [],
    aktif: true,
  });

  // Surat Jalan Modal
  const [sjModalOpen, setSjModalOpen] = useState(false);
  const [editingSj, setEditingSj] = useState<SuratJalan | null>(null);
  const [sjForm, setSjForm] = useState<{
    nomorSurat: string;
    tanggal: string;
    driverId: string;
    jamBerangkat: string;
    waktuBatasMakanSekolah: string;
    waktuBatasMakanPosyandu: string;
    selectedInstansiIds: string[];
    catatan: string;
    status: StatusSuratJalan;
  }>({
    nomorSurat: '',
    tanggal: todayISO(),
    driverId: db.drivers[0]?.id || '',
    jamBerangkat: '07:30',
    waktuBatasMakanSekolah:
      db.profil.waktuBatasMakanSekolah || db.profil.waktuBatasMakan || '11.30 WIB',
    waktuBatasMakanPosyandu:
      db.profil.waktuBatasMakanPosyandu || db.profil.waktuBatasMakan || '12.00 WIB',
    selectedInstansiIds: db.drivers[0]?.instansiIds || [],
    catatan: '',
    status: 'Draft',
  });

  const generateNomorSj = (tanggal: string) => {
    const seq = String(db.suratJalan.length + 1).padStart(3, '0');
    const [y, m] = tanggal.split('-');
    const roman = toRomanMonth(parseInt(m || '1', 10));
    return `SJ/${seq}/SPPG-KJ/${roman}/${y || '2026'}`;
  };

  const openNewDriver = () => {
    setEditingDriver(null);
    setDriverForm({
      nama: '',
      noHp: '',
      noPolisi: '',
      rute: '',
      instansiIds: [],
      aktif: true,
    });
    setDriverModalOpen(true);
  };

  const openEditDriver = (d: Driver) => {
    setEditingDriver(d);
    setDriverForm({
      nama: d.nama,
      noHp: d.noHp,
      noPolisi: d.noPolisi,
      rute: d.rute,
      instansiIds: [...d.instansiIds],
      aktif: d.aktif,
    });
    setDriverModalOpen(true);
  };

  const handleSaveDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverForm.nama.trim()) return;
    upsertDriver({ ...driverForm, id: editingDriver?.id });
    setDriverModalOpen(false);
  };

  const openNewSj = () => {
    const tgl = todayISO();
    const firstDriver = db.drivers[0];
    setEditingSj(null);
    setSjForm({
      nomorSurat: generateNomorSj(tgl),
      tanggal: tgl,
      driverId: firstDriver?.id || '',
      jamBerangkat: '07:30',
      waktuBatasMakanSekolah:
        db.profil.waktuBatasMakanSekolah || db.profil.waktuBatasMakan || '11.30 WIB',
      waktuBatasMakanPosyandu:
        db.profil.waktuBatasMakanPosyandu || db.profil.waktuBatasMakan || '12.00 WIB',
      selectedInstansiIds: firstDriver?.instansiIds || [],
      catatan: '',
      status: 'Draft',
    });
    setSjModalOpen(true);
  };

  const openEditSj = (sj: SuratJalan) => {
    setEditingSj(sj);
    setSjForm({
      nomorSurat: sj.nomorSurat,
      tanggal: sj.tanggal,
      driverId: sj.driverId,
      jamBerangkat: sj.jamBerangkat,
      waktuBatasMakanSekolah:
        sj.waktuBatasMakanSekolah ||
        sj.waktuBatasMakan ||
        db.profil.waktuBatasMakanSekolah ||
        db.profil.waktuBatasMakan ||
        '11.30 WIB',
      waktuBatasMakanPosyandu:
        sj.waktuBatasMakanPosyandu ||
        db.profil.waktuBatasMakanPosyandu ||
        sj.waktuBatasMakan ||
        db.profil.waktuBatasMakan ||
        '12.00 WIB',
      selectedInstansiIds: sj.tujuanList.map((t) => t.instansiId),
      catatan: sj.catatan,
      status: sj.status,
    });
    setSjModalOpen(true);
  };

  const handleDriverChangeInSj = (driverId: string) => {
    const drv = db.drivers.find((d) => d.id === driverId);
    setSjForm((prev) => ({
      ...prev,
      driverId,
      selectedInstansiIds: drv ? [...drv.instansiIds] : prev.selectedInstansiIds,
    }));
  };

  const computedTujuanList: TujuanSuratJalan[] = useMemo(() => {
    return sjForm.selectedInstansiIds
      .map((id) => {
        const inst = db.instansi.find((x) => x.id === id);
        if (!inst) return null;
        const popToday =
          db.popRecords.find((p) => p.instansiId === id && p.tanggal === sjForm.tanggal) ||
          db.popRecords.find((p) => p.instansiId === id);
        const calc = hitungPorsiDariRincian(inst.rincian);
        return {
          instansiId: inst.id,
          namaInstansi: inst.nama,
          jenis: inst.jenis,
          porsiBesar: popToday ? popToday.porsiBesar : calc.porsiBesar,
          porsiKecil: popToday ? popToday.porsiKecil : calc.porsiKecil,
        };
      })
      .filter((x): x is TujuanSuratJalan => x !== null);
  }, [sjForm.selectedInstansiIds, sjForm.tanggal, db.instansi, db.popRecords]);

  const sjTotals = useMemo(() => {
    const besar = computedTujuanList.reduce((a, b) => a + b.porsiBesar, 0);
    const kecil = computedTujuanList.reduce((a, b) => a + b.porsiKecil, 0);
    return { besar, kecil };
  }, [computedTujuanList]);

  const handleSaveSj = (e: React.FormEvent) => {
    e.preventDefault();
    const drv = db.drivers.find((d) => d.id === sjForm.driverId);
    if (!drv || computedTujuanList.length === 0) return;

    upsertSuratJalan({
      id: editingSj?.id,
      createdAt: editingSj?.createdAt,
      nomorSurat: sjForm.nomorSurat.trim() || generateNomorSj(sjForm.tanggal),
      tanggal: sjForm.tanggal,
      driverId: drv.id,
      driverNama: drv.nama,
      noPolisi: drv.noPolisi,
      jamBerangkat: sjForm.jamBerangkat,
      waktuBatasMakan:
        sjForm.waktuBatasMakanSekolah.trim() ||
        db.profil.waktuBatasMakanSekolah ||
        db.profil.waktuBatasMakan ||
        '11.30 WIB',
      waktuBatasMakanSekolah:
        sjForm.waktuBatasMakanSekolah.trim() ||
        db.profil.waktuBatasMakanSekolah ||
        db.profil.waktuBatasMakan ||
        '11.30 WIB',
      waktuBatasMakanPosyandu:
        sjForm.waktuBatasMakanPosyandu.trim() ||
        db.profil.waktuBatasMakanPosyandu ||
        db.profil.waktuBatasMakan ||
        '12.00 WIB',
      tujuanList: computedTujuanList,
      totalPorsiBesar: sjTotals.besar,
      totalPorsiKecil: sjTotals.kecil,
      catatan: sjForm.catatan,
      status: sjForm.status,
    });
    setSjModalOpen(false);
  };

  const toggleStatusSj = (sj: SuratJalan, status: StatusSuratJalan) => {
    upsertSuratJalan({ ...sj, status });
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* Header Tabs + Download Data PM Driver */}
      <div className="sipkj-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#EAF1FF] rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('surat-jalan')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'surat-jalan'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Surat Jalan Driver ({db.suratJalan.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('driver')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'driver'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Data Driver & PM ({db.drivers.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportDataPmDriverExcel(db.drivers, db.instansi, db.picList, 'ALL')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-white hover:bg-blue-50 text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#059669]" />
            <span>Excel PM Driver</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportDataPmDriverPDF(db.profil, db.drivers, db.instansi, db.picList, 'ALL')
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-[#EAF1FF] hover:bg-blue-100 text-xs font-semibold text-[#1D4ED8] whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF PM Semua Driver</span>
          </button>
          <button
            type="button"
            onClick={activeTab === 'surat-jalan' ? openNewSj : openNewDriver}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{activeTab === 'surat-jalan' ? 'Buat Surat Jalan' : 'Tambah Driver'}</span>
          </button>
        </div>
      </div>

      {activeTab === 'surat-jalan' ? (
        <div className="space-y-4">
          {db.suratJalan.length === 0 ? (
            <div className="sipkj-card p-10 text-center text-xs text-slate-500">
              Belum ada surat jalan dibuat. Klik "Buat Surat Jalan" untuk memulai.
            </div>
          ) : (
            db.suratJalan.map((sj, index) => (
              <motion.div
                key={sj.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: index * 0.05 }}
                className="sipkj-card p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-tabular font-semibold text-[#1D4ED8]">
                        {sj.nomorSurat}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTanggalID(sj.tanggal)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-tabular">Berangkat {sj.jamBerangkat} WIB</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-tabular">
                        {(() => {
                          const hasSekolah = sj.tujuanList.some((t) => t.jenis === 'Sekolah');
                          const hasPosyandu = sj.tujuanList.some((t) => t.jenis === 'Posyandu');
                          const jamSekolah =
                            sj.waktuBatasMakanSekolah ||
                            sj.waktuBatasMakan ||
                            db.profil.waktuBatasMakanSekolah ||
                            db.profil.waktuBatasMakan ||
                            '11.30 WIB';
                          const jamPosyandu =
                            sj.waktuBatasMakanPosyandu ||
                            db.profil.waktuBatasMakanPosyandu ||
                            sj.waktuBatasMakan ||
                            db.profil.waktuBatasMakan ||
                            '12.00 WIB';
                          if (hasSekolah && hasPosyandu) {
                            return `Batas Makan Sekolah ${jamSekolah} · Posyandu ${jamPosyandu}`;
                          }
                          if (hasPosyandu) return `Batas Makan Posyandu ${jamPosyandu}`;
                          return `Batas Makan Sekolah ${jamSekolah}`;
                        })()}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-slate-900 mt-1 flex items-center gap-2">
                      <Truck className="w-4 h-4 text-[#1D4ED8]" />
                      <span>
                        {sj.driverNama} ({sj.noPolisi})
                      </span>
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={sj.status}
                      onChange={(e) => toggleStatusSj(sj, e.target.value as StatusSuratJalan)}
                      className="px-2.5 py-1.5 text-xs font-semibold border border-blue-100 rounded-xl bg-[#F4F8FF] text-slate-800"
                    >
                      <option value="Draft">Status: Draft</option>
                      <option value="Dikirim">Status: Dikirim</option>
                      <option value="Selesai">Status: Selesai</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        exportSuratJalanPDF(db.profil, sj, db.drivers, db.picList, db.instansi)
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Cetak Berita Acara / PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditSj(sj)}
                      className="p-1.5 text-slate-500 hover:text-[#1D4ED8] hover:bg-[#EAF1FF] rounded-lg transition-colors"
                      title="Edit Surat Jalan"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSuratJalan(sj.id)}
                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="Hapus Surat Jalan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-medium">Tujuan Sekolah / Posyandu</th>
                        <th className="py-2 px-3 font-medium">Kategori</th>
                        <th className="py-2 px-3 text-right font-medium">Porsi Besar</th>
                        <th className="py-2 px-3 text-right font-medium">Porsi Kecil</th>
                        <th className="py-2 pl-3 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sj.tujuanList.map((t) => (
                        <tr key={t.instansiId}>
                          <td className="py-2 pr-3 font-medium text-slate-900">{t.namaInstansi}</td>
                          <td className="py-2 px-3 text-slate-600">{t.jenis}</td>
                          <td className="py-2 px-3 text-right font-tabular text-[#1D4ED8] font-semibold">
                            {formatAngka(t.porsiBesar)}
                          </td>
                          <td className="py-2 px-3 text-right font-tabular text-[#0284C7] font-semibold">
                            {formatAngka(t.porsiKecil)}
                          </td>
                          <td className="py-2 pl-3 text-right font-tabular font-bold text-slate-900">
                            {formatAngka(t.porsiBesar + t.porsiKecil)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-slate-200 font-bold text-slate-900">
                        <td colSpan={2} className="py-2.5 pr-3">
                          Total Muatan Surat Jalan
                        </td>
                        <td className="py-2.5 px-3 text-right font-tabular text-[#1D4ED8]">
                          {formatAngka(sj.totalPorsiBesar)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-tabular text-[#0284C7]">
                          {formatAngka(sj.totalPorsiKecil)}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-tabular">
                          {formatAngka(sj.totalPorsiBesar + sj.totalPorsiKecil)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {sj.catatan && (
                  <div className="text-xs text-slate-600 pt-1">
                    <span className="font-semibold text-slate-800">Catatan: </span>
                    {sj.catatan}
                  </div>
                )}
              </motion.div>
            ))
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {db.drivers.map((drv, index) => {
            const tujuanItems = drv.instansiIds
              .map((id) => db.instansi.find((x) => x.id === id))
              .filter((x): x is NonNullable<typeof x> => Boolean(x));

            const totalBesar = tujuanItems.reduce(
              (acc, inst) => acc + hitungPorsiDariRincian(inst.rincian).porsiBesar,
              0
            );
            const totalKecil = tujuanItems.reduce(
              (acc, inst) => acc + hitungPorsiDariRincian(inst.rincian).porsiKecil,
              0
            );

            return (
              <motion.div
                key={drv.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: index * 0.05 }}
                className="sipkj-card p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <div className="text-xs text-slate-500 font-tabular">
                        {drv.noPolisi} · {drv.noHp} · {drv.aktif ? 'Aktif' : 'Nonaktif'}
                      </div>
                      <h3 className="font-display text-sm font-bold text-slate-900 mt-0.5">
                        {drv.nama}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">{drv.rute}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditDriver(drv)}
                        className="p-1.5 text-slate-500 hover:text-[#1D4ED8] hover:bg-[#EAF1FF] rounded-lg"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDriver(drv.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-700 mb-2">
                      Alokasi Muatan Tujuan ({tujuanItems.length} Titik)
                    </div>
                    {tujuanItems.length === 0 ? (
                      <div className="text-xs text-slate-400 italic">
                        Belum ada rute tujuan dipilih.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {tujuanItems.map((inst) => {
                          const c = hitungPorsiDariRincian(inst.rincian);
                          return (
                            <div
                              key={inst.id}
                              className="py-1.5 flex items-center justify-between gap-2"
                            >
                              <span className="text-slate-800 font-medium truncate">
                                {inst.nama} ({inst.jenis})
                              </span>
                              <span className="font-tabular text-slate-600 shrink-0">
                                PB: <strong className="text-[#1D4ED8]">{c.porsiBesar}</strong> · PK:{' '}
                                <strong className="text-[#0284C7]">{c.porsiKecil}</strong>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-600">Total Muatan Rutin</span>
                    <span className="font-tabular text-slate-900">
                      PB {formatAngka(totalBesar)} · PK {formatAngka(totalKecil)} (Total{' '}
                      {formatAngka(totalBesar + totalKecil)})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        exportDataPmDriverPDF(
                          db.profil,
                          db.drivers,
                          db.instansi,
                          db.picList,
                          drv.id
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh PDF Data PM</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        exportDataPmDriverExcel(db.drivers, db.instansi, db.picList, drv.id)
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#059669]" />
                      <span>Unduh Excel</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Modal Driver */}
      {driverModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F296B]/45 backdrop-blur-xs">
          <form
            onSubmit={handleSaveDriver}
            className="bg-white border border-blue-100 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {editingDriver ? 'Edit Data Driver' : 'Tambah Driver Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setDriverModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Driver</label>
                <input
                  type="text"
                  required
                  value={driverForm.nama}
                  onChange={(e) => setDriverForm({ ...driverForm, nama: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">No. HP / WA</label>
                <input
                  type="text"
                  required
                  value={driverForm.noHp}
                  onChange={(e) => setDriverForm({ ...driverForm, noHp: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nomor Polisi Kendaraan
                </label>
                <input
                  type="text"
                  required
                  value={driverForm.noPolisi}
                  onChange={(e) => setDriverForm({ ...driverForm, noPolisi: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={driverForm.aktif ? 'aktif' : 'nonaktif'}
                  onChange={(e) =>
                    setDriverForm({ ...driverForm, aktif: e.target.value === 'aktif' })
                  }
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl bg-white"
                >
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Deskripsi Rute / Area
                </label>
                <input
                  type="text"
                  value={driverForm.rute}
                  onChange={(e) => setDriverForm({ ...driverForm, rute: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200">
              <div className="text-xs font-semibold text-slate-800 mb-2">
                Pilih Alokasi Sekolah & Posyandu
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                {db.instansi.map((inst) => {
                  const checked = driverForm.instansiIds.includes(inst.id);
                  const calc = hitungPorsiDariRincian(inst.rincian);
                  return (
                    <label
                      key={inst.id}
                      className={`flex items-start gap-2 p-2 rounded-xl border text-xs cursor-pointer ${
                        checked
                          ? 'border-[#1D4ED8] bg-[#EAF1FF]'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setDriverForm({
                              ...driverForm,
                              instansiIds: [...driverForm.instansiIds, inst.id],
                            });
                          } else {
                            setDriverForm({
                              ...driverForm,
                              instansiIds: driverForm.instansiIds.filter((id) => id !== inst.id),
                            });
                          }
                        }}
                        className="mt-0.5 accent-[#1D4ED8]"
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">{inst.nama}</div>
                        <div className="text-[11px] text-slate-500 font-tabular">
                          Besar {calc.porsiBesar} · Kecil {calc.porsiKecil}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setDriverModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-xl"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold btn-blue-gradient rounded-xl"
              >
                Simpan Driver
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Surat Jalan */}
      {sjModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F296B]/45 backdrop-blur-xs">
          <form
            onSubmit={handleSaveSj}
            className="bg-white border border-blue-100 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#1D4ED8]" />
                <span>{editingSj ? 'Edit Surat Jalan' : 'Buat Surat Jalan Driver'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setSjModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nomor Surat Jalan
                </label>
                <input
                  type="text"
                  required
                  value={sjForm.nomorSurat}
                  onChange={(e) => setSjForm({ ...sjForm, nomorSurat: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={sjForm.tanggal}
                  onChange={(e) => setSjForm({ ...sjForm, tanggal: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pilih Driver
                </label>
                <select
                  value={sjForm.driverId}
                  onChange={(e) => handleDriverChangeInSj(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl bg-white"
                >
                  {db.drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nama} ({d.noPolisi})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jam Berangkat
                  </label>
                  <input
                    type="time"
                    value={sjForm.jamBerangkat}
                    onChange={(e) => setSjForm({ ...sjForm, jamBerangkat: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={sjForm.status}
                    onChange={(e) =>
                      setSjForm({ ...sjForm, status: e.target.value as StatusSuratJalan })
                    }
                    className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl bg-white"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Dikirim">Dikirim</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Batas Makan Sekolah
                  </label>
                  <input
                    type="text"
                    value={sjForm.waktuBatasMakanSekolah}
                    onChange={(e) =>
                      setSjForm({ ...sjForm, waktuBatasMakanSekolah: e.target.value })
                    }
                    placeholder="11.30 WIB"
                    className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Batas Makan Posyandu
                  </label>
                  <input
                    type="text"
                    value={sjForm.waktuBatasMakanPosyandu}
                    onChange={(e) =>
                      setSjForm({ ...sjForm, waktuBatasMakanPosyandu: e.target.value })
                    }
                    placeholder="12.00 WIB"
                    className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-tabular"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-800">
                  Daftar Tujuan Pengiriman (Otomatis Ambil Data POP / Master)
                </span>
                <span className="text-xs font-tabular text-slate-700">
                  Besar: <strong className="text-[#1D4ED8]">{sjTotals.besar}</strong> · Kecil:{' '}
                  <strong className="text-[#0284C7]">{sjTotals.kecil}</strong>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                {db.instansi.map((inst) => {
                  const checked = sjForm.selectedInstansiIds.includes(inst.id);
                  const pop =
                    db.popRecords.find((p) => p.instansiId === inst.id && p.tanggal === sjForm.tanggal) ||
                    db.popRecords.find((p) => p.instansiId === inst.id);
                  const calc = hitungPorsiDariRincian(inst.rincian);
                  const besar = pop ? pop.porsiBesar : calc.porsiBesar;
                  const kecil = pop ? pop.porsiKecil : calc.porsiKecil;

                  return (
                    <label
                      key={inst.id}
                      className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs cursor-pointer ${
                        checked
                          ? 'border-[#1D4ED8] bg-[#EAF1FF]'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSjForm({
                              ...sjForm,
                              selectedInstansiIds: [...sjForm.selectedInstansiIds, inst.id],
                            });
                          } else {
                            setSjForm({
                              ...sjForm,
                              selectedInstansiIds: sjForm.selectedInstansiIds.filter(
                                (id) => id !== inst.id
                              ),
                            });
                          }
                        }}
                        className="mt-0.5 accent-[#1D4ED8]"
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">{inst.nama}</div>
                        <div className="text-[11px] text-slate-500 font-tabular">
                          Besar {besar} · Kecil {kecil} {pop ? '(POP)' : '(Master)'}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catatan Muatan
              </label>
              <textarea
                rows={2}
                value={sjForm.catatan}
                onChange={(e) => setSjForm({ ...sjForm, catatan: e.target.value })}
                placeholder="Instruksi khusus pengiriman atau catatan wadah ompreng..."
                className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSjModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-xl"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold btn-blue-gradient rounded-xl"
              >
                Simpan Surat Jalan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

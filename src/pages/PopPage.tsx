import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Download, FileSpreadsheet, Plus, Trash2 } from 'lucide-react';
import { useSipkjStore } from '../store/useSipkjStore';
import { JenisInstansi, PopRecord, hitungPorsiDariRincian } from '../types/sipkj';
import { formatAngka } from '../utils/formatters';
import { exportPopExcel } from '../utils/excelHelper';
import { exportPopPDF } from '../utils/pdfGenerator';

export const PopPage: React.FC = () => {
  const { db, upsertPop, deletePop, deleteManyPop, clearAllPop } = useSipkjStore();
  const [jenisTab, setJenisTab] = useState<'Semua' | JenisInstansi>('Semua');

  // Form input POP: tanpa tanggal, strictly Porsi Besar (PB) & Porsi Kecil (PK)
  const [formInstansiId, setFormInstansiId] = useState<string>(db.instansi[0]?.id || '');
  const [formPorsiBesar, setFormPorsiBesar] = useState<number>(() => {
    const first = db.instansi[0];
    return first ? hitungPorsiDariRincian(first.rincian).porsiBesar : 0;
  });
  const [formPorsiKecil, setFormPorsiKecil] = useState<number>(() => {
    const first = db.instansi[0];
    return first ? hitungPorsiDariRincian(first.rincian).porsiKecil : 0;
  });
  const [savedNotice, setSavedNotice] = useState(false);

  // Multi-select & inline confirm delete all
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const findDriverForInstansi = (instansiId: string) => {
    const drv = db.drivers.find((d) => d.instansiIds.includes(instansiId));
    return drv ? drv.nama : '-';
  };

  const handleSelectInstansi = (id: string) => {
    setFormInstansiId(id);
    const inst = db.instansi.find((x) => x.id === id);
    if (inst) {
      const existing = db.popRecords.find((r) => r.instansiId === inst.id);
      if (existing) {
        setFormPorsiBesar(existing.porsiBesar);
        setFormPorsiKecil(existing.porsiKecil);
      } else {
        const calc = hitungPorsiDariRincian(inst.rincian);
        setFormPorsiBesar(calc.porsiBesar);
        setFormPorsiKecil(calc.porsiKecil);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const inst = db.instansi.find((x) => x.id === formInstansiId);
    if (!inst) return;
    const existing = db.popRecords.find((r) => r.instansiId === inst.id);
    upsertPop({
      id: existing?.id,
      instansiId: inst.id,
      namaInstansi: inst.nama,
      jenis: inst.jenis,
      porsiBesar: Math.max(0, Number(formPorsiBesar) || 0),
      porsiKecil: Math.max(0, Number(formPorsiKecil) || 0),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleAutoFillFromMaster = () => {
    db.instansi.forEach((inst) => {
      const calc = hitungPorsiDariRincian(inst.rincian);
      const existing = db.popRecords.find((r) => r.instansiId === inst.id);
      upsertPop({
        id: existing?.id,
        instansiId: inst.id,
        namaInstansi: inst.nama,
        jenis: inst.jenis,
        porsiBesar: calc.porsiBesar,
        porsiKecil: calc.porsiKecil,
      });
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const filteredRecords = useMemo(() => {
    return db.popRecords
      .filter((r) => {
        if (jenisTab !== 'Semua' && r.jenis !== jenisTab) return false;
        return true;
      })
      .sort((a, b) => a.jenis.localeCompare(b.jenis) || a.namaInstansi.localeCompare(b.namaInstansi));
  }, [db.popRecords, jenisTab]);

  const totals = useMemo(() => {
    const besar = filteredRecords.reduce((a, b) => a + b.porsiBesar, 0);
    const kecil = filteredRecords.reduce((a, b) => a + b.porsiKecil, 0);
    const pmSekolah = filteredRecords
      .filter((r) => r.jenis === 'Sekolah')
      .reduce((a, b) => a + b.porsiBesar + b.porsiKecil, 0);
    const pmPosyandu = filteredRecords
      .filter((r) => r.jenis === 'Posyandu')
      .reduce((a, b) => a + b.porsiBesar + b.porsiKecil, 0);
    return { besar, kecil, total: besar + kecil, pmSekolah, pmPosyandu };
  }, [filteredRecords]);

  const handleInlineEdit = (rec: PopRecord, field: 'porsiBesar' | 'porsiKecil', val: number) => {
    upsertPop({
      ...rec,
      [field]: Math.max(0, Number(val) || 0),
    });
  };

  const visibleIds = useMemo(() => filteredRecords.map((r) => r.id), [filteredRecords]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    deleteManyPop(selectedIds);
    setSelectedIds([]);
  };

  const handleClearAll = () => {
    clearAllPop();
    setSelectedIds([]);
    setConfirmClearAll(false);
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* Form Input POP (Tanpa Tanggal) */}
      <form onSubmit={handleSubmit} className="sipkj-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Input Data Pengisian POP Sekolah & Posyandu
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Input mencatat jumlah Porsi Besar (PB) dan Porsi Kecil (PK) per Sekolah / Posyandu tanpa perlu memilih tanggal
            </p>
          </div>
          <button
            type="button"
            onClick={handleAutoFillFromMaster}
            className="w-full sm:w-auto px-3.5 py-2 rounded-xl border border-blue-200 bg-[#EAF1FF]/70 hover:bg-[#EAF1FF] text-xs font-semibold text-[#1D4ED8] transition-colors"
          >
            Isi Otomatis Semua Unit dari Master
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sekolah / Posyandu
            </label>
            <select
              value={formInstansiId}
              onChange={(e) => handleSelectInstansi(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl bg-white"
            >
              {db.instansi.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.nama} ({inst.jenis})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              PB (Porsi Besar)
            </label>
            <input
              type="number"
              min={0}
              required
              value={formPorsiBesar}
              onChange={(e) => setFormPorsiBesar(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-tabular"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              PK (Porsi Kecil)
            </label>
            <input
              type="number"
              min={0}
              required
              value={formPorsiKecil}
              onChange={(e) => setFormPorsiKecil(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-tabular"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-xs text-slate-600 font-tabular">
            Total input:{' '}
            <strong className="text-[#0F172A]">
              {formatAngka(formPorsiBesar + formPorsiKecil)} Porsi
            </strong>
          </div>
          <button
            type="submit"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
          >
            {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{savedNotice ? 'Tersimpan' : 'Simpan Data POP'}</span>
          </button>
        </div>
      </form>

      {/* Filter, Multi-Hapus & Export Controls */}
      <div className="sipkj-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAF1FF] rounded-xl">
            {(['Semua', 'Sekolah', 'Posyandu'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setJenisTab(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  jenisTab === tab
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {tab === 'Semua' ? 'Semua POP' : `POP ${tab}`}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 whitespace-nowrap transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Seleksi ({selectedIds.length})</span>
              </button>
            )}
            {db.popRecords.length > 0 && !confirmClearAll && (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-700 whitespace-nowrap transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Semua</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => exportPopExcel(filteredRecords, '', db.drivers)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Unduh Excel POP</span>
            </button>
            <button
              type="button"
              onClick={() => exportPopPDF(db.profil, filteredRecords, '', db.drivers)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh PDF POP</span>
            </button>
          </div>
        </div>

        {confirmClearAll && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-rose-800">
              Yakin hapus seluruh {formatAngka(db.popRecords.length)} data POP? Tindakan ini tidak bisa dibatalkan.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-3 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold"
              >
                Ya, Hapus Semua
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Ringkasan Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="bg-gradient-to-br from-[#1E40AF] via-[#1D4ED8] to-[#3B82F6] text-white rounded-[20px] p-4 shadow-[0_12px_28px_rgba(29,78,216,0.22)]"
        >
          <div className="text-xs text-white/85">PM SEKOLAH (PB + PK)</div>
          <div className="font-display mt-1 text-2xl font-bold font-tabular">
            {formatAngka(totals.pmSekolah)}
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06 }}
          className="bg-gradient-to-br from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white rounded-[20px] p-4 shadow-[0_12px_28px_rgba(2,132,199,0.22)]"
        >
          <div className="text-xs text-white/85">PM POSYANDU (PB + PK)</div>
          <div className="font-display mt-1 text-2xl font-bold font-tabular">
            {formatAngka(totals.pmPosyandu)}
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.12 }}
          className="bg-gradient-to-br from-[#059669] via-[#10B981] to-[#34D399] text-white rounded-[20px] p-4 shadow-[0_12px_28px_rgba(5,150,105,0.22)]"
        >
          <div className="text-xs text-white/85">TOTAL PM (PB {formatAngka(totals.besar)} · PK {formatAngka(totals.kecil)})</div>
          <div className="font-display mt-1 text-2xl font-bold font-tabular">
            {formatAngka(totals.total)}
          </div>
        </motion.div>
      </div>

      {/* Tabel POP (Tanpa Kolom Tanggal, dengan Checkbox Seleksi) */}
      <div className="sipkj-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F4F8FF] border-b border-blue-100 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    aria-label="Pilih semua data POP"
                    className="accent-[#1D4ED8] cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3 w-11 text-center">NO</th>
                <th className="py-3 px-4">Nama Sekolah / Posyandu</th>
                <th className="py-3 px-3">Kategori</th>
                <th className="py-3 px-3 text-right">PB</th>
                <th className="py-3 px-3 text-right">PK</th>
                <th className="py-3 px-3 text-right">TOTAL</th>
                <th className="py-3 px-3">Driver</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    Belum ada data pengisian POP. Klik "Isi Otomatis Semua Unit dari Master" atau simpan manual di atas.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec, idx) => {
                  const checked = selectedSet.has(rec.id);
                  return (
                    <tr
                      key={rec.id}
                      className={`transition-colors ${
                        checked ? 'bg-blue-50/70' : 'hover:bg-[#F4F8FF]/80'
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectOne(rec.id)}
                          aria-label={`Pilih ${rec.namaInstansi}`}
                          className="accent-[#1D4ED8] cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center font-tabular text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-[#0F172A]">
                        {rec.namaInstansi}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{rec.jenis}</td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          value={rec.porsiBesar}
                          onChange={(e) =>
                            handleInlineEdit(rec, 'porsiBesar', Number(e.target.value))
                          }
                          className="w-18 text-right px-2 py-1 border border-blue-100 rounded-lg font-tabular text-[#1D4ED8] font-semibold"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          value={rec.porsiKecil}
                          onChange={(e) =>
                            handleInlineEdit(rec, 'porsiKecil', Number(e.target.value))
                          }
                          className="w-18 text-right px-2 py-1 border border-blue-100 rounded-lg font-tabular text-emerald-600 font-semibold"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-tabular font-bold text-[#0F172A]">
                        {formatAngka(rec.porsiBesar + rec.porsiKecil)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 font-medium whitespace-nowrap">
                        {findDriverForInstansi(rec.instansiId)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            deletePop(rec.id);
                            setSelectedIds((prev) => prev.filter((x) => x !== rec.id));
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                          title="Hapus baris POP"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredRecords.length > 0 && (
              <tfoot>
                <tr className="bg-[#F4F8FF] border-t border-blue-100 text-xs font-bold text-[#0F172A]">
                  <td colSpan={4} className="py-3 px-4">
                    TOTAL REKAPITULASI POP
                  </td>
                  <td className="py-3 px-3 text-right font-tabular text-[#1D4ED8]">
                    {formatAngka(totals.besar)}
                  </td>
                  <td className="py-3 px-3 text-right font-tabular text-emerald-600">
                    {formatAngka(totals.kecil)}
                  </td>
                  <td className="py-3 px-3 text-right font-tabular">
                    {formatAngka(totals.total)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

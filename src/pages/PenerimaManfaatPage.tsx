import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit2,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useSipkjStore } from '../store/useSipkjStore';
import {
  InstansiPenerima,
  JenisInstansi,
  JenisPorsi,
  KATEGORI_SASARAN_LIST,
  KategoriSasaran,
  PenerimaIndividu,
  emptyRincianJenjang,
  getJenisInstansiByKategori,
  getKategoriMeta,
  getPorsiByKategori,
  hitungPorsiDariRincian,
} from '../types/sipkj';
import { formatAngka } from '../utils/formatters';
import {
  ParsedInstansiRow,
  downloadTemplateBnbaExcel,
  downloadTemplateInstansiExcel,
  exportBnbaByInstansiExcel,
  exportPenerimaManfaatExcel,
  parseInstansiExcel,
} from '../utils/excelHelper';
import {
  exportBnbaByInstansiPDF,
  exportBnbaListPDF,
  exportPenerimaManfaatPDF,
} from '../utils/pdfGenerator';

export const PenerimaManfaatPage: React.FC = () => {
  const {
    db,
    upsertInstansi,
    upsertManyInstansi,
    deleteInstansi,
    addIndividu,
    updateIndividu,
    deleteIndividu,
  } = useSipkjStore();

  const excelInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<'instansi' | 'individu'>('instansi');
  const [search, setSearch] = useState('');
  const [filterJenis, setFilterJenis] = useState<'Semua' | JenisInstansi>('Semua');
  const [filterKategori, setFilterKategori] = useState<'Semua' | KategoriSasaran>('Semua');
  const [filterPorsi, setFilterPorsi] = useState<'Semua' | JenisPorsi>('Semua');
  const [selectedBnbaInstansiId, setSelectedBnbaInstansiId] = useState<string>('ALL');
  const [indPage, setIndPage] = useState(1);
  const IND_PAGE_SIZE = 24;

  // Upload Excel Instansi State
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState('');
  const [importFileName, setImportFileName] = useState('');
  const [parsedInstRows, setParsedInstRows] = useState<ParsedInstansiRow[]>([]);
  const [importSuccessMsg, setImportSuccessMsg] = useState('');

  // Modal Instansi
  const [instModalOpen, setInstModalOpen] = useState(false);
  const [editingInst, setEditingInst] = useState<InstansiPenerima | null>(null);
  const [instForm, setInstForm] = useState<Omit<InstansiPenerima, 'id'>>({
    nama: '',
    jenis: 'Sekolah',
    wilayah: '',
    kodeInstansi: '',
    alamat: '',
    picNama: '',
    picHp: '',
    tanggalMulaiMbg: '',
    titikLokasi: '',
    jadwalPenerimaan: '',
    rincian: emptyRincianJenjang(),
  });

  // Modal Individu
  const [indModalOpen, setIndModalOpen] = useState(false);
  const [editingInd, setEditingInd] = useState<PenerimaIndividu | null>(null);
  const [indForm, setIndForm] = useState({
    nama: '',
    nikNisn: '',
    alamat: '',
    instansiId: '',
    namaInstansi: '',
    kategori: 'SD_1_3' as KategoriSasaran,
    tanggalLahir: '',
    usia: '',
    hpht: '',
    namaWali: '',
  });

  const totals = useMemo(() => {
    let besar = 0;
    let kecil = 0;
    let sekolahBesar = 0;
    let sekolahKecil = 0;
    let sekolahPbSiswa = 0;
    let sekolahGuru = 0;
    let totalBalita = 0;
    let posyanduBesar = 0;
    let posyanduKecil = 0;

    db.instansi.forEach((inst) => {
      const c = hitungPorsiDariRincian(inst.rincian);
      besar += c.porsiBesar;
      kecil += c.porsiKecil;
      if (inst.jenis === 'Sekolah') {
        sekolahBesar += c.porsiBesar;
        sekolahKecil += c.porsiKecil;
        sekolahPbSiswa +=
          (inst.rincian.SD_4_6 || 0) +
          (inst.rincian.MTS_SMP || 0) +
          (inst.rincian.SMA_SMK_MA || 0);
        sekolahGuru += inst.rincian.GURU || 0;
      } else {
        posyanduBesar += c.porsiBesar;
        posyanduKecil += c.porsiKecil;
        totalBalita += inst.rincian.BALITA || 0;
      }
    });

    return {
      besar,
      kecil,
      total: besar + kecil,
      sekolahBesar,
      sekolahKecil,
      sekolahPbSiswa,
      sekolahGuru,
      totalBalita,
      posyanduBesar,
      posyanduKecil,
    };
  }, [db.instansi]);

  const filteredInstansi = useMemo(() => {
    return db.instansi.filter((inst) => {
      if (filterJenis !== 'Semua' && inst.jenis !== filterJenis) return false;
      if (filterKategori !== 'Semua' && (inst.rincian[filterKategori] || 0) === 0) return false;
      const calc = hitungPorsiDariRincian(inst.rincian);
      if (filterPorsi === 'Besar' && calc.porsiBesar === 0) return false;
      if (filterPorsi === 'Kecil' && calc.porsiKecil === 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          inst.nama.toLowerCase().includes(q) ||
          inst.picNama.toLowerCase().includes(q) ||
          inst.alamat.toLowerCase().includes(q) ||
          (inst.wilayah || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [db.instansi, filterJenis, filterKategori, filterPorsi, search]);

  const filteredIndividu = useMemo(() => {
    const targetInst =
      selectedBnbaInstansiId !== 'ALL'
        ? db.instansi.find((x) => x.id === selectedBnbaInstansiId)
        : undefined;

    return db.individu.filter((ind) => {
      if (targetInst) {
        const matchById = ind.instansiId && ind.instansiId === targetInst.id;
        const matchByName =
          ind.namaInstansi.trim().toLowerCase() === targetInst.nama.trim().toLowerCase();
        if (!matchById && !matchByName) return false;
      }
      const jenis = getJenisInstansiByKategori(ind.kategori);
      if (filterJenis !== 'Semua' && jenis !== filterJenis) return false;
      if (filterKategori !== 'Semua' && ind.kategori !== filterKategori) return false;
      if (filterPorsi !== 'Semua' && ind.jenisPorsi !== filterPorsi) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          ind.nama.toLowerCase().includes(q) ||
          ind.nikNisn.toLowerCase().includes(q) ||
          ind.namaInstansi.toLowerCase().includes(q) ||
          ind.alamat.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [db.individu, db.instansi, selectedBnbaInstansiId, filterJenis, filterKategori, filterPorsi, search]);

  const totalIndPages = Math.max(1, Math.ceil(filteredIndividu.length / IND_PAGE_SIZE));
  const safeIndPage = Math.min(indPage, totalIndPages);
  const pagedIndividu = useMemo(() => {
    const start = (safeIndPage - 1) * IND_PAGE_SIZE;
    return filteredIndividu.slice(start, start + IND_PAGE_SIZE);
  }, [filteredIndividu, safeIndPage]);

  const handleInstExcelFile = async (file: File) => {
    setImportError('');
    setImportSuccessMsg('');
    setImportLoading(true);
    setImportFileName(file.name);
    try {
      const lower = file.name.toLowerCase();
      if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls') && !lower.endsWith('.csv')) {
        setImportError('Format file harus .xlsx, .xls, atau .csv');
        setParsedInstRows([]);
        return;
      }
      const rows = await parseInstansiExcel(file, db.instansi);
      if (rows.length === 0) {
        setImportError('Tidak ada baris data yang terbaca pada file Excel tersebut.');
      }
      setParsedInstRows(rows);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal membaca file Excel.');
    } finally {
      setImportLoading(false);
    }
  };

  const validParsedInstRows = useMemo(
    () => parsedInstRows.filter((r) => r.valid),
    [parsedInstRows]
  );

  const handleSaveImportedInstansi = () => {
    if (validParsedInstRows.length === 0) return;
    upsertManyInstansi(validParsedInstRows.map((r) => r.item));
    setImportSuccessMsg(
      `Berhasil menyimpan/memperbarui ${formatAngka(validParsedInstRows.length)} data Sekolah & Posyandu.`
    );
    setParsedInstRows([]);
    setImportFileName('');
    setShowImportPanel(false);
  };

  const openNewInstansi = () => {
    setEditingInst(null);
    setInstForm({
      nama: '',
      jenis: 'Sekolah',
      wilayah: 'Kramat Jaya',
      kodeInstansi: '',
      alamat: '',
      picNama: '',
      picHp: '',
      tanggalMulaiMbg: '',
      titikLokasi: '',
      jadwalPenerimaan: '',
      rincian: emptyRincianJenjang(),
    });
    setInstModalOpen(true);
  };

  const openEditInstansi = (inst: InstansiPenerima) => {
    setEditingInst(inst);
    setInstForm({
      nama: inst.nama,
      jenis: inst.jenis,
      wilayah: inst.wilayah || '',
      kodeInstansi: inst.kodeInstansi || '',
      alamat: inst.alamat,
      picNama: inst.picNama,
      picHp: inst.picHp,
      tanggalMulaiMbg: inst.tanggalMulaiMbg || '',
      titikLokasi: inst.titikLokasi || '',
      jadwalPenerimaan: inst.jadwalPenerimaan || '',
      rincian: { ...inst.rincian },
    });
    setInstModalOpen(true);
  };

  const handleSaveInstansi = (e: React.FormEvent) => {
    e.preventDefault();
    if (!instForm.nama.trim()) return;
    upsertInstansi({
      ...instForm,
      id: editingInst?.id,
    });
    setInstModalOpen(false);
  };

  const openNewIndividu = () => {
    setEditingInd(null);
    const firstInst = db.instansi[0];
    setIndForm({
      nama: '',
      nikNisn: '',
      alamat: '',
      instansiId: firstInst?.id || '',
      namaInstansi: firstInst?.nama || '',
      kategori: 'SD_1_3',
      tanggalLahir: '',
      usia: '',
      hpht: '',
      namaWali: '',
    });
    setIndModalOpen(true);
  };

  const openEditIndividu = (ind: PenerimaIndividu) => {
    setEditingInd(ind);
    setIndForm({
      nama: ind.nama,
      nikNisn: ind.nikNisn,
      alamat: ind.alamat,
      instansiId: ind.instansiId,
      namaInstansi: ind.namaInstansi,
      kategori: ind.kategori,
      tanggalLahir: ind.tanggalLahir || '',
      usia: ind.usia || '',
      hpht: ind.hpht || '',
      namaWali: ind.namaWali || '',
    });
    setIndModalOpen(true);
  };

  const handleSaveIndividu = (e: React.FormEvent) => {
    e.preventDefault();
    if (!indForm.nama.trim()) return;
    const selectedInst = db.instansi.find((x) => x.id === indForm.instansiId);
    const namaInstansi = selectedInst ? selectedInst.nama : indForm.namaInstansi || 'Lainnya';
    const jenisPorsi = getPorsiByKategori(indForm.kategori);

    const extra = {
      tanggalLahir: indForm.tanggalLahir.trim() || undefined,
      usia: indForm.usia.trim() || undefined,
      hpht: indForm.hpht.trim() || undefined,
      namaWali: indForm.namaWali.trim() || undefined,
    };

    if (editingInd) {
      updateIndividu({
        ...editingInd,
        nama: indForm.nama.trim(),
        nikNisn: indForm.nikNisn.trim(),
        alamat: indForm.alamat.trim(),
        instansiId: indForm.instansiId,
        namaInstansi,
        kategori: indForm.kategori,
        jenisPorsi,
        ...extra,
      });
    } else {
      addIndividu({
        nama: indForm.nama.trim(),
        nikNisn: indForm.nikNisn.trim(),
        alamat: indForm.alamat.trim(),
        instansiId: indForm.instansiId,
        namaInstansi,
        kategori: indForm.kategori,
        jenisPorsi,
        ...extra,
      });
    }
    setIndModalOpen(false);
  };

  const handleDownloadScopedBnbaPdf = () => {
    if (selectedBnbaInstansiId !== 'ALL') {
      const target = db.instansi.find((x) => x.id === selectedBnbaInstansiId);
      if (target) {
        exportBnbaByInstansiPDF(db.profil, target, db.individu, db.picList);
        return;
      }
    }
    exportBnbaListPDF(db.profil, filteredIndividu);
  };

  const handleDownloadScopedBnbaExcel = () => {
    if (selectedBnbaInstansiId !== 'ALL') {
      const target = db.instansi.find((x) => x.id === selectedBnbaInstansiId);
      if (target) {
        exportBnbaByInstansiExcel(db.profil, target, db.individu, db.picList);
        return;
      }
    }
    exportPenerimaManfaatExcel(db.instansi, filteredIndividu);
  };

  const previewCalc = hitungPorsiDariRincian(instForm.rincian);
  const sekolahOptions = useMemo(() => db.instansi.filter((i) => i.jenis === 'Sekolah'), [db.instansi]);
  const posyanduOptions = useMemo(() => db.instansi.filter((i) => i.jenis === 'Posyandu'), [db.instansi]);

  return (
    <div className="space-y-5">
      {/* Ringkasan Porsi Sesuai Ketentuan — TK dan Balita Terpisah Jelas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="rounded-[20px] bg-gradient-to-br from-[#1E40AF] via-[#1D4ED8] to-[#3B82F6] text-white p-5 shadow-[0_12px_28px_rgba(29,78,216,0.24)]"
        >
          <div className="text-xs font-medium text-white/85">Total Penerima Manfaat</div>
          <div className="mt-1.5 text-2xl font-extrabold font-tabular">
            {formatAngka(totals.total)} Jiwa
          </div>
          <div className="mt-1.5 text-[11px] text-white/90 font-tabular">
            Porsi Besar: {formatAngka(totals.besar)} · Porsi Kecil: {formatAngka(totals.kecil)}
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06 }}
          className="rounded-[20px] bg-gradient-to-br from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white p-5 shadow-[0_12px_28px_rgba(2,132,199,0.24)]"
        >
          <div className="text-xs font-medium text-white/85">Porsi Sekolah</div>
          <div className="mt-1.5 text-2xl font-extrabold font-tabular">
            {formatAngka(totals.sekolahBesar + totals.sekolahKecil)} Porsi
          </div>
          <div className="mt-1.5 text-[11px] text-white/90 font-tabular">
            PK: {formatAngka(totals.sekolahKecil)} · PB: {formatAngka(totals.sekolahPbSiswa)} · Guru:{' '}
            {formatAngka(totals.sekolahGuru)}
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.12 }}
          className="rounded-[20px] bg-gradient-to-br from-[#059669] via-[#10B981] to-[#34D399] text-white p-5 shadow-[0_12px_28px_rgba(5,150,105,0.24)]"
        >
          <div className="text-xs font-medium text-white/85">Porsi Posyandu (3B)</div>
          <div className="mt-1.5 text-2xl font-extrabold font-tabular">
            {formatAngka(totals.posyanduBesar + totals.posyanduKecil)} Porsi
          </div>
          <div className="mt-1.5 text-[11px] text-white/90 font-tabular">
            Balita (Kecil): {formatAngka(totals.totalBalita)} · Bumil & Busui (Besar):{' '}
            {formatAngka(totals.posyanduBesar)}
          </div>
        </motion.div>
      </div>

      {/* Toolbar & Filter */}
      <div className="sipkj-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#EAF1FF] rounded-xl max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('instansi')}
              className={`px-3 sm:px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                activeTab === 'instansi'
                  ? 'bg-white text-[#1D4ED8] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap per Sekolah & Posyandu ({db.instansi.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('individu')}
              className={`px-3 sm:px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                activeTab === 'individu'
                  ? 'bg-white text-[#1D4ED8] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Individu BNBA ({db.individu.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'instansi' ? (
              <>
                <button
                  type="button"
                  onClick={downloadTemplateInstansiExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-100 bg-[#F4F8FF] hover:bg-[#EAF1FF] text-xs font-semibold text-[#1D4ED8] whitespace-nowrap transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Template Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowImportPanel((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    showImportPanel
                      ? 'bg-blue-100 text-[#1D4ED8]'
                      : 'border border-blue-200 bg-white hover:bg-[#F4F8FF] text-[#1D4ED8]'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportPenerimaManfaatExcel(db.instansi, db.individu)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Unduh Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportPenerimaManfaatPDF(db.profil, db.instansi, db.individu)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-[#EAF1FF]/70 hover:bg-[#EAF1FF] text-xs font-semibold text-[#1D4ED8] whitespace-nowrap transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Unduh PDF</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={downloadTemplateBnbaExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-100 bg-[#F4F8FF] hover:bg-[#EAF1FF] text-xs font-semibold text-[#1D4ED8] whitespace-nowrap transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Template Excel BNBA</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadScopedBnbaExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>
                    {selectedBnbaInstansiId === 'ALL' ? 'Unduh Excel' : 'Unduh Excel BNBA Unit'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadScopedBnbaPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-[#EAF1FF]/70 hover:bg-[#EAF1FF] text-xs font-semibold text-[#1D4ED8] whitespace-nowrap transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>
                    {selectedBnbaInstansiId === 'ALL' ? 'Unduh PDF' : 'Unduh PDF BNBA Unit'}
                  </span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={activeTab === 'instansi' ? openNewInstansi : openNewIndividu}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{activeTab === 'instansi' ? 'Tambah Instansi' : 'Tambah Individu'}</span>
            </button>
          </div>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            activeTab === 'individu' ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
          } gap-3`}
        >
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama instansi, siswa, alamat..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-blue-100 rounded-xl bg-[#F4F8FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </div>

          {activeTab === 'individu' && (
            <select
              value={selectedBnbaInstansiId}
              onChange={(e) => setSelectedBnbaInstansiId(e.target.value)}
              className="px-3 py-2 text-xs border border-blue-200 rounded-xl bg-[#EAF1FF]/50 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            >
              <option value="ALL">Pilih Sekolah / Posyandu (Semua)</option>
              {sekolahOptions.length > 0 && (
                <optgroup label="Sekolah">
                  {sekolahOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama}
                    </option>
                  ))}
                </optgroup>
              )}
              {posyanduOptions.length > 0 && (
                <optgroup label="Posyandu">
                  {posyanduOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          )}

          <select
            value={filterJenis}
            onChange={(e) => setFilterJenis(e.target.value as 'Semua' | JenisInstansi)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          >
            <option value="Semua">Semua Jenis (Sekolah & Posyandu)</option>
            <option value="Sekolah">Hanya Sekolah</option>
            <option value="Posyandu">Hanya Posyandu</option>
          </select>

          <select
            value={filterKategori}
            onChange={(e) => setFilterKategori(e.target.value as 'Semua' | KategoriSasaran)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          >
            <option value="Semua">Semua Sub-Kategori Sasaran</option>
            {KATEGORI_SASARAN_LIST.map((k) => (
              <option key={k.kode} value={k.kode}>
                {k.label} ({k.jenisInstansi} · Porsi {k.porsi})
              </option>
            ))}
          </select>

          <select
            value={filterPorsi}
            onChange={(e) => setFilterPorsi(e.target.value as 'Semua' | JenisPorsi)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          >
            <option value="Semua">Semua Jenis Porsi</option>
            <option value="Besar">Porsi Besar</option>
            <option value="Kecil">Porsi Kecil</option>
          </select>
        </div>
      </div>

      {importSuccessMsg && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-2 text-xs font-semibold text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{importSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setImportSuccessMsg('')}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Collapsible Upload Excel Data PM Instansi */}
      <AnimatePresence>
        {showImportPanel && activeTab === 'instansi' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="sipkj-card p-5 space-y-4 border-2 border-blue-200/70">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Upload Data Penerima Manfaat (Sekolah & Posyandu) via Excel
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Kolom TK dan Balita dipisahkan otomatis. Gunakan Template Excel agar seluruh kolom langsung terbaca.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={downloadTemplateInstansiExcel}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-[#F4F8FF] hover:bg-[#EAF1FF] text-xs font-semibold text-[#1D4ED8]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Template Excel PM</span>
                </button>
              </div>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleInstExcelFile(f);
                }}
                onClick={() => excelInputRef.current?.click()}
                className="border-2 border-dashed border-blue-200 hover:border-[#1D4ED8] bg-[#F4F8FF]/70 rounded-2xl p-6 text-center cursor-pointer transition-colors"
              >
                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleInstExcelFile(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <Upload className="w-6 h-6 text-[#1D4ED8] mx-auto mb-2" />
                <div className="text-xs font-bold text-slate-900">
                  {importLoading
                    ? 'Membaca file Excel...'
                    : 'Klik atau seret file Excel (.xlsx, .xls, .csv) Data Sekolah & Posyandu ke sini'}
                </div>
                {importFileName && (
                  <p className="text-[11px] text-[#1D4ED8] mt-1 font-medium">
                    File dipilih: {importFileName}
                  </p>
                )}
              </div>

              {importError && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-center gap-2 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              {parsedInstRows.length > 0 && (
                <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                  <div className="px-4 py-3 bg-[#F4F8FF] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-700 font-tabular">
                      Siap disimpan: <strong className="text-emerald-700">{validParsedInstRows.length}</strong>{' '}
                      unit · Dilewati: <strong className="text-rose-600">{parsedInstRows.length - validParsedInstRows.length}</strong>
                    </div>
                    <button
                      type="button"
                      disabled={validParsedInstRows.length === 0}
                      onClick={handleSaveImportedInstansi}
                      className="px-4 py-1.5 rounded-xl btn-blue-gradient disabled:opacity-50 text-xs font-semibold"
                    >
                      Simpan {validParsedInstRows.length} Data Penerima Manfaat
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 p-3 space-y-2">
                    {parsedInstRows.map((row) => {
                      const c = hitungPorsiDariRincian(row.item.rincian);
                      return (
                        <div
                          key={row.rowIndex}
                          className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
                            row.valid
                              ? 'border-slate-200 bg-white'
                              : 'border-rose-200 bg-rose-50/70'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] text-slate-500 font-tabular">
                              Baris {row.rowIndex} · {row.item.jenis} · {row.item.wilayah || 'Tanpa Wilayah'}
                            </div>
                            <div className="font-semibold text-slate-900 truncate">
                              {row.item.nama || '(nama kosong)'}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-4 text-[11px] font-tabular text-slate-700">
                            {row.item.jenis === 'Sekolah' ? (
                              <>
                                <span>PK: <strong>{c.porsiKecil}</strong></span>
                                <span>PB: <strong>{(row.item.rincian.SD_4_6 || 0) + (row.item.rincian.MTS_SMP || 0) + (row.item.rincian.SMA_SMK_MA || 0)}</strong></span>
                                <span>Guru: <strong>{row.item.rincian.GURU || 0}</strong></span>
                              </>
                            ) : (
                              <>
                                <span>Balita: <strong>{row.item.rincian.BALITA || 0}</strong></span>
                                <span>Bumil: <strong>{row.item.rincian.BUMIL || 0}</strong></span>
                                <span>Busui: <strong>{row.item.rincian.BUSUI || 0}</strong></span>
                              </>
                            )}
                            <span className="text-slate-900 font-semibold">Total: {c.totalPenerima}</span>
                            {!row.valid ? (
                              <span className="text-rose-600 font-semibold">{row.alasanInvalid}</span>
                            ) : row.isUpdate ? (
                              <span className="text-amber-700 font-semibold">Perbarui Data</span>
                            ) : (
                              <span className="text-emerald-700 font-semibold">Data Baru</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Card Directory View — Tanpa Tabel di Tampilan Aplikasi (Tabel hanya di Dokumen Unduhan) */}
      {activeTab === 'instansi' ? (
        filteredInstansi.length === 0 ? (
          <div className="sipkj-card p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-600">
              Tidak ada data sekolah atau posyandu yang sesuai dengan filter.
            </p>
            <button
              type="button"
              onClick={openNewInstansi}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Instansi Baru</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {filteredInstansi.map((inst) => {
              const calc = hitungPorsiDariRincian(inst.rincian);
              const tk = inst.rincian.TK || 0;
              const sd13 = inst.rincian.SD_1_3 || 0;
              const besarSiswa =
                (inst.rincian.SD_4_6 || 0) +
                (inst.rincian.MTS_SMP || 0) +
                (inst.rincian.SMA_SMK_MA || 0);
              const guru = inst.rincian.GURU || 0;
              const balita = inst.rincian.BALITA || 0;
              const bumil = inst.rincian.BUMIL || 0;
              const busui = inst.rincian.BUSUI || 0;

              return (
                <div
                  key={inst.id}
                  className="sipkj-card p-5 flex flex-col justify-between gap-4 hover:border-blue-200 transition-colors"
                >
                  {/* Header Card: Metadata & Aksi Edit/Hapus */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="text-[11px] font-medium text-slate-500">
                        <span className={inst.jenis === 'Sekolah' ? 'text-[#1D4ED8] font-semibold' : 'text-emerald-700 font-semibold'}>
                          {inst.jenis}
                        </span>
                        {inst.wilayah && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>{inst.wilayah}</span>
                          </>
                        )}
                        {inst.kodeInstansi && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-tabular">{inst.kodeInstansi}</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900 leading-snug">
                        {inst.nama}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        PIC: <span className="font-medium text-slate-800">{inst.picNama || '-'}</span>
                        {inst.picHp ? ` (${inst.picHp})` : ''}
                        <span aria-hidden="true"> · </span>
                        {inst.alamat || 'Alamat belum diisi'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditInstansi(inst)}
                        className="p-2 text-slate-500 hover:text-[#1D4ED8] hover:bg-[#EAF1FF] rounded-lg transition-colors"
                        title="Edit Instansi"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteInstansi(inst.id)}
                        className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Hapus Instansi"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Rincian Sasaran (Sekolah: PK, PB, Guru · Posyandu: Balita, Bumil, Busui) */}
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    {inst.jenis === 'Sekolah' ? (
                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div>
                          <div className="text-[11px] text-slate-500">PK (Porsi Kecil)</div>
                          <div className="font-bold text-slate-900 font-tabular mt-0.5">
                            {formatAngka(tk + sd13)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">PB (Porsi Besar)</div>
                          <div className="font-bold text-slate-900 font-tabular mt-0.5">
                            {formatAngka(besarSiswa)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Guru</div>
                          <div className="font-bold text-slate-900 font-tabular mt-0.5">
                            {formatAngka(guru)}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div>
                          <div className="text-[11px] text-slate-500">Balita (Porsi Kecil)</div>
                          <div className="font-bold text-slate-900 font-tabular mt-0.5">
                            {formatAngka(balita)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Ibu Hamil (Besar)</div>
                          <div className="font-bold text-slate-900 font-tabular mt-0.5">
                            {formatAngka(bumil)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Ibu Menyusui (Besar)</div>
                          <div className="font-bold text-slate-900 font-tabular mt-0.5">
                            {formatAngka(busui)}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Ringkasan Porsi + Tombol Unduh Dokumen */}
                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-tabular">
                        <span className="text-sky-700 font-semibold">
                          Porsi Kecil: {formatAngka(calc.porsiKecil)}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">|</span>
                        <span className="text-[#1D4ED8] font-semibold">
                          Porsi Besar: {formatAngka(calc.porsiBesar)}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">|</span>
                        <span className="text-slate-900 font-bold">
                          Total: {formatAngka(calc.totalPenerima)} Jiwa
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            exportBnbaByInstansiPDF(db.profil, inst, db.individu, db.picList)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-800 whitespace-nowrap transition-colors"
                          title={`Unduh Formulir BNBA PDF (${inst.nama})`}
                        >
                          <FileText className="w-3.5 h-3.5 text-[#1D4ED8]" />
                          <span>BNBA PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            exportBnbaByInstansiExcel(db.profil, inst, db.individu, db.picList)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-[11px] font-semibold text-emerald-800 whitespace-nowrap transition-colors"
                          title={`Unduh Formulir BNBA Excel (${inst.nama})`}
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                          <span>BNBA Excel</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 font-tabular px-1">
            <span>
              Menampilkan <strong>{formatAngka(pagedIndividu.length)}</strong> dari{' '}
              <strong>{formatAngka(filteredIndividu.length)}</strong> penerima manfaat terdaftar
            </span>
            {totalIndPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeIndPage <= 1}
                  onClick={() => setIndPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-medium"
                >
                  Sebelumnya
                </button>
                <span>
                  Halaman {safeIndPage} / {totalIndPages}
                </span>
                <button
                  type="button"
                  disabled={safeIndPage >= totalIndPages}
                  onClick={() => setIndPage((p) => Math.min(totalIndPages, p + 1))}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-medium"
                >
                  Berikutnya
                </button>
              </div>
            )}
          </div>

          {filteredIndividu.length === 0 ? (
            <div className="sipkj-card p-10 text-center space-y-3">
              <p className="text-sm font-medium text-slate-600">
                Belum ada data penerima manfaat individu yang cocok dengan filter.
              </p>
              <button
                type="button"
                onClick={openNewIndividu}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Individu</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {pagedIndividu.map((ind, idx) => {
                const meta = getKategoriMeta(ind.kategori);
                const nomorUrut = (safeIndPage - 1) * IND_PAGE_SIZE + idx + 1;
                const infoExtra = [
                  ind.usia ? `Usia ${ind.usia}` : '',
                  ind.hpht ? `HPHT: ${ind.hpht}` : '',
                  ind.tanggalLahir ? `Lahir: ${ind.tanggalLahir}` : '',
                  ind.namaWali ? `Wali/Anak: ${ind.namaWali}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <div
                    key={ind.id}
                    className="sipkj-card p-4 flex flex-col justify-between gap-3 hover:border-blue-200 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="text-[11px] text-slate-500">
                          <span className={ind.jenisPorsi === 'Besar' ? 'text-[#1D4ED8] font-semibold' : 'text-emerald-700 font-semibold'}>
                            Porsi {ind.jenisPorsi}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{meta.label}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{meta.jenisInstansi}</span>
                        </div>
                        <h4 className="font-display text-sm font-bold text-slate-900 truncate">
                          {nomorUrut}. {ind.nama}
                        </h4>
                        <div className="text-xs text-slate-600 font-tabular">
                          NIK/NISN: <span className="text-slate-800">{ind.nikNisn || '-'}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditIndividu(ind)}
                          className="p-1.5 text-slate-400 hover:text-[#1D4ED8] hover:bg-[#EAF1FF] rounded-lg"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteIndividu(ind.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 space-y-1 text-xs text-slate-600">
                      <div className="font-medium text-slate-800 truncate">{ind.namaInstansi}</div>
                      {infoExtra && <div className="text-[11px] text-slate-600">{infoExtra}</div>}
                      <div className="text-[11px] text-slate-500 truncate">
                        Alamat: {ind.alamat || '-'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal Instansi */}
      {instModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <form
            onSubmit={handleSaveInstansi}
            className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingInst ? 'Edit Data Instansi Penerima' : 'Tambah Sekolah / Posyandu Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setInstModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Sekolah / Posyandu
                </label>
                <input
                  type="text"
                  required
                  value={instForm.nama}
                  onChange={(e) => setInstForm({ ...instForm, nama: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Jenis</label>
                <select
                  value={instForm.jenis}
                  onChange={(e) =>
                    setInstForm({ ...instForm, jenis: e.target.value as JenisInstansi })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  <option value="Sekolah">Sekolah</option>
                  <option value="Posyandu">Posyandu</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Wilayah / Desa (Pengelompokan PDF)
                </label>
                <input
                  type="text"
                  value={instForm.wilayah || ''}
                  onChange={(e) => setInstForm({ ...instForm, wilayah: e.target.value })}
                  placeholder="Contoh: Kramat Jaya, Sukadana, Werasari..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {instForm.jenis === 'Posyandu' ? 'ID Posyandu (Opsional)' : 'NPSN / ID Sekolah (Opsional)'}
                </label>
                <input
                  type="text"
                  value={instForm.kodeInstansi || ''}
                  onChange={(e) => setInstForm({ ...instForm, kodeInstansi: e.target.value })}
                  placeholder={instForm.jenis === 'Posyandu' ? 'Contoh: PYD-19FFCA8E60C3' : 'Contoh: 20250001'}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama PIC / Kader</label>
                <input
                  type="text"
                  value={instForm.picNama}
                  onChange={(e) => setInstForm({ ...instForm, picNama: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">No. HP PIC / Kader</label>
                <input
                  type="text"
                  value={instForm.picHp}
                  onChange={(e) => setInstForm({ ...instForm, picHp: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Lengkap</label>
                <input
                  type="text"
                  value={instForm.alamat}
                  onChange={(e) => setInstForm({ ...instForm, alamat: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Titik/Lokasi Penyaluran (Opsional)
                </label>
                <input
                  type="text"
                  value={instForm.titikLokasi || ''}
                  onChange={(e) => setInstForm({ ...instForm, titikLokasi: e.target.value })}
                  placeholder="Koordinat atau nama lokasi serah terima"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jadwal Penerimaan & Tgl Mulai (Opsional)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={instForm.jadwalPenerimaan || ''}
                    onChange={(e) => setInstForm({ ...instForm, jadwalPenerimaan: e.target.value })}
                    placeholder="Jam (09:00)"
                    className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                  <input
                    type="date"
                    value={instForm.tanggalMulaiMbg || ''}
                    onChange={(e) => setInstForm({ ...instForm, tanggalMulaiMbg: e.target.value })}
                    className="w-full px-2 py-2 text-xs border border-slate-200 rounded-xl font-tabular"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between mb-3">
                <div className="text-xs font-semibold text-slate-900">
                  Rincian Jumlah Sasaran (Otomatis Hitung Porsi)
                </div>
                <div className="text-xs font-mono-tabular text-slate-700">
                  Kecil: <strong className="text-amber-700">{previewCalc.porsiKecil}</strong> ·
                  Besar: <strong className="text-emerald-700">{previewCalc.porsiBesar}</strong> ·
                  Total: <strong className="text-slate-900">{previewCalc.totalPenerima}</strong>
                </div>
              </div>
              {instForm.jenis === 'Sekolah' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      PK (Porsi Kecil)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={(instForm.rincian.TK || 0) + (instForm.rincian.SD_1_3 || 0)}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        setInstForm({
                          ...instForm,
                          rincian: {
                            ...instForm.rincian,
                            TK: 0,
                            SD_1_3: val,
                          },
                        });
                      }}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      PB (Porsi Besar)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={
                        (instForm.rincian.SD_4_6 || 0) +
                        (instForm.rincian.MTS_SMP || 0) +
                        (instForm.rincian.SMA_SMK_MA || 0)
                      }
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        setInstForm({
                          ...instForm,
                          rincian: {
                            ...instForm.rincian,
                            SD_4_6: val,
                            MTS_SMP: 0,
                            SMA_SMK_MA: 0,
                          },
                        });
                      }}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Guru (Besar)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={instForm.rincian.GURU || 0}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        setInstForm({
                          ...instForm,
                          rincian: {
                            ...instForm.rincian,
                            GURU: val,
                          },
                        });
                      }}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {KATEGORI_SASARAN_LIST.filter((k) => k.jenisInstansi === 'Posyandu').map(
                    (kat) => (
                      <div key={kat.kode}>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          {kat.label} ({kat.porsi})
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={instForm.rincian[kat.kode] || 0}
                          onChange={(e) =>
                            setInstForm({
                              ...instForm,
                              rincian: {
                                ...instForm.rincian,
                                [kat.kode]: Math.max(0, Number(e.target.value) || 0),
                              },
                            })
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular"
                        />
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setInstModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold btn-blue-gradient rounded-xl"
              >
                Simpan Instansi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Individu */}
      {indModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F296B]/45 backdrop-blur-xs">
          <form
            onSubmit={handleSaveIndividu}
            className="bg-white border border-blue-100 rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingInd ? 'Edit Penerima Manfaat' : 'Tambah Penerima Manfaat Individu'}
              </h3>
              <button
                type="button"
                onClick={() => setIndModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={indForm.nama}
                  onChange={(e) => setIndForm({ ...indForm, nama: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  NIK / NISN (Opsional)
                </label>
                <input
                  type="text"
                  value={indForm.nikNisn}
                  onChange={(e) => setIndForm({ ...indForm, nikNisn: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sekolah / Posyandu
                </label>
                <select
                  value={indForm.instansiId}
                  onChange={(e) => setIndForm({ ...indForm, instansiId: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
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
                  Kelompok Sasaran
                </label>
                <select
                  value={indForm.kategori}
                  onChange={(e) =>
                    setIndForm({ ...indForm, kategori: e.target.value as KategoriSasaran })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  {KATEGORI_SASARAN_LIST.map((k) => (
                    <option key={k.kode} value={k.kode}>
                      {k.label} — Otomatis Porsi {k.porsi}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#1D4ED8] mt-1 font-medium">
                  Porsi otomatis terdeteksi: Porsi {getPorsiByKategori(indForm.kategori)}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {indForm.kategori === 'BUSUI'
                      ? 'Tanggal Lahir Anak (Opsional)'
                      : 'Tanggal Lahir (Opsional)'}
                  </label>
                  <input
                    type="text"
                    value={indForm.tanggalLahir}
                    onChange={(e) => setIndForm({ ...indForm, tanggalLahir: e.target.value })}
                    placeholder="Contoh: 12 Agustus 2023"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {indForm.kategori === 'BUMIL'
                      ? 'Usia Ibu Hamil (Opsional)'
                      : indForm.kategori === 'BUSUI'
                        ? 'Nama Anak (Opsional)'
                        : 'Nama Ibu / Wali (Opsional)'}
                  </label>
                  {indForm.kategori === 'BUMIL' ? (
                    <input
                      type="text"
                      value={indForm.usia}
                      onChange={(e) => setIndForm({ ...indForm, usia: e.target.value })}
                      placeholder="Contoh: 26"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-tabular"
                    />
                  ) : (
                    <input
                      type="text"
                      value={indForm.namaWali}
                      onChange={(e) => setIndForm({ ...indForm, namaWali: e.target.value })}
                      placeholder={indForm.kategori === 'BUSUI' ? 'Nama Anak' : 'Nama Ibu / Wali'}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                    />
                  )}
                </div>
              </div>

              {indForm.kategori === 'BUMIL' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Hari Pertama Haid Terakhir / HPHT (Opsional)
                  </label>
                  <input
                    type="text"
                    value={indForm.hpht}
                    onChange={(e) => setIndForm({ ...indForm, hpht: e.target.value })}
                    placeholder="Contoh: 15 Maret 2026"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Alamat</label>
                <input
                  type="text"
                  value={indForm.alamat}
                  onChange={(e) => setIndForm({ ...indForm, alamat: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIndModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold btn-blue-gradient rounded-xl"
              >
                Simpan Penerima
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

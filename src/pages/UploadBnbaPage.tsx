import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  Edit2,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useSipkjStore } from '../store/useSipkjStore';
import {
  JenisInstansi,
  JenisPorsi,
  KATEGORI_SASARAN_LIST,
  KategoriSasaran,
  PenerimaIndividu,
  getJenisInstansiByKategori,
  getKategoriMeta,
  getPorsiByKategori,
} from '../types/sipkj';
import { formatAngka } from '../utils/formatters';
import {
  ParsedBnbaRow,
  downloadTemplateBnbaExcel,
  exportBnbaByInstansiExcel,
  exportBnbaExcel,
  mapRowsToBnba,
  parseRawExcelSheet,
} from '../utils/excelHelper';
import { parseBnbaPdfFile } from '../utils/pdfBnbaParser';
import { exportBnbaByInstansiPDF, exportBnbaListPDF } from '../utils/pdfGenerator';
import { AnimatedNumber, ScrollReveal } from '../components/ScrollEffects';

interface StagedRowEdit {
  nama?: string;
  nikNisn?: string;
  alamat?: string;
  namaInstansi?: string;
  kategori?: KategoriSasaran;
  tanggalLahir?: string;
  usia?: string;
  hpht?: string;
  namaWali?: string;
}

interface StagedRowItem {
  uid: string;
  raw: Record<string, string>;
  edit?: StagedRowEdit;
}

type MappedStagedRow = ParsedBnbaRow & { uid: string };

export const UploadBnbaPage: React.FC = () => {
  const {
    db,
    addIndividu,
    addManyIndividu,
    updateIndividu,
    deleteIndividu,
    deleteManyIndividu,
    clearAllIndividu,
  } = useSipkjStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // List filter & search state
  const [search, setSearch] = useState('');
  const [filterInstansi, setFilterInstansi] = useState('Semua');
  const [filterPorsi, setFilterPorsi] = useState<'Semua' | JenisPorsi>('Semua');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 24;

  // Multi-select & inline confirmation
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Upload panel state
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState<'excel' | 'pdf' | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [stagedRows, setStagedRows] = useState<StagedRowItem[]>([]);
  const [mapping, setMapping] = useState({
    nama: '',
    nikNisn: '',
    alamat: '',
    instansi: '',
    kategori: '',
    tanggalLahir: '',
    usia: '',
    hpht: '',
    usiaHpht: '',
    namaWali: '',
  });
  const [editingStagedUid, setEditingStagedUid] = useState<string | null>(null);
  const [stagedDraft, setStagedDraft] = useState<StagedRowEdit>({});
  const [savedCount, setSavedCount] = useState<number | null>(null);
  const [isStructuredPdf, setIsStructuredPdf] = useState(false);
  const [showManualMapping, setShowManualMapping] = useState(true);
  const [importTargetInstansi, setImportTargetInstansi] = useState('');

  // Manual CRUD modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PenerimaIndividu | null>(null);
  const [formJenisUnit, setFormJenisUnit] = useState<JenisInstansi>('Sekolah');
  const [form, setForm] = useState({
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

  const existingNamesSet = useMemo(() => {
    const s = new Set<string>();
    db.individu.forEach((ind) => {
      const cleanNik = (ind.nikNisn || '').replace(/\s+/g, '').toLowerCase();
      if (cleanNik && cleanNik !== '-') {
        s.add(`${ind.nama.toLowerCase()}|nik:${cleanNik}`);
      } else {
        s.add(`${ind.nama.toLowerCase()}|inst:${ind.namaInstansi.toLowerCase()}`);
      }
    });
    return s;
  }, [db.individu]);

  const stats = useMemo(() => {
    const total = db.individu.length;
    const besar = db.individu.filter((i) => i.jenisPorsi === 'Besar').length;
    const kecil = db.individu.filter((i) => i.jenisPorsi === 'Kecil').length;
    const unitSet = new Set(db.individu.map((i) => i.namaInstansi).filter(Boolean));
    return { total, besar, kecil, unitCount: unitSet.size };
  }, [db.individu]);

  const filteredIndividu = useMemo(() => {
    return db.individu.filter((ind) => {
      if (filterInstansi !== 'Semua' && ind.namaInstansi !== filterInstansi) return false;
      if (filterPorsi !== 'Semua' && ind.jenisPorsi !== filterPorsi) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          ind.nama.toLowerCase().includes(q) ||
          ind.nikNisn.toLowerCase().includes(q) ||
          ind.namaInstansi.toLowerCase().includes(q) ||
          ind.alamat.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.individu, filterInstansi, filterPorsi, search]);

  const totalPages = Math.max(1, Math.ceil(filteredIndividu.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedIndividu = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredIndividu.slice(start, start + PAGE_SIZE);
  }, [filteredIndividu, safePage]);

  const instansiNames = useMemo(() => {
    const set = new Set<string>();
    db.instansi.forEach((x) => set.add(x.nama));
    db.individu.forEach((x) => {
      if (x.namaInstansi) set.add(x.namaInstansi);
    });
    return Array.from(set).sort();
  }, [db.instansi, db.individu]);

  const autoDetectMapping = (cols: string[]) => {
    const findCol = (patterns: RegExp[]) =>
      cols.find((c) => patterns.some((p) => p.test(c))) || '';

    return {
      nama: findCol([/^nama$/i, /^nama\s*lengkap/i, /^nama\s*ibu/i, /^nama\s*balita/i, /siswa/i, /penerima/i]) || cols[0] || '',
      nikNisn: findCol([/nik/i, /nij/i, /nisn/i, /identitas/i]),
      alamat: findCol([/alamat/i, /dusun/i, /desa/i, /rt/i]),
      instansi: findCol([/sekolah/i, /posyandu/i, /instansi/i, /lembaga/i, /unit/i]),
      kategori: findCol([/sasaran/i, /jenjang/i, /kelas/i, /kategori/i, /kelompok/i]),
      tanggalLahir: findCol([/tanggal\s*lahir/i, /tgl\s*lahir/i]),
      usia: findCol([/^usia$/i, /umur/i]),
      hpht: findCol([/^hpht$/i, /hari\s*pertama\s*haid/i, /haid/i]),
      usiaHpht: findCol([/usia\s*\/\s*hpht/i]),
      namaWali: findCol([/wali/i, /nama\s*anak/i, /nama\s*ibu/i]),
    };
  };

  const handleFile = async (file: File) => {
    setErrorMsg('');
    setSavedCount(null);
    setEditingStagedUid(null);
    setStagedDraft({});
    setLoading(true);
    setFileName(file.name);

    const wrapStaged = (rows: Record<string, string>[]): StagedRowItem[] => {
      const stamp = Date.now();
      return rows.map((raw, i) => ({
        uid: `staged-${stamp}-${i}`,
        raw,
      }));
    };

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
        setFileType('excel');
        setIsStructuredPdf(false);
        setShowManualMapping(true);
        const res = await parseRawExcelSheet(file);
        if (res.rows.length === 0) {
          setErrorMsg('File Excel/CSV tidak memiliki baris data yang terbaca.');
        }
        setHeaders(res.headers);
        setStagedRows(wrapStaged(res.rows));
        setMapping(autoDetectMapping(res.headers));
      } else if (lower.endsWith('.pdf')) {
        setFileType('pdf');
        const res = await parseBnbaPdfFile(file);
        const structured = Boolean(res.isStructuredBumilBusuiBalita);
        setIsStructuredPdf(structured);
        setShowManualMapping(!structured);
        if (res.rows.length === 0) {
          setErrorMsg(
            'Tidak ditemukan struktur tabel teks pada file PDF. Pastikan PDF berbasis teks (bukan scan gambar).'
          );
        }
        setHeaders(res.headers);
        setStagedRows(wrapStaged(res.rows));
        setMapping(autoDetectMapping(res.headers));
      } else {
        setErrorMsg('Format file tidak didukung. Gunakan .xlsx, .xls, .csv, atau .pdf');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat membaca file Data PM.'
      );
    } finally {
      setLoading(false);
    }
  };

  const mappedRows: MappedStagedRow[] = useMemo(() => {
    if (stagedRows.length === 0) return [];
    const base = mapRowsToBnba(
      stagedRows.map((s) => s.raw),
      mapping,
      existingNamesSet,
      importTargetInstansi || undefined
    );
    const seenInBatch = new Set<string>();
    return base.map((r, i) => {
      const staged = stagedRows[i];
      const edit = staged?.edit;
      const kategori = edit?.kategori ?? r.kategori;
      const nama = (edit?.nama !== undefined ? edit.nama : r.nama).trim();
      const nikNisn = (edit?.nikNisn !== undefined ? edit.nikNisn : r.nikNisn).trim();
      const alamat = (edit?.alamat !== undefined ? edit.alamat : r.alamat).trim();
      const namaInstansi =
        (edit?.namaInstansi !== undefined ? edit.namaInstansi : r.namaInstansi).trim() ||
        'Umum / Belum Terpetakan';
      const tanggalLahir = (
        edit?.tanggalLahir !== undefined ? edit.tanggalLahir : r.tanggalLahir || ''
      ).trim();
      const usia = (edit?.usia !== undefined ? edit.usia : r.usia || '').trim();
      const hpht = (edit?.hpht !== undefined ? edit.hpht : r.hpht || '').trim();
      const namaWali = (edit?.namaWali !== undefined ? edit.namaWali : r.namaWali || '').trim();
      const jenisPorsi = getPorsiByKategori(kategori);

      const cleanNik = nikNisn.replace(/\s+/g, '').toLowerCase();
      const key =
        cleanNik && cleanNik !== '-'
          ? `${nama.toLowerCase()}|nik:${cleanNik}`
          : `${nama.toLowerCase()}|inst:${namaInstansi.toLowerCase()}`;

      let valid = true;
      let alasanInvalid: string | undefined;
      if (!nama) {
        valid = false;
        alasanInvalid = 'Nama kosong';
      } else if (existingNamesSet.has(key) || seenInBatch.has(key)) {
        valid = false;
        alasanInvalid =
          cleanNik && cleanNik !== '-'
            ? 'Duplikat Nama & NIK sudah terdaftar'
            : 'Duplikat nama pada instansi sama';
      } else {
        seenInBatch.add(key);
      }

      return {
        ...r,
        uid: staged.uid,
        rowIndex: i + 1,
        nama,
        nikNisn,
        alamat,
        namaInstansi,
        kategori,
        jenisPorsi,
        tanggalLahir: tanggalLahir || undefined,
        usia: usia || undefined,
        hpht: hpht || undefined,
        namaWali: namaWali || undefined,
        valid,
        alasanInvalid,
      };
    });
  }, [stagedRows, mapping, existingNamesSet, importTargetInstansi]);

  const validRows = useMemo(() => mappedRows.filter((r) => r.valid), [mappedRows]);
  const invalidRows = useMemo(() => mappedRows.filter((r) => !r.valid), [mappedRows]);

  const handleDeleteStagedRow = (uid: string) => {
    setStagedRows((prev) => prev.filter((item) => item.uid !== uid));
    if (editingStagedUid === uid) {
      setEditingStagedUid(null);
      setStagedDraft({});
    }
  };

  const handleOpenEditStaged = (row: MappedStagedRow) => {
    setEditingStagedUid(row.uid);
    setStagedDraft({
      nama: row.nama,
      nikNisn: row.nikNisn,
      alamat: row.alamat,
      namaInstansi: row.namaInstansi,
      kategori: row.kategori,
      tanggalLahir: row.tanggalLahir || '',
      usia: row.usia || '',
      hpht: row.hpht || '',
      namaWali: row.namaWali || '',
    });
  };

  const handleSaveEditStaged = (uid: string) => {
    setStagedRows((prev) =>
      prev.map((item) =>
        item.uid === uid
          ? {
              ...item,
              edit: {
                ...item.edit,
                ...stagedDraft,
              },
            }
          : item
      )
    );
    setEditingStagedUid(null);
    setStagedDraft({});
  };

  const handleClearStagedPreview = () => {
    setStagedRows([]);
    setHeaders([]);
    setFileName('');
    setIsStructuredPdf(false);
    setEditingStagedUid(null);
    setStagedDraft({});
  };

  const handleSaveToDatabase = () => {
    if (validRows.length === 0) return;
    const toInsert = validRows.map((r) => {
      const matchedInst = db.instansi.find(
        (inst) => inst.nama.toLowerCase() === r.namaInstansi.toLowerCase()
      );
      return {
        nama: r.nama,
        nikNisn: r.nikNisn,
        alamat: r.alamat,
        instansiId: matchedInst?.id || '',
        namaInstansi: matchedInst ? matchedInst.nama : r.namaInstansi,
        kategori: r.kategori,
        jenisPorsi: r.jenisPorsi,
        tanggalLahir: r.tanggalLahir,
        usia: r.usia,
        hpht: r.hpht,
        namaWali: r.namaWali,
      };
    });
    addManyIndividu(toInsert);
    setSavedCount(toInsert.length);
    setStagedRows([]);
    setHeaders([]);
    setFileName('');
    setIsStructuredPdf(false);
    setEditingStagedUid(null);
    setStagedDraft({});
    setShowImportPanel(false);
  };

  const selectedInstansiObj = useMemo(() => {
    if (filterInstansi === 'Semua') return undefined;
    return db.instansi.find(
      (ins) => ins.nama.trim().toLowerCase() === filterInstansi.trim().toLowerCase()
    );
  }, [db.instansi, filterInstansi]);

  const sekolahInstansiList = useMemo(
    () => db.instansi.filter((i) => i.jenis === 'Sekolah'),
    [db.instansi]
  );
  const posyanduInstansiList = useMemo(
    () => db.instansi.filter((i) => i.jenis === 'Posyandu'),
    [db.instansi]
  );

  const handleSwitchFormJenisUnit = (nextJenis: JenisInstansi) => {
    setFormJenisUnit(nextJenis);
    const matchingUnits = nextJenis === 'Posyandu' ? posyanduInstansiList : sekolahInstansiList;
    const currentValid = matchingUnits.find((u) => u.id === form.instansiId);
    const nextUnit = currentValid || matchingUnits[0];
    const currentKatValid = getJenisInstansiByKategori(form.kategori) === nextJenis;
    const defaultKat: KategoriSasaran =
      nextJenis === 'Posyandu'
        ? 'BALITA'
        : nextUnit?.nama.toUpperCase().includes('TK') || nextUnit?.nama.toUpperCase().includes('PAUD')
          ? 'TK'
          : 'SD_1_3';

    setForm((prev) => ({
      ...prev,
      instansiId: nextUnit?.id || '',
      namaInstansi: nextUnit?.nama || '',
      kategori: currentKatValid ? prev.kategori : defaultKat,
    }));
  };

  const openNew = () => {
    setEditing(null);
    const preferredJenis: JenisInstansi = selectedInstansiObj?.jenis || 'Sekolah';
    const pool = preferredJenis === 'Posyandu' ? posyanduInstansiList : sekolahInstansiList;
    const first = selectedInstansiObj || pool[0] || db.instansi[0];
    const initialJenis: JenisInstansi = first?.jenis || preferredJenis;
    const initialKat: KategoriSasaran =
      initialJenis === 'Posyandu'
        ? 'BALITA'
        : first?.nama.toUpperCase().includes('TK') || first?.nama.toUpperCase().includes('PAUD')
          ? 'TK'
          : 'SD_1_3';

    setFormJenisUnit(initialJenis);
    setForm({
      nama: '',
      nikNisn: '',
      alamat: '',
      instansiId: first?.id || '',
      namaInstansi: first?.nama || '',
      kategori: initialKat,
      tanggalLahir: '',
      usia: '',
      hpht: '',
      namaWali: '',
    });
    setModalOpen(true);
  };

  const openEdit = (ind: PenerimaIndividu) => {
    setEditing(ind);
    setFormJenisUnit(getJenisInstansiByKategori(ind.kategori));
    setForm({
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
    setModalOpen(true);
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim()) return;
    const matched = db.instansi.find((x) => x.id === form.instansiId);
    const namaInstansi = matched
      ? matched.nama
      : form.namaInstansi.trim() || (formJenisUnit === 'Posyandu' ? 'Posyandu Umum' : 'Sekolah Umum');
    const jenisPorsi = getPorsiByKategori(form.kategori);

    const isBumil = form.kategori === 'BUMIL';
    const isBusui = form.kategori === 'BUSUI';
    const isBalita = form.kategori === 'BALITA';
    const isPosyandu3B = isBumil || isBusui || isBalita;

    const cleanAlamat = isPosyandu3B ? '' : form.alamat.trim();
    const extra = isBumil
      ? {
          tanggalLahir: undefined,
          usia: form.usia.trim() || undefined,
          hpht: form.hpht.trim() || undefined,
          namaWali: undefined,
        }
      : isBusui || isBalita
        ? {
            tanggalLahir: form.tanggalLahir.trim() || undefined,
            usia: undefined,
            hpht: undefined,
            namaWali: form.namaWali.trim() || undefined,
          }
        : {
            tanggalLahir: form.tanggalLahir.trim() || undefined,
            usia: undefined,
            hpht: undefined,
            namaWali: form.namaWali.trim() || undefined,
          };

    if (editing) {
      updateIndividu({
        ...editing,
        nama: form.nama.trim(),
        nikNisn: form.nikNisn.trim(),
        alamat: cleanAlamat,
        instansiId: form.instansiId,
        namaInstansi,
        kategori: form.kategori,
        jenisPorsi,
        ...extra,
      });
    } else {
      addIndividu({
        nama: form.nama.trim(),
        nikNisn: form.nikNisn.trim(),
        alamat: cleanAlamat,
        instansiId: form.instansiId,
        namaInstansi,
        kategori: form.kategori,
        jenisPorsi,
        ...extra,
      });
    }
    setModalOpen(false);
  };

  const handleDownloadPdf = () => {
    if (selectedInstansiObj) {
      exportBnbaByInstansiPDF(db.profil, selectedInstansiObj, db.individu, db.picList);
      return;
    }
    exportBnbaListPDF(
      db.profil,
      filteredIndividu,
      filterInstansi !== 'Semua' ? filterInstansi : undefined
    );
  };

  const handleDownloadExcel = () => {
    if (selectedInstansiObj) {
      exportBnbaByInstansiExcel(db.profil, selectedInstansiObj, db.individu, db.picList);
      return;
    }
    exportBnbaExcel(
      filteredIndividu,
      filterInstansi !== 'Semua' ? filterInstansi : undefined
    );
  };

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const pagedIds = useMemo(() => pagedIndividu.map((i) => i.id), [pagedIndividu]);
  const allPageSelected = pagedIds.length > 0 && pagedIds.every((id) => selectedSet.has(id));

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectPage = () => {
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pagedIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pagedIds])));
    }
  };

  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    deleteManyIndividu(selectedIds);
    setSelectedIds([]);
  };

  const handleClearAll = () => {
    clearAllIndividu();
    setSelectedIds([]);
    setConfirmClearAll(false);
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* KPI Ringkas Data PM BNBA */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 25 }}
          whileHover={{ y: -4, scale: 1.015 }}
          className="bg-gradient-to-br from-[#1E40AF] via-[#1D4ED8] to-[#3B82F6] text-white rounded-[20px] p-4 shadow-[0_12px_28px_rgba(29,78,216,0.22)] flex items-center gap-3.5 will-change-transform"
        >
          <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-white/85">Total Data PM (BNBA)</div>
            <div className="font-display text-2xl font-bold font-tabular">
              <AnimatedNumber value={stats.total} formatter={formatAngka} /> Jiwa
            </div>
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 25, delay: 0.05 }}
          whileHover={{ y: -4, scale: 1.015 }}
          className="bg-gradient-to-br from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white rounded-[20px] p-4 shadow-[0_12px_28px_rgba(2,132,199,0.22)] flex items-center gap-3.5 will-change-transform"
        >
          <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-white/85">Porsi Besar</div>
            <div className="font-display text-2xl font-bold font-tabular">
              <AnimatedNumber value={stats.besar} formatter={formatAngka} /> Jiwa
            </div>
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 25, delay: 0.1 }}
          whileHover={{ y: -4, scale: 1.015 }}
          className="bg-gradient-to-br from-[#059669] via-[#10B981] to-[#34D399] text-white rounded-[20px] p-4 shadow-[0_12px_28px_rgba(5,150,105,0.22)] flex items-center gap-3.5 will-change-transform"
        >
          <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-white/85">Porsi Kecil</div>
            <div className="font-display text-2xl font-bold font-tabular">
              <AnimatedNumber value={stats.kecil} formatter={formatAngka} /> Jiwa
            </div>
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 25, delay: 0.15 }}
          whileHover={{ y: -4, scale: 1.015 }}
          className="bg-gradient-to-br from-[#0D9488] via-[#14B8A6] to-[#2DD4BF] text-white rounded-[20px] p-4 shadow-[0_12px_28px_rgba(13,148,136,0.22)] flex items-center gap-3.5 will-change-transform"
        >
          <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-white/85">Unit Tercakup</div>
            <div className="font-display text-2xl font-bold font-tabular">
              <AnimatedNumber value={stats.unitCount} formatter={formatAngka} /> Unit
            </div>
          </div>
        </motion.div>
      </div>

      {/* Action Bar */}
      <div className="sipkj-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Data PM Lengkap — By Name By Address (BNBA)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola daftar penerima manfaat by name by address. Dapat diisi manual maupun import Excel/PDF dan diunduh kembali ke Excel atau PDF.
            </p>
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
            {db.individu.length > 0 && !confirmClearAll && (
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
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {filterInstansi === 'Semua' ? 'Download Excel' : `Excel BNBA (${filterInstansi})`}
              </span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>
                {selectedInstansiObj
                  ? `PDF Formulir BNBA (${selectedInstansiObj.jenis})`
                  : 'Download PDF'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowImportPanel((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                showImportPanel
                  ? 'bg-blue-100 text-[#1D4ED8]'
                  : 'border border-blue-200 bg-[#EAF1FF]/70 text-[#1D4ED8] hover:bg-[#EAF1FF]'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Excel / PDF</span>
            </button>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Data Satuan</span>
            </button>
          </div>
        </div>

        {confirmClearAll && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-rose-800">
              Yakin hapus seluruh {formatAngka(db.individu.length)} data BNBA? Data yang dihapus tidak bisa dikembalikan.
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

        {/* Search & Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama penerima, NIK/NISN, alamat..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-blue-100 rounded-xl bg-[#F4F8FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>
          <select
            value={filterInstansi}
            onChange={(e) => setFilterInstansi(e.target.value)}
            className="px-3 py-2 text-xs border border-blue-100 rounded-xl bg-[#F4F8FF] focus:bg-white"
          >
            <option value="Semua">Semua Sekolah / Posyandu</option>
            {instansiNames.map((nama) => (
              <option key={nama} value={nama}>
                {nama}
              </option>
            ))}
          </select>
          <select
            value={filterPorsi}
            onChange={(e) => setFilterPorsi(e.target.value as 'Semua' | JenisPorsi)}
            className="px-3 py-2 text-xs border border-blue-100 rounded-xl bg-[#F4F8FF] focus:bg-white"
          >
            <option value="Semua">Semua Jenis Porsi</option>
            <option value="Besar">Hanya Porsi Besar</option>
            <option value="Kecil">Hanya Porsi Kecil</option>
          </select>
        </div>
      </div>

      {savedCount !== null && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-2 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>
            Berhasil menambahkan {formatAngka(savedCount)} data penerima manfaat ke daftar Data PM (BNBA).
          </span>
        </div>
      )}

      {/* Collapsible Upload Excel / PDF Panel */}
      <AnimatePresence>
        {showImportPanel && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4 will-change-transform"
          >
            <div className="sipkj-card p-5 space-y-4 border-2 border-blue-200/70">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0F172A]">
                    Import Data PM dari Excel (.xlsx/.xls/.csv) atau PDF (.pdf)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Otomatis membaca Ibu Hamil (Nama, NIK, Usia, HPHT), Ibu Menyusui (Nama Ibu, NIK, Nama Anak, Tgl Lahir Anak), dan Balita (Nama Balita, NIK, Tgl Lahir Balita, Nama Ibu)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={downloadTemplateBnbaExcel}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-[#F4F8FF] hover:bg-[#EAF1FF] text-xs font-semibold text-[#1D4ED8] whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Template Excel BNBA</span>
                </button>
              </div>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleFile(f);
                }}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-blue-200 hover:border-[#1D4ED8] bg-[#F4F8FF]/70 rounded-2xl p-7 text-center cursor-pointer transition-colors"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <div className="w-11 h-11 rounded-2xl bg-[#1D4ED8]/10 text-[#1D4ED8] flex items-center justify-center mx-auto mb-3">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="text-sm font-bold text-[#0F172A]">
                  {loading
                    ? 'Sedang membaca dan mengekstrak data file...'
                    : 'Klik atau seret file Excel (.xlsx, .xls, .csv) maupun PDF (.pdf) ke sini'}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {fileName
                    ? `File aktif: ${fileName} (${fileType === 'pdf' ? 'PDF' : 'Excel'})`
                    : 'Mendukung ekstraksi tabel BNBA otomatis dan pemetaan kolom manual'}
                </p>
              </div>

              {errorMsg && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center gap-2 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {headers.length > 0 && stagedRows.length > 0 && (
                <div className="space-y-4">
                  <div className="bg-[#F4F8FF] border border-blue-100 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs font-bold text-[#0F172A] flex items-center gap-2">
                        {fileType === 'pdf' ? (
                          <FileText className="w-4 h-4 text-rose-600" />
                        ) : (
                          <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                        )}
                        <span>
                          {isStructuredPdf
                            ? `Format PDF Bumil / Busui / Balita Terdeteksi (${formatAngka(stagedRows.length)} baris)`
                            : `Pemetaan Kolom (${formatAngka(stagedRows.length)} baris terdeteksi)`}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={importTargetInstansi}
                          onChange={(e) => setImportTargetInstansi(e.target.value)}
                          className="px-3 py-1.5 text-xs border border-blue-200 rounded-xl bg-white text-[#0F172A]"
                        >
                          <option value="">Unit Asal: Otomatis dari File / Umum</option>
                          {db.instansi.map((inst) => (
                            <option key={inst.id} value={inst.nama}>
                              {inst.nama} ({inst.jenis})
                            </option>
                          ))}
                        </select>
                        {isStructuredPdf && (
                          <button
                            type="button"
                            onClick={() => setShowManualMapping((v) => !v)}
                            className="px-3 py-1.5 text-[11px] font-semibold rounded-xl border border-blue-200 bg-white hover:bg-blue-50 text-[#1D4ED8]"
                          >
                            {showManualMapping ? 'Sembunyikan Mapping' : 'Atur Pemetaan Kolom'}
                          </button>
                        )}
                      </div>
                    </div>

                    {isStructuredPdf && !showManualMapping && (
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Hanya kolom inti yang dibaca: <strong>Ibu Hamil</strong> (Nama Ibu Hamil, NIK, Usia Ibu Hamil, HPHT) ·{' '}
                        <strong>Ibu Menyusui</strong> (Nama Ibu, NIK, Nama Anak, Tanggal Lahir Anak) ·{' '}
                        <strong>Balita</strong> (Nama Balita, NIK, Tanggal Lahir Balita, Nama Ibu). Anda bisa mengedit atau menghapus baris di bawah sebelum disimpan.
                      </p>
                    )}

                    {showManualMapping && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                        {[
                          { key: 'nama', label: 'Kolom Nama *' },
                          { key: 'nikNisn', label: 'Kolom NIK / NIJ / NISN' },
                          { key: 'alamat', label: 'Kolom Alamat' },
                          { key: 'instansi', label: 'Kolom Sekolah / Posyandu' },
                          { key: 'kategori', label: 'Kolom Jenjang / Sasaran' },
                          { key: 'tanggalLahir', label: 'Kolom Tanggal Lahir' },
                          { key: 'usia', label: 'Kolom Usia (Bumil)' },
                          { key: 'hpht', label: 'Kolom HPHT (Bumil)' },
                          { key: 'usiaHpht', label: 'Kolom Usia / HPHT (Gabungan)' },
                          { key: 'namaWali', label: 'Kolom Nama Anak / Ibu / Wali' },
                        ].map((field) => (
                          <div key={field.key}>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              {field.label}
                            </label>
                            <select
                              value={mapping[field.key as keyof typeof mapping]}
                              onChange={(e) =>
                                setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                              }
                              className="w-full px-2.5 py-1.5 text-xs border border-blue-100 rounded-xl bg-white"
                            >
                              <option value="">-- Tidak Dipakai --</option>
                              {headers.map((h) => (
                                <option key={h} value={h}>
                                  {h}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border border-blue-100 rounded-2xl overflow-hidden bg-white">
                    <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-slate-700 font-tabular">
                        Valid siap simpan:{' '}
                        <strong className="text-emerald-600">{formatAngka(validRows.length)}</strong> ·
                        Dilewati:{' '}
                        <strong className="text-rose-600">{formatAngka(invalidRows.length)}</strong>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleClearStagedPreview}
                          className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600"
                        >
                          Batal / Bersihkan
                        </button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          disabled={validRows.length === 0}
                          onClick={handleSaveToDatabase}
                          className="px-4 py-2 rounded-xl btn-blue-gradient disabled:opacity-50 text-xs font-semibold"
                        >
                          Simpan {formatAngka(validRows.length)} Data Valid ke Data PM
                        </motion.button>
                      </div>
                    </div>

                    <datalist id="staged-instansi-list">
                      {instansiNames.map((nama) => (
                        <option key={nama} value={nama} />
                      ))}
                    </datalist>

                    <div className="max-h-[420px] overflow-y-auto p-3 space-y-2.5">
                      <AnimatePresence mode="popLayout">
                        {mappedRows.map((row) => {
                          const isEditingRow = editingStagedUid === row.uid;
                          const draftKat = stagedDraft.kategori ?? row.kategori;
                          const isBumil = row.kategori === 'BUMIL';
                          const isBusui = row.kategori === 'BUSUI';
                          const isBalita = row.kategori === 'BALITA';

                          return (
                            <motion.div
                              key={row.uid}
                              layout
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, x: -24, scale: 0.96 }}
                              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                                isEditingRow
                                  ? 'border-blue-300 bg-[#F4F8FF]/90 shadow-sm'
                                  : row.valid
                                    ? 'border-slate-200 bg-white'
                                    : 'border-rose-200 bg-rose-50/60'
                              }`}
                            >
                              {isEditingRow ? (
                                <div className="space-y-2.5">
                                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-blue-100">
                                    <span className="font-bold text-[#1D4ED8] text-xs">
                                      Edit Baris {row.rowIndex} Sebelum Disimpan
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingStagedUid(null);
                                          setStagedDraft({});
                                        }}
                                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                                      >
                                        Batal
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleSaveEditStaged(row.uid)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[11px] font-semibold"
                                      >
                                        <Check className="w-3 h-3" />
                                        <span>Terapkan</span>
                                      </button>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                    <div>
                                      <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                                        {draftKat === 'BUMIL'
                                          ? 'Nama Ibu Hamil *'
                                          : draftKat === 'BUSUI'
                                            ? 'Nama Ibu *'
                                            : draftKat === 'BALITA'
                                              ? 'Nama Balita *'
                                              : 'Nama Lengkap *'}
                                      </label>
                                      <input
                                        type="text"
                                        value={stagedDraft.nama ?? ''}
                                        onChange={(e) =>
                                          setStagedDraft((p) => ({ ...p, nama: e.target.value }))
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white"
                                      />
                                    </div>

                                    <div>
                                      <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                                        NIK / NISN
                                      </label>
                                      <input
                                        type="text"
                                        value={stagedDraft.nikNisn ?? ''}
                                        onChange={(e) =>
                                          setStagedDraft((p) => ({ ...p, nikNisn: e.target.value }))
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white font-tabular"
                                      />
                                    </div>

                                    <div>
                                      <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                                        Kelompok Sasaran
                                      </label>
                                      <select
                                        value={draftKat}
                                        onChange={(e) =>
                                          setStagedDraft((p) => ({
                                            ...p,
                                            kategori: e.target.value as KategoriSasaran,
                                          }))
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white"
                                      >
                                        {KATEGORI_SASARAN_LIST.map((k) => (
                                          <option key={k.kode} value={k.kode}>
                                            {k.label} (Porsi {k.porsi})
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    {draftKat === 'BUMIL' ? (
                                      <>
                                        <div>
                                          <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                                            Usia Ibu Hamil
                                          </label>
                                          <input
                                            type="text"
                                            value={stagedDraft.usia ?? ''}
                                            onChange={(e) =>
                                              setStagedDraft((p) => ({ ...p, usia: e.target.value }))
                                            }
                                            placeholder="Contoh: 26"
                                            className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white font-tabular"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                                            Hari Pertama Haid Terakhir (HPHT)
                                          </label>
                                          <input
                                            type="text"
                                            value={stagedDraft.hpht ?? ''}
                                            onChange={(e) =>
                                              setStagedDraft((p) => ({ ...p, hpht: e.target.value }))
                                            }
                                            placeholder="Contoh: 15 Maret 2026"
                                            className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white"
                                          />
                                        </div>
                                      </>
                                    ) : draftKat === 'BUSUI' ? (
                                      <>
                                        <div>
                                          <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                                            Nama Anak
                                          </label>
                                          <input
                                            type="text"
                                            value={stagedDraft.namaWali ?? ''}
                                            onChange={(e) =>
                                              setStagedDraft((p) => ({
                                                ...p,
                                                namaWali: e.target.value,
                                              }))
                                            }
                                            className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                                            Tanggal Lahir Anak
                                          </label>
                                          <input
                                            type="text"
                                            value={stagedDraft.tanggalLahir ?? ''}
                                            onChange={(e) =>
                                              setStagedDraft((p) => ({
                                                ...p,
                                                tanggalLahir: e.target.value,
                                              }))
                                            }
                                            className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white"
                                          />
                                        </div>
                                      </>
                                    ) : draftKat === 'BALITA' ? (
                                      <>
                                        <div>
                                          <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                                            Tanggal Lahir Balita
                                          </label>
                                          <input
                                            type="text"
                                            value={stagedDraft.tanggalLahir ?? ''}
                                            onChange={(e) =>
                                              setStagedDraft((p) => ({
                                                ...p,
                                                tanggalLahir: e.target.value,
                                              }))
                                            }
                                            className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                                            Nama Ibu
                                          </label>
                                          <input
                                            type="text"
                                            value={stagedDraft.namaWali ?? ''}
                                            onChange={(e) =>
                                              setStagedDraft((p) => ({
                                                ...p,
                                                namaWali: e.target.value,
                                              }))
                                            }
                                            className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white"
                                          />
                                        </div>
                                      </>
                                    ) : (
                                      <>
                                        <div>
                                          <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                                            Tanggal Lahir (Opsional)
                                          </label>
                                          <input
                                            type="text"
                                            value={stagedDraft.tanggalLahir ?? ''}
                                            onChange={(e) =>
                                              setStagedDraft((p) => ({
                                                ...p,
                                                tanggalLahir: e.target.value,
                                              }))
                                            }
                                            className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                                            Alamat
                                          </label>
                                          <input
                                            type="text"
                                            value={stagedDraft.alamat ?? ''}
                                            onChange={(e) =>
                                              setStagedDraft((p) => ({
                                                ...p,
                                                alamat: e.target.value,
                                              }))
                                            }
                                            className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white"
                                          />
                                        </div>
                                      </>
                                    )}

                                    <div>
                                      <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                                        Sekolah / Posyandu
                                      </label>
                                      <input
                                        type="text"
                                        list="staged-instansi-list"
                                        value={stagedDraft.namaInstansi ?? ''}
                                        onChange={(e) =>
                                          setStagedDraft((p) => ({
                                            ...p,
                                            namaInstansi: e.target.value,
                                          }))
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white"
                                      />
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="text-[11px] text-slate-500 font-tabular">
                                      Baris {row.rowIndex} · {row.namaInstansi}
                                    </div>
                                    <div className="font-semibold text-[#0F172A] truncate">
                                      {isBumil
                                        ? 'Ibu Hamil: '
                                        : isBusui
                                          ? 'Ibu: '
                                          : isBalita
                                            ? 'Balita: '
                                            : ''}
                                      {row.nama || (
                                        <span className="text-rose-600 italic">(kosong)</span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-slate-600 font-tabular flex flex-wrap gap-x-3 gap-y-0.5">
                                      <span>NIK: {row.nikNisn || '-'}</span>
                                      {isBumil && (
                                        <>
                                          <span>Usia: {row.usia || '-'}</span>
                                          <span>HPHT: {row.hpht || '-'}</span>
                                        </>
                                      )}
                                      {isBusui && (
                                        <>
                                          <span>Nama Anak: {row.namaWali || '-'}</span>
                                          <span>Tgl Lahir Anak: {row.tanggalLahir || '-'}</span>
                                        </>
                                      )}
                                      {isBalita && (
                                        <>
                                          <span>Tgl Lahir Balita: {row.tanggalLahir || '-'}</span>
                                          <span>Nama Ibu: {row.namaWali || '-'}</span>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    <select
                                      value={row.kategori}
                                      onChange={(e) => {
                                        const nextKat = e.target.value as KategoriSasaran;
                                        setStagedRows((prev) =>
                                          prev.map((item) =>
                                            item.uid === row.uid
                                              ? {
                                                  ...item,
                                                  edit: { ...item.edit, kategori: nextKat },
                                                }
                                              : item
                                          )
                                        );
                                      }}
                                      className="px-2 py-1 text-xs border border-blue-100 rounded-lg bg-white"
                                    >
                                      {KATEGORI_SASARAN_LIST.map((k) => (
                                        <option key={k.kode} value={k.kode}>
                                          {k.label}
                                        </option>
                                      ))}
                                    </select>

                                    <span
                                      className={`text-xs font-semibold whitespace-nowrap ${
                                        row.jenisPorsi === 'Besar'
                                          ? 'text-[#1D4ED8]'
                                          : 'text-emerald-600'
                                      }`}
                                    >
                                      Porsi {row.jenisPorsi}
                                    </span>

                                    {row.valid ? (
                                      <span className="text-emerald-600 font-semibold whitespace-nowrap">
                                        Siap Simpan
                                      </span>
                                    ) : (
                                      <span className="text-rose-600 font-semibold whitespace-nowrap">
                                        {row.alasanInvalid}
                                      </span>
                                    )}

                                    <div className="flex items-center gap-1 pl-1 border-l border-slate-200">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditStaged(row)}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-blue-100 bg-[#F4F8FF] hover:bg-blue-100 text-[11px] font-semibold text-[#1D4ED8] transition-colors"
                                        title="Edit baris ini"
                                      >
                                        <Edit2 className="w-3 h-3" />
                                        <span>Edit</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteStagedRow(row.uid)}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-100 bg-rose-50 hover:bg-rose-100 text-[11px] font-semibold text-rose-700 transition-colors"
                                        title="Hapus baris ini"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        <span>Hapus</span>
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Data PM (BNBA) Directory Cards — Tanpa Tabel di Tampilan Aplikasi */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 font-tabular px-1">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span>
                Menampilkan <strong>{formatAngka(pagedIndividu.length)}</strong> dari{' '}
                <strong>{formatAngka(filteredIndividu.length)}</strong> data penerima manfaat
                {filteredIndividu.length !== db.individu.length &&
                  ` (total terdaftar ${formatAngka(db.individu.length)})`}
              </span>
              {pagedIndividu.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectPage}
                  className="px-2.5 py-1 rounded-lg border border-blue-200 bg-[#EFF6FF] hover:bg-blue-100 text-[11px] font-semibold text-[#1D4ED8]"
                >
                  {allPageSelected ? 'Batal Pilih Halaman' : `Pilih Halaman Ini (${pagedIndividu.length})`}
                </button>
              )}
            </div>
            {selectedInstansiObj && (
              <div className="text-[11px] font-semibold text-[#1D4ED8]">
                Unit terpilih: {selectedInstansiObj.nama} ({selectedInstansiObj.jenis}) — klik tombol Download PDF / Excel di atas untuk mengunduh tabel Formulir BNBA.
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-medium"
              >
                Sebelumnya
              </button>
              <span>
                Halaman {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
              Belum ada data penerima manfaat BNBA yang cocok. Klik "Tambah Data Satuan" atau "Upload Excel / PDF".
            </p>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Data Satuan</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {pagedIndividu.map((ind, idx) => {
              const meta = getKategoriMeta(ind.kategori);
              const nomorUrut = (safePage - 1) * PAGE_SIZE + idx + 1;
              const isBumil = ind.kategori === 'BUMIL';
              const isBusui = ind.kategori === 'BUSUI';
              const isBalita = ind.kategori === 'BALITA';
              const isPosyandu3B = isBumil || isBusui || isBalita;

              const infoExtra = !isPosyandu3B
                ? [
                    ind.usia ? `Usia ${ind.usia}` : '',
                    ind.hpht ? `HPHT: ${ind.hpht}` : '',
                    ind.tanggalLahir ? `Lahir: ${ind.tanggalLahir}` : '',
                    ind.namaWali ? `Wali/Anak: ${ind.namaWali}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : '';

              const isSelected = selectedSet.has(ind.id);
              return (
                <ScrollReveal key={ind.id} delay={Math.min(idx * 0.015, 0.14)} yOffset={12}>
                  <div
                    className={`sipkj-card p-4 h-full flex flex-col justify-between gap-3 transition-colors ${
                      isSelected ? 'border-blue-400 bg-blue-50/40' : 'hover:border-blue-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(ind.id)}
                          aria-label={`Pilih ${ind.nama}`}
                          className="mt-1 accent-[#1D4ED8] cursor-pointer shrink-0"
                        />
                        <div className="min-w-0 space-y-1 flex-1">
                          <div className="text-[11px] text-slate-500">
                            <span
                              className={
                                ind.jenisPorsi === 'Besar'
                                  ? 'text-[#1D4ED8] font-semibold'
                                  : 'text-emerald-700 font-semibold'
                              }
                            >
                              Porsi {ind.jenisPorsi}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span>{meta.label}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{meta.jenisInstansi}</span>
                          </div>
                          <h3 className="font-display text-sm font-bold text-[#0F172A] truncate">
                            {nomorUrut}. {ind.nama}
                          </h3>
                          <div className="text-xs text-slate-600 font-tabular">
                            NIK: <span className="text-slate-800">{ind.nikNisn || '-'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(ind)}
                          className="p-1.5 text-slate-400 hover:text-[#1D4ED8] hover:bg-[#EAF1FF] rounded-lg"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            deleteIndividu(ind.id);
                            setSelectedIds((prev) => prev.filter((x) => x !== ind.id));
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                      {isBumil ? (
                        <div className="grid grid-cols-2 gap-2 text-[11px] font-tabular">
                          <div>
                            <span className="text-slate-400 block">Usia Ibu Hamil</span>
                            <span className="font-semibold text-slate-800">{ind.usia || '-'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">HPHT</span>
                            <span className="font-semibold text-slate-800">{ind.hpht || '-'}</span>
                          </div>
                        </div>
                      ) : isBusui ? (
                        <div className="grid grid-cols-2 gap-2 text-[11px] font-tabular">
                          <div className="min-w-0">
                            <span className="text-slate-400 block">Nama Anak</span>
                            <span className="font-semibold text-slate-800 truncate block">{ind.namaWali || '-'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Tgl Lahir Anak</span>
                            <span className="font-semibold text-slate-800">{ind.tanggalLahir || '-'}</span>
                          </div>
                        </div>
                      ) : isBalita ? (
                        <div className="grid grid-cols-2 gap-2 text-[11px] font-tabular">
                          <div>
                            <span className="text-slate-400 block">Tgl Lahir Balita</span>
                            <span className="font-semibold text-slate-800">{ind.tanggalLahir || '-'}</span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-slate-400 block">Nama Ibu</span>
                            <span className="font-semibold text-slate-800 truncate block">{ind.namaWali || '-'}</span>
                          </div>
                        </div>
                      ) : (
                        <>
                          {infoExtra && <div className="text-[11px] text-slate-600">{infoExtra}</div>}
                          <div className="text-[11px] text-slate-500 truncate">
                            Alamat: {ind.alamat || '-'}
                          </div>
                        </>
                      )}
                      {ind.namaInstansi && ind.namaInstansi !== 'Umum / Belum Terpetakan' && (
                        <div className="text-[11px] font-medium text-slate-500 truncate pt-0.5">
                          {ind.namaInstansi}
                        </div>
                      )}
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Tambah Data Satuan / Edit PM Manual */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F296B]/45 backdrop-blur-xs"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              onSubmit={handleSaveManual}
              className="bg-white border border-blue-100 rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl will-change-transform"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    {editing ? 'Edit Data Penerima Manfaat' : 'Tambah Data Satuan (BNBA)'}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Pilih Sekolah atau Posyandu agar isian formulir menyesuaikan otomatis
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Pilihan Jenis Unit: Sekolah vs Posyandu */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#EAF1FF]">
                {(['Sekolah', 'Posyandu'] as JenisInstansi[]).map((unit) => {
                  const active = formJenisUnit === unit;
                  return (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => handleSwitchFormJenisUnit(unit)}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                        active
                          ? 'bg-white text-[#1D4ED8] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {unit === 'Sekolah' ? 'Data Sekolah' : 'Data Posyandu (3B)'}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3">
                {/* Instansi & Kelompok Sasaran sesuai Jenis Unit */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {formJenisUnit === 'Posyandu' ? 'Nama Posyandu' : 'Nama Sekolah'}
                    </label>
                    {(formJenisUnit === 'Posyandu' ? posyanduInstansiList : sekolahInstansiList)
                      .length > 0 ? (
                      <select
                        value={form.instansiId}
                        onChange={(e) => {
                          const selected = db.instansi.find((u) => u.id === e.target.value);
                          setForm({
                            ...form,
                            instansiId: e.target.value,
                            namaInstansi: selected?.nama || '',
                          });
                        }}
                        className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl bg-white"
                      >
                        {(formJenisUnit === 'Posyandu'
                          ? posyanduInstansiList
                          : sekolahInstansiList
                        ).map((inst) => (
                          <option key={inst.id} value={inst.id}>
                            {inst.nama}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={form.namaInstansi}
                        onChange={(e) => setForm({ ...form, namaInstansi: e.target.value })}
                        placeholder={
                          formJenisUnit === 'Posyandu'
                            ? 'Contoh: Posyandu Melati I'
                            : 'Contoh: SDN 1 Kramatjaya'
                        }
                        className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {formJenisUnit === 'Posyandu' ? 'Kategori Posyandu' : 'Kelompok Sasaran'}
                    </label>
                    <select
                      value={form.kategori}
                      onChange={(e) =>
                        setForm({ ...form, kategori: e.target.value as KategoriSasaran })
                      }
                      className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl bg-white"
                    >
                      {KATEGORI_SASARAN_LIST.filter(
                        (k) => k.jenisInstansi === formJenisUnit
                      ).map((k) => (
                        <option key={k.kode} value={k.kode}>
                          {k.label} (Porsi {k.porsi})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <p className="text-[11px] text-[#1D4ED8] font-medium">
                  Porsi otomatis terdeteksi: Porsi {getPorsiByKategori(form.kategori)}
                </p>

                {/* Form Khusus Posyandu: Balita / Ibu Hamil / Ibu Menyusui vs Sekolah */}
                {formJenisUnit === 'Posyandu' && form.kategori === 'BALITA' ? (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nama Balita *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.nama}
                        onChange={(e) => setForm({ ...form, nama: e.target.value })}
                        placeholder="Masukkan nama balita"
                        className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        NIK
                      </label>
                      <input
                        type="text"
                        value={form.nikNisn}
                        onChange={(e) => setForm({ ...form, nikNisn: e.target.value })}
                        placeholder="Nomor Induk Kependudukan"
                        className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-tabular"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Tanggal Lahir Balita
                        </label>
                        <input
                          type="text"
                          value={form.tanggalLahir}
                          onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                          placeholder="Contoh: 6 Juni 2025"
                          className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Nama Ibu
                        </label>
                        <input
                          type="text"
                          value={form.namaWali}
                          onChange={(e) => setForm({ ...form, namaWali: e.target.value })}
                          placeholder="Nama ibu kandung / wali"
                          className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                        />
                      </div>
                    </div>
                  </>
                ) : formJenisUnit === 'Posyandu' && form.kategori === 'BUMIL' ? (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nama Ibu Hamil *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.nama}
                        onChange={(e) => setForm({ ...form, nama: e.target.value })}
                        placeholder="Masukkan nama ibu hamil"
                        className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        NIK
                      </label>
                      <input
                        type="text"
                        value={form.nikNisn}
                        onChange={(e) => setForm({ ...form, nikNisn: e.target.value })}
                        placeholder="Nomor Induk Kependudukan"
                        className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-tabular"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Usia Ibu Hamil
                        </label>
                        <input
                          type="text"
                          value={form.usia}
                          onChange={(e) => setForm({ ...form, usia: e.target.value })}
                          placeholder="Contoh: 26"
                          className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Hari Pertama Haid Terakhir (HPHT)
                        </label>
                        <input
                          type="text"
                          value={form.hpht}
                          onChange={(e) => setForm({ ...form, hpht: e.target.value })}
                          placeholder="Contoh: 15 Maret 2026"
                          className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                        />
                      </div>
                    </div>
                  </>
                ) : formJenisUnit === 'Posyandu' && form.kategori === 'BUSUI' ? (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nama Ibu *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.nama}
                        onChange={(e) => setForm({ ...form, nama: e.target.value })}
                        placeholder="Masukkan nama ibu menyusui"
                        className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        NIK
                      </label>
                      <input
                        type="text"
                        value={form.nikNisn}
                        onChange={(e) => setForm({ ...form, nikNisn: e.target.value })}
                        placeholder="Nomor Induk Kependudukan"
                        className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-tabular"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Nama Anak
                        </label>
                        <input
                          type="text"
                          value={form.namaWali}
                          onChange={(e) => setForm({ ...form, namaWali: e.target.value })}
                          placeholder="Masukkan nama anak"
                          className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Tanggal Lahir Anak
                        </label>
                        <input
                          type="text"
                          value={form.tanggalLahir}
                          onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                          placeholder="Contoh: 16 September 2026"
                          className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nama Lengkap *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.nama}
                        onChange={(e) => setForm({ ...form, nama: e.target.value })}
                        placeholder="Nama siswa / guru"
                        className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        NIK / NISN (Opsional)
                      </label>
                      <input
                        type="text"
                        value={form.nikNisn}
                        onChange={(e) => setForm({ ...form, nikNisn: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-tabular"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Tanggal Lahir (Opsional)
                        </label>
                        <input
                          type="text"
                          value={form.tanggalLahir}
                          onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                          placeholder="Contoh: 10 Mei 2017"
                          className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Nama Orang Tua / Wali (Opsional)
                        </label>
                        <input
                          type="text"
                          value={form.namaWali}
                          onChange={(e) => setForm({ ...form, namaWali: e.target.value })}
                          placeholder="Nama orang tua / wali"
                          className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Alamat Lengkap
                      </label>
                      <input
                        type="text"
                        value={form.alamat}
                        onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                        placeholder="Dusun, RT/RW, Desa"
                        className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-blue-100 rounded-xl hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold btn-blue-gradient rounded-xl"
                >
                  Simpan Data
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

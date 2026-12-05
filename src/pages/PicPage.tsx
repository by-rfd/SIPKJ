import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit2,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useSipkjStore } from '../store/useSipkjStore';
import { JenisInstansi, PicKontak } from '../types/sipkj';
import { formatAngka, formatWaUrl } from '../utils/formatters';
import {
  ParsedPicRow,
  downloadTemplatePicExcel,
  exportPicExcel,
  parsePicExcel,
} from '../utils/excelHelper';
import { exportPicPDF } from '../utils/pdfGenerator';

export const PicPage: React.FC = () => {
  const { db, upsertPic, upsertManyPic, deletePic } = useSipkjStore();
  const excelInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [filterJenis, setFilterJenis] = useState<'Semua' | JenisInstansi>('Semua');

  // Upload Excel state
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState('');
  const [importFileName, setImportFileName] = useState('');
  const [parsedPicRows, setParsedPicRows] = useState<ParsedPicRow[]>([]);
  const [importSuccessMsg, setImportSuccessMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PicKontak | null>(null);
  const [form, setForm] = useState<Omit<PicKontak, 'id'>>({
    nama: '',
    instansiId: '',
    instansiNama: '',
    jenis: 'Sekolah',
    jabatan: '',
    noHp: '',
    alamat: '',
    catatan: '',
  });

  const filtered = useMemo(() => {
    return db.picList.filter((p) => {
      if (filterJenis !== 'Semua' && p.jenis !== filterJenis) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.nama.toLowerCase().includes(q) ||
          p.instansiNama.toLowerCase().includes(q) ||
          p.jabatan.toLowerCase().includes(q) ||
          p.noHp.includes(q)
        );
      }
      return true;
    });
  }, [db.picList, filterJenis, search]);

  const validParsedRows = useMemo(
    () => parsedPicRows.filter((r) => r.valid),
    [parsedPicRows]
  );

  const handleExcelFile = async (file: File) => {
    setImportError('');
    setImportSuccessMsg('');
    setImportLoading(true);
    setImportFileName(file.name);
    try {
      const lower = file.name.toLowerCase();
      if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls') && !lower.endsWith('.csv')) {
        setImportError('Format file harus .xlsx, .xls, atau .csv');
        setParsedPicRows([]);
        return;
      }
      const rows = await parsePicExcel(file, db.instansi, db.picList);
      if (rows.length === 0) {
        setImportError('Tidak ditemukan baris data PIC pada file Excel.');
      }
      setParsedPicRows(rows);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal membaca file Excel PIC.');
    } finally {
      setImportLoading(false);
    }
  };

  const handleSaveImportedPic = () => {
    if (validParsedRows.length === 0) return;
    upsertManyPic(validParsedRows.map((r) => r.item));
    setImportSuccessMsg(
      `Berhasil menyimpan/memperbarui ${formatAngka(validParsedRows.length)} kontak PIC Sekolah & Posyandu.`
    );
    setParsedPicRows([]);
    setImportFileName('');
    setShowImportPanel(false);
  };

  const openNew = () => {
    setEditing(null);
    const firstInst = db.instansi[0];
    setForm({
      nama: '',
      instansiId: firstInst?.id || '',
      instansiNama: firstInst?.nama || '',
      jenis: firstInst?.jenis || 'Sekolah',
      jabatan: '',
      noHp: '',
      alamat: firstInst?.alamat || '',
      catatan: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: PicKontak) => {
    setEditing(p);
    setForm({
      nama: p.nama,
      instansiId: p.instansiId || '',
      instansiNama: p.instansiNama,
      jenis: p.jenis,
      jabatan: p.jabatan,
      noHp: p.noHp,
      alamat: p.alamat,
      catatan: p.catatan,
    });
    setModalOpen(true);
  };

  const handleSelectInstansi = (id: string) => {
    const inst = db.instansi.find((x) => x.id === id);
    if (inst) {
      setForm((prev) => ({
        ...prev,
        instansiId: inst.id,
        instansiNama: inst.nama,
        jenis: inst.jenis,
        alamat: prev.alamat || inst.alamat,
      }));
    } else {
      setForm((prev) => ({ ...prev, instansiId: '' }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim() || !form.instansiNama.trim()) return;
    upsertPic({ ...form, id: editing?.id });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5 min-w-0">
      <div className="sipkj-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0 w-full sm:w-auto">
          <div className="relative w-full sm:flex-1 sm:max-w-sm min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama PIC, sekolah/posyandu, no HP..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-blue-100 rounded-xl bg-[#F4F8FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EAF1FF] rounded-xl max-w-full overflow-x-auto">
            {(['Semua', 'Sekolah', 'Posyandu'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterJenis(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  filterJenis === tab
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadTemplatePicExcel}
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
            onClick={() => exportPicExcel(filtered)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Unduh Excel</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportPicPDF(db.profil, filtered, filterJenis !== 'Semua' ? filterJenis : undefined)
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-[#EAF1FF]/70 hover:bg-[#EAF1FF] text-xs font-semibold text-[#1D4ED8] whitespace-nowrap transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Unduh PDF</span>
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah PIC</span>
          </button>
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

      {/* Collapsible Upload Excel PIC */}
      <AnimatePresence>
        {showImportPanel && (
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
                    Upload Kontak PIC / Kader Posyandu via Excel
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Unggah file Excel sesuai template untuk menambah atau memperbarui banyak kontak PIC sekaligus.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={downloadTemplatePicExcel}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-[#F4F8FF] hover:bg-[#EAF1FF] text-xs font-semibold text-[#1D4ED8]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Template Excel PIC</span>
                </button>
              </div>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleExcelFile(f);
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
                    if (f) handleExcelFile(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <Upload className="w-6 h-6 text-[#1D4ED8] mx-auto mb-2" />
                <div className="text-xs font-bold text-slate-900">
                  {importLoading
                    ? 'Membaca file Excel...'
                    : 'Klik atau seret file Excel (.xlsx, .xls, .csv) Data PIC ke sini'}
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

              {parsedPicRows.length > 0 && (
                <div className="border border-slate-300 rounded-xl overflow-hidden bg-white">
                  <div className="px-4 py-3 bg-[#F4F8FF] border-b border-slate-300 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-700 font-tabular">
                      Siap disimpan: <strong className="text-emerald-700">{validParsedRows.length}</strong>{' '}
                      kontak · Dilewati:{' '}
                      <strong className="text-rose-600">{parsedPicRows.length - validParsedRows.length}</strong>
                    </div>
                    <button
                      type="button"
                      disabled={validParsedRows.length === 0}
                      onClick={handleSaveImportedPic}
                      className="px-4 py-1.5 rounded-xl btn-blue-gradient disabled:opacity-50 text-xs font-semibold"
                    >
                      Simpan {validParsedRows.length} Data PIC
                    </button>
                  </div>
                  <div className="overflow-x-auto max-h-64">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-100 text-[11px] font-bold text-slate-700">
                        <tr>
                          <th className="py-2 px-3 border border-slate-300">#</th>
                          <th className="py-2 px-3 border border-slate-300">Nama PIC / Kader</th>
                          <th className="py-2 px-3 border border-slate-300">Jabatan</th>
                          <th className="py-2 px-3 border border-slate-300">Jenis</th>
                          <th className="py-2 px-3 border border-slate-300">Sekolah / Posyandu</th>
                          <th className="py-2 px-3 border border-slate-300">No. HP / WA</th>
                          <th className="py-2 px-3 border border-slate-300">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedPicRows.map((row) => (
                          <tr key={row.rowIndex} className={row.valid ? 'bg-white' : 'bg-rose-50'}>
                            <td className="py-1.5 px-3 border border-slate-300 font-tabular">
                              {row.rowIndex}
                            </td>
                            <td className="py-1.5 px-3 border border-slate-300 font-semibold">
                              {row.item.nama || '(kosong)'}
                            </td>
                            <td className="py-1.5 px-3 border border-slate-300">{row.item.jabatan}</td>
                            <td className="py-1.5 px-3 border border-slate-300">{row.item.jenis}</td>
                            <td className="py-1.5 px-3 border border-slate-300">
                              {row.item.instansiNama || '(kosong)'}
                            </td>
                            <td className="py-1.5 px-3 border border-slate-300 font-tabular">
                              {row.item.noHp}
                            </td>
                            <td className="py-1.5 px-3 border border-slate-300">
                              {!row.valid ? (
                                <span className="text-rose-600 font-medium">{row.alasanInvalid}</span>
                              ) : row.isUpdate ? (
                                <span className="text-amber-700 font-medium">Perbarui Data</span>
                              ) : (
                                <span className="text-emerald-700 font-medium">Data Baru</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full sipkj-card p-10 text-center text-xs text-slate-500">
            Tidak ada data PIC ditemukan.
          </div>
        ) : (
          filtered.map((p, idx) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.24) }}
              className="sipkj-card p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">
                      {p.jenis} · {p.jabatan || 'Penanggung Jawab'}
                    </div>
                    <h3 className="font-display text-sm font-bold text-slate-900 mt-0.5">{p.nama}</h3>
                    <div className="text-xs font-semibold text-[#1D4ED8] mt-0.5">
                      {p.instansiNama}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="p-1.5 text-slate-400 hover:text-[#1D4ED8] hover:bg-[#EAF1FF] rounded-lg transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePic(p.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 text-xs text-slate-600 space-y-1">
                  <div>
                    <span className="text-slate-500">No. HP/WA: </span>
                    <span className="font-tabular font-medium text-slate-800">{p.noHp}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Alamat: </span>
                    <span>{p.alamat || '-'}</span>
                  </div>
                  {p.catatan && (
                    <div className="text-[11px] text-slate-500 pt-1">Catatan: {p.catatan}</div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <a
                  href={formatWaUrl(
                    p.noHp,
                    `Halo ${p.nama} (${p.instansiNama}), kami dari SPPG Kramatjaya.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-semibold text-emerald-800 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Hubungi via WhatsApp</span>
                </a>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F296B]/45 backdrop-blur-xs">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-blue-100 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editing ? 'Edit Data PIC' : 'Tambah PIC Sekolah / Posyandu'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Hubungkan dengan Master Sekolah / Posyandu
                </label>
                <select
                  value={form.instansiId}
                  onChange={(e) => handleSelectInstansi(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">-- Input Manual --</option>
                  {db.instansi.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.nama} ({inst.jenis})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama PIC</label>
                <input
                  type="text"
                  required
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jabatan / Peran
                </label>
                <input
                  type="text"
                  value={form.jabatan}
                  onChange={(e) => setForm({ ...form, jabatan: e.target.value })}
                  placeholder="Kepala Sekolah / Kader Posyandu"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Sekolah / Posyandu
                </label>
                <input
                  type="text"
                  required
                  value={form.instansiNama}
                  onChange={(e) => setForm({ ...form, instansiNama: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tipe</label>
                <select
                  value={form.jenis}
                  onChange={(e) => setForm({ ...form, jenis: e.target.value as JenisInstansi })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Sekolah">Sekolah</option>
                  <option value="Posyandu">Posyandu</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No. HP / WhatsApp
                </label>
                <input
                  type="text"
                  required
                  value={form.noHp}
                  onChange={(e) => setForm({ ...form, noHp: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Alamat</label>
                <input
                  type="text"
                  value={form.alamat}
                  onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Catatan</label>
                <input
                  type="text"
                  value={form.catatan}
                  onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold btn-blue-gradient rounded-xl"
              >
                Simpan Data PIC
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

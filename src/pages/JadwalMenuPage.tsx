import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit2,
  FileSpreadsheet,
  Plus,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useSipkjStore } from '../store/useSipkjStore';
import {
  JadwalMenuHarian,
  KandunganGizi,
  emptyKandunganGizi,
} from '../types/sipkj';
import { formatDesimal, formatGizi, formatTanggalID, todayISO } from '../utils/formatters';
import {
  downloadTemplateMenuExcel,
  exportJadwalMenuExcel,
  parseJadwalMenuExcel,
} from '../utils/excelHelper';

const GIZI_FIELDS: { key: keyof KandunganGizi; label: string; unit: string }[] = [
  { key: 'energiKkal', label: 'Energi', unit: 'kkal' },
  { key: 'karbohidratGram', label: 'Karbohidrat', unit: 'gram' },
  { key: 'proteinGram', label: 'Protein', unit: 'gram' },
  { key: 'lemakGram', label: 'Lemak', unit: 'gram' },
  { key: 'seratGram', label: 'Serat', unit: 'gram' },
];

export const JadwalMenuPage: React.FC = () => {
  const { db, upsertJadwalMenu, upsertManyJadwalMenu, deleteJadwalMenu } = useSipkjStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JadwalMenuHarian | null>(null);
  const [importNotice, setImportNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [form, setForm] = useState<Omit<JadwalMenuHarian, 'id'>>({
    tanggal: todayISO(),
    siklusHari: 'Hari ke-1',
    karbohidrat: '',
    proteinHewani: '',
    proteinNabati: '',
    sayur: '',
    buah: '',
    giziKecil: emptyKandunganGizi(),
    giziBesar: emptyKandunganGizi(),
    bahanBahan: '',
    catatan: '',
  });

  const openNew = () => {
    setEditing(null);
    setForm({
      tanggal: todayISO(),
      siklusHari: 'Hari ke-1',
      karbohidrat: '',
      proteinHewani: '',
      proteinNabati: '',
      sayur: '',
      buah: '',
      giziKecil: emptyKandunganGizi(),
      giziBesar: emptyKandunganGizi(),
      bahanBahan: '',
      catatan: '',
    });
    setModalOpen(true);
  };

  const openEdit = (m: JadwalMenuHarian) => {
    setEditing(m);
    setForm({
      tanggal: m.tanggal,
      siklusHari: m.siklusHari,
      karbohidrat: m.karbohidrat,
      proteinHewani: m.proteinHewani,
      proteinNabati: m.proteinNabati,
      sayur: m.sayur,
      buah: m.buah,
      giziKecil: { ...emptyKandunganGizi(), ...(m.giziKecil || {}) },
      giziBesar: { ...emptyKandunganGizi(), ...(m.giziBesar || {}) },
      bahanBahan: m.bahanBahan || '',
      catatan: m.catatan,
    });
    setModalOpen(true);
  };

  const updateGizi = (
    porsi: 'giziKecil' | 'giziBesar',
    field: keyof KandunganGizi,
    val: string
  ) => {
    const rawNum = Math.max(0, Number(val.replace(',', '.')) || 0);
    const num = Math.round(rawNum * 100) / 100;
    setForm((prev) => ({
      ...prev,
      [porsi]: {
        ...(prev[porsi] || emptyKandunganGizi()),
        [field]: num,
      },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.karbohidrat.trim()) return;
    upsertJadwalMenu({ ...form, id: editing?.id });
    setModalOpen(false);
  };

  const handleUploadExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseJadwalMenuExcel(file);
      if (parsed.length === 0) {
        setImportNotice({
          ok: false,
          text: 'Tidak ada data menu yang terbaca. Pastikan memakai format Excel SPPG (Menu, Bahan Makanan, Total Gizi) atau Template Menu Harian.',
        });
      } else {
        upsertManyJadwalMenu(parsed);
        setImportNotice({
          ok: true,
          text: `Berhasil mengimpor ${parsed.length} jadwal menu harian dari Excel.`,
        });
      }
    } catch {
      setImportNotice({
        ok: false,
        text: 'Gagal membaca file Excel jadwal menu. Periksa format file (.xlsx/.xls/.csv).',
      });
    }
    e.target.value = '';
    setTimeout(() => setImportNotice(null), 5000);
  };

  const sorted = [...db.jadwalMenu].sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  return (
    <div className="space-y-5 min-w-0">
      <div className="sipkj-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold text-[#0F172A]">
            Jadwal & Siklus Menu Harian {db.profil.namaInstansi}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Lengkap dengan kandungan gizi Porsi Kecil & Porsi Besar, daftar bahan-bahan, serta evaluasi limbah harian
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleUploadExcel}
            className="hidden"
          />
          <button
            type="button"
            onClick={downloadTemplateMenuExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-100 bg-[#F4F8FF] hover:bg-[#EAF1FF] text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span>Template Excel</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-[#EAF1FF]/70 hover:bg-[#EAF1FF] text-xs font-semibold text-[#1D4ED8] whitespace-nowrap transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Excel Menu</span>
          </button>
          <button
            type="button"
            onClick={() => exportJadwalMenuExcel(sorted)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-[#0F172A] whitespace-nowrap transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Menu</span>
          </button>
        </div>
      </div>

      {importNotice && (
        <div
          className={`rounded-2xl p-4 border flex items-center gap-2 text-xs font-semibold ${
            importNotice.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {importNotice.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          )}
          <span>{importNotice.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {sorted.length === 0 ? (
          <div className="col-span-full sipkj-card p-10 text-center text-xs text-slate-500">
            Belum ada jadwal menu harian tercatat. Upload file Excel atau klik "Tambah Menu".
          </div>
        ) : (
          sorted.map((menu, idx) => {
            const limbahHariIni = db.dataLimbah.find((l) => l.tanggal === menu.tanggal);
            const allMenuItems = [
              menu.karbohidrat,
              menu.proteinHewani,
              menu.proteinNabati,
              menu.sayur,
              menu.buah,
            ]
              .map((x) => (x || '').trim())
              .filter((x) => x && x !== '-');

            const giziKecil = menu.giziKecil || emptyKandunganGizi();
            const giziBesar = menu.giziBesar || emptyKandunganGizi();

            return (
              <motion.div
                key={menu.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: Math.min(idx * 0.04, 0.24) }}
                className="sipkj-card p-4 sm:p-5 space-y-4 min-w-0"
              >
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-tabular text-slate-500">
                      {formatTanggalID(menu.tanggal)} · {menu.siklusHari}
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#0F172A] mt-0.5 flex items-start gap-2 leading-snug">
                      <UtensilsCrossed className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                      <span className="break-words">
                        {allMenuItems.join(' + ') || '-'}
                      </span>
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(menu)}
                      className="p-1.5 text-slate-400 hover:text-[#1D4ED8] hover:bg-[#EAF1FF] rounded-lg transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteJadwalMenu(menu.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Daftar Lengkap 5 Komponen Menu */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div>
                    <span className="text-slate-500">Karbohidrat: </span>
                    <span className="font-semibold text-[#0F172A]">{menu.karbohidrat || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Protein Hewani: </span>
                    <span className="font-semibold text-[#0F172A]">{menu.proteinHewani || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Protein Nabati: </span>
                    <span className="font-semibold text-[#0F172A]">{menu.proteinNabati || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Sayuran: </span>
                    <span className="font-semibold text-[#0F172A]">{menu.sayur || '-'}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-slate-500">Buah-buahan: </span>
                    <span className="font-semibold text-[#0F172A]">{menu.buah || '-'}</span>
                  </div>
                </div>

                {/* Bahan-bahan */}
                <div className="rounded-xl border border-blue-100/80 bg-[#F8FAFF] px-3 py-2.5 text-xs">
                  <div className="font-semibold text-[#0F296B] mb-0.5">Bahan-bahan:</div>
                  <div className="text-slate-700 leading-relaxed break-words">
                    {menu.bahanBahan?.trim() ? menu.bahanBahan : <span className="text-slate-400 italic">Belum diisi</span>}
                  </div>
                </div>

                {/* Kandungan Gizi: Porsi Kecil vs Porsi Besar */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-sky-200/80 bg-sky-50/50 p-3 space-y-1.5">
                    <div className="font-bold text-sky-900">Kandungan Gizi — Porsi Kecil</div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-tabular text-[11px] text-slate-700">
                      <span>Energi:</span>
                      <span className="text-right font-semibold">{formatGizi(giziKecil.energiKkal)} kkal</span>
                      <span>Karbohidrat:</span>
                      <span className="text-right font-semibold">{formatGizi(giziKecil.karbohidratGram)} gram</span>
                      <span>Protein:</span>
                      <span className="text-right font-semibold">{formatGizi(giziKecil.proteinGram)} gram</span>
                      <span>Lemak:</span>
                      <span className="text-right font-semibold">{formatGizi(giziKecil.lemakGram)} gram</span>
                      <span>Serat:</span>
                      <span className="text-right font-semibold">{formatGizi(giziKecil.seratGram)} gram</span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-3 space-y-1.5">
                    <div className="font-bold text-[#0F296B]">Kandungan Gizi — Porsi Besar</div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-tabular text-[11px] text-slate-700">
                      <span>Energi:</span>
                      <span className="text-right font-semibold">{formatGizi(giziBesar.energiKkal)} kkal</span>
                      <span>Karbohidrat:</span>
                      <span className="text-right font-semibold">{formatGizi(giziBesar.karbohidratGram)} gram</span>
                      <span>Protein:</span>
                      <span className="text-right font-semibold">{formatGizi(giziBesar.proteinGram)} gram</span>
                      <span>Lemak:</span>
                      <span className="text-right font-semibold">{formatGizi(giziBesar.lemakGram)} gram</span>
                      <span>Serat:</span>
                      <span className="text-right font-semibold">{formatGizi(giziBesar.seratGram)} gram</span>
                    </div>
                  </div>
                </div>

                {menu.catatan && (
                  <div className="text-xs text-slate-600 bg-[#F4F8FF] rounded-xl px-3 py-2">
                    <span className="font-semibold text-[#0F172A]">Catatan Dapur: </span>
                    {menu.catatan}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">Evaluasi Limbah Tanggal Ini</span>
                  {limbahHariIni ? (
                    <span className="font-tabular font-semibold text-[#1D4ED8]">
                      Total {formatDesimal(limbahHariIni.totalBeratKg, 1)} kg (Sayur{' '}
                      {formatDesimal(limbahHariIni.kategori.sayuran.beratKg, 1)} kg · Karbo{' '}
                      {formatDesimal(limbahHariIni.kategori.karbohidrat.beratKg, 1)} kg)
                    </span>
                  ) : (
                    <span className="text-slate-400">Belum ada data limbah</span>
                  )}
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F296B]/45 backdrop-blur-xs">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-blue-100 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                {editing ? 'Edit Jadwal Menu Harian' : 'Tambah Jadwal Menu Harian'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={form.tanggal}
                  onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl font-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Siklus / Hari
                </label>
                <input
                  type="text"
                  value={form.siklusHari}
                  onChange={(e) => setForm({ ...form, siklusHari: e.target.value })}
                  placeholder="Hari ke-1 (Senin)"
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Karbohidrat
                </label>
                <input
                  type="text"
                  required
                  value={form.karbohidrat}
                  onChange={(e) => setForm({ ...form, karbohidrat: e.target.value })}
                  placeholder="Nasi Putih / Nasi Uduk"
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Protein Hewani
                </label>
                <input
                  type="text"
                  required
                  value={form.proteinHewani}
                  onChange={(e) => setForm({ ...form, proteinHewani: e.target.value })}
                  placeholder="Ayam Goreng / Telur / Ikan"
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Protein Nabati
                </label>
                <input
                  type="text"
                  value={form.proteinNabati}
                  onChange={(e) => setForm({ ...form, proteinNabati: e.target.value })}
                  placeholder="Tempe Bacem / Tahu"
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Sayur</label>
                <input
                  type="text"
                  value={form.sayur}
                  onChange={(e) => setForm({ ...form, sayur: e.target.value })}
                  placeholder="Tumis Buncis Wortel"
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Buah-buahan
                </label>
                <input
                  type="text"
                  value={form.buah}
                  onChange={(e) => setForm({ ...form, buah: e.target.value })}
                  placeholder="Pisang Ambon / Jeruk / Semangka"
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bahan-bahan Menu
                </label>
                <textarea
                  rows={2}
                  value={form.bahanBahan || ''}
                  onChange={(e) => setForm({ ...form, bahanBahan: e.target.value })}
                  placeholder="Contoh: Beras premium, daging ayam fillet, lengkuas, bawang putih, tempe kedelai, buncis, wortel, pisang ambon..."
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                />
              </div>

              {/* Kandungan Gizi Porsi Kecil & Porsi Besar */}
              <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-sky-900">
                  Kandungan Gizi — Porsi Kecil
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {GIZI_FIELDS.map((g) => (
                    <div key={`kecil-${g.key}`}>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                        {g.label} ({g.unit})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={form.giziKecil?.[g.key] ?? 0}
                        onChange={(e) => updateGizi('giziKecil', g.key, e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-sky-200 rounded-lg bg-white font-tabular"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-[#0F296B]">
                  Kandungan Gizi — Porsi Besar
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {GIZI_FIELDS.map((g) => (
                    <div key={`besar-${g.key}`}>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                        {g.label} ({g.unit})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={form.giziBesar?.[g.key] ?? 0}
                        onChange={(e) => updateGizi('giziBesar', g.key, e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-lg bg-white font-tabular"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan / Evaluasi
                </label>
                <textarea
                  rows={2}
                  value={form.catatan}
                  onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-blue-100 rounded-xl hover:bg-[#F4F8FF]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold btn-blue-gradient rounded-xl"
              >
                Simpan Menu
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

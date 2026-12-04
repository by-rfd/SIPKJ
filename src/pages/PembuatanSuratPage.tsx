import React, { useState } from 'react';
import { Download, Printer, Save, Trash2, Check } from 'lucide-react';
import { KopSuratPreview } from '../components/KopSuratPreview';
import { useSipkjStore } from '../store/useSipkjStore';
import { JenisSuratResmi, SuratResmi } from '../types/sipkj';
import { formatTanggalID, toRomanMonth, todayISO } from '../utils/formatters';
import { exportSuratResmiPDF } from '../utils/pdfGenerator';

const TEMPLATE_ISI: Record<JenisSuratResmi, { perihal: string; isi: string }> = {
  'Surat Tugas': {
    perihal: 'Surat Tugas Pengawasan & Distribusi Pangan Bergizi',
    isi: 'Dengan hormat,\n\nYang bertanda tangan di bawah ini Kepala SPPG Kramatjaya menugaskan petugas/relawan yang bersangkutan untuk melaksanakan pendampingan distribusi serta verifikasi jumlah porsi di lokasi sekolah/posyandu tujuan.\n\nDemikian surat tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab.',
  },
  'Surat Pemberitahuan': {
    perihal: 'Pemberitahuan Jadwal Distribusi & Pengambilan Ompreng',
    isi: 'Dengan hormat,\n\nBersama ini kami beritahukan bahwa distribusi makanan bergizi dari SPPG Kramatjaya akan dilaksanakan sesuai jadwal rutin harian. Dimohon kepada pihak PIC untuk menyiapkan tempat penerimaan yang higienis serta mengumpulkan kembali wadah ompreng tepat waktu.\n\nAtas perhatian dan kerja samanya kami sampaikan terima kasih.',
  },
  'Berita Acara': {
    perihal: 'Berita Acara Serah Terima & Evaluasi Operasional',
    isi: 'Pada hari ini telah dilaksanakan serah terima serta pemeriksaan kelayakan bahan pangan dan operasional distribusi di lingkungan SPPG Kramatjaya.\n\nSeluruh jumlah porsi besar dan porsi kecil telah disesuaikan dengan daftar penerima manfaat yang berlaku. Demikian berita acara ini dibuat untuk dipergunakan sebagaimana mestinya.',
  },
  'Surat Keterangan': {
    perihal: 'Surat Keterangan Penerima Manfaat Program Gizi',
    isi: 'Yang bertanda tangan di bawah ini Kepala SPPG Kramatjaya menerangkan bahwa instansi/nama tersebut di atas benar terdaftar sebagai mitra penerima manfaat Program Makan Bergizi Gratis di wilayah Kramatjaya.\n\nDemikian surat keterangan ini dibuat agar dapat dipergunakan sebagaimana mestinya.',
  },
  'Surat Kustom': {
    perihal: 'Koordinasi Operasional SPPG Kramatjaya',
    isi: 'Dengan hormat,\n\nTuliskan isi surat resmi di sini...\n\nDemikian disampaikan, atas perhatiannya kami ucapkan terima kasih.',
  },
};

export const PembuatanSuratPage: React.FC = () => {
  const { db, addSuratResmi, deleteSuratResmi } = useSipkjStore();

  const buildNomor = () => {
    const seq = String(db.suratResmi.length + 13).padStart(3, '0');
    const now = todayISO();
    const [y, m] = now.split('-');
    return `${seq}/SPPG-KJ/${toRomanMonth(parseInt(m, 10))}/${y}`;
  };

  const [jenisSurat, setJenisSurat] = useState<JenisSuratResmi>('Surat Pemberitahuan');
  const [nomorSurat, setNomorSurat] = useState<string>(buildNomor);
  const [tanggal, setTanggal] = useState<string>(todayISO());
  const [lampiran, setLampiran] = useState<string>('-');
  const [perihal, setPerihal] = useState<string>(TEMPLATE_ISI['Surat Pemberitahuan'].perihal);
  const [tujuanNama, setTujuanNama] = useState<string>(db.picList[0]?.nama || '');
  const [tujuanInstansi, setTujuanInstansi] = useState<string>(db.picList[0]?.instansiNama || '');
  const [tujuanAlamat, setTujuanAlamat] = useState<string>(db.picList[0]?.alamat || '');
  const [isiSurat, setIsiSurat] = useState<string>(TEMPLATE_ISI['Surat Pemberitahuan'].isi);
  const [penandatanganNama, setPenandatanganNama] = useState<string>(db.profil.kepalaSppg);
  const [penandatanganJabatan, setPenandatanganJabatan] = useState<string>('Kepala SPPG Kramatjaya');
  const [savedFlag, setSavedFlag] = useState(false);

  const handleChangeJenis = (jenis: JenisSuratResmi) => {
    setJenisSurat(jenis);
    setPerihal(TEMPLATE_ISI[jenis].perihal);
    setIsiSurat(TEMPLATE_ISI[jenis].isi);
  };

  const handleSelectPic = (picId: string) => {
    const pic = db.picList.find((p) => p.id === picId);
    if (pic) {
      setTujuanNama(pic.nama);
      setTujuanInstansi(pic.instansiNama);
      setTujuanAlamat(pic.alamat);
    }
  };

  const currentDraft: SuratResmi = {
    id: 'preview',
    jenisSurat,
    nomorSurat,
    tanggal,
    lampiran,
    perihal,
    tujuanNama,
    tujuanInstansi,
    tujuanAlamat,
    isiSurat,
    penandatanganNama,
    penandatanganJabatan,
    createdAt: tanggal,
  };

  const handleSaveArsip = () => {
    addSuratResmi({
      jenisSurat,
      nomorSurat,
      tanggal,
      lampiran,
      perihal,
      tujuanNama,
      tujuanInstansi,
      tujuanAlamat,
      isiSurat,
      penandatanganNama,
      penandatanganJabatan,
    });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2000);
  };

  const handleLoadFromArsip = (s: SuratResmi) => {
    setJenisSurat(s.jenisSurat);
    setNomorSurat(s.nomorSurat);
    setTanggal(s.tanggal);
    setLampiran(s.lampiran);
    setPerihal(s.perihal);
    setTujuanNama(s.tujuanNama);
    setTujuanInstansi(s.tujuanInstansi);
    setTujuanAlamat(s.tujuanAlamat);
    setIsiSurat(s.isiSurat);
    setPenandatanganNama(s.penandatanganNama);
    setPenandatanganJabatan(s.penandatanganJabatan);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Form Editor */}
        <div className="xl:col-span-5 sipkj-card p-5 space-y-4 no-print">
          <h2 className="font-display text-base font-bold text-slate-900">Penyusun Surat Resmi</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Surat</label>
              <select
                value={jenisSurat}
                onChange={(e) => handleChangeJenis(e.target.value as JenisSuratResmi)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="Surat Tugas">Surat Tugas</option>
                <option value="Surat Pemberitahuan">Surat Pemberitahuan / Koordinasi</option>
                <option value="Berita Acara">Berita Acara</option>
                <option value="Surat Keterangan">Surat Keterangan</option>
                <option value="Surat Kustom">Surat Kustom</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Surat</label>
              <input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nomor Surat</label>
              <input
                type="text"
                value={nomorSurat}
                onChange={(e) => setNomorSurat(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Lampiran</label>
              <input
                type="text"
                value={lampiran}
                onChange={(e) => setLampiran(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Perihal</label>
              <input
                type="text"
                value={perihal}
                onChange={(e) => setPerihal(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pilih Tujuan Cepat dari Data PIC
              </label>
              <select
                onChange={(e) => handleSelectPic(e.target.value)}
                defaultValue=""
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="">-- Pilih PIC Sekolah / Posyandu --</option>
                {db.picList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama} — {p.instansiNama}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kepada Yth. (Nama)
                </label>
                <input
                  type="text"
                  value={tujuanNama}
                  onChange={(e) => setTujuanNama(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Instansi Tujuan
                </label>
                <input
                  type="text"
                  value={tujuanInstansi}
                  onChange={(e) => setTujuanInstansi(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Alamat Tujuan
                </label>
                <input
                  type="text"
                  value={tujuanAlamat}
                  onChange={(e) => setTujuanAlamat(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Isi Surat</label>
            <textarea
              rows={7}
              value={isiSurat}
              onChange={(e) => setIsiSurat(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Penandatangan
              </label>
              <input
                type="text"
                value={penandatanganNama}
                onChange={(e) => setPenandatanganNama(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jabatan</label>
              <input
                type="text"
                value={penandatanganJabatan}
                onChange={(e) => setPenandatanganJabatan(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={handleSaveArsip}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700 transition-colors"
            >
              {savedFlag ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Save className="w-3.5 h-3.5 text-[#1D4ED8]" />}
              <span>{savedFlag ? 'Tersimpan ke Arsip' : 'Simpan ke Arsip'}</span>
            </button>
            <button
              type="button"
              onClick={() => exportSuratResmiPDF(db.profil, currentDraft)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak</span>
            </button>
          </div>
        </div>

        {/* Live A4 Preview */}
        <div className="xl:col-span-7 sipkj-card p-6 sm:p-10 print-only-area">
          <KopSuratPreview profil={db.profil} />

          <div className="text-xs text-slate-900 space-y-4 leading-relaxed">
            <div className="flex flex-wrap justify-between gap-2">
              <div className="space-y-1">
                <div className="flex gap-2">
                  <span className="w-20 text-slate-600">Nomor</span>
                  <span className="font-mono-tabular">: {nomorSurat}</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-20 text-slate-600">Lampiran</span>
                  <span>: {lampiran || '-'}</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-20 text-slate-600">Perihal</span>
                  <span className="font-bold">: {perihal}</span>
                </div>
              </div>
              <div className="text-right">
                {db.profil.kota}, {formatTanggalID(tanggal)}
              </div>
            </div>

            <div className="pt-2">
              <div>Kepada Yth.</div>
              <div className="font-bold">{tujuanNama || '-'}</div>
              {tujuanInstansi && <div className="font-semibold">{tujuanInstansi}</div>}
              {tujuanAlamat && <div className="text-slate-600">{tujuanAlamat}</div>}
            </div>

            <div className="whitespace-pre-line pt-2 text-[13px] text-slate-800">{isiSurat}</div>

            <div className="pt-10 flex justify-end">
              <div className="w-60 text-left">
                <div>{penandatanganJabatan},</div>
                <div className="h-16" />
                <div className="font-bold underline underline-offset-4">{penandatanganNama}</div>
                {db.profil.nipKepala && (
                  <div className="text-[11px] text-slate-600 mt-0.5 font-mono-tabular">
                    NIP/ID. {db.profil.nipKepala}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Riwayat Arsip Surat */}
      <div className="sipkj-card overflow-hidden no-print">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Riwayat Arsip Surat Tersimpan ({db.suratResmi.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F4F8FF] border-b border-blue-100 text-[11px] font-bold text-slate-600">
                <th className="py-3 px-4">Nomor & Tanggal</th>
                <th className="py-3 px-4">Jenis & Perihal</th>
                <th className="py-3 px-4">Tujuan</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.suratResmi.map((s) => (
                <tr key={s.id} className="hover:bg-[#F4F8FF]/80 transition-colors">
                  <td className="py-2.5 px-4">
                    <div className="font-tabular font-semibold text-slate-900">
                      {s.nomorSurat}
                    </div>
                    <div className="text-[11px] text-slate-500">{formatTanggalID(s.tanggal)}</div>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-slate-800">{s.jenisSurat}</div>
                    <div className="text-[11px] text-slate-500">{s.perihal}</div>
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">
                    {s.tujuanNama} · {s.tujuanInstansi}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => handleLoadFromArsip(s)}
                      className="text-[#1D4ED8] hover:underline font-semibold"
                    >
                      Muat ke Editor
                    </button>
                    <button
                      type="button"
                      onClick={() => exportSuratResmiPDF(db.profil, s)}
                      className="text-slate-700 hover:underline font-medium"
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSuratResmi(s.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 inline-flex align-middle"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Download, Printer, Save, Trash2, Check, FileText } from 'lucide-react';
import { KopSuratPreview } from '../components/KopSuratPreview';
import { useSipkjStore } from '../store/useSipkjStore';
import { JenisSuratResmi, SuratResmi } from '../types/sipkj';
import { formatTanggalID, toRomanMonth, todayISO } from '../utils/formatters';
import {
  SuratPernyataanPosyanduData,
  SuratPernyataanSekolahData,
  exportSuratPernyataanPosyanduPDF,
  exportSuratPernyataanSekolahPDF,
  exportSuratResmiPDF,
} from '../utils/pdfGenerator';

const TEMPLATE_ISI: Record<JenisSuratResmi, { perihal: string; isi: string }> = {
  'Surat Undangan': {
    perihal: 'Koordinasi & Silaturahmi',
    isi: 'Dalam rangka memastikan kelancaran pelaksanaan program Makan Bergizi Gratis (MBG) serta koordinasi dan silaturahmi sebelum kegiatan penyaluran berlangsung, maka kami dari SPPG Werasari bermaksud mengundang Bapak/Ibu PIC untuk hadir dalam kegiatan koordinasi yang akan dilaksanakan pada:\nDemikian undangan ini kami sampaikan. Besar harapan kami Bapak/Ibu dapat hadir tepat pada waktunya. Atas perhatian dan kerja samanya kami ucapkan terima kasih.',
  },
  'Surat Tugas': {
    perihal: 'Surat Tugas Pengawasan & Distribusi Pangan Bergizi',
    isi: 'Dengan hormat,\n\nYang bertanda tangan di bawah ini Kepala SPPG menugaskan petugas/relawan yang bersangkutan untuk melaksanakan pendampingan distribusi serta verifikasi jumlah porsi di lokasi sekolah/posyandu tujuan.\n\nDemikian surat tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab.',
  },
  'Surat Pemberitahuan': {
    perihal: 'Pemberitahuan Jadwal Distribusi & Pengambilan Ompreng',
    isi: 'Dengan hormat,\n\nBersama ini kami beritahukan bahwa distribusi makanan bergizi dari SPPG akan dilaksanakan sesuai jadwal rutin harian. Dimohon kepada pihak PIC untuk menyiapkan tempat penerimaan yang higienis serta mengumpulkan kembali wadah ompreng tepat waktu.\n\nAtas perhatian dan kerja samanya kami sampaikan terima kasih.',
  },
  'Berita Acara': {
    perihal: 'Berita Acara Serah Terima & Evaluasi Operasional',
    isi: 'Pada hari ini telah dilaksanakan serah terima serta pemeriksaan kelayakan bahan pangan dan operasional distribusi di lingkungan SPPG.\n\nSeluruh jumlah porsi besar dan porsi kecil telah disesuaikan dengan daftar penerima manfaat yang berlaku. Demikian berita acara ini dibuat untuk dipergunakan sebagaimana mestinya.',
  },
  'Surat Keterangan': {
    perihal: 'Surat Keterangan Penerima Manfaat Program Gizi',
    isi: 'Yang bertanda tangan di bawah ini Kepala SPPG menerangkan bahwa instansi/nama tersebut di atas benar terdaftar sebagai mitra penerima manfaat Program Makan Bergizi Gratis.\n\nDemikian surat keterangan ini dibuat agar dapat dipergunakan sebagaimana mestinya.',
  },
  'Surat Kustom': {
    perihal: 'Koordinasi Operasional SPPG',
    isi: 'Dengan hormat,\n\nTuliskan isi surat resmi di sini...\n\nDemikian disampaikan, atas perhatiannya kami ucapkan terima kasih.',
  },
};

export const PembuatanSuratPage: React.FC = () => {
  const { db, addSuratResmi, deleteSuratResmi } = useSipkjStore();

  const [suratTab, setSuratTab] = useState<'resmi' | 'pernyataan-sekolah' | 'pernyataan-posyandu'>('resmi');

  const buildNomor = (kop: 'profil' | 'werasari' = 'werasari') => {
    const seq = String(db.suratResmi.length + 1).padStart(3, '0');
    const now = todayISO();
    const [y, m] = now.split('-');
    const kode = kop === 'werasari' ? 'SPPG-WRS' : 'SPPG-KJ';
    return `${seq}/${kode}/${toRomanMonth(parseInt(m, 10))}/${y}`;
  };

  // --- Tab 1: Surat Resmi & Undangan PIC ---
  const [kopMode, setKopMode] = useState<'profil' | 'werasari'>('werasari');
  const [jenisSurat, setJenisSurat] = useState<JenisSuratResmi>('Surat Undangan');
  const [nomorSurat, setNomorSurat] = useState<string>(() => buildNomor('werasari'));
  const [tanggal, setTanggal] = useState<string>(todayISO());
  const [sifat, setSifat] = useState<string>('Segera');
  const [lampiran, setLampiran] = useState<string>('-');
  const [perihal, setPerihal] = useState<string>(TEMPLATE_ISI['Surat Undangan'].perihal);
  const [tujuanNama, setTujuanNama] = useState<string>('PIC Sekolah');
  const [tujuanInstansi, setTujuanInstansi] = useState<string>('T e m p a t');
  const [tujuanAlamat, setTujuanAlamat] = useState<string>('');
  const [hariTanggalAcara, setHariTanggalAcara] = useState<string>('Jumat, 13 Maret 2026');
  const [waktuAcara, setWaktuAcara] = useState<string>('13.00 WIB – selesai');
  const [tempatAcara, setTempatAcara] = useState<string>('Gedung SPPG Werasari');
  const [catatanKaki, setCatatanKaki] = useState<string>('*Note : Membawa Stempel Sekolah Masing-masing');
  const [isiSurat, setIsiSurat] = useState<string>(TEMPLATE_ISI['Surat Undangan'].isi);
  const [penandatanganNama, setPenandatanganNama] = useState<string>(db.profil.kepalaSppg);
  const [penandatanganJabatan, setPenandatanganJabatan] = useState<string>('Kepala SPPG');
  const [savedFlag, setSavedFlag] = useState(false);

  // --- Tab 2: Surat Pernyataan Sekolah ---
  const sekolahList = useMemo(() => db.instansi.filter((i) => i.jenis === 'Sekolah'), [db.instansi]);
  const [selectedSekolahId, setSelectedSekolahId] = useState<string>(sekolahList[0]?.id || '');
  const buildSekolahInitial = (instId: string): SuratPernyataanSekolahData => {
    const inst = db.instansi.find((x) => x.id === instId);
    const pic = db.picList.find(
      (p) =>
        (inst && p.instansiId === inst.id) ||
        (inst && p.instansiNama.trim().toLowerCase() === inst.nama.trim().toLowerCase())
    );
    const siswaTotal = inst
      ? (inst.rincian.TK || 0) +
        (inst.rincian.SD_1_3 || 0) +
        (inst.rincian.SD_4_6 || 0) +
        (inst.rincian.MTS_SMP || 0) +
        (inst.rincian.SMA_SMK_MA || 0)
      : 0;
    const halfSiswa = Math.floor(siswaTotal / 2);
    const guruTotal = inst?.rincian.GURU || 0;
    return {
      kopSekolah: inst ? `KOP SURAT ${inst.nama.toUpperCase()}` : 'KOP SURAT SEKOLAH',
      namaKepalaSekolah: pic?.nama || inst?.picNama || '',
      noTelpKepala: pic?.noHp || inst?.picHp || '',
      namaSekolah: inst?.nama || '',
      npsn: inst?.kodeInstansi || '',
      alamatSekolah: inst?.alamat || '',
      pesertaDidikL: halfSiswa,
      pesertaDidikP: siswaTotal - halfSiswa,
      pendidikL: 0,
      pendidikP: guruTotal,
      tendikL: 0,
      tendikP: 0,
      statusKesediaan: 'bersedia',
      sppgTujuan: 'Satuan Pelayanan Pemenuhan Gizi (SPPG) Majalengka, Malausma, Kramat Jaya',
      idSppg: db.profil.idSppg || 'GGT329QB',
      tempatTanggal: `Malausma, ${formatTanggalID(todayISO())}`,
    };
  };
  const [sekolahForm, setSekolahForm] = useState<SuratPernyataanSekolahData>(() =>
    buildSekolahInitial(sekolahList[0]?.id || '')
  );

  // --- Tab 3: Surat Pernyataan Posyandu ---
  const posyanduList = useMemo(() => db.instansi.filter((i) => i.jenis === 'Posyandu'), [db.instansi]);
  const [selectedPosyanduId, setSelectedPosyanduId] = useState<string>(posyanduList[0]?.id || '');
  const buildPosyanduInitial = (instId: string): SuratPernyataanPosyanduData => {
    const inst = db.instansi.find((x) => x.id === instId);
    const pic = db.picList.find(
      (p) =>
        (inst && p.instansiId === inst.id) ||
        (inst && p.instansiNama.trim().toLowerCase() === inst.nama.trim().toLowerCase())
    );
    const balitaTotal = inst?.rincian.BALITA || 0;
    const halfBalita = Math.floor(balitaTotal / 2);
    const busuiTotal = inst?.rincian.BUSUI || 0;
    return {
      namaPosyandu: inst?.nama || 'POSYANDU',
      desa: inst?.wilayah || 'WERASARI',
      kecamatanKabupaten: 'KECAMATAN MALAUSMA KABUPATEN MAJALENGKA JAWA BARAT',
      namaKader: pic?.nama || inst?.picNama || '',
      noTelpKader: pic?.noHp || inst?.picHp || '',
      alamatPosyandu: inst?.alamat || '',
      balitaL: halfBalita,
      balitaP: balitaTotal - halfBalita,
      bumilP: inst?.rincian.BUMIL || 0,
      busuiL: 0,
      busuiP: busuiTotal,
      statusKesediaan: 'bersedia',
      sppgTujuan: 'Satuan Pelayanan Pemenuhan Gizi (SPPG) Majalengka, Malausma, Kramat Jaya',
      tempatTanggal: `Malausma, ${formatTanggalID(todayISO())}`,
    };
  };
  const [posyanduForm, setPosyanduForm] = useState<SuratPernyataanPosyanduData>(() =>
    buildPosyanduInitial(posyanduList[0]?.id || '')
  );

  const handleChangeJenis = (jenis: JenisSuratResmi) => {
    setJenisSurat(jenis);
    setPerihal(TEMPLATE_ISI[jenis].perihal);
    setIsiSurat(TEMPLATE_ISI[jenis].isi);
    if (jenis === 'Surat Undangan') {
      setKopMode('werasari');
      if (!tujuanNama) setTujuanNama('PIC Sekolah');
      if (!tujuanInstansi) setTujuanInstansi('T e m p a t');
    }
  };

  const handleSelectPic = (picId: string) => {
    const pic = db.picList.find((p) => p.id === picId);
    if (pic) {
      setTujuanNama(`${pic.nama} (${pic.jabatan || 'PIC'})`);
      setTujuanInstansi(pic.instansiNama);
      setTujuanAlamat(pic.alamat);
    }
  };

  const currentDraft: SuratResmi = {
    id: 'preview',
    jenisSurat,
    nomorSurat,
    tanggal,
    sifat,
    lampiran,
    perihal,
    tujuanNama,
    tujuanInstansi,
    tujuanAlamat,
    hariTanggalAcara,
    waktuAcara,
    tempatAcara,
    catatanKaki,
    kopMode,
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
      sifat,
      lampiran,
      perihal,
      tujuanNama,
      tujuanInstansi,
      tujuanAlamat,
      hariTanggalAcara,
      waktuAcara,
      tempatAcara,
      catatanKaki,
      kopMode,
      isiSurat,
      penandatanganNama,
      penandatanganJabatan,
    });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2000);
  };

  const handleLoadFromArsip = (s: SuratResmi) => {
    setSuratTab('resmi');
    setJenisSurat(s.jenisSurat);
    setNomorSurat(s.nomorSurat);
    setTanggal(s.tanggal);
    setSifat(s.sifat || 'Segera');
    setLampiran(s.lampiran);
    setPerihal(s.perihal);
    setTujuanNama(s.tujuanNama);
    setTujuanInstansi(s.tujuanInstansi);
    setTujuanAlamat(s.tujuanAlamat);
    setHariTanggalAcara(s.hariTanggalAcara || '');
    setWaktuAcara(s.waktuAcara || '');
    setTempatAcara(s.tempatAcara || '');
    setCatatanKaki(s.catatanKaki || '');
    setKopMode(s.kopMode || 'profil');
    setIsiSurat(s.isiSurat);
    setPenandatanganNama(s.penandatanganNama);
    setPenandatanganJabatan(s.penandatanganJabatan);
  };

  const isUndangan = jenisSurat === 'Surat Undangan';
  const undanganParas = isiSurat.split('\n');
  const undanganIntro = undanganParas[0]?.trim() || '';
  const undanganClosing = undanganParas.slice(1).join('\n').trim();

  const renderWerasariKopHtml = () => (
    <div className="border-b-4 border-double border-slate-900 pb-3 mb-5">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <img
          src={db.profil.logoDataUrl || '/bgn-logo.svg'}
          alt="Logo BGN"
          className="h-12 sm:h-16 w-auto max-w-[70px] sm:max-w-[90px] object-contain shrink-0"
        />
        <div className="flex-1 text-center leading-snug min-w-0">
          <p className="text-[10px] sm:text-[11px] font-medium text-slate-800 uppercase">
            BADAN GIZI NASIONAL
          </p>
          <p className="text-[10px] sm:text-[11px] font-medium text-slate-800 uppercase">
            SATUAN PEMENUHAN PELAYANAN GIZI (SPPG)
          </p>
          <h2 className="font-display text-sm sm:text-base font-extrabold text-slate-950 uppercase tracking-tight">
            SPPG WERASARI
          </h2>
          <p className="text-[10.5px] font-bold text-slate-900 font-tabular">
            ID SPPG : {db.profil.idSppg || 'GGT329QB'}
          </p>
          <p className="text-[10.5px] sm:text-xs font-bold text-slate-900 uppercase">
            {db.profil.namaYayasan || 'YAYASAN DARMA BANDHAWA KULINARI'}
          </p>
          <p className="text-[9.5px] sm:text-[10.5px] text-slate-600 mt-0.5">
            Blok Senin RT. 001 RW. 003 Desa Werasari Kec. Malausma Kab. Majalengka
          </p>
        </div>
        {db.profil.logoKananDataUrl ? (
          <img
            src={db.profil.logoKananDataUrl}
            alt="Logo Yayasan"
            className="h-12 sm:h-16 w-auto max-w-[84px] sm:max-w-[120px] object-contain shrink-0"
          />
        ) : (
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl border border-amber-300 bg-amber-50 flex items-center justify-center shrink-0 text-amber-800 font-display font-bold text-[9px] text-center px-1">
            YAYASAN
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 min-w-0">
      {/* Sub-Tabs Dokumen Surat */}
      <div className="sipkj-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAF1FF] rounded-xl max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => setSuratTab('resmi')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              suratTab === 'resmi'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Surat Resmi & Undangan PIC
          </button>
          <button
            type="button"
            onClick={() => setSuratTab('pernyataan-sekolah')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              suratTab === 'pernyataan-sekolah'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Surat Pernyataan Sekolah
          </button>
          <button
            type="button"
            onClick={() => setSuratTab('pernyataan-posyandu')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              suratTab === 'pernyataan-posyandu'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Surat Pernyataan Posyandu
          </button>
        </div>
      </div>

      {/* =================================================================
          TAB 1: SURAT RESMI & SURAT UNDANGAN PIC
         ================================================================= */}
      {suratTab === 'resmi' && (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Form Editor */}
            <div className="xl:col-span-5 sipkj-card p-4 sm:p-5 space-y-4 no-print min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Penyusun Surat Resmi & Undangan
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setJenisSurat('Surat Undangan');
                    setKopMode('werasari');
                    setNomorSurat('001/SPPG-WRS/III/2026');
                    setSifat('Segera');
                    setLampiran('-');
                    setPerihal(TEMPLATE_ISI['Surat Undangan'].perihal);
                    setTujuanNama('PIC Sekolah');
                    setTujuanInstansi('T e m p a t');
                    setHariTanggalAcara('Jumat, 13 Maret 2026');
                    setWaktuAcara('13.00 WIB – selesai');
                    setTempatAcara('Gedung SPPG Werasari');
                    setCatatanKaki('*Note : Membawa Stempel Sekolah Masing-masing');
                    setIsiSurat(TEMPLATE_ISI['Surat Undangan'].isi);
                  }}
                  className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                >
                  Isi Contoh Undangan PIC
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Surat</label>
                  <select
                    value={jenisSurat}
                    onChange={(e) => handleChangeJenis(e.target.value as JenisSuratResmi)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Surat Undangan">Surat Undangan PIC</option>
                    <option value="Surat Pemberitahuan">Surat Pemberitahuan / Koordinasi</option>
                    <option value="Surat Tugas">Surat Tugas</option>
                    <option value="Berita Acara">Berita Acara</option>
                    <option value="Surat Keterangan">Surat Keterangan</option>
                    <option value="Surat Kustom">Surat Kustom</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Format Kop Surat</label>
                  <select
                    value={kopMode}
                    onChange={(e) => setKopMode(e.target.value as 'profil' | 'werasari')}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="werasari">Kop SPPG WERASARI</option>
                    <option value="profil">Kop Profil ({db.profil.namaInstansi})</option>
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
                {isUndangan && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Sifat</label>
                    <input
                      type="text"
                      value={sifat}
                      onChange={(e) => setSifat(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                )}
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {isUndangan ? 'Hal' : 'Perihal'}
                  </label>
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
                      Kepada (Nama / PIC)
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
                      {isUndangan ? 'di - (Tempat / Instansi)' : 'Instansi Tujuan'}
                    </label>
                    <input
                      type="text"
                      value={tujuanInstansi}
                      onChange={(e) => setTujuanInstansi(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  {!isUndangan && (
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
                  )}
                </div>
              </div>

              {isUndangan && (
                <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Hari / Tanggal Acara
                    </label>
                    <input
                      type="text"
                      value={hariTanggalAcara}
                      onChange={(e) => setHariTanggalAcara(e.target.value)}
                      placeholder="Jumat, 13 Maret 2026"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Waktu Acara</label>
                    <input
                      type="text"
                      value={waktuAcara}
                      onChange={(e) => setWaktuAcara(e.target.value)}
                      placeholder="13.00 WIB – selesai"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Tempat Acara</label>
                    <input
                      type="text"
                      value={tempatAcara}
                      onChange={(e) => setTempatAcara(e.target.value)}
                      placeholder="Gedung SPPG Werasari"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {isUndangan ? 'Isi Undangan (Baris 1: Pembuka, Baris 2+: Penutup)' : 'Isi Surat'}
                </label>
                <textarea
                  rows={6}
                  value={isiSurat}
                  onChange={(e) => setIsiSurat(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg leading-relaxed"
                />
              </div>

              {isUndangan && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Catatan Kaki (*Note)
                  </label>
                  <input
                    type="text"
                    value={catatanKaki}
                    onChange={(e) => setCatatanKaki(e.target.value)}
                    placeholder="*Note : Membawa Stempel Sekolah Masing-masing"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              )}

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
                  {savedFlag ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Save className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  )}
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
            <div className="xl:col-span-7 sipkj-card p-5 sm:p-10 print-only-area min-w-0">
              {kopMode === 'werasari' ? (
                renderWerasariKopHtml()
              ) : (
                <KopSuratPreview profil={db.profil} />
              )}

              {isUndangan ? (
                <div className="text-xs text-slate-900 space-y-4 leading-relaxed">
                  <div className="text-right">
                    {kopMode === 'werasari' ? 'Werasari' : db.profil.kota}, {formatTanggalID(tanggal)}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                    <div className="sm:col-span-7 space-y-1">
                      <div className="flex gap-2">
                        <span className="w-18 text-slate-600 shrink-0">Nomor</span>
                        <span className="font-mono-tabular">: {nomorSurat}</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="w-18 text-slate-600 shrink-0">Sifat</span>
                        <span>: {sifat || 'Segera'}</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="w-18 text-slate-600 shrink-0">Lampiran</span>
                        <span>: {lampiran || '-'}</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="w-18 text-slate-600 shrink-0">Hal</span>
                        <span className="font-bold">: {perihal}</span>
                      </div>
                    </div>
                    <div className="sm:col-span-5">
                      <div>Kepada</div>
                      <div className="font-bold">{tujuanNama || 'PIC Sekolah'}</div>
                      <div>di -</div>
                      <div className="pl-4">{tujuanInstansi || 'T e m p a t'}</div>
                    </div>
                  </div>

                  <div className="pt-2 space-y-3 sm:pl-4">
                    <p className="font-bold italic">Assalamu&apos;alaikum Wr. Wb.</p>
                    {undanganIntro && <p className="text-[13px]">{undanganIntro}</p>}

                    <div className="pl-2 sm:pl-6 space-y-1 text-[13px]">
                      {hariTanggalAcara && (
                        <div className="flex gap-2">
                          <span className="w-28 shrink-0">Hari/Tanggal</span>
                          <span>: {hariTanggalAcara}</span>
                        </div>
                      )}
                      {waktuAcara && (
                        <div className="flex gap-2">
                          <span className="w-28 shrink-0">Waktu</span>
                          <span>: {waktuAcara}</span>
                        </div>
                      )}
                      {tempatAcara && (
                        <div className="flex gap-2">
                          <span className="w-28 shrink-0">Tempat</span>
                          <span>: {tempatAcara}</span>
                        </div>
                      )}
                    </div>

                    {undanganClosing && (
                      <p className="text-[13px] whitespace-pre-line">{undanganClosing}</p>
                    )}
                    <p className="font-bold italic">Wassalamu&apos;alaikum Wr. Wb.</p>
                  </div>

                  <div className="pt-6 flex justify-end">
                    <div className="w-60 text-left">
                      <div>An. {kopMode === 'werasari' ? 'SPPG Werasari' : db.profil.namaInstansi}</div>
                      <div className="h-14" />
                      <div className="font-bold underline underline-offset-4">{penandatanganNama}</div>
                      <div>{penandatanganJabatan || 'Kepala SPPG'}</div>
                    </div>
                  </div>

                  {catatanKaki && (
                    <div className="pt-4 font-bold italic text-[11px]">{catatanKaki}</div>
                  )}
                </div>
              ) : (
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
                      {kopMode === 'werasari' ? 'Werasari' : db.profil.kota}, {formatTanggalID(tanggal)}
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
              )}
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
        </>
      )}

      {/* =================================================================
          TAB 2: SURAT PERNYATAAN SEKOLAH
         ================================================================= */}
      {suratTab === 'pernyataan-sekolah' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-5 sipkj-card p-4 sm:p-5 space-y-4 no-print min-w-0">
            <h2 className="font-display text-base font-bold text-slate-900">
              Surat Pernyataan Sekolah (DAPODIK)
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pilih Sekolah (Auto-isi Data Sekolah & PIC)
              </label>
              <select
                value={selectedSekolahId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedSekolahId(id);
                  setSekolahForm(buildSekolahInitial(id));
                }}
                className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl bg-white"
              >
                <option value="">-- Pilih Sekolah --</option>
                {sekolahList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Judul Kop Surat Sekolah
                </label>
                <input
                  type="text"
                  value={sekolahForm.kopSekolah}
                  onChange={(e) => setSekolahForm({ ...sekolahForm, kopSekolah: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Lengkap Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={sekolahForm.namaKepalaSekolah}
                  onChange={(e) =>
                    setSekolahForm({ ...sekolahForm, namaKepalaSekolah: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No. Telepon Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={sekolahForm.noTelpKepala}
                  onChange={(e) => setSekolahForm({ ...sekolahForm, noTelpKepala: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Sekolah</label>
                <input
                  type="text"
                  value={sekolahForm.namaSekolah}
                  onChange={(e) => setSekolahForm({ ...sekolahForm, namaSekolah: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">NPSN</label>
                <input
                  type="text"
                  value={sekolahForm.npsn}
                  onChange={(e) => setSekolahForm({ ...sekolahForm, npsn: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Sekolah</label>
                <input
                  type="text"
                  value={sekolahForm.alamatSekolah}
                  onChange={(e) => setSekolahForm({ ...sekolahForm, alamatSekolah: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-blue-100 bg-[#F8FAFF] p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-[#0F296B]">Rincian Laki-laki & Perempuan (DAPODIK)</div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">Peserta Didik (L)</label>
                  <input
                    type="number"
                    min={0}
                    value={sekolahForm.pesertaDidikL}
                    onChange={(e) =>
                      setSekolahForm({ ...sekolahForm, pesertaDidikL: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-1.5 border border-blue-100 rounded-lg bg-white font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">Peserta Didik (P)</label>
                  <input
                    type="number"
                    min={0}
                    value={sekolahForm.pesertaDidikP}
                    onChange={(e) =>
                      setSekolahForm({ ...sekolahForm, pesertaDidikP: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-1.5 border border-blue-100 rounded-lg bg-white font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">Tenaga Pendidik (L)</label>
                  <input
                    type="number"
                    min={0}
                    value={sekolahForm.pendidikL}
                    onChange={(e) =>
                      setSekolahForm({ ...sekolahForm, pendidikL: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-1.5 border border-blue-100 rounded-lg bg-white font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">Tenaga Pendidik (P)</label>
                  <input
                    type="number"
                    min={0}
                    value={sekolahForm.pendidikP}
                    onChange={(e) =>
                      setSekolahForm({ ...sekolahForm, pendidikP: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-1.5 border border-blue-100 rounded-lg bg-white font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">Tenaga Kependidikan (L)</label>
                  <input
                    type="number"
                    min={0}
                    value={sekolahForm.tendikL}
                    onChange={(e) =>
                      setSekolahForm({ ...sekolahForm, tendikL: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-1.5 border border-blue-100 rounded-lg bg-white font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">Tenaga Kependidikan (P)</label>
                  <input
                    type="number"
                    min={0}
                    value={sekolahForm.tendikP}
                    onChange={(e) =>
                      setSekolahForm({ ...sekolahForm, tendikP: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-1.5 border border-blue-100 rounded-lg bg-white font-tabular"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Pernyataan Kesediaan</label>
                <div className="flex flex-wrap gap-3 text-xs">
                  {(['bersedia', 'tidak bersedia'] as const).map((opt) => (
                    <label key={opt} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={sekolahForm.statusKesediaan === opt}
                        onChange={() => setSekolahForm({ ...sekolahForm, statusKesediaan: opt })}
                        className="accent-[#1D4ED8]"
                      />
                      <span className="capitalize font-medium">{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">SPPG Penyalur</label>
                <input
                  type="text"
                  value={sekolahForm.sppgTujuan}
                  onChange={(e) => setSekolahForm({ ...sekolahForm, sppgTujuan: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">No. ID SPPG</label>
                <input
                  type="text"
                  value={sekolahForm.idSppg}
                  onChange={(e) => setSekolahForm({ ...sekolahForm, idSppg: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tempat & Tanggal</label>
                <input
                  type="text"
                  value={sekolahForm.tempatTanggal}
                  onChange={(e) => setSekolahForm({ ...sekolahForm, tempatTanggal: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => exportSuratPernyataanSekolahPDF(db.profil, sekolahForm)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Unduh PDF Surat Pernyataan Sekolah</span>
              </button>
            </div>
          </div>

          {/* Preview Pernyataan Sekolah */}
          <div className="xl:col-span-7 sipkj-card p-6 sm:p-10 text-xs text-slate-900 space-y-4 leading-relaxed min-w-0">
            <div className="text-center font-bold italic text-sm uppercase">
              {sekolahForm.kopSekolah || 'KOP SURAT SEKOLAH'}
            </div>
            <div className="text-center font-bold text-sm underline underline-offset-4">
              SURAT PERNYATAAN
            </div>
            <div>Yang bertanda tangan dibawah ini:</div>
            <div className="space-y-1.5">
              {[
                ['Nama lengkap Kepala Sekolah', sekolahForm.namaKepalaSekolah],
                ['No. Telepon Kepala Sekolah', sekolahForm.noTelpKepala],
                ['Nama Sekolah', sekolahForm.namaSekolah],
                ['Nomor Pokok Sekolah Nasional', sekolahForm.npsn],
                ['Alamat Sekolah', sekolahForm.alamatSekolah],
              ].map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <span className="w-44 sm:w-52 shrink-0">{k}</span>
                  <span>: {v || '-'}</span>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-900 text-xs">
                <thead>
                  <tr>
                    <th className="border border-slate-900 py-1.5 px-2 text-center">No</th>
                    <th className="border border-slate-900 py-1.5 px-2 text-left">Keterangan</th>
                    <th className="border border-slate-900 py-1.5 px-2 text-center">Laki-laki</th>
                    <th className="border border-slate-900 py-1.5 px-2 text-center">Perempuan</th>
                    <th className="border border-slate-900 py-1.5 px-2 text-center">Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-900 py-1.5 px-2 text-center">1</td>
                    <td className="border border-slate-900 py-1.5 px-2">Peserta Didik</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular">{sekolahForm.pesertaDidikL}</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular">{sekolahForm.pesertaDidikP}</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular font-bold">
                      {sekolahForm.pesertaDidikL + sekolahForm.pesertaDidikP}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 py-1.5 px-2 text-center">2</td>
                    <td className="border border-slate-900 py-1.5 px-2">Tenaga Pendidik</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular">{sekolahForm.pendidikL}</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular">{sekolahForm.pendidikP}</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular font-bold">
                      {sekolahForm.pendidikL + sekolahForm.pendidikP}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 py-1.5 px-2 text-center">3</td>
                    <td className="border border-slate-900 py-1.5 px-2">Tenaga Kependidikan</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular">{sekolahForm.tendikL}</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular">{sekolahForm.tendikP}</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular font-bold">
                      {sekolahForm.tendikL + sekolahForm.tendikP}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="space-y-2.5 text-justify">
              <p className="indent-8">
                Dengan ini menyatakan bahwa (<strong>{sekolahForm.statusKesediaan}</strong>) menerima MBG yang disalurkan oleh {sekolahForm.sppgTujuan} dengan No. Id. {sekolahForm.idSppg}.
              </p>
              <p className="indent-8">
                Seluruh data dan informasi yang disampaikan adalah benar dan lengkap sesuai dengan Data Pokok Pendidikan (DAPODIK) serta dapat dipertanggung jawabkan apabila di kemudian hari terbukti data yang disampaikan tidak benar, maka kami bersedia menerima sanksi administratif sesuai ketentuan peraturan perundangan-undangan yang berlaku.
              </p>
              <p className="indent-8">
                Demikian Surat Pernyataan ini dibuat dengan sebenar-benarnya untuk dipergunakan sebagaimana mestinya.
              </p>
            </div>

            <div className="pt-6 flex justify-end">
              <div className="w-60 text-left">
                <div>{sekolahForm.tempatTanggal}</div>
                <div>Yang menyatakan</div>
                <div className="h-14" />
                <div className="font-bold">Kepala Sekolah</div>
                {sekolahForm.namaKepalaSekolah && <div>({sekolahForm.namaKepalaSekolah})</div>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          TAB 3: SURAT PERNYATAAN POSYANDU
         ================================================================= */}
      {suratTab === 'pernyataan-posyandu' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-5 sipkj-card p-4 sm:p-5 space-y-4 no-print min-w-0">
            <h2 className="font-display text-base font-bold text-slate-900">
              Surat Pernyataan Posyandu
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pilih Posyandu (Auto-isi Data Kader & Sasaran)
              </label>
              <select
                value={selectedPosyanduId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedPosyanduId(id);
                  setPosyanduForm(buildPosyanduInitial(id));
                }}
                className="w-full px-3 py-2 text-xs border border-blue-100 rounded-xl bg-white"
              >
                <option value="">-- Pilih Posyandu --</option>
                {posyanduList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama} ({p.wilayah || '-'})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Posyandu</label>
                <input
                  type="text"
                  value={posyanduForm.namaPosyandu}
                  onChange={(e) =>
                    setPosyanduForm({ ...posyanduForm, namaPosyandu: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Desa</label>
                <input
                  type="text"
                  value={posyanduForm.desa}
                  onChange={(e) => setPosyanduForm({ ...posyanduForm, desa: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kecamatan / Kabupaten / Provinsi
                </label>
                <input
                  type="text"
                  value={posyanduForm.kecamatanKabupaten}
                  onChange={(e) =>
                    setPosyanduForm({ ...posyanduForm, kecamatanKabupaten: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Lengkap PIC Kader
                </label>
                <input
                  type="text"
                  value={posyanduForm.namaKader}
                  onChange={(e) => setPosyanduForm({ ...posyanduForm, namaKader: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No. Telepon PIC Kader
                </label>
                <input
                  type="text"
                  value={posyanduForm.noTelpKader}
                  onChange={(e) =>
                    setPosyanduForm({ ...posyanduForm, noTelpKader: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Alamat Posyandu
                </label>
                <input
                  type="text"
                  value={posyanduForm.alamatPosyandu}
                  onChange={(e) =>
                    setPosyanduForm({ ...posyanduForm, alamatPosyandu: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-blue-100 bg-[#F8FAFF] p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-[#0F296B]">Rincian Sasaran 3B Posyandu</div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">Balita (Laki-laki)</label>
                  <input
                    type="number"
                    min={0}
                    value={posyanduForm.balitaL}
                    onChange={(e) =>
                      setPosyanduForm({ ...posyanduForm, balitaL: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-1.5 border border-blue-100 rounded-lg bg-white font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">Balita (Perempuan)</label>
                  <input
                    type="number"
                    min={0}
                    value={posyanduForm.balitaP}
                    onChange={(e) =>
                      setPosyanduForm({ ...posyanduForm, balitaP: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-1.5 border border-blue-100 rounded-lg bg-white font-tabular"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] text-slate-600 mb-0.5">Bumil (Perempuan)</label>
                  <input
                    type="number"
                    min={0}
                    value={posyanduForm.bumilP}
                    onChange={(e) =>
                      setPosyanduForm({ ...posyanduForm, bumilP: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-1.5 border border-blue-100 rounded-lg bg-white font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">Busui (Laki-laki / Bayi)</label>
                  <input
                    type="number"
                    min={0}
                    value={posyanduForm.busuiL}
                    onChange={(e) =>
                      setPosyanduForm({ ...posyanduForm, busuiL: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-1.5 border border-blue-100 rounded-lg bg-white font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">Busui (Perempuan)</label>
                  <input
                    type="number"
                    min={0}
                    value={posyanduForm.busuiP}
                    onChange={(e) =>
                      setPosyanduForm({ ...posyanduForm, busuiP: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-2.5 py-1.5 border border-blue-100 rounded-lg bg-white font-tabular"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Pernyataan Kesediaan</label>
                <div className="flex flex-wrap gap-3 text-xs">
                  {(['bersedia', 'tidak bersedia'] as const).map((opt) => (
                    <label key={opt} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={posyanduForm.statusKesediaan === opt}
                        onChange={() => setPosyanduForm({ ...posyanduForm, statusKesediaan: opt })}
                        className="accent-[#1D4ED8]"
                      />
                      <span className="capitalize font-medium">{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">SPPG Penyalur</label>
                <input
                  type="text"
                  value={posyanduForm.sppgTujuan}
                  onChange={(e) => setPosyanduForm({ ...posyanduForm, sppgTujuan: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Tempat & Tanggal</label>
                <input
                  type="text"
                  value={posyanduForm.tempatTanggal}
                  onChange={(e) =>
                    setPosyanduForm({ ...posyanduForm, tempatTanggal: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => exportSuratPernyataanPosyanduPDF(db.profil, posyanduForm)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Unduh PDF Surat Pernyataan Posyandu</span>
              </button>
            </div>
          </div>

          {/* Preview Pernyataan Posyandu */}
          <div className="xl:col-span-7 sipkj-card p-6 sm:p-10 text-xs text-slate-900 space-y-4 leading-relaxed min-w-0">
            <div className="border-b-4 border-double border-slate-900 pb-2 text-center uppercase">
              <div className="font-bold text-sm">
                {posyanduForm.namaPosyandu.toUpperCase().startsWith('POSYANDU')
                  ? posyanduForm.namaPosyandu.toUpperCase()
                  : `POSYANDU ${posyanduForm.namaPosyandu.toUpperCase()}`}
              </div>
              <div className="font-bold text-xs">DESA {(posyanduForm.desa || 'WERASARI').toUpperCase()}</div>
              <div className="text-[11px]">{posyanduForm.kecamatanKabupaten.toUpperCase()}</div>
            </div>

            <div className="text-center font-bold text-sm underline underline-offset-4">
              SURAT PERNYATAAN
            </div>
            <div>Yang bertanda tangan dibawah ini:</div>
            <div className="space-y-1.5">
              {[
                ['Nama lengkap PIC Kader', posyanduForm.namaKader],
                ['No. Telepon PIC Kader', posyanduForm.noTelpKader],
                ['Nama Posyandu', posyanduForm.namaPosyandu],
                ['Alamat Posyandu', posyanduForm.alamatPosyandu],
              ].map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <span className="w-40 sm:w-44 shrink-0">{k}</span>
                  <span>: {v || '-'}</span>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-900 text-xs">
                <thead>
                  <tr>
                    <th className="border border-slate-900 py-1.5 px-2 text-left">Keterangan</th>
                    <th className="border border-slate-900 py-1.5 px-2 text-center">Laki-laki</th>
                    <th className="border border-slate-900 py-1.5 px-2 text-center">Perempuan</th>
                    <th className="border border-slate-900 py-1.5 px-2 text-center">Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-900 py-1.5 px-2">Balita</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular">{posyanduForm.balitaL}</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular">{posyanduForm.balitaP}</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular font-bold">
                      {posyanduForm.balitaL + posyanduForm.balitaP}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 py-1.5 px-2">Bumil</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular">-</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular">{posyanduForm.bumilP}</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular font-bold">
                      {posyanduForm.bumilP}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 py-1.5 px-2">Busui</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular">{posyanduForm.busuiL}</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular">{posyanduForm.busuiP}</td>
                    <td className="border border-slate-900 py-1.5 px-2 text-center font-tabular font-bold">
                      {posyanduForm.busuiL + posyanduForm.busuiP}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="space-y-2.5 text-justify">
              <p className="indent-8">
                Dengan ini menyatakan bahwa (<strong>{posyanduForm.statusKesediaan}</strong>) menerima MBG yang disalurkan oleh {posyanduForm.sppgTujuan}.
              </p>
              <p className="indent-8">
                Seluruh data dan informasi yang disampaikan adalah benar lengkap dan dapat dipertanggung jawabkan apabila di kemudian hari terbukti data yang disampaikan tidak benar, maka kami bersedia menerima sanksi administratif sesuai ketentuan peraturan perundangan-undangan yang berlaku.
              </p>
              <p className="indent-8">
                Demikian Surat Pernyataan ini dibuat dengan sebenar-benarnya untuk dipergunakan sebagaimana mestinya.
              </p>
            </div>

            <div className="pt-6 flex justify-end">
              <div className="w-60 text-left">
                <div>{posyanduForm.tempatTanggal}</div>
                <div>Yang menyatakan</div>
                <div className="h-14" />
                <div className="font-bold uppercase">
                  {posyanduForm.namaKader || 'KADER POSYANDU'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

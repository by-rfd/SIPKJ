export type JenisInstansi = 'Sekolah' | 'Posyandu';

export type JenisPorsi = 'Besar' | 'Kecil';

export type KategoriSasaran =
  | 'TK'
  | 'SD_1_3'
  | 'SD_4_6'
  | 'MTS_SMP'
  | 'SMA_SMK_MA'
  | 'GURU'
  | 'BALITA'
  | 'BUMIL'
  | 'BUSUI';

export interface KategoriMeta {
  kode: KategoriSasaran;
  label: string;
  jenisInstansi: JenisInstansi;
  porsi: JenisPorsi;
}

export const KATEGORI_SASARAN_LIST: KategoriMeta[] = [
  { kode: 'TK', label: 'TK', jenisInstansi: 'Sekolah', porsi: 'Kecil' },
  { kode: 'SD_1_3', label: 'SD Kelas 1–3', jenisInstansi: 'Sekolah', porsi: 'Kecil' },
  { kode: 'SD_4_6', label: 'SD Kelas 4–6', jenisInstansi: 'Sekolah', porsi: 'Besar' },
  { kode: 'MTS_SMP', label: 'MTs / SMP', jenisInstansi: 'Sekolah', porsi: 'Besar' },
  { kode: 'SMA_SMK_MA', label: 'SMA / SMK / MA', jenisInstansi: 'Sekolah', porsi: 'Besar' },
  { kode: 'GURU', label: 'Guru', jenisInstansi: 'Sekolah', porsi: 'Besar' },
  { kode: 'BALITA', label: 'Balita', jenisInstansi: 'Posyandu', porsi: 'Kecil' },
  { kode: 'BUMIL', label: 'Bumil (Ibu Hamil)', jenisInstansi: 'Posyandu', porsi: 'Besar' },
  { kode: 'BUSUI', label: 'Busui (Ibu Menyusui)', jenisInstansi: 'Posyandu', porsi: 'Besar' },
];

export function getKategoriMeta(kode: KategoriSasaran): KategoriMeta {
  return KATEGORI_SASARAN_LIST.find((k) => k.kode === kode) ?? KATEGORI_SASARAN_LIST[0];
}

export function getPorsiByKategori(kode: KategoriSasaran): JenisPorsi {
  return getKategoriMeta(kode).porsi;
}

export function getJenisInstansiByKategori(kode: KategoriSasaran): JenisInstansi {
  return getKategoriMeta(kode).jenisInstansi;
}

export function parseKategoriFromText(raw: string): KategoriSasaran {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, ' ').trim();
  if (s.includes('TK') || s.includes('PAUD') || s.includes('RA')) return 'TK';
  if (
    s.includes('SD 1 3') ||
    s.includes('SD1 3') ||
    s.includes('SD KELAS 1') ||
    s.includes('SD KELAS 2') ||
    s.includes('SD KELAS 3') ||
    s.includes('KELAS 1') ||
    s.includes('KELAS 2') ||
    s.includes('KELAS 3') ||
    s.includes('MI 1 3')
  ) {
    return 'SD_1_3';
  }
  if (
    s.includes('SD 4 6') ||
    s.includes('SD4 6') ||
    s.includes('SD KELAS 4') ||
    s.includes('SD KELAS 5') ||
    s.includes('SD KELAS 6') ||
    s.includes('KELAS 4') ||
    s.includes('KELAS 5') ||
    s.includes('KELAS 6') ||
    s.includes('MI 4 6')
  ) {
    return 'SD_4_6';
  }
  if (s.includes('MTS') || s.includes('SMP')) return 'MTS_SMP';
  if (s.includes('SMA') || s.includes('SMK') || s.includes('MA') || s.includes('ALIYAH')) return 'SMA_SMK_MA';
  if (s.includes('GURU') || s.includes('PENDIDIK') || s.includes('TENDIK')) return 'GURU';
  if (s.includes('BALITA') || s.includes('BADUTA') || s.includes('BATITA')) return 'BALITA';
  if (s.includes('BUMIL') || s.includes('HAMIL')) return 'BUMIL';
  if (s.includes('BUSUI') || s.includes('MENYUSUI')) return 'BUSUI';
  if (s.includes('SD')) return 'SD_4_6';
  return 'SD_4_6';
}

export type RincianJenjang = Record<KategoriSasaran, number>;

export function emptyRincianJenjang(): RincianJenjang {
  return {
    TK: 0,
    SD_1_3: 0,
    SD_4_6: 0,
    MTS_SMP: 0,
    SMA_SMK_MA: 0,
    GURU: 0,
    BALITA: 0,
    BUMIL: 0,
    BUSUI: 0,
  };
}

export function hitungPorsiDariRincian(rincian: Partial<RincianJenjang>): {
  porsiKecil: number;
  porsiBesar: number;
  totalPenerima: number;
} {
  let porsiKecil = 0;
  let porsiBesar = 0;
  for (const meta of KATEGORI_SASARAN_LIST) {
    const qty = Number(rincian[meta.kode] || 0);
    if (meta.porsi === 'Kecil') porsiKecil += qty;
    else porsiBesar += qty;
  }
  return {
    porsiKecil,
    porsiBesar,
    totalPenerima: porsiKecil + porsiBesar,
  };
}

export interface InstansiPenerima {
  id: string;
  nama: string;
  jenis: JenisInstansi;
  wilayah?: string;
  kodeInstansi?: string;
  alamat: string;
  picNama: string;
  picHp: string;
  tanggalMulaiMbg?: string;
  titikLokasi?: string;
  jadwalPenerimaan?: string;
  rincian: RincianJenjang;
}

export interface PenerimaIndividu {
  id: string;
  nama: string;
  nikNisn: string;
  alamat: string;
  instansiId: string;
  namaInstansi: string;
  kategori: KategoriSasaran;
  jenisPorsi: JenisPorsi;
  tanggalLahir?: string;
  usia?: string;
  hpht?: string;
  namaWali?: string;
  createdAt: string;
}

export interface PopRecord {
  id: string;
  tanggal?: string; // Opsional untuk kompatibilitas data lama
  instansiId: string;
  namaInstansi: string;
  jenis: JenisInstansi;
  porsiBesar: number;
  porsiKecil: number;
  catatan?: string;
}

export interface Driver {
  id: string;
  nama: string;
  noHp: string;
  noPolisi: string;
  rute: string;
  instansiIds: string[];
  aktif: boolean;
}

export interface TujuanSuratJalan {
  instansiId: string;
  namaInstansi: string;
  jenis: JenisInstansi;
  porsiBesar: number;
  porsiKecil: number;
}

export type StatusSuratJalan = 'Draft' | 'Dikirim' | 'Selesai';

export interface SuratJalan {
  id: string;
  nomorSurat: string;
  tanggal: string; // YYYY-MM-DD
  driverId: string;
  driverNama: string;
  noPolisi: string;
  jamBerangkat: string;
  waktuBatasMakan?: string;
  waktuBatasMakanSekolah?: string;
  waktuBatasMakanPosyandu?: string;
  tujuanList: TujuanSuratJalan[];
  totalPorsiBesar: number;
  totalPorsiKecil: number;
  catatan: string;
  status: StatusSuratJalan;
  createdAt: string;
}

export interface PenerimaanBarang {
  id: string;
  tanggal: string; // YYYY-MM-DD
  deskripsi: string;
  jumlah: string;
  satuan: string;
  kondisi: 'Baik' | 'Cukup' | 'Kurang Baik';
  keterangan: string;
  fotoDataUrl: string;
  petugas: string;
  sumber: 'Admin' | 'Relawan';
  createdAt: string;
}

export type KategoriLimbahKey =
  | 'karbohidrat'
  | 'proteinHewani'
  | 'proteinNabati'
  | 'sayuran'
  | 'buahBuahan';

export const KATEGORI_LIMBAH_LIST: { key: KategoriLimbahKey; label: string; color: string }[] = [
  { key: 'karbohidrat', label: 'Karbohidrat', color: '#D97706' },
  { key: 'proteinHewani', label: 'Protein Hewani', color: '#DC2626' },
  { key: 'proteinNabati', label: 'Protein Nabati', color: '#2563EB' },
  { key: 'sayuran', label: 'Sayuran', color: '#0D7A5F' },
  { key: 'buahBuahan', label: 'Buah-buahan', color: '#7C3AED' },
];

export interface LimbahKategoriEntry {
  beratKg: number;
  keterangan: string;
  fotoDataUrl: string;
}

export interface DataLimbah {
  id: string;
  tanggal: string; // YYYY-MM-DD
  petugas: string;
  kategori: Record<KategoriLimbahKey, LimbahKategoriEntry>;
  totalBeratKg: number;
  sumber: 'Admin' | 'Relawan';
  createdAt: string;
}

export interface PicKontak {
  id: string;
  nama: string;
  instansiId?: string;
  instansiNama: string;
  jenis: JenisInstansi;
  jabatan: string;
  noHp: string;
  alamat: string;
  catatan: string;
}

export type JenisSuratResmi =
  | 'Surat Undangan'
  | 'Surat Tugas'
  | 'Surat Pemberitahuan'
  | 'Berita Acara'
  | 'Surat Keterangan'
  | 'Surat Kustom';

export interface SuratResmi {
  id: string;
  jenisSurat: JenisSuratResmi;
  nomorSurat: string;
  tanggal: string;
  sifat?: string;
  lampiran: string;
  perihal: string;
  tujuanNama: string;
  tujuanInstansi: string;
  tujuanAlamat: string;
  hariTanggalAcara?: string;
  waktuAcara?: string;
  tempatAcara?: string;
  catatanKaki?: string;
  kopMode?: 'profil' | 'werasari';
  isiSurat: string;
  penandatanganNama: string;
  penandatanganJabatan: string;
  createdAt: string;
}

export interface KandunganGizi {
  energiKkal: number;
  karbohidratGram: number;
  proteinGram: number;
  lemakGram: number;
  seratGram: number;
}

export function emptyKandunganGizi(): KandunganGizi {
  return {
    energiKkal: 0,
    karbohidratGram: 0,
    proteinGram: 0,
    lemakGram: 0,
    seratGram: 0,
  };
}

export interface JadwalMenuHarian {
  id: string;
  tanggal: string;
  siklusHari: string;
  karbohidrat: string;
  proteinHewani: string;
  proteinNabati: string;
  sayur: string;
  buah: string;
  giziKecil?: KandunganGizi;
  giziBesar?: KandunganGizi;
  bahanBahan?: string;
  catatan: string;
}

export interface ProfilSppg {
  namaInstansi: string;
  subJudulKop: string;
  idSppg: string;
  namaYayasan: string;
  alamat: string;
  telepon: string;
  email: string;
  kota: string;
  kepalaSppg: string;
  nipKepala: string;
  pengawasKeuangan: string;
  waktuBatasMakan?: string;
  waktuBatasMakanSekolah?: string;
  waktuBatasMakanPosyandu?: string;
  logoDataUrl: string;
  logoKananDataUrl: string;
  pinRelawanEnabled: boolean;
  pinRelawan: string;
}

export interface SipkjDatabase {
  profil: ProfilSppg;
  instansi: InstansiPenerima[];
  individu: PenerimaIndividu[];
  popRecords: PopRecord[];
  drivers: Driver[];
  suratJalan: SuratJalan[];
  penerimaanBarang: PenerimaanBarang[];
  dataLimbah: DataLimbah[];
  picList: PicKontak[];
  suratResmi: SuratResmi[];
  jadwalMenu: JadwalMenuHarian[];
}

export type AdminMenuKey =
  | 'dashboard'
  | 'penerima'
  | 'pop'
  | 'driver'
  | 'penerimaan-barang'
  | 'limbah'
  | 'pic'
  | 'surat'
  | 'bnba'
  | 'menu-harian'
  | 'pusat-laporan'
  | 'pengaturan';

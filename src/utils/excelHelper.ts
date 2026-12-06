import * as XLSX from 'xlsx';
import {
  Driver,
  InstansiPenerima,
  JadwalMenuHarian,
  JenisInstansi,
  KATEGORI_SASARAN_LIST,
  KandunganGizi,
  KategoriSasaran,
  PenerimaIndividu,
  PicKontak,
  PopRecord,
  ProfilSppg,
  emptyKandunganGizi,
  emptyRincianJenjang,
  getPorsiByKategori,
  hitungPorsiDariRincian,
  parseKategoriFromText,
} from '../types/sipkj';
import { formatTanggalID, todayISO } from './formatters';

export interface ParsedBnbaRow {
  rowIndex: number;
  nama: string;
  nikNisn: string;
  alamat: string;
  namaInstansi: string;
  kategori: KategoriSasaran;
  jenisPorsi: 'Besar' | 'Kecil';
  rawKategori: string;
  tanggalLahir?: string;
  usia?: string;
  hpht?: string;
  namaWali?: string;
  valid: boolean;
  alasanInvalid?: string;
}

export interface ParsedInstansiRow {
  rowIndex: number;
  item: Omit<InstansiPenerima, 'id'>;
  isUpdate: boolean;
  valid: boolean;
  alasanInvalid?: string;
}

export interface ParsedPicRow {
  rowIndex: number;
  item: Omit<PicKontak, 'id'>;
  isUpdate: boolean;
  valid: boolean;
  alasanInvalid?: string;
}

export function exportPenerimaManfaatExcel(
  instansiList: InstansiPenerima[],
  individuList: PenerimaIndividu[]
) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Data Sekolah (PK, PB, GURU, TOTAL)
  const sekolahList = instansiList.filter((i) => i.jenis === 'Sekolah');
  const sekolahAoA: (string | number)[][] = [
    ['DATA SEKOLAH — SPPG KRAMATJAYA', '', '', '', '', '', ''],
    ['NO', 'WILAYAH', 'NAMA SEKOLAH', 'PK', 'PB', 'GURU', 'TOTAL'],
  ];
  let secTk = 0;
  let secSd13 = 0;
  let secBesar = 0;
  let secGuru = 0;
  sekolahList.forEach((inst, idx) => {
    const tk = inst.rincian.TK || 0;
    const sd13 = inst.rincian.SD_1_3 || 0;
    const pk = tk + sd13;
    const pb =
      (inst.rincian.SD_4_6 || 0) + (inst.rincian.MTS_SMP || 0) + (inst.rincian.SMA_SMK_MA || 0);
    const guru = inst.rincian.GURU || 0;
    secTk += tk;
    secSd13 += sd13;
    secBesar += pb;
    secGuru += guru;
    sekolahAoA.push([
      idx + 1,
      inst.wilayah || '-',
      inst.nama,
      pk,
      pb,
      guru,
      pk + pb + guru,
    ]);
  });
  const secKecil = secTk + secSd13;
  sekolahAoA.push(['', '', 'TOTAL DATA SEKOLAH', secKecil, secBesar, secGuru, secKecil + secBesar + secGuru]);
  const wsSekolah = XLSX.utils.aoa_to_sheet(sekolahAoA);
  wsSekolah['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 34 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSekolah, 'Data Sekolah');

  // Sheet 2: Data Posyandu (matching DATA_PM_contoh layout)
  const posList = instansiList.filter((i) => i.jenis === 'Posyandu');
  const posAoA: (string | number)[][] = [
    ['DATA POSYANDU — SPPG KRAMATJAYA', '', '', '', '', ''],
    ['NO', 'WILAYAH', 'NAMA POSYANDU', 'BALITA', 'BUMIL', 'BUSUI', 'JUMLAH'],
  ];
  let posBalita = 0;
  let posBumil = 0;
  let posBusui = 0;
  posList.forEach((inst, idx) => {
    const balita = inst.rincian.BALITA || 0;
    const bumil = inst.rincian.BUMIL || 0;
    const busui = inst.rincian.BUSUI || 0;
    posBalita += balita;
    posBumil += bumil;
    posBusui += busui;
    posAoA.push([idx + 1, inst.wilayah || '-', inst.nama, balita, bumil, busui, balita + bumil + busui]);
  });
  posAoA.push(['', '', 'TOTAL DATA POSYANDU', posBalita, posBumil, posBusui, posBalita + posBumil + posBusui]);
  const wsPos = XLSX.utils.aoa_to_sheet(posAoA);
  wsPos['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 28 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPos, 'Data Posyandu');

  // Sheet 3: Rekapitulasi Total
  const porsiBesarSekolah = secBesar + secGuru;
  const totalKecil = secKecil + posBalita;
  const totalBesar = porsiBesarSekolah + posBumil + posBusui;
  const rekapRows = [
    { Kategori: 'Balita (Posyandu - Porsi Kecil)', Jumlah: posBalita },
    { Kategori: 'Bumil (Posyandu - Porsi Besar)', Jumlah: posBumil },
    { Kategori: 'Busui (Posyandu - Porsi Besar)', Jumlah: posBusui },
    { Kategori: 'Total 3B (Posyandu)', Jumlah: posBalita + posBumil + posBusui },
    { Kategori: 'Siswa TK (Sekolah - Porsi Kecil)', Jumlah: secTk },
    { Kategori: 'Siswa SD 1-3 (Sekolah - Porsi Kecil)', Jumlah: secSd13 },
    { Kategori: 'Porsi Kecil Sekolah (TK + SD 1-3)', Jumlah: secKecil },
    { Kategori: 'Porsi Besar Sekolah (SD 4-6, SMP, SMA, Guru)', Jumlah: porsiBesarSekolah },
    { Kategori: 'Total Siswa', Jumlah: secKecil + secBesar },
    { Kategori: 'Tendik / Guru', Jumlah: secGuru },
    { Kategori: 'Total Porsi Kecil', Jumlah: totalKecil },
    { Kategori: 'Total Porsi Besar', Jumlah: totalBesar },
    { Kategori: 'TOTAL PENERIMA MANFAAT (PM)', Jumlah: totalKecil + totalBesar },
  ];
  const wsRekap = XLSX.utils.json_to_sheet(rekapRows);
  wsRekap['!cols'] = [{ wch: 40 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekap Total PM');

  // Sheet 4: Daftar Lengkap BNBA
  const detailRows = individuList.map((ind, idx) => ({
    No: idx + 1,
    'Nama Penerima': ind.nama,
    'NIK / NISN': ind.nikNisn,
    'Sekolah / Posyandu': ind.namaInstansi,
    'Kelompok Sasaran': KATEGORI_SASARAN_LIST.find((k) => k.kode === ind.kategori)?.label || ind.kategori,
    'Jenis Porsi': ind.jenisPorsi,
    'Tanggal Lahir / HPHT': ind.hpht || ind.tanggalLahir || '-',
    'Usia': ind.usia || '-',
    'Nama Anak / Wali': ind.namaWali || '-',
    Alamat: ind.alamat,
  }));
  const wsDetail = XLSX.utils.json_to_sheet(
    detailRows.length > 0
      ? detailRows
      : [{ No: '-', 'Nama Penerima': 'Belum ada data BNBA individu', 'NIK / NISN': '', 'Sekolah / Posyandu': '', 'Kelompok Sasaran': '', 'Jenis Porsi': '', Alamat: '' }]
  );
  wsDetail['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 20 },
    { wch: 28 },
    { wch: 20 },
    { wch: 14 },
    { wch: 18 },
    { wch: 10 },
    { wch: 22 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Daftar BNBA');

  XLSX.writeFile(wb, `Data-PM-SPPG-Kramatjaya-${todayISO()}.xlsx`);
}

export function exportBnbaExcel(individuList: PenerimaIndividu[], scopeLabel?: string) {
  const wb = XLSX.utils.book_new();
  const detailRows = individuList.map((ind, idx) => ({
    No: idx + 1,
    'Nama Lengkap': ind.nama,
    'NIK / NISN': ind.nikNisn || '-',
    'Sekolah / Posyandu': ind.namaInstansi,
    'Kelompok Sasaran': KATEGORI_SASARAN_LIST.find((k) => k.kode === ind.kategori)?.label || ind.kategori,
    'Jenis Porsi': `Porsi ${ind.jenisPorsi}`,
    'Tanggal Lahir': ind.tanggalLahir || '-',
    'Usia / HPHT': ind.hpht || ind.usia || '-',
    'Nama Anak / Wali': ind.namaWali || '-',
    Alamat: ind.alamat || '-',
  }));
  const ws = XLSX.utils.json_to_sheet(
    detailRows.length > 0
      ? detailRows
      : [{ No: '-', 'Nama Lengkap': 'Belum ada data', 'NIK / NISN': '', 'Sekolah / Posyandu': '', 'Kelompok Sasaran': '', 'Jenis Porsi': '', Alamat: '' }]
  );
  ws['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 20 },
    { wch: 28 },
    { wch: 22 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 22 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Data PM BNBA');

  const rekap = [
    { Keterangan: 'Total Data PM (BNBA)', Jumlah: individuList.length },
    { Keterangan: 'Total Porsi Besar', Jumlah: individuList.filter((i) => i.jenisPorsi === 'Besar').length },
    { Keterangan: 'Total Porsi Kecil', Jumlah: individuList.filter((i) => i.jenisPorsi === 'Kecil').length },
  ];
  const wsRekap = XLSX.utils.json_to_sheet(rekap);
  wsRekap['!cols'] = [{ wch: 28 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsRekap, 'Ringkasan');

  const suffix = scopeLabel ? scopeLabel.replace(/\s+/g, '-') : todayISO();
  XLSX.writeFile(wb, `Data-PM-BNBA-${suffix}.xlsx`);
}

export function exportBnbaByInstansiExcel(
  profil: ProfilSppg,
  instansi: InstansiPenerima,
  individuList: PenerimaIndividu[],
  picList: PicKontak[] = []
) {
  const wb = XLSX.utils.book_new();
  const instNamaLower = instansi.nama.trim().toLowerCase();
  const scoped = individuList.filter(
    (ind) =>
      (ind.instansiId && ind.instansiId === instansi.id) ||
      ind.namaInstansi.trim().toLowerCase() === instNamaLower
  );
  const picObj = picList.find(
    (p) =>
      (p.instansiId && p.instansiId === instansi.id) ||
      p.instansiNama.trim().toLowerCase() === instNamaLower
  );

  const isPosyandu = instansi.jenis === 'Posyandu';
  const identitasAoA: (string | number)[][] = [
    [isPosyandu ? 'FORMULIR BNBA POSYANDU' : 'FORMULIR BNBA SEKOLAH', ''],
    ['Nama Instansi', instansi.nama],
    [isPosyandu ? 'ID Posyandu' : 'NPSN / ID Sekolah', instansi.kodeInstansi || '-'],
    ['Wilayah / Desa', instansi.wilayah || '-'],
    ['Alamat', instansi.alamat || '-'],
    [isPosyandu ? 'Nama Kader' : 'Nama PIC', picObj?.nama || instansi.picNama || '-'],
    ['Nomor HP', picObj?.noHp || instansi.picHp || '-'],
    ['SPPG Penyalur', profil.namaInstansi],
    ['Titik Lokasi Penyaluran', instansi.titikLokasi || instansi.alamat || '-'],
    ['Jadwal Penerimaan', instansi.jadwalPenerimaan || (isPosyandu ? '09:00' : '08:00')],
    [],
    ['REKAPITULASI PENERIMA MANFAAT BNBA', 'JUMLAH'],
  ];

  if (isPosyandu) {
    const bumil = scoped.filter((x) => x.kategori === 'BUMIL');
    const busui = scoped.filter((x) => x.kategori === 'BUSUI');
    const balita = scoped.filter((x) => x.kategori === 'BALITA');
    identitasAoA.push(['Jumlah Ibu Hamil', bumil.length]);
    identitasAoA.push(['Jumlah Ibu Menyusui', busui.length]);
    identitasAoA.push(['Jumlah Balita', balita.length]);
    identitasAoA.push(['Total Penerima Manfaat', scoped.length]);

    const wsIdent = XLSX.utils.aoa_to_sheet(identitasAoA);
    wsIdent['!cols'] = [{ wch: 36 }, { wch: 46 }];
    XLSX.utils.book_append_sheet(wb, wsIdent, 'Identitas & Rekap');

    const wsBumil = XLSX.utils.json_to_sheet(
      bumil.length > 0
        ? bumil.map((x, idx) => ({
            'No.': idx + 1,
            'Nama Ibu Hamil': x.nama,
            NIK: x.nikNisn || '-',
            'Usia Ibu Hamil': x.usia || '-',
            'Hari Pertama Haid Terakhir (HPHT)': x.hpht || x.tanggalLahir || '-',
          }))
        : [{ 'No.': '-', 'Nama Ibu Hamil': 'Belum ada data', NIK: '', 'Usia Ibu Hamil': '', 'Hari Pertama Haid Terakhir (HPHT)': '' }]
    );
    wsBumil['!cols'] = [{ wch: 6 }, { wch: 28 }, { wch: 20 }, { wch: 16 }, { wch: 28 }];
    XLSX.utils.book_append_sheet(wb, wsBumil, 'Lampiran A Ibu Hamil');

    const wsBusui = XLSX.utils.json_to_sheet(
      busui.length > 0
        ? busui.map((x, idx) => ({
            'No.': idx + 1,
            'Nama Ibu': x.nama,
            NIK: x.nikNisn || '-',
            'Nama Anak': x.namaWali || '-',
            'Tanggal Lahir Anak': x.tanggalLahir || '-',
          }))
        : [{ 'No.': '-', 'Nama Ibu': 'Belum ada data', NIK: '', 'Nama Anak': '', 'Tanggal Lahir Anak': '' }]
    );
    wsBusui['!cols'] = [{ wch: 6 }, { wch: 28 }, { wch: 20 }, { wch: 26 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsBusui, 'Lampiran B Ibu Menyusui');

    const wsBalita = XLSX.utils.json_to_sheet(
      balita.length > 0
        ? balita.map((x, idx) => ({
            'No.': idx + 1,
            'Nama Balita': x.nama,
            NIK: x.nikNisn || '-',
            'Tanggal Lahir Balita': x.tanggalLahir || '-',
            'Nama Ibu/Wali': x.namaWali || x.alamat || '-',
          }))
        : [{ 'No.': '-', 'Nama Balita': 'Belum ada data', NIK: '', 'Tanggal Lahir Balita': '', 'Nama Ibu/Wali': '' }]
    );
    wsBalita['!cols'] = [{ wch: 6 }, { wch: 28 }, { wch: 20 }, { wch: 20 }, { wch: 28 }];
    XLSX.utils.book_append_sheet(wb, wsBalita, 'Lampiran C Balita');
  } else {
    const cats: { kode: KategoriSasaran; label: string; sheet: string }[] = [
      { kode: 'TK', label: 'Siswa TK (Porsi Kecil)', sheet: 'Siswa TK' },
      { kode: 'SD_1_3', label: 'Siswa SD Kelas 1-3 (Porsi Kecil)', sheet: 'SD Kelas 1-3' },
      { kode: 'SD_4_6', label: 'Siswa SD Kelas 4-6 (Porsi Besar)', sheet: 'SD Kelas 4-6' },
      { kode: 'MTS_SMP', label: 'Siswa MTs / SMP (Porsi Besar)', sheet: 'MTs SMP' },
      { kode: 'SMA_SMK_MA', label: 'Siswa SMA / SMK / MA (Porsi Besar)', sheet: 'SMA SMK MA' },
      { kode: 'GURU', label: 'Guru / Tendik (Porsi Besar)', sheet: 'Guru Tendik' },
    ];
    cats.forEach((c) => {
      const cnt = scoped.filter((x) => x.kategori === c.kode).length;
      if (cnt > 0) identitasAoA.push([c.label, cnt]);
    });
    identitasAoA.push(['Total Penerima Manfaat', scoped.length]);

    const wsIdent = XLSX.utils.aoa_to_sheet(identitasAoA);
    wsIdent['!cols'] = [{ wch: 38 }, { wch: 44 }];
    XLSX.utils.book_append_sheet(wb, wsIdent, 'Identitas & Rekap');

    const wsAll = XLSX.utils.json_to_sheet(
      scoped.length > 0
        ? scoped.map((x, idx) => ({
            'No.': idx + 1,
            'Nama Lengkap': x.nama,
            'NIK / NISN': x.nikNisn || '-',
            'Kelompok Sasaran': KATEGORI_SASARAN_LIST.find((k) => k.kode === x.kategori)?.label || x.kategori,
            'Jenis Porsi': x.jenisPorsi,
            'Tanggal Lahir': x.tanggalLahir || '-',
            Alamat: x.alamat || '-',
          }))
        : [{ 'No.': '-', 'Nama Lengkap': 'Belum ada data BNBA', 'NIK / NISN': '', 'Kelompok Sasaran': '', 'Jenis Porsi': '', Alamat: '' }]
    );
    wsAll['!cols'] = [{ wch: 6 }, { wch: 28 }, { wch: 20 }, { wch: 22 }, { wch: 14 }, { wch: 16 }, { wch: 32 }];
    XLSX.utils.book_append_sheet(wb, wsAll, 'Lampiran Daftar BNBA');
  }

  const safeSlug = instansi.nama.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  XLSX.writeFile(wb, `BNBA-${instansi.jenis}-${safeSlug}-${todayISO()}.xlsx`);
}

export function exportPopExcel(
  records: PopRecord[],
  tanggalFilter = '',
  drivers: Driver[] = []
) {
  const wb = XLSX.utils.book_new();
  const findDriver = (instansiId: string) =>
    drivers.find((d) => d.instansiIds.includes(instansiId))?.nama || '';

  const sekolah = records.filter((r) => r.jenis === 'Sekolah');
  const posyandu = records.filter((r) => r.jenis === 'Posyandu');

  const rows: (string | number)[][] = [
    ['DATA UNTUK PENGISIAN POP', '', '', '', '', ''],
    [tanggalFilter ? `Tanggal: ${formatTanggalID(tanggalFilter)}` : 'Data Porsi Sekolah & Posyandu', '', '', '', '', ''],
    [],
    ['NO', 'NAMA SEKOLAH', 'PB', 'PK', 'TOTAL', 'DRIVER'],
  ];
  let secPb = 0;
  let secPk = 0;
  sekolah.forEach((r, idx) => {
    secPb += r.porsiBesar;
    secPk += r.porsiKecil;
    rows.push([idx + 1, r.namaInstansi, r.porsiBesar, r.porsiKecil, r.porsiBesar + r.porsiKecil, findDriver(r.instansiId)]);
  });
  rows.push(['', 'TOTAL SEKOLAH', secPb, secPk, secPb + secPk, '']);
  rows.push([]);
  rows.push(['NO', 'NAMA POSYANDU', 'PB', 'PK', 'TOTAL', 'DRIVER']);

  let posPb = 0;
  let posPk = 0;
  posyandu.forEach((r, idx) => {
    posPb += r.porsiBesar;
    posPk += r.porsiKecil;
    rows.push([idx + 1, r.namaInstansi, r.porsiBesar, r.porsiKecil, r.porsiBesar + r.porsiKecil, findDriver(r.instansiId)]);
  });
  rows.push(['', 'TOTAL POSYANDU', posPb, posPk, posPb + posPk, '']);
  rows.push([]);
  rows.push(['', '', '', 'PM SEKOLAH', secPb + secPk, '']);
  rows.push(['', '', '', 'PM POSYANDU', posPb + posPk, '']);
  rows.push(['', '', '', 'TOTAL PM', secPb + secPk + posPb + posPk, '']);

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 32 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Pengisian POP');
  XLSX.writeFile(wb, `Data-Pengisian-POP-${tanggalFilter || todayISO()}.xlsx`);
}

export function exportDataPmDriverExcel(
  drivers: Driver[],
  instansiList: InstansiPenerima[],
  picList: PicKontak[] = [],
  selectedDriverId?: string
) {
  const wb = XLSX.utils.book_new();
  const targetDrivers =
    selectedDriverId && selectedDriverId !== 'ALL'
      ? drivers.filter((d) => d.id === selectedDriverId)
      : drivers;

  // Sheet 1: Ringkasan Semua Driver
  const summaryRows: (string | number)[][] = [
    ['REKAPITULASI DATA PM PER DRIVER — SPPG KRAMATJAYA', '', '', '', '', '', '', ''],
    ['NO', 'NAMA DRIVER', 'NO. POLISI', 'NO. HP', 'RUTE', 'JUMLAH TITIK', 'PORSI KECIL (PK)', 'PORSI BESAR (PB)', 'TOTAL PM'],
  ];

  let grandTitik = 0;
  let grandPk = 0;
  let grandPb = 0;

  targetDrivers.forEach((drv, idx) => {
    const tujuan = drv.instansiIds
      .map((id) => instansiList.find((x) => x.id === id))
      .filter((x): x is InstansiPenerima => Boolean(x));

    let pk = 0;
    let pb = 0;
    tujuan.forEach((inst) => {
      const calc = hitungPorsiDariRincian(inst.rincian);
      pk += calc.porsiKecil;
      pb += calc.porsiBesar;
    });

    grandTitik += tujuan.length;
    grandPk += pk;
    grandPb += pb;

    summaryRows.push([
      idx + 1,
      drv.nama,
      drv.noPolisi,
      drv.noHp,
      drv.rute || '-',
      tujuan.length,
      pk,
      pb,
      pk + pb,
    ]);
  });

  summaryRows.push(['', 'TOTAL KESELURUHAN', '', '', '', grandTitik, grandPk, grandPb, grandPk + grandPb]);
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 6 },
    { wch: 24 },
    { wch: 14 },
    { wch: 16 },
    { wch: 28 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Driver');

  // Sheet per Driver (Tabel Sekolah + Tabel Posyandu per Wilayah)
  targetDrivers.forEach((drv, idx) => {
    const tujuan = drv.instansiIds
      .map((id) => instansiList.find((x) => x.id === id))
      .filter((x): x is InstansiPenerima => Boolean(x));

    const sekolahList = tujuan.filter((inst) => inst.jenis === 'Sekolah');
    const posyanduList = tujuan.filter((inst) => inst.jenis === 'Posyandu');

    const posyanduGroups: Array<{ wilayah: string; items: InstansiPenerima[] }> = [];
    posyanduList.forEach((inst) => {
      const wil = (inst.wilayah || 'Umum').trim();
      const existing = posyanduGroups.find((g) => g.wilayah.toLowerCase() === wil.toLowerCase());
      if (existing) existing.items.push(inst);
      else posyanduGroups.push({ wilayah: wil, items: [inst] });
    });

    const aoa: (string | number)[][] = [
      [`DRIVER ${drv.nama.toUpperCase()}`, '', '', '', ''],
      [`No. Polisi: ${drv.noPolisi}  |  No. HP: ${drv.noHp}  |  Rute: ${drv.rute || '-'}`, '', '', '', ''],
      [],
    ];

    let totalDriverPk = 0;
    let totalDriverPb = 0;

    if (sekolahList.length > 0) {
      aoa.push(['NO', 'NAMA SEKOLAH', 'PK', 'PB', 'TOTAL']);
      let secPk = 0;
      let secPb = 0;
      sekolahList.forEach((inst, tIdx) => {
        const calc = hitungPorsiDariRincian(inst.rincian);
        secPk += calc.porsiKecil;
        secPb += calc.porsiBesar;
        aoa.push([tIdx + 1, inst.nama, calc.porsiKecil, calc.porsiBesar, calc.totalPenerima]);
      });
      totalDriverPk += secPk;
      totalDriverPb += secPb;
      aoa.push(['', 'TOTAL SEKOLAH', secPk, secPb, secPk + secPb]);
      aoa.push([]);
    }

    posyanduGroups.forEach((group) => {
      if (posyanduGroups.length > 1 && group.wilayah !== 'Umum') {
        aoa.push([`POSYANDU — WILAYAH ${group.wilayah.toUpperCase()}`, '', '', '', '']);
      }
      aoa.push(['NO', 'NAMA POSYANDU', 'PK', 'PB', 'TOTAL']);
      let posPk = 0;
      let posPb = 0;
      group.items.forEach((inst, tIdx) => {
        const calc = hitungPorsiDariRincian(inst.rincian);
        posPk += calc.porsiKecil;
        posPb += calc.porsiBesar;
        aoa.push([tIdx + 1, inst.nama, calc.porsiKecil, calc.porsiBesar, calc.totalPenerima]);
      });
      totalDriverPk += posPk;
      totalDriverPb += posPb;
      aoa.push(['', `TOTAL POSYANDU${posyanduGroups.length > 1 ? ` (${group.wilayah})` : ''}`, posPk, posPb, posPk + posPb]);
      aoa.push([]);
    });

    aoa.push(['', `TOTAL MUATAN DRIVER ${drv.nama.toUpperCase()}`, totalDriverPk, totalDriverPb, totalDriverPk + totalDriverPb]);

    const wsDrv = XLSX.utils.aoa_to_sheet(aoa);
    wsDrv['!cols'] = [
      { wch: 6 },
      { wch: 36 },
      { wch: 12 },
      { wch: 12 },
      { wch: 14 },
    ];
    const safeName = `${idx + 1}-${drv.nama.replace(/[\\/?*[\]:]/g, '').slice(0, 24)}`;
    XLSX.utils.book_append_sheet(wb, wsDrv, safeName);
  });

  const fileSuffix =
    targetDrivers.length === 1
      ? targetDrivers[0].nama.replace(/\s+/g, '-')
      : 'Semua-Driver';
  XLSX.writeFile(wb, `Data-PM-Driver-${fileSuffix}-${todayISO()}.xlsx`);
}

export function downloadTemplateBnbaExcel() {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    {
      Nama: 'Aisyah Putri',
      'NIK / NISN': '3210265001190001',
      Alamat: 'Dusun Manis RT 01/01, Kramatjaya',
      'Sekolah / Posyandu': 'TK Pertiwi Kramatjaya',
      'Kelompok Sasaran': 'TK',
      'Tanggal Lahir': '15 Januari 2020',
      'Usia / HPHT': '',
      'Nama Anak / Ibu / Wali': 'Siti Aminah',
    },
    {
      Nama: 'Budi Santoso',
      'NIK / NISN': '0123456789',
      Alamat: 'Dusun Manis RT 01/01, Kramatjaya',
      'Sekolah / Posyandu': 'SDN 1 Kramatjaya',
      'Kelompok Sasaran': 'SD Kelas 1-3',
      'Tanggal Lahir': '10 Mei 2017',
      'Usia / HPHT': '',
      'Nama Anak / Ibu / Wali': 'Ahmad Santoso',
    },
    {
      Nama: 'SILVI',
      'NIK / NISN': '3210017006000001',
      Alamat: 'Dusun Sukadana RT 01/02',
      'Sekolah / Posyandu': 'Posyandu Melati I',
      'Kelompok Sasaran': 'Bumil',
      'Tanggal Lahir': '',
      'Usia / HPHT': '26 / 15 Maret 2026',
      'Nama Anak / Ibu / Wali': '',
    },
    {
      Nama: 'AI CICIH NURJANAH',
      'NIK / NISN': '3210264205020001',
      Alamat: 'Dusun Sukadana RT 02/02',
      'Sekolah / Posyandu': 'Posyandu Melati I',
      'Kelompok Sasaran': 'Busui',
      'Tanggal Lahir': '16 September 2026',
      'Usia / HPHT': '',
      'Nama Anak / Ibu / Wali': 'ALINA FLAVIOLA E',
    },
    {
      Nama: 'MEISITA ELENA',
      'NIK / NISN': '3210260606250021',
      Alamat: 'Dusun Kliwon RT 01/03',
      'Sekolah / Posyandu': 'Posyandu Anggrek III',
      'Kelompok Sasaran': 'Balita',
      'Tanggal Lahir': '6 Juni 2025',
      'Usia / HPHT': '',
      'Nama Anak / Ibu / Wali': 'MARSHA AINUR R',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 24 },
    { wch: 20 },
    { wch: 30 },
    { wch: 26 },
    { wch: 18 },
    { wch: 18 },
    { wch: 22 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template BNBA');

  const panduan = [
    { 'Kelompok Sasaran Valid': 'TK', 'Porsi Otomatis': 'Kecil', Kategori: 'Sekolah' },
    { 'Kelompok Sasaran Valid': 'SD Kelas 1-3', 'Porsi Otomatis': 'Kecil', Kategori: 'Sekolah' },
    { 'Kelompok Sasaran Valid': 'SD Kelas 4-6', 'Porsi Otomatis': 'Besar', Kategori: 'Sekolah' },
    { 'Kelompok Sasaran Valid': 'MTs / SMP', 'Porsi Otomatis': 'Besar', Kategori: 'Sekolah' },
    { 'Kelompok Sasaran Valid': 'SMA / SMK / MA', 'Porsi Otomatis': 'Besar', Kategori: 'Sekolah' },
    { 'Kelompok Sasaran Valid': 'Guru', 'Porsi Otomatis': 'Besar', Kategori: 'Sekolah' },
    { 'Kelompok Sasaran Valid': 'Balita', 'Porsi Otomatis': 'Kecil', Kategori: 'Posyandu' },
    { 'Kelompok Sasaran Valid': 'Bumil', 'Porsi Otomatis': 'Besar', Kategori: 'Posyandu' },
    { 'Kelompok Sasaran Valid': 'Busui', 'Porsi Otomatis': 'Besar', Kategori: 'Posyandu' },
  ];
  const wsPanduan = XLSX.utils.json_to_sheet(panduan);
  XLSX.utils.book_append_sheet(wb, wsPanduan, 'Panduan Kategori');

  XLSX.writeFile(wb, 'Template-Data-PM-BNBA-SPPG-Kramatjaya.xlsx');
}

export async function parseRawExcelSheet(file: File): Promise<{
  headers: string[];
  rows: Record<string, string>[];
}> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const firstSheetName = wb.SheetNames[0];
  const ws = wb.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: false });

  let headerIdx = 0;
  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    const nonEmpty = (matrix[i] || []).filter((c) => String(c).trim() !== '').length;
    if (nonEmpty >= 2) {
      headerIdx = i;
      break;
    }
  }

  const rawHeaders = (matrix[headerIdx] || []).map((h, idx) => {
    const val = String(h).trim();
    return val || `Kolom ${idx + 1}`;
  });

  const rows: Record<string, string>[] = [];
  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const rowArr = matrix[r] || [];
    const hasValue = rowArr.some((cell) => String(cell).trim() !== '');
    if (!hasValue) continue;
    const obj: Record<string, string> = {};
    rawHeaders.forEach((h, idx) => {
      obj[h] = String(rowArr[idx] ?? '').trim();
    });
    rows.push(obj);
  }

  return { headers: rawHeaders, rows };
}

export function mapRowsToBnba(
  rows: Record<string, string>[],
  mapping: {
    nama: string;
    nikNisn: string;
    alamat: string;
    instansi: string;
    kategori: string;
    tanggalLahir?: string;
    usia?: string;
    hpht?: string;
    usiaHpht?: string;
    namaWali?: string;
  },
  existingNames: Set<string>,
  defaultInstansiOverride?: string
): ParsedBnbaRow[] {
  const seenInBatch = new Set<string>();
  return rows.map((row, idx) => {
    const nama = (mapping.nama ? row[mapping.nama] : '')?.trim() || '';
    const nikNisn = (mapping.nikNisn ? row[mapping.nikNisn] : '')?.trim() || '';
    const alamat = (mapping.alamat ? row[mapping.alamat] : '')?.trim() || '';
    const mappedInst = (mapping.instansi ? row[mapping.instansi] : '')?.trim() || '';
    const namaInstansi = mappedInst || defaultInstansiOverride?.trim() || 'Umum / Belum Terpetakan';
    const rawKategori = (mapping.kategori ? row[mapping.kategori] : '')?.trim() || '';

    const kategori = parseKategoriFromText(rawKategori || namaInstansi);
    const jenisPorsi = getPorsiByKategori(kategori);

    const tanggalLahir = (mapping.tanggalLahir ? row[mapping.tanggalLahir] : '')?.trim() || '';
    const explicitUsia = (mapping.usia ? row[mapping.usia] : '')?.trim() || '';
    const explicitHpht = (mapping.hpht ? row[mapping.hpht] : '')?.trim() || '';
    const rawUsiaHpht = (mapping.usiaHpht ? row[mapping.usiaHpht] : '')?.trim() || '';
    const namaWali = (mapping.namaWali ? row[mapping.namaWali] : '')?.trim() || '';

    let usia = explicitUsia;
    let hpht = explicitHpht;
    if (rawUsiaHpht && (!usia || !hpht)) {
      if (rawUsiaHpht.includes('/')) {
        const parts = rawUsiaHpht.split('/');
        if (!usia) usia = parts[0]?.trim() || '';
        if (!hpht) hpht = parts.slice(1).join('/').trim();
      } else if (/^\d{1,2}(\s*(th|thn|tahun))?$/i.test(rawUsiaHpht)) {
        if (!usia) usia = rawUsiaHpht;
      } else if (!hpht) {
        hpht = rawUsiaHpht;
      }
    }

    const cleanNik = nikNisn.replace(/\s+/g, '').toLowerCase();
    const key = cleanNik && cleanNik !== '-'
      ? `${nama.toLowerCase()}|nik:${cleanNik}`
      : `${nama.toLowerCase()}|inst:${namaInstansi.toLowerCase()}`;
    let valid = true;
    let alasanInvalid: string | undefined;

    if (!nama) {
      valid = false;
      alasanInvalid = 'Nama kosong';
    } else if (existingNames.has(key) || seenInBatch.has(key)) {
      valid = false;
      alasanInvalid = cleanNik && cleanNik !== '-' ? 'Duplikat Nama & NIK sudah terdaftar' : 'Duplikat nama pada instansi sama';
    } else {
      seenInBatch.add(key);
    }

    return {
      rowIndex: idx + 1,
      nama,
      nikNisn,
      alamat,
      namaInstansi,
      kategori,
      jenisPorsi,
      rawKategori,
      tanggalLahir: tanggalLahir || undefined,
      usia: usia || undefined,
      hpht: hpht || undefined,
      namaWali: namaWali || undefined,
      valid,
      alasanInvalid,
    };
  });
}

// =========================================================================
// JADWAL MENU HARIAN EXCEL HELPERS
// =========================================================================
function normalizeExcelDate(raw: string): string {
  const s = raw.trim();
  if (!s) return todayISO();
  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  // MM/DD/YY (SheetJS default raw:false date string e.g. 12/4/26)
  const mdyShort = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/);
  if (mdyShort) {
    return `20${mdyShort[3]}-${mdyShort[1].padStart(2, '0')}-${mdyShort[2].padStart(2, '0')}`;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return todayISO();
}

export function downloadTemplateMenuExcel() {
  const wb = XLSX.utils.book_new();
  const sample = [
    {
      Tanggal: todayISO(),
      'Siklus / Hari': 'Hari ke-1 (Senin)',
      Karbohidrat: 'Nasi Putih Pulen',
      'Protein Hewani': 'Ayam Goreng Lengkuas',
      'Protein Nabati': 'Tempe Bacem',
      Sayur: 'Tumis Buncis & Wortel',
      Buah: 'Pisang Ambon',
      'Energi Kecil (kkal)': 485,
      'Karbohidrat Kecil (g)': 64,
      'Protein Kecil (g)': 21,
      'Lemak Kecil (g)': 15,
      'Serat Kecil (g)': 6,
      'Energi Besar (kkal)': 710,
      'Karbohidrat Besar (g)': 92,
      'Protein Besar (g)': 31,
      'Lemak Besar (g)': 22,
      'Serat Besar (g)': 8.5,
      'Bahan-bahan': 'Beras premium, daging ayam, lengkuas, bawang putih, tempe, buncis, wortel, pisang ambon',
      Catatan: 'Porsi kecil tanpa sambal, sayur dipotong halus.',
    },
    {
      Tanggal: '2026-12-05',
      'Siklus / Hari': 'Hari ke-2 (Selasa)',
      Karbohidrat: 'Nasi Putih',
      'Protein Hewani': 'Telur Balado (PB) / Semur (PK)',
      'Protein Nabati': 'Tahu Sumedang Goreng',
      Sayur: 'Capcay Sayur (Wortel, Kol, Pakcoy)',
      Buah: 'Jeruk Medan',
      'Energi Kecil (kkal)': 470,
      'Karbohidrat Kecil (g)': 62,
      'Protein Kecil (g)': 19.5,
      'Lemak Kecil (g)': 14,
      'Serat Kecil (g)': 5.5,
      'Energi Besar (kkal)': 690,
      'Karbohidrat Besar (g)': 89,
      'Protein Besar (g)': 28.5,
      'Lemak Besar (g)': 20.5,
      'Serat Besar (g)': 8,
      'Bahan-bahan': 'Beras putih, telur ayam, tahu putih, wortel, kol, pakcoy, bawang putih, jeruk medan',
      Catatan: 'Pastikan kuah tidak berlebih.',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 18 },
    { wch: 20 },
    { wch: 26 },
    { wch: 20 },
    { wch: 26 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 13 },
    { wch: 13 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 13 },
    { wch: 13 },
    { wch: 40 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Jadwal Menu Harian');
  XLSX.writeFile(wb, 'Template-Jadwal-Menu-Harian-SPPG.xlsx');
}

export function exportJadwalMenuExcel(menus: JadwalMenuHarian[]) {
  const wb = XLSX.utils.book_new();
  const rows = menus.map((m) => ({
    Tanggal: m.tanggal,
    'Siklus / Hari': m.siklusHari,
    Karbohidrat: m.karbohidrat,
    'Protein Hewani': m.proteinHewani,
    'Protein Nabati': m.proteinNabati,
    Sayur: m.sayur,
    Buah: m.buah,
    'Energi Kecil (kkal)': m.giziKecil?.energiKkal ?? 0,
    'Karbohidrat Kecil (g)': m.giziKecil?.karbohidratGram ?? 0,
    'Protein Kecil (g)': m.giziKecil?.proteinGram ?? 0,
    'Lemak Kecil (g)': m.giziKecil?.lemakGram ?? 0,
    'Serat Kecil (g)': m.giziKecil?.seratGram ?? 0,
    'Energi Besar (kkal)': m.giziBesar?.energiKkal ?? 0,
    'Karbohidrat Besar (g)': m.giziBesar?.karbohidratGram ?? 0,
    'Protein Besar (g)': m.giziBesar?.proteinGram ?? 0,
    'Lemak Besar (g)': m.giziBesar?.lemakGram ?? 0,
    'Serat Besar (g)': m.giziBesar?.seratGram ?? 0,
    'Bahan-bahan': m.bahanBahan || '',
    Catatan: m.catatan,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 18 },
    { wch: 20 },
    { wch: 24 },
    { wch: 20 },
    { wch: 24 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 13 },
    { wch: 13 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 13 },
    { wch: 13 },
    { wch: 40 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Jadwal Menu Harian');
  XLSX.writeFile(wb, `Jadwal-Menu-Harian-SPPG-${todayISO()}.xlsx`);
}

const BULAN_EXCEL_MAP: Record<string, string> = {
  januari: '01',
  jan: '01',
  februari: '02',
  feb: '02',
  pebruari: '02',
  maret: '03',
  mar: '03',
  april: '04',
  apr: '04',
  mei: '05',
  juni: '06',
  jun: '06',
  juli: '07',
  jul: '07',
  agustus: '08',
  agu: '08',
  agt: '08',
  aug: '08',
  september: '09',
  sep: '09',
  oktober: '10',
  okt: '10',
  oct: '10',
  november: '11',
  nov: '11',
  desember: '12',
  des: '12',
  dec: '12',
};

const HARI_EXCEL_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function roundTwoDecimals(num: number): number {
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function parseExactDecimal(val: unknown): number {
  if (val === null || val === undefined || val === '') return 0;
  if (val instanceof Date) return 0;
  if (typeof val === 'number') {
    return roundTwoDecimals(val);
  }
  let s = String(val)
    .trim()
    .replace(/\b(kkal|kalori|gram|gr|g)\b/gi, '')
    .trim();
  if (!s) return 0;

  const hasComma = s.includes(',');
  const hasDot = s.includes('.');
  if (hasComma && hasDot) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    if (/^\d{1,3}(,\d{3})+$/.test(s)) {
      s = s.replace(/,/g, '');
    } else {
      s = s.replace(',', '.');
    }
  }

  s = s.replace(/[^\d.-]/g, '');
  const n = Number(s);
  return roundTwoDecimals(n);
}

function addDaysISO(baseIso: string, addDays: number): string {
  const parts = baseIso.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return todayISO();
  const d = new Date(parts[0], parts[1] - 1, parts[2] + addDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getWeekdayNameID(isoDate: string): string {
  const parts = isoDate.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return Number.isNaN(d.getTime()) ? '' : HARI_EXCEL_ID[d.getDay()] ?? '';
}

function tryExtractDateISO(raw: unknown): string | null {
  if (!raw) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const s = String(raw).trim();
  if (!s) return null;

  const ymd = s.match(/\b(20\d{2})[/-](\d{1,2})[/-](\d{1,2})\b/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  }

  const dmy = s.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }

  const indo = s.match(/\b(\d{1,2})\s+([a-zA-Z]+)\s+(20\d{2})\b/);
  if (indo) {
    const monthNum = BULAN_EXCEL_MAP[indo[2].toLowerCase()];
    if (monthNum) {
      return `${indo[3]}-${monthNum}-${indo[1].padStart(2, '0')}`;
    }
  }
  return null;
}

function extractDayHintText(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const dayMatch = clean.match(/\b(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu)\b/i);
  const hariKeMatch = clean.match(/\bhari\s*(?:ke[-\s]*)?(\d+)\b/i);
  if (hariKeMatch && dayMatch) {
    return `Hari ke-${hariKeMatch[1]} (${dayMatch[1].charAt(0).toUpperCase() + dayMatch[1].slice(1).toLowerCase()})`;
  }
  if (dayMatch) {
    const norm = dayMatch[1].replace("'", '');
    return norm.charAt(0).toUpperCase() + norm.slice(1).toLowerCase();
  }
  if (hariKeMatch) {
    return `Hari ke-${hariKeMatch[1]}`;
  }
  return '';
}

function hasAnyGiziValue(g: KandunganGizi): boolean {
  return (
    g.energiKkal > 0 ||
    g.karbohidratGram > 0 ||
    g.proteinGram > 0 ||
    g.lemakGram > 0 ||
    g.seratGram > 0
  );
}

function isBannerOrSectionText(text: string): 'Besar' | 'Kecil' | null {
  const s = text.trim();
  if (!s) return null;
  if (
    /balita|paud|\btk\b|\bra\b|kelas\s*1\s*[-–]?\s*3|1\s*[-–]\s*3|porsi\s*kecil/i.test(s)
  ) {
    return 'Kecil';
  }
  if (
    /kelas\s*4\s*[-–]?\s*6|4\s*[-–]\s*6|\bsmp\b|\bmts\b|\bsma\b|\bsmk\b|bumil|busui|porsi\s*besar/i.test(
      s
    )
  ) {
    return 'Besar';
  }
  return null;
}

function classifyMenuDishes(rawDishes: string[]): {
  karbohidrat: string;
  proteinHewani: string;
  proteinNabati: string;
  sayur: string;
  buah: string;
} {
  const uniqueDishes: string[] = [];
  const seen = new Set<string>();
  for (const d of rawDishes) {
    const clean = d.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    // Skip pure cooking oil / seasoning entry (ingredients remain in bahanBahan)
    if (/^minyak(\s+goreng|\s+sayur|\s+kelapa)?$/i.test(clean)) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      uniqueDishes.push(clean);
    }
  }

  const buckets: {
    karbohidrat: string[];
    proteinHewani: string[];
    proteinNabati: string[];
    sayur: string[];
    buah: string[];
  } = {
    karbohidrat: [],
    proteinHewani: [],
    proteinNabati: [],
    sayur: [],
    buah: [],
  };
  const leftovers: string[] = [];

  for (const dish of uniqueDishes) {
    const lower = dish.toLowerCase();
    if (
      /\b(nasi|beras|bubur|lontong|ketupat|kentang|roti|mie|mi|bihun|kwetiau|jagung|ubi|singkong|pasta|makaroni|spageti)\b/i.test(
        lower
      )
    ) {
      buckets.karbohidrat.push(dish);
    } else if (
      /\b(ayam|daging|sapi|ikan|lele|patin|tuna|tongkol|bandeng|kembung|nila|gurame|udang|cumi|telur|bebek|bakso|nugget|sosis|ati|ampela|rendang|semur|opor|katsu|rolade|galantin)\b/i.test(
        lower
      )
    ) {
      buckets.proteinHewani.push(dish);
    } else if (
      /\b(tahu|tempe|kedelai|oncom|edamame|mendoan|bacem|orak|orek|kacang\s*(hijau|merah|polong|toho))\b/i.test(
        lower
      )
    ) {
      buckets.proteinNabati.push(dish);
    } else if (
      /\b(jeruk|pisang|apel|semangka|melon|pepaya|pir|anggur|salak|mangga|jambu|kelengkeng|buah|naga|nanas|rambutan|duku|sawo|belimbing)\b/i.test(
        lower
      )
    ) {
      buckets.buah.push(dish);
    } else if (
      /\b(sayur|tumis|capcay|sop|sup|bening|lodeh|kangkung|bayam|wortel|buncis|brokoli|kol|sawi|pakcoy|labu|oyong|terong|lumpia|bakwan|urap|gado|pecel|lalap|salad|tauge|toge|kimlo|cah|oseng|selada)\b/i.test(
        lower
      )
    ) {
      buckets.sayur.push(dish);
    } else {
      leftovers.push(dish);
    }
  }

  for (const extra of leftovers) {
    if (buckets.sayur.length === 0) {
      buckets.sayur.push(extra);
    } else if (buckets.proteinNabati.length === 0) {
      buckets.proteinNabati.push(extra);
    } else if (buckets.buah.length === 0) {
      buckets.buah.push(extra);
    } else {
      buckets.sayur.push(extra);
    }
  }

  return {
    karbohidrat: buckets.karbohidrat.join(', ') || 'Nasi Putih',
    proteinHewani: buckets.proteinHewani.join(', ') || '-',
    proteinNabati: buckets.proteinNabati.join(', ') || '-',
    sayur: buckets.sayur.join(', ') || '-',
    buah: buckets.buah.join(', ') || '-',
  };
}

interface ParsedNutritionBlock {
  porsiType: 'Besar' | 'Kecil' | 'Unknown';
  dateHint: string | null;
  dayHint: string;
  dishes: string[];
  ingredients: string[];
  gizi: KandunganGizi;
}

function parseStructuredSppgSheet(
  matrix: unknown[][],
  sheetName: string
): ParsedNutritionBlock[] {
  const blocks: ParsedNutritionBlock[] = [];
  const sheetDate = tryExtractDateISO(sheetName);
  const sheetDayHint = extractDayHintText(sheetName);
  const isGenericSheetName = /^sheet\s*\d*$/i.test(sheetName.trim());

  const findHeaderSlices = (rowArr: unknown[]) => {
    const slices: {
      colStart: number;
      colEnd: number;
      idxMenu: number;
      idxBahan: number;
      idxEnergi: number;
      idxKh: number;
      idxProtein: number;
      idxLemak: number;
      idxSerat: number;
    }[] = [];

    const menuCols: number[] = [];
    rowArr.forEach((cell, cIdx) => {
      const s = String(cell ?? '').trim();
      if (/^menu(\s*makanan)?$/i.test(s)) {
        menuCols.push(cIdx);
      }
    });

    for (let i = 0; i < menuCols.length; i++) {
      const colStart = menuCols[i];
      const colEnd = i + 1 < menuCols.length ? menuCols[i + 1] : rowArr.length;
      let idxBahan = -1;
      let idxEnergi = -1;
      let idxKh = -1;
      let idxProtein = -1;
      let idxLemak = -1;
      let idxSerat = -1;

      for (let c = colStart + 1; c < colEnd; c++) {
        const h = String(rowArr[c] ?? '').trim();
        if (!h) continue;
        if (idxBahan === -1 && /bahan/i.test(h)) idxBahan = c;
        else if (idxEnergi === -1 && /energi|kkal|kalori/i.test(h)) idxEnergi = c;
        else if (idxKh === -1 && (/^kh\b/i.test(h) || /karbo/i.test(h))) idxKh = c;
        else if (idxProtein === -1 && /protein/i.test(h)) idxProtein = c;
        else if (idxLemak === -1 && /lemak/i.test(h)) idxLemak = c;
        else if (idxSerat === -1 && /serat/i.test(h)) idxSerat = c;
      }

      if (idxEnergi !== -1 || idxProtein !== -1 || (idxBahan !== -1 && idxKh !== -1)) {
        slices.push({
          colStart,
          colEnd,
          idxMenu: colStart,
          idxBahan,
          idxEnergi,
          idxKh,
          idxProtein,
          idxLemak,
          idxSerat,
        });
      }
    }

    return slices;
  };

  let r = 0;
  while (r < matrix.length) {
    const rowArr = matrix[r] || [];
    const slices = findHeaderSlices(rowArr);
    if (slices.length === 0) {
      r++;
      continue;
    }

    let maxRowConsumed = r + 1;

    for (const slice of slices) {
      let porsiType: 'Besar' | 'Kecil' | 'Unknown' = 'Unknown';
      let dateHint: string | null = sheetDate;
      let dayHint = sheetDayHint || (!isGenericSheetName ? sheetName.trim() : '');

      // Look back up to 4 rows above header for Banner (Porsi Besar/Kecil) + Date/Day heading
      for (let back = 1; back <= 4 && r - back >= 0; back++) {
        const prevRow = matrix[r - back] || [];
        if (findHeaderSlices(prevRow).length > 0) break;
        const prevStartCells = prevRow
          .slice(slice.colStart, Math.min(prevRow.length, slice.colStart + 4))
          .map((x) => String(x ?? '').trim());
        if (prevStartCells.some((c) => /^(total|jumlah)\b/i.test(c))) break;

        const sliceTexts: string[] = [];
        for (let c = slice.colStart; c < Math.min(prevRow.length, slice.colEnd); c++) {
          const v = prevRow[c];
          if (v !== '' && v !== null && v !== undefined) {
            const dIso = tryExtractDateISO(v);
            if (dIso && dateHint === sheetDate) dateHint = dIso;
            sliceTexts.push(String(v).trim());
          }
        }
        // Also check col 0 if single-column-group layout or merged banner starting slightly left
        if (slice.colStart === 0 || slices.length === 1) {
          for (let c = 0; c < Math.min(prevRow.length, slice.colStart); c++) {
            const v = prevRow[c];
            if (v !== '' && v !== null && v !== undefined) {
              const dIso = tryExtractDateISO(v);
              if (dIso && dateHint === sheetDate) dateHint = dIso;
              sliceTexts.push(String(v).trim());
            }
          }
        }

        const joined = sliceTexts.join(' ');
        if (porsiType === 'Unknown') {
          const detected = isBannerOrSectionText(joined);
          if (detected) porsiType = detected;
        }
        const hintFromRow = extractDayHintText(joined);
        if (hintFromRow) {
          dayHint = hintFromRow;
        }
      }

      const dishes: string[] = [];
      const ingredients: string[] = [];
      let explicitTotal: KandunganGizi | null = null;
      const sumGizi = emptyKandunganGizi();

      let r2 = r + 1;
      for (; r2 < matrix.length; r2++) {
        const subRow = matrix[r2] || [];
        // Stop if another header row starts
        if (findHeaderSlices(subRow).length > 0) break;

        // Check if another section banner row starts
        const sliceRowStrings: string[] = [];
        for (let c = slice.colStart; c < Math.min(subRow.length, slice.colEnd); c++) {
          const v = String(subRow[c] ?? '').trim();
          if (v) sliceRowStrings.push(v);
        }
        if (sliceRowStrings.length === 0) {
          // Empty row in this slice: if we already saw explicitTotal, block finished
          if (explicitTotal) break;
          continue;
        }

        const firstFewJoined = sliceRowStrings.slice(0, 2).join(' ');
        if (isBannerOrSectionText(firstFewJoined) && (dishes.length > 0 || explicitTotal)) {
          break;
        }

        // Check if this is the Total row
        const labelSearchLimit =
          slice.idxEnergi > slice.colStart ? slice.idxEnergi : Math.min(slice.colEnd, slice.colStart + 4);
        let isTotalRow = false;
        for (let c = slice.colStart; c < labelSearchLimit; c++) {
          const cellTxt = String(subRow[c] ?? '').trim();
          if (/^(total|jumlah)\b/i.test(cellTxt)) {
            isTotalRow = true;
            break;
          }
        }

        if (isTotalRow) {
          explicitTotal = {
            energiKkal: slice.idxEnergi >= 0 ? parseExactDecimal(subRow[slice.idxEnergi]) : 0,
            karbohidratGram: slice.idxKh >= 0 ? parseExactDecimal(subRow[slice.idxKh]) : 0,
            proteinGram: slice.idxProtein >= 0 ? parseExactDecimal(subRow[slice.idxProtein]) : 0,
            lemakGram: slice.idxLemak >= 0 ? parseExactDecimal(subRow[slice.idxLemak]) : 0,
            seratGram: slice.idxSerat >= 0 ? parseExactDecimal(subRow[slice.idxSerat]) : 0,
          };
          r2++;
          break;
        }

        // Regular ingredient / menu row
        const menuVal = String(subRow[slice.idxMenu] ?? '').trim();
        const bahanVal = slice.idxBahan >= 0 ? String(subRow[slice.idxBahan] ?? '').trim() : '';

        if (menuVal && !/^(menu|total|jumlah)$/i.test(menuVal) && !isBannerOrSectionText(menuVal)) {
          dishes.push(menuVal);
        }
        if (
          bahanVal &&
          !/^(bahan\s*makanan|total|jumlah)$/i.test(bahanVal) &&
          !isBannerOrSectionText(bahanVal)
        ) {
          ingredients.push(bahanVal);
        }

        if (slice.idxEnergi >= 0) sumGizi.energiKkal += parseExactDecimal(subRow[slice.idxEnergi]);
        if (slice.idxKh >= 0) sumGizi.karbohidratGram += parseExactDecimal(subRow[slice.idxKh]);
        if (slice.idxProtein >= 0) sumGizi.proteinGram += parseExactDecimal(subRow[slice.idxProtein]);
        if (slice.idxLemak >= 0) sumGizi.lemakGram += parseExactDecimal(subRow[slice.idxLemak]);
        if (slice.idxSerat >= 0) sumGizi.seratGram += parseExactDecimal(subRow[slice.idxSerat]);
      }

      maxRowConsumed = Math.max(maxRowConsumed, r2);

      const roundedSum: KandunganGizi = {
        energiKkal: roundTwoDecimals(sumGizi.energiKkal),
        karbohidratGram: roundTwoDecimals(sumGizi.karbohidratGram),
        proteinGram: roundTwoDecimals(sumGizi.proteinGram),
        lemakGram: roundTwoDecimals(sumGizi.lemakGram),
        seratGram: roundTwoDecimals(sumGizi.seratGram),
      };

      const finalGizi =
        explicitTotal && hasAnyGiziValue(explicitTotal) ? explicitTotal : roundedSum;

      if (dishes.length > 0 || ingredients.length > 0 || hasAnyGiziValue(finalGizi)) {
        blocks.push({
          porsiType,
          dateHint,
          dayHint,
          dishes,
          ingredients,
          gizi: finalGizi,
        });
      }
    }

    r = maxRowConsumed;
  }

  return blocks;
}

export async function parseJadwalMenuExcel(
  file: File
): Promise<Omit<JadwalMenuHarian, 'id'>[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });

  // 1) Try SPPG Structured Multi-Day Nutrition Workbook (5-day sheets or stacked daily tables)
  interface DayAccumulator {
    dateHint: string | null;
    dayHint: string;
    besar?: ParsedNutritionBlock;
    kecil?: ParsedNutritionBlock;
  }

  const dayList: DayAccumulator[] = [];

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      raw: true,
      defval: '',
    });
    const blocks = parseStructuredSppgSheet(matrix, sheetName);
    if (blocks.length === 0) continue;

    let currentDay: DayAccumulator | null = null;
    for (const blk of blocks) {
      const slotTaken =
        currentDay &&
        ((blk.porsiType === 'Besar' && Boolean(currentDay.besar)) ||
          (blk.porsiType === 'Kecil' && Boolean(currentDay.kecil)) ||
          (blk.porsiType === 'Unknown' && Boolean(currentDay.besar) && Boolean(currentDay.kecil)));

      const dateChanged =
        currentDay &&
        blk.dateHint &&
        currentDay.dateHint &&
        blk.dateHint !== currentDay.dateHint;

      if (!currentDay || slotTaken || dateChanged) {
        currentDay = {
          dateHint: blk.dateHint,
          dayHint: blk.dayHint,
        };
        dayList.push(currentDay);
      } else {
        if (!currentDay.dateHint && blk.dateHint) currentDay.dateHint = blk.dateHint;
        if (!currentDay.dayHint && blk.dayHint) currentDay.dayHint = blk.dayHint;
      }

      if (blk.porsiType === 'Kecil') {
        currentDay.kecil = blk;
      } else if (blk.porsiType === 'Besar') {
        currentDay.besar = blk;
      } else if (!currentDay.besar) {
        currentDay.besar = blk;
      } else {
        currentDay.kecil = blk;
      }
    }
  }

  if (dayList.length > 0) {
    const baseDate = dayList.find((d) => d.dateHint)?.dateHint || todayISO();
    const usedDates = new Set<string>();

    return dayList.map((day, idx): Omit<JadwalMenuHarian, 'id'> => {
      let resolvedDate = day.dateHint || addDaysISO(baseDate, idx);
      while (usedDates.has(resolvedDate)) {
        resolvedDate = addDaysISO(resolvedDate, 1);
      }
      usedDates.add(resolvedDate);

      const weekday = getWeekdayNameID(resolvedDate);
      const rawHint = day.dayHint.trim();
      const siklusHari = rawHint
        ? /^hari\s*ke/i.test(rawHint)
          ? rawHint
          : `Hari ke-${idx + 1} (${rawHint})`
        : weekday
          ? `Hari ke-${idx + 1} (${weekday})`
          : `Hari ke-${idx + 1}`;

      const combinedDishes = [
        ...(day.besar?.dishes || []),
        ...(day.kecil?.dishes || []),
      ];
      const menuCategories = classifyMenuDishes(combinedDishes);

      const bahanSet = new Set<string>();
      const bahanOrdered: string[] = [];
      for (const b of [
        ...(day.besar?.ingredients || []),
        ...(day.kecil?.ingredients || []),
      ]) {
        const clean = b.replace(/\s+/g, ' ').trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (!bahanSet.has(key)) {
          bahanSet.add(key);
          bahanOrdered.push(clean);
        }
      }

      return {
        tanggal: resolvedDate,
        siklusHari,
        karbohidrat: menuCategories.karbohidrat,
        proteinHewani: menuCategories.proteinHewani,
        proteinNabati: menuCategories.proteinNabati,
        sayur: menuCategories.sayur,
        buah: menuCategories.buah,
        giziBesar: day.besar?.gizi || emptyKandunganGizi(),
        giziKecil: day.kecil?.gizi || emptyKandunganGizi(),
        bahanBahan: bahanOrdered.join(', '),
        catatan: '',
      };
    });
  }

  // 2) Fallback: Standard 1-row-per-day template format (reading raw numeric cells for full 2-decimal precision)
  const firstSheetName = wb.SheetNames[0];
  const ws = wb.Sheets[firstSheetName];
  if (!ws) return [];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    raw: true,
    defval: '',
  });

  let headerIdx = 0;
  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    const nonEmpty = (matrix[i] || []).filter((c) => String(c ?? '').trim() !== '').length;
    if (nonEmpty >= 2) {
      headerIdx = i;
      break;
    }
  }

  const rawHeaders = (matrix[headerIdx] || []).map((h, idx) => {
    const val = String(h ?? '').trim();
    return val || `Kolom ${idx + 1}`;
  });

  const rawRows: Record<string, unknown>[] = [];
  for (let rIdx = headerIdx + 1; rIdx < matrix.length; rIdx++) {
    const rowArr = matrix[rIdx] || [];
    if (!rowArr.some((cell) => String(cell ?? '').trim() !== '')) continue;
    const obj: Record<string, unknown> = {};
    rawHeaders.forEach((h, colIdx) => {
      obj[h] = rowArr[colIdx] ?? '';
    });
    rawRows.push(obj);
  }

  const findCol = (patterns: RegExp[]) =>
    rawHeaders.find((h) => patterns.some((p) => p.test(h))) || '';

  const colTgl = findCol([/tanggal/i, /tgl/i, /date/i]);
  const colSiklus = findCol([/siklus/i, /hari/i, /day/i]);
  const colKarbo = findCol([/^karbohidrat$/i, /karbo/i, /nasi/i]);
  const colHewani = findCol([/hewani/i, /lauk/i, /ayam/i, /daging/i]);
  const colNabati = findCol([/nabati/i, /tahu/i, /tempe/i]);
  const colSayur = findCol([/sayur/i]);
  const colBuah = findCol([/buah/i]);
  const colBahan = findCol([/bahan/i]);
  const colCatatan = findCol([/catatan/i, /ket/i, /evaluasi/i]);

  const toStr = (col: string, row: Record<string, unknown>) =>
    col ? String(row[col] ?? '').trim() : '';

  const colEK = findCol([/energi.*kecil/i, /kkal.*kecil/i]);
  const colKK = findCol([/karbo.*kecil/i]);
  const colPK = findCol([/protein.*kecil/i]);
  const colLK = findCol([/lemak.*kecil/i]);
  const colSK = findCol([/serat.*kecil/i]);
  const colEB = findCol([/energi.*besar/i, /kkal.*besar/i]);
  const colKB = findCol([/karbo.*besar/i]);
  const colPB = findCol([/protein.*besar/i]);
  const colLB = findCol([/lemak.*besar/i]);
  const colSB = findCol([/serat.*besar/i]);

  return rawRows
    .map((row): Omit<JadwalMenuHarian, 'id'> | null => {
      const karbo = toStr(colKarbo, row);
      const hewani = toStr(colHewani, row);
      if (!karbo && !hewani) return null;
      const rawDateVal = colTgl ? row[colTgl] : '';
      const resolvedDate =
        tryExtractDateISO(rawDateVal) || normalizeExcelDate(String(rawDateVal ?? ''));

      return {
        tanggal: resolvedDate,
        siklusHari: toStr(colSiklus, row) || 'Hari Rutin',
        karbohidrat: karbo || 'Nasi Putih',
        proteinHewani: hewani || '-',
        proteinNabati: toStr(colNabati, row) || '-',
        sayur: toStr(colSayur, row) || '-',
        buah: toStr(colBuah, row) || '-',
        giziKecil: {
          energiKkal: colEK ? parseExactDecimal(row[colEK]) : 0,
          karbohidratGram: colKK ? parseExactDecimal(row[colKK]) : 0,
          proteinGram: colPK ? parseExactDecimal(row[colPK]) : 0,
          lemakGram: colLK ? parseExactDecimal(row[colLK]) : 0,
          seratGram: colSK ? parseExactDecimal(row[colSK]) : 0,
        },
        giziBesar: {
          energiKkal: colEB ? parseExactDecimal(row[colEB]) : 0,
          karbohidratGram: colKB ? parseExactDecimal(row[colKB]) : 0,
          proteinGram: colPB ? parseExactDecimal(row[colPB]) : 0,
          lemakGram: colLB ? parseExactDecimal(row[colLB]) : 0,
          seratGram: colSB ? parseExactDecimal(row[colSB]) : 0,
        },
        bahanBahan: toStr(colBahan, row),
        catatan: toStr(colCatatan, row),
      };
    })
    .filter((x): x is Omit<JadwalMenuHarian, 'id'> => x !== null);
}

// =========================================================================
// PENERIMA MANFAAT (INSTANSI SEKOLAH & POSYANDU) EXCEL TEMPLATE & IMPORT
// =========================================================================
export function downloadTemplateInstansiExcel() {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    {
      'Jenis (Sekolah/Posyandu)': 'Sekolah',
      'Wilayah / Desa': 'KRAMAT JAYA',
      'Nama Sekolah / Posyandu': 'TK Pertiwi Kramatjaya',
      'ID / NPSN': '20250001',
      'PK (Sekolah)': 48,
      'PB (Sekolah)': 0,
      Guru: 6,
      Balita: 0,
      Bumil: 0,
      Busui: 0,
      Alamat: 'Dusun Manis RT 02/01, Kramatjaya',
      'Nama PIC / Kader': 'Ibu Siti Aminah, S.Pd.',
      'No HP PIC': '081320112233',
      'Titik Lokasi / Koordinat': '-7.0120, 108.2085',
      'Jadwal Penerimaan': '08:00',
    },
    {
      'Jenis (Sekolah/Posyandu)': 'Sekolah',
      'Wilayah / Desa': 'KRAMAT JAYA',
      'Nama Sekolah / Posyandu': 'SDN 1 Kramatjaya',
      'ID / NPSN': '20250002',
      'PK (Sekolah)': 112,
      'PB (Sekolah)': 118,
      Guru: 16,
      Balita: 0,
      Bumil: 0,
      Busui: 0,
      Alamat: 'Jl. Pendidikan No. 12, Kramatjaya',
      'Nama PIC / Kader': 'Bapak Dedi Kurniawan, S.Pd.',
      'No HP PIC': '081224556677',
      'Titik Lokasi / Koordinat': 'Halaman Sekolah SDN 1',
      'Jadwal Penerimaan': '08:30',
    },
    {
      'Jenis (Sekolah/Posyandu)': 'Posyandu',
      'Wilayah / Desa': 'SUKADANA',
      'Nama Sekolah / Posyandu': 'Posyandu Blok Godabaya',
      'ID / NPSN': 'PYD-19FFCA8E60C3',
      'PK (Sekolah)': 0,
      'PB (Sekolah)': 0,
      Guru: 0,
      Balita: 91,
      Bumil: 5,
      Busui: 12,
      Alamat: 'RT 001 / RW 002, Desa Sukadana',
      'Nama PIC / Kader': 'Mila Melia',
      'No HP PIC': '085722115659',
      'Titik Lokasi / Koordinat': '-7.012027, 108.208545',
      'Jadwal Penerimaan': '09:00',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 22 },
    { wch: 16 },
    { wch: 28 },
    { wch: 18 },
    { wch: 13 },
    { wch: 13 },
    { wch: 10 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 30 },
    { wch: 24 },
    { wch: 16 },
    { wch: 24 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template Penerima Manfaat');

  const panduan = [
    { Kolom: 'Jenis (Sekolah/Posyandu)', Keterangan: 'Isi "Sekolah" atau "Posyandu"' },
    { Kolom: 'PK (Sekolah)', Keterangan: 'Khusus Sekolah — jumlah Porsi Kecil (TK / SD 1-3)' },
    { Kolom: 'PB (Sekolah)', Keterangan: 'Khusus Sekolah — jumlah Porsi Besar siswa (SD 4-6 / SMP / SMA)' },
    { Kolom: 'Guru', Keterangan: 'Khusus Sekolah — jumlah Guru & Tendik (Porsi Besar)' },
    { Kolom: 'Balita', Keterangan: 'Khusus Posyandu — jumlah Balita (Porsi Kecil, terpisah dari Sekolah)' },
    { Kolom: 'Bumil & Busui', Keterangan: 'Khusus Posyandu — Ibu Hamil & Ibu Menyusui (Porsi Besar)' },
  ];
  const wsPanduan = XLSX.utils.json_to_sheet(panduan);
  wsPanduan['!cols'] = [{ wch: 26 }, { wch: 64 }];
  XLSX.utils.book_append_sheet(wb, wsPanduan, 'Panduan Pengisian');

  XLSX.writeFile(wb, 'Template-Data-Penerima-Manfaat-SPPG.xlsx');
}

export async function parseInstansiExcel(
  file: File,
  existingInstansi: InstansiPenerima[]
): Promise<ParsedInstansiRow[]> {
  const { headers, rows } = await parseRawExcelSheet(file);
  const findCol = (patterns: RegExp[]) =>
    headers.find((h) => patterns.some((p) => p.test(h.trim()))) || '';

  const colJenis = findCol([/^jenis/i, /tipe/i, /kategori\s*unit/i]);
  const colWilayah = findCol([/wilayah/i, /desa/i, /kelurahan/i, /zona/i]);
  const colNama = findCol([/nama\s*sekolah/i, /nama\s*posyandu/i, /nama\s*instansi/i, /^nama$/i, /unit/i]);
  const colKode = findCol([/npsn/i, /id\s*posyandu/i, /id\s*\/\s*npsn/i, /kode/i]);
  const colPk = findCol([/^pk\b/i, /\bpk\s*\(/i, /porsi\s*kecil/i]);
  const colPb = findCol([/^pb\b/i, /\bpb\s*\(/i, /porsi\s*besar/i]);
  const colTk = findCol([/^tk\b/i, /\btk\s*\(/i, /paud/i, /^ra$/i]);
  const colSd13 = findCol([/sd\s*1\s*[-–]\s*3/i, /sd\s*13/i, /kelas\s*1/i]);
  const colSd46 = findCol([/sd\s*4\s*[-–]\s*6/i, /sd\s*46/i, /kelas\s*4/i]);
  const colSmp = findCol([/mts/i, /smp/i]);
  const colSma = findCol([/sma/i, /smk/i, /\bma\b/i]);
  const colGuru = findCol([/guru/i, /tendik/i, /pendidik/i]);
  const colBalita = findCol([/balita/i, /baduta/i, /batita/i]);
  const colBumil = findCol([/bumil/i, /ibu\s*hamil/i]);
  const colBusui = findCol([/busui/i, /ibu\s*menyusui/i]);
  const colAlamat = findCol([/alamat/i]);
  const colPicNama = findCol([/pic/i, /kader/i, /penanggung/i]);
  const colPicHp = findCol([/hp/i, /wa/i, /telepon/i, /telp/i, /kontak/i]);
  const colTitik = findCol([/titik/i, /koordinat/i, /lokasi\s*penyaluran/i]);
  const colJadwal = findCol([/jadwal/i, /waktu/i, /jam/i]);

  const toInt = (val: string | undefined) => {
    if (!val) return 0;
    const cleaned = String(val).replace(/[^\d.-]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
  };

  return rows.map((row, idx) => {
    const nama = (colNama ? row[colNama] : '').trim();
    const rawJenis = (colJenis ? row[colJenis] : '').trim().toLowerCase();
    const balita = toInt(colBalita ? row[colBalita] : '');
    const bumil = toInt(colBumil ? row[colBumil] : '');
    const busui = toInt(colBusui ? row[colBusui] : '');

    const pkColVal = toInt(colPk ? row[colPk] : '');
    const pbColVal = toInt(colPb ? row[colPb] : '');
    const tkVal = toInt(colTk ? row[colTk] : '');
    const sd13Val = toInt(colSd13 ? row[colSd13] : '');
    const sd46Val = toInt(colSd46 ? row[colSd46] : '');
    const smpVal = toInt(colSmp ? row[colSmp] : '');
    const smaVal = toInt(colSma ? row[colSma] : '');

    let jenis: JenisInstansi = 'Sekolah';
    if (rawJenis.includes('posyandu') || rawJenis.includes('3b')) {
      jenis = 'Posyandu';
    } else if (rawJenis.includes('sekolah')) {
      jenis = 'Sekolah';
    } else if (
      nama.toLowerCase().includes('posyandu') ||
      (balita + bumil + busui > 0 && pkColVal + tkVal + sd13Val === 0)
    ) {
      jenis = 'Posyandu';
    }

    const rincian = emptyRincianJenjang();
    rincian.TK = tkVal;
    rincian.SD_1_3 = tkVal + sd13Val > 0 ? sd13Val : pkColVal;
    rincian.SD_4_6 = sd46Val + smpVal + smaVal > 0 ? sd46Val : pbColVal;
    rincian.MTS_SMP = smpVal;
    rincian.SMA_SMK_MA = smaVal;
    rincian.GURU = toInt(colGuru ? row[colGuru] : '');
    rincian.BALITA = balita;
    rincian.BUMIL = bumil;
    rincian.BUSUI = busui;

    const isUpdate = existingInstansi.some(
      (x) => x.nama.trim().toLowerCase() === nama.toLowerCase() && x.jenis === jenis
    );

    const valid = Boolean(nama);
    return {
      rowIndex: idx + 1,
      item: {
        nama,
        jenis,
        wilayah: (colWilayah ? row[colWilayah] : '').trim() || undefined,
        kodeInstansi: (colKode ? row[colKode] : '').trim() || undefined,
        alamat: (colAlamat ? row[colAlamat] : '').trim(),
        picNama: (colPicNama ? row[colPicNama] : '').trim(),
        picHp: (colPicHp ? row[colPicHp] : '').trim(),
        titikLokasi: (colTitik ? row[colTitik] : '').trim() || undefined,
        jadwalPenerimaan: (colJadwal ? row[colJadwal] : '').trim() || undefined,
        rincian,
      },
      isUpdate,
      valid,
      alasanInvalid: valid ? undefined : 'Nama Sekolah / Posyandu kosong',
    };
  });
}

// =========================================================================
// PIC / KADER EXCEL TEMPLATE, EXPORT & IMPORT
// =========================================================================
export function downloadTemplatePicExcel() {
  const wb = XLSX.utils.book_new();
  const sample = [
    {
      'Nama PIC / Kader': 'Bapak Dedi Kurniawan, S.Pd.',
      'Jabatan / Peran': 'Koordinator Gizi Sekolah',
      'Jenis (Sekolah/Posyandu)': 'Sekolah',
      'Nama Sekolah / Posyandu': 'SDN 1 Kramatjaya',
      'No HP / WhatsApp': '081224556677',
      Alamat: 'Jl. Pendidikan No. 12, Kramatjaya',
      Catatan: 'Ompreng diturunkan di teras UKS',
    },
    {
      'Nama PIC / Kader': 'Mila Melia',
      'Jabatan / Peran': 'Kader Posyandu',
      'Jenis (Sekolah/Posyandu)': 'Posyandu',
      'Nama Sekolah / Posyandu': 'Posyandu Melati I',
      'No HP / WhatsApp': '085722115659',
      Alamat: 'RT 001 / RW 002, Desa Sukadana',
      Catatan: 'Pengiriman pagi pukul 09:00',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  ws['!cols'] = [
    { wch: 28 },
    { wch: 24 },
    { wch: 22 },
    { wch: 28 },
    { wch: 18 },
    { wch: 32 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template Data PIC');
  XLSX.writeFile(wb, 'Template-Data-PIC-SPPG.xlsx');
}

export function exportPicExcel(picList: PicKontak[]) {
  const wb = XLSX.utils.book_new();
  const rows = picList.map((p, idx) => ({
    No: idx + 1,
    'Nama PIC / Kader': p.nama,
    'Jabatan / Peran': p.jabatan || '-',
    Jenis: p.jenis,
    'Nama Sekolah / Posyandu': p.instansiNama,
    'No HP / WhatsApp': p.noHp,
    Alamat: p.alamat || '-',
    Catatan: p.catatan || '',
  }));
  const ws = XLSX.utils.json_to_sheet(
    rows.length > 0
      ? rows
      : [{ No: '-', 'Nama PIC / Kader': 'Belum ada data PIC', 'Jabatan / Peran': '', Jenis: '', 'Nama Sekolah / Posyandu': '', 'No HP / WhatsApp': '', Alamat: '', Catatan: '' }]
  );
  ws['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 24 },
    { wch: 12 },
    { wch: 28 },
    { wch: 18 },
    { wch: 32 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Data PIC');
  XLSX.writeFile(wb, `Data-PIC-SPPG-Kramatjaya-${todayISO()}.xlsx`);
}

export async function parsePicExcel(
  file: File,
  instansiList: InstansiPenerima[],
  existingPic: PicKontak[]
): Promise<ParsedPicRow[]> {
  const { headers, rows } = await parseRawExcelSheet(file);
  const findCol = (patterns: RegExp[]) =>
    headers.find((h) => patterns.some((p) => p.test(h.trim()))) || '';

  const colNama = findCol([/nama\s*pic/i, /nama\s*kader/i, /^nama$/i, /petugas/i]);
  const colJabatan = findCol([/jabatan/i, /peran/i, /role/i]);
  const colJenis = findCol([/^jenis/i, /tipe/i]);
  const colInstansi = findCol([/sekolah/i, /posyandu/i, /instansi/i, /unit/i]);
  const colHp = findCol([/hp/i, /wa/i, /whatsapp/i, /telepon/i, /telp/i]);
  const colAlamat = findCol([/alamat/i]);
  const colCatatan = findCol([/catatan/i, /ket/i]);

  return rows.map((row, idx) => {
    const nama = (colNama ? row[colNama] : '').trim();
    const jabatan = (colJabatan ? row[colJabatan] : '').trim();
    const instansiNama = (colInstansi ? row[colInstansi] : '').trim();
    const noHp = (colHp ? row[colHp] : '').trim();
    const alamat = (colAlamat ? row[colAlamat] : '').trim();
    const catatan = (colCatatan ? row[colCatatan] : '').trim();
    const rawJenis = (colJenis ? row[colJenis] : '').trim().toLowerCase();

    const matchedInst = instansiList.find(
      (ins) => ins.nama.trim().toLowerCase() === instansiNama.toLowerCase()
    );

    let jenis: JenisInstansi = matchedInst?.jenis || 'Sekolah';
    if (rawJenis.includes('posyandu')) jenis = 'Posyandu';
    else if (rawJenis.includes('sekolah')) jenis = 'Sekolah';
    else if (instansiNama.toLowerCase().includes('posyandu') || jabatan.toLowerCase().includes('kader')) {
      jenis = 'Posyandu';
    }

    const isUpdate = existingPic.some(
      (p) =>
        p.nama.trim().toLowerCase() === nama.toLowerCase() &&
        p.instansiNama.trim().toLowerCase() === instansiNama.toLowerCase()
    );

    let valid = true;
    let alasanInvalid: string | undefined;
    if (!nama) {
      valid = false;
      alasanInvalid = 'Nama PIC kosong';
    } else if (!instansiNama) {
      valid = false;
      alasanInvalid = 'Nama Sekolah / Posyandu kosong';
    }

    return {
      rowIndex: idx + 1,
      item: {
        nama,
        instansiId: matchedInst?.id || '',
        instansiNama,
        jenis,
        jabatan: jabatan || (jenis === 'Posyandu' ? 'Kader Posyandu' : 'PIC Sekolah'),
        noHp: noHp || '-',
        alamat: alamat || matchedInst?.alamat || '',
        catatan,
      },
      isUpdate,
      valid,
      alasanInvalid,
    };
  });
}

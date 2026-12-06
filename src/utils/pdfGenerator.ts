import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DataLimbah,
  Driver,
  InstansiPenerima,
  KATEGORI_LIMBAH_LIST,
  KATEGORI_SASARAN_LIST,
  KategoriLimbahKey,
  PenerimaIndividu,
  PenerimaanBarang,
  PicKontak,
  PopRecord,
  ProfilSppg,
  SuratJalan,
  SuratResmi,
  hitungPorsiDariRincian,
} from '../types/sipkj';
import {
  formatAngka,
  formatBulanTahunID,
  formatDesimal,
  formatHariTanggalID,
  formatTanggalID,
  formatTanggalSlash,
  todayISO,
} from './formatters';

type JsPdfWithAutoTable = jsPDF & { lastAutoTable?: { finalY: number } };

// Palet Resmi Hitam-Putih & Abu Muda untuk Dokumen Administrasi (Hemat Tinta & Siap Cetak)
const HEADER_BG: [number, number, number] = [229, 231, 235]; // #E5E7EB — abu muda untuk header tabel & bagian penting
const TINT_BG: [number, number, number] = [243, 244, 246]; // #F3F4F6 — abu sangat muda untuk total / grup wilayah
const WHITE_BG: [number, number, number] = [255, 255, 255]; // #FFFFFF — isi tabel putih bersih
const INK_BLACK: [number, number, number] = [17, 24, 39]; // #111827 — teks hitam resmi
const INK_MUTED: [number, number, number] = [75, 85, 99]; // #4B5563 — teks sekunder / alamat
const BORDER_GRAY: [number, number, number] = [156, 163, 175]; // #9CA3AF — garis tabel jelas saat cetak
const BORDER_TABLE: [number, number, number] = [31, 41, 55]; // #1F2937 — garis grid solid & tegas agar tidak hilang

function drawCellGridBorder(
  doc: jsPDF,
  cell: { x: number; y: number; width: number; height: number }
) {
  doc.setDrawColor(...BORDER_TABLE);
  doc.setLineWidth(0.3);
  doc.rect(cell.x, cell.y, cell.width, cell.height, 'S');
}

function drawDefaultEmblem(doc: jsPDF, x: number, y: number, size: number) {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const r = size / 2;
  doc.setFillColor(31, 41, 55);
  doc.circle(cx, cy, r, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.45);
  doc.circle(cx, cy, r - 1.3, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(255, 255, 255);
  doc.text('BGN', cx, cy - 0.4, { align: 'center' });
  doc.setFontSize(4.6);
  doc.setTextColor(229, 231, 235);
  doc.text('SPPG', cx, cy + 3.2, { align: 'center' });
}

function getImageFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' {
  const head = dataUrl.slice(0, 32).toLowerCase();
  if (head.includes('image/jpeg') || head.includes('image/jpg')) return 'JPEG';
  if (head.includes('image/webp')) return 'WEBP';
  return 'PNG';
}

function drawAspectImage(
  doc: jsPDF,
  dataUrl: string,
  boxX: number,
  boxY: number,
  maxW: number,
  maxH: number,
  align: 'left' | 'center' | 'right' = 'center'
): { width: number; height: number } | null {
  try {
    const fmt = getImageFormat(dataUrl);
    const props = doc.getImageProperties(dataUrl);
    const natW = props?.width || maxW;
    const natH = props?.height || maxH;
    const scale = Math.min(maxW / natW, maxH / natH);
    const drawW = natW * scale;
    const drawH = natH * scale;
    const drawX =
      align === 'right'
        ? boxX + (maxW - drawW)
        : align === 'center'
          ? boxX + (maxW - drawW) / 2
          : boxX;
    const drawY = boxY + (maxH - drawH) / 2;
    doc.addImage(dataUrl, fmt, drawX, drawY, drawW, drawH);
    return { width: drawW, height: drawH };
  } catch {
    return null;
  }
}

function drawKopSuratBlock(
  doc: JsPdfWithAutoTable,
  profil: ProfilSppg,
  startY = 10,
  compact = false
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const leftMaxW = compact ? 18 : 21;
  const leftMaxH = compact ? 17 : 20;
  const rightMaxW = compact ? 25 : 29;
  const rightMaxH = compact ? 17 : 20;

  // Hitung lebar teks tengah agar simetris dan tidak pernah bertabrakan dengan logo kiri/kanan
  const sideGuard = Math.max(leftMaxW, rightMaxW) + 5;
  const centerX = pageWidth / 2;
  const centerTextMaxW = Math.max(104, pageWidth - (marginX + sideGuard) * 2);

  interface KopLineSpec {
    lines: string[];
    fontStyle: 'normal' | 'bold';
    fontSize: number;
    color: [number, number, number];
    lineH: number;
    gapAfter: number;
  }

  const specs: KopLineSpec[] = [];
  const pushSpec = (
    raw: string,
    fontStyle: 'normal' | 'bold',
    fontSize: number,
    color: [number, number, number],
    lineH: number,
    gapAfter: number
  ) => {
    const clean = raw.trim();
    if (!clean) return;
    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(clean, centerTextMaxW) as string[];
    specs.push({ lines, fontStyle, fontSize, color, lineH, gapAfter });
  };

  pushSpec('BADAN GIZI NASIONAL', 'normal', compact ? 8.5 : 9.5, INK_BLACK, compact ? 3.4 : 4.0, 0.4);
  pushSpec(
    (profil.subJudulKop || 'SATUAN PEMENUHAN PELAYANAN GIZI (SPPG)').toUpperCase(),
    'normal',
    compact ? 8.3 : 9.2,
    INK_BLACK,
    compact ? 3.4 : 3.9,
    0.6
  );
  pushSpec(
    profil.namaInstansi.toUpperCase(),
    'bold',
    compact ? 10.6 : 12.2,
    INK_BLACK,
    compact ? 4.2 : 4.9,
    0.6
  );
  const idSppg = (profil.idSppg || profil.nipKepala || '-').trim();
  pushSpec(`ID SPPG : ${idSppg}`, 'bold', compact ? 8.2 : 9.0, INK_BLACK, compact ? 3.4 : 3.9, 0.5);
  if (profil.namaYayasan) {
    pushSpec(
      profil.namaYayasan.toUpperCase(),
      'bold',
      compact ? 8.6 : 9.6,
      INK_BLACK,
      compact ? 3.6 : 4.2,
      0.5
    );
  }
  pushSpec(profil.alamat, 'normal', compact ? 7.8 : 8.5, INK_MUTED, compact ? 3.3 : 3.8, 0);

  const totalTextH = specs.reduce(
    (acc, item) => acc + item.lines.length * item.lineH + item.gapAfter,
    0
  );
  const hasRightLogo = Boolean(profil.logoKananDataUrl);
  const blockH = Math.max(totalTextH, leftMaxH, hasRightLogo ? rightMaxH : 0);

  // Gambar Logo Kiri (terpusat secara vertikal terhadap tinggi blok Kop)
  const leftLogoY = startY + (blockH - leftMaxH) / 2;
  if (profil.logoDataUrl) {
    const res = drawAspectImage(
      doc,
      profil.logoDataUrl,
      marginX,
      leftLogoY,
      leftMaxW,
      leftMaxH,
      'left'
    );
    if (!res) {
      drawDefaultEmblem(doc, marginX, leftLogoY + 0.5, compact ? 16 : 18);
    }
  } else {
    drawDefaultEmblem(doc, marginX, leftLogoY + 0.5, compact ? 16 : 18);
  }

  // Gambar Logo Kanan (terpusat secara vertikal terhadap tinggi blok Kop)
  if (profil.logoKananDataUrl) {
    const rightLogoY = startY + (blockH - rightMaxH) / 2;
    drawAspectImage(
      doc,
      profil.logoKananDataUrl,
      pageWidth - marginX - rightMaxW,
      rightLogoY,
      rightMaxW,
      rightMaxH,
      'right'
    );
  }

  // Render seluruh teks Kop Surat secara rapi tanpa pernah bertumpuk
  let textY = startY + (blockH - totalTextH) / 2 + (compact ? 2.6 : 3.1);
  specs.forEach((spec) => {
    doc.setFont('helvetica', spec.fontStyle);
    doc.setFontSize(spec.fontSize);
    doc.setTextColor(...spec.color);
    spec.lines.forEach((ln) => {
      doc.text(ln, centerX, textY, { align: 'center' });
      textY += spec.lineH;
    });
    textY += spec.gapAfter;
  });

  // Garis pemisah Kop Surat ganda (hitam resmi)
  const lineY = startY + blockH + (compact ? 2.2 : 3.0);
  doc.setDrawColor(...INK_BLACK);
  doc.setLineWidth(0.75);
  doc.line(marginX, lineY, pageWidth - marginX, lineY);
  doc.setLineWidth(0.25);
  doc.line(marginX, lineY + 1.1, pageWidth - marginX, lineY + 1.1);

  return lineY + (compact ? 5.2 : 7.0);
}

function drawKopWerasariBlock(
  doc: JsPdfWithAutoTable,
  profil: ProfilSppg,
  startY = 10,
  compact = false
): number {
  const werasariProfil: ProfilSppg = {
    ...profil,
    subJudulKop: 'SATUAN PEMENUHAN PELAYANAN GIZI (SPPG)',
    namaInstansi: 'SPPG WERASARI',
    idSppg: profil.idSppg || 'GGT329QB',
    namaYayasan: profil.namaYayasan || 'YAYASAN DARMA BANDHAWA KULINARI',
    alamat: 'Blok Senin RT. 001 RW. 003 Desa Werasari Kec. Malausma Kab. Majalengka',
  };
  return drawKopSuratBlock(doc, werasariProfil, startY, compact);
}

function addKopSurat(
  doc: JsPdfWithAutoTable,
  profil: ProfilSppg,
  judulDokumen?: string,
  subJudul?: string,
  useWerasariKop = false
): number {
  let y = useWerasariKop
    ? drawKopWerasariBlock(doc, profil, 10, false)
    : drawKopSuratBlock(doc, profil, 10, false);
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;
  const maxTitleW = pageWidth - 32;

  if (judulDokumen) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...INK_BLACK);
    const titleLines = doc.splitTextToSize(judulDokumen.toUpperCase(), maxTitleW) as string[];
    titleLines.forEach((ln) => {
      doc.text(ln, centerX, y, { align: 'center' });
      y += 4.8;
    });
  }
  if (subJudul) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(...INK_MUTED);
    const subLines = doc.splitTextToSize(subJudul, maxTitleW) as string[];
    subLines.forEach((ln) => {
      doc.text(ln, centerX, y, { align: 'center' });
      y += 4.2;
    });
    y += 1.5;
  }
  return y + 2;
}

function addTandaTanganKepala(
  doc: JsPdfWithAutoTable,
  profil: ProfilSppg,
  startY: number,
  tanggalStr?: string,
  showTanggal = true
) {
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = startY + 6;
  if (y + 34 > pageHeight - 10) {
    doc.addPage();
    y = 20;
  }
  const xRight = pageWidth - 68;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...INK_BLACK);
  if (showTanggal) {
    doc.text(`${profil.kota}, ${formatTanggalID(tanggalStr || todayISO())}`, xRight, y);
    doc.text('Kepala SPPG,', xRight, y + 5.0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(profil.kepalaSppg, xRight, y + 23.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    if (profil.nipKepala) {
      doc.text(`ID/NIP. ${profil.nipKepala}`, xRight, y + 28.0);
    }
  } else {
    doc.text('Kepala SPPG,', xRight, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(profil.kepalaSppg, xRight, y + 19.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    if (profil.nipKepala) {
      doc.text(`ID/NIP. ${profil.nipKepala}`, xRight, y + 24.0);
    }
  }
}

function drawSectionHeading(doc: JsPdfWithAutoTable, title: string, y: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y + 24 > pageHeight - 14) {
    doc.addPage();
    y = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.2);
  doc.setTextColor(...INK_BLACK);
  doc.text(title, 14, y);
  return y + 2.8;
}

// =========================================================================
// 1. DATA PM — FORMAT RESMI MONOKROM DENGAN GARIS TABEL LENGKAP & TK TERPISAH
// =========================================================================
export function exportPenerimaManfaatPDF(
  profil: ProfilSppg,
  instansiList: InstansiPenerima[],
  individuList: PenerimaIndividu[]
) {
  const doc: JsPdfWithAutoTable = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const sekolahList = instansiList.filter((i) => i.jenis === 'Sekolah');
  const posyanduList = instansiList.filter((i) => i.jenis === 'Posyandu');

  let y = addKopSurat(
    doc,
    profil,
    'LAPORAN REKAPITULASI DATA PENERIMA MANFAAT',
    `Sekolah, Posyandu & Kebutuhan Porsi  ·  Per Tanggal: ${formatTanggalID(todayISO())}`
  );

  // Hitung metrik Sekolah (TK dipisah tegas dari SD 1-3 dan dari Balita)
  let secTkTotal = 0;
  let secSd13Total = 0;
  let secBesarSiswaTotal = 0;
  let secGuruTotal = 0;
  const sekolahGroups = new Map<string, InstansiPenerima[]>();
  sekolahList.forEach((inst) => {
    const w = (inst.wilayah || profil.kota || 'UMUM').toUpperCase();
    const arr = sekolahGroups.get(w) ?? [];
    arr.push(inst);
    sekolahGroups.set(w, arr);
  });

  const sekolahBody: (
    | string
    | number
    | { content: string | number; colSpan?: number; styles?: Record<string, unknown> }
  )[][] = [];
  let secNo = 1;
  sekolahGroups.forEach((items, wilayahName) => {
    sekolahBody.push([
      {
        content: `WILAYAH: ${wilayahName}`,
        colSpan: 6,
        styles: {
          halign: 'left',
          fontStyle: 'bold',
          fillColor: TINT_BG,
          textColor: INK_BLACK,
          cellPadding: { top: 2, bottom: 2, left: 3, right: 3 },
        },
      },
    ]);
    items.forEach((inst) => {
      const tk = inst.rincian.TK || 0;
      const sd13 = inst.rincian.SD_1_3 || 0;
      const pk = tk + sd13;
      const besarSiswa =
        (inst.rincian.SD_4_6 || 0) + (inst.rincian.MTS_SMP || 0) + (inst.rincian.SMA_SMK_MA || 0);
      const guru = inst.rincian.GURU || 0;
      const jumlah = pk + besarSiswa + guru;
      secTkTotal += tk;
      secSd13Total += sd13;
      secBesarSiswaTotal += besarSiswa;
      secGuruTotal += guru;

      sekolahBody.push([
        secNo++,
        inst.nama,
        pk > 0 ? formatAngka(pk) : '-',
        besarSiswa > 0 ? formatAngka(besarSiswa) : '-',
        guru > 0 ? formatAngka(guru) : '-',
        formatAngka(jumlah),
      ]);
    });
  });
  const secKecilTotal = secTkTotal + secSd13Total;
  const secGrandTotal = secKecilTotal + secBesarSiswaTotal + secGuruTotal;

  // Hitung metrik Posyandu
  let posBalitaTotal = 0;
  let posBumilTotal = 0;
  let posBusuiTotal = 0;
  const posGroups = new Map<string, InstansiPenerima[]>();
  posyanduList.forEach((inst) => {
    const w = (inst.wilayah || profil.kota || 'UMUM').toUpperCase();
    const arr = posGroups.get(w) ?? [];
    arr.push(inst);
    posGroups.set(w, arr);
  });

  const posBody: (
    | string
    | number
    | { content: string | number; colSpan?: number; styles?: Record<string, unknown> }
  )[][] = [];
  let posNo = 1;
  posGroups.forEach((items, wilayahName) => {
    posBody.push([
      {
        content: `WILAYAH: ${wilayahName}`,
        colSpan: 6,
        styles: {
          halign: 'left',
          fontStyle: 'bold',
          fillColor: TINT_BG,
          textColor: INK_BLACK,
          cellPadding: { top: 2, bottom: 2, left: 3, right: 3 },
        },
      },
    ]);
    items.forEach((inst) => {
      const balita = inst.rincian.BALITA || 0;
      const bumil = inst.rincian.BUMIL || 0;
      const busui = inst.rincian.BUSUI || 0;
      const jumlah = balita + bumil + busui;
      posBalitaTotal += balita;
      posBumilTotal += bumil;
      posBusuiTotal += busui;

      posBody.push([
        posNo++,
        inst.nama,
        balita > 0 ? formatAngka(balita) : '-',
        bumil > 0 ? formatAngka(bumil) : '-',
        busui > 0 ? formatAngka(busui) : '-',
        formatAngka(jumlah),
      ]);
    });
  });
  const posGrandTotal = posBalitaTotal + posBumilTotal + posBusuiTotal;

  const porsiBesarSekolah = secBesarSiswaTotal + secGuruTotal;
  const totalSiswa = secKecilTotal + secBesarSiswaTotal;
  const totalPorsiKecil = secKecilTotal + posBalitaTotal;
  const totalPorsiBesar = porsiBesarSekolah + posBumilTotal + posBusuiTotal;
  const totalPm = totalPorsiKecil + totalPorsiBesar;

  // Executive KPI Summary Strip (182mm total)
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    head: [['TOTAL PENERIMA MANFAAT', 'TOTAL PORSI BESAR (PB)', 'TOTAL PORSI KECIL (PK)', 'UNIT LAYANAN']],
    body: [
      [
        `${formatAngka(totalPm)} Jiwa`,
        `${formatAngka(totalPorsiBesar)} Porsi`,
        `${formatAngka(totalPorsiKecil)} Porsi`,
        `${sekolahList.length} Sekolah · ${posyanduList.length} Posyandu`,
      ],
    ],
    headStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      fontSize: 8.2,
      halign: 'center',
      cellPadding: 2.2,
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
    },
    bodyStyles: {
      fillColor: WHITE_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      fontSize: 10,
      halign: 'center',
      cellPadding: 3,
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
    },
    styles: { lineColor: BORDER_TABLE, lineWidth: 0.3 },
    columnStyles: {
      0: { cellWidth: 45 },
      1: { cellWidth: 45 },
      2: { cellWidth: 45 },
      3: { cellWidth: 47 },
    },
    didDrawCell(data) {
      drawCellGridBorder(doc, data.cell);
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 18) + 8;

  // Section I: DATA SEKOLAH (182mm total — kolom ringkas: NO, NAMA SEKOLAH, PK, PB, GURU, TOTAL)
  y = drawSectionHeading(doc, 'I. DATA PENERIMA MANFAAT — SEKOLAH', y);
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    head: [
      [
        { content: 'NO', rowSpan: 2 },
        { content: 'NAMA SEKOLAH', rowSpan: 2 },
        { content: 'JUMLAH PENERIMA MANFAAT', colSpan: 3 },
        { content: 'TOTAL', rowSpan: 2 },
      ],
      ['PK', 'PB', 'GURU'],
    ],
    body:
      sekolahBody.length > 0
        ? sekolahBody
        : [[{ content: 'Belum ada data sekolah tercatat', colSpan: 6, styles: { halign: 'center' } }]],
    foot: [
      [
        '',
        'TOTAL DATA SEKOLAH',
        formatAngka(secKecilTotal),
        formatAngka(secBesarSiswaTotal),
        formatAngka(secGuruTotal),
        formatAngka(secGrandTotal),
      ],
    ],
    styles: {
      fontSize: 8.8,
      cellPadding: 2.2,
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
      valign: 'middle',
    },
    headStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      fontSize: 8.4,
      halign: 'center',
      valign: 'middle',
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
    },
    footStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'right',
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
    },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center' },
      1: { cellWidth: 75, halign: 'left', fontStyle: 'bold' },
      2: { cellWidth: 24, halign: 'right' },
      3: { cellWidth: 24, halign: 'right' },
      4: { cellWidth: 24, halign: 'right' },
      5: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
    },
    didDrawCell(data) {
      drawCellGridBorder(doc, data.cell);
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 40) + 9;

  // Section II: DATA POSYANDU (182mm total)
  y = drawSectionHeading(doc, 'II. DATA PENERIMA MANFAAT — POSYANDU (3B)', y);
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    head: [
      [
        { content: 'NO', rowSpan: 2 },
        { content: 'NAMA POSYANDU', rowSpan: 2 },
        { content: 'JUMLAH PENERIMA MANFAAT', colSpan: 3 },
        { content: 'TOTAL PM', rowSpan: 2 },
      ],
      ['BALITA (PK)', 'BUMIL (PB)', 'BUSUI (PB)'],
    ],
    body:
      posBody.length > 0
        ? posBody
        : [[{ content: 'Belum ada data posyandu tercatat', colSpan: 6, styles: { halign: 'center' } }]],
    foot: [
      [
        '',
        'TOTAL DATA POSYANDU',
        formatAngka(posBalitaTotal),
        formatAngka(posBumilTotal),
        formatAngka(posBusuiTotal),
        formatAngka(posGrandTotal),
      ],
    ],
    styles: {
      fontSize: 8.8,
      cellPadding: 2.2,
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
      valign: 'middle',
    },
    headStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      fontSize: 8.4,
      halign: 'center',
      valign: 'middle',
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
    },
    footStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'right',
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
    },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center' },
      1: { cellWidth: 69, halign: 'left', fontStyle: 'bold' },
      2: { cellWidth: 26, halign: 'right' },
      3: { cellWidth: 26, halign: 'right' },
      4: { cellWidth: 26, halign: 'right' },
      5: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
    },
    didDrawCell(data) {
      drawCellGridBorder(doc, data.cell);
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 40) + 9;

  // Section III: RINGKASAN KATEGORI & KEBUTUHAN PORSI (TK dan Balita dipisah jelas)
  y = drawSectionHeading(doc, 'III. RINGKASAN KATEGORI SASARAN & KEBUTUHAN PORSI', y);
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    head: [['RINCIAN SASARAN POSYANDU', 'JUMLAH', 'RINCIAN SASARAN SEKOLAH', 'JUMLAH']],
    body: [
      ['Balita (Posyandu - Porsi Kecil)', formatAngka(posBalitaTotal), 'Siswa TK (Sekolah - Porsi Kecil)', formatAngka(secTkTotal)],
      ['Ibu Hamil / Bumil (Porsi Besar)', formatAngka(posBumilTotal), 'Siswa SD Kelas 1-3 (Porsi Kecil)', formatAngka(secSd13Total)],
      ['Ibu Menyusui / Busui (Porsi Besar)', formatAngka(posBusuiTotal), 'Siswa SD 4-6 / SMP / SMA (Porsi Besar)', formatAngka(secBesarSiswaTotal)],
      ['Total 3B (Posyandu)', formatAngka(posGrandTotal), 'Tendik / Guru (Porsi Besar)', formatAngka(secGuruTotal)],
      ['Subtotal Porsi Kecil Posyandu', formatAngka(posBalitaTotal), 'Total Siswa Sekolah', formatAngka(totalSiswa)],
      [
        { content: 'TOTAL PORSI KECIL (PK)', styles: { fontStyle: 'bold', fillColor: TINT_BG, textColor: INK_BLACK } },
        { content: `${formatAngka(totalPorsiKecil)} Porsi`, styles: { fontStyle: 'bold', fillColor: TINT_BG, textColor: INK_BLACK } },
        { content: 'TOTAL PORSI BESAR (PB)', styles: { fontStyle: 'bold', fillColor: TINT_BG, textColor: INK_BLACK } },
        { content: `${formatAngka(totalPorsiBesar)} Porsi`, styles: { fontStyle: 'bold', fillColor: TINT_BG, textColor: INK_BLACK } },
      ],
      [
        {
          content: 'TOTAL KESELURUHAN PENERIMA MANFAAT (PM)',
          colSpan: 3,
          styles: { fontStyle: 'bold', fillColor: HEADER_BG, textColor: INK_BLACK, fontSize: 9.5, halign: 'left' },
        },
        {
          content: `${formatAngka(totalPm)} Jiwa`,
          styles: { fontStyle: 'bold', fillColor: HEADER_BG, textColor: INK_BLACK, fontSize: 9.5, halign: 'right' },
        },
      ],
    ],
    styles: {
      fontSize: 8.8,
      cellPadding: 2.4,
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
    },
    headStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      fontSize: 8.5,
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
    },
    columnStyles: {
      0: { cellWidth: 64, halign: 'left' },
      1: { cellWidth: 27, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 64, halign: 'left' },
      3: { cellWidth: 27, halign: 'right', fontStyle: 'bold' },
    },
    didDrawCell(data) {
      drawCellGridBorder(doc, data.cell);
    },
  });

  const afterRecapY = doc.lastAutoTable?.finalY ?? y + 40;

  if (individuList.length > 0) {
    doc.addPage();
    const yInd = addKopSurat(
      doc,
      profil,
      'LAMPIRAN DATA PENERIMA MANFAAT (BY NAME BY ADDRESS)',
      `Total Terdaftar: ${formatAngka(individuList.length)} Jiwa`
    );
    autoTable(doc, {
      startY: yInd,
      theme: 'grid',
      head: [['No', 'Nama Lengkap', 'NIK / NISN', 'Sekolah / Posyandu', 'Sasaran', 'Porsi', 'Alamat']],
      body: individuList.map((item, i) => [
        i + 1,
        item.nama,
        item.nikNisn || '-',
        item.namaInstansi,
        KATEGORI_SASARAN_LIST.find((k) => k.kode === item.kategori)?.label || item.kategori,
        item.jenisPorsi,
        item.alamat || '-',
      ]),
      styles: {
        fontSize: 8.2,
        cellPadding: 2.1,
        lineColor: BORDER_TABLE,
        lineWidth: 0.3,
        textColor: INK_BLACK,
        fillColor: WHITE_BG,
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 9 },
        1: { cellWidth: 36, fontStyle: 'bold' },
        2: { cellWidth: 27 },
        3: { cellWidth: 36 },
        4: { cellWidth: 26 },
        5: { halign: 'center', cellWidth: 18, fontStyle: 'bold' },
        6: { cellWidth: 30 },
      },
      headStyles: {
        fillColor: HEADER_BG,
        textColor: INK_BLACK,
        fontStyle: 'bold',
        lineColor: BORDER_TABLE,
        lineWidth: 0.3,
      },
      margin: { left: 14, right: 14 },
      didDrawCell(data) {
        drawCellGridBorder(doc, data.cell);
      },
    });
    addTandaTanganKepala(doc, profil, doc.lastAutoTable?.finalY ?? 120);
  } else {
    addTandaTanganKepala(doc, profil, afterRecapY);
  }

  doc.save(`Data-PM-${profil.namaInstansi.replace(/\s+/g, '-')}-${todayISO()}.pdf`);
}

// =========================================================================
// 1B. DATA PM BNBA — A4 PORTRAIT RAPIH (SEMUA ATAU PER INSTANSI)
// =========================================================================
export function exportBnbaListPDF(
  profil: ProfilSppg,
  individuList: PenerimaIndividu[],
  scopeLabel?: string
) {
  const doc: JsPdfWithAutoTable = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const totalBesar = individuList.filter((i) => i.jenisPorsi === 'Besar').length;
  const totalKecil = individuList.filter((i) => i.jenisPorsi === 'Kecil').length;

  let y = addKopSurat(
    doc,
    profil,
    'DATA PENERIMA MANFAAT (BY NAME BY ADDRESS)',
    `${scopeLabel ? `${scopeLabel}  ·  ` : ''}Per Tanggal: ${formatTanggalID(todayISO())}`,
    true
  );

  // Summary strip (182mm)
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    head: [['TOTAL TERDAFTAR (BNBA)', 'PORSI BESAR (PB)', 'PORSI KECIL (PK)']],
    body: [[`${formatAngka(individuList.length)} Jiwa`, `${formatAngka(totalBesar)} Jiwa`, `${formatAngka(totalKecil)} Jiwa`]],
    headStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontSize: 8.5,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2,
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
    },
    bodyStyles: {
      fillColor: WHITE_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      fontSize: 10,
      halign: 'center',
      cellPadding: 2.6,
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
    },
    styles: { lineColor: BORDER_TABLE, lineWidth: 0.3 },
    columnStyles: {
      0: { cellWidth: 62 },
      1: { cellWidth: 60 },
      2: { cellWidth: 60 },
    },
    didDrawCell(data) {
      drawCellGridBorder(doc, data.cell);
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 18) + 6;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    head: [['No', 'Nama Lengkap', 'NIK / NISN', 'Sekolah / Posyandu', 'Sasaran', 'Jenis Porsi', 'Alamat Lengkap']],
    body:
      individuList.length > 0
        ? individuList.map((item, i) => [
            i + 1,
            item.nama,
            item.nikNisn || '-',
            item.namaInstansi,
            KATEGORI_SASARAN_LIST.find((k) => k.kode === item.kategori)?.label || item.kategori,
            `Porsi ${item.jenisPorsi}`,
            item.alamat || '-',
          ])
        : [[{ content: 'Belum ada data penerima manfaat BNBA.', colSpan: 7, styles: { halign: 'center' } }]],
    styles: {
      fontSize: 8.2,
      cellPadding: 2.1,
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
      valign: 'middle',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { cellWidth: 37, fontStyle: 'bold' },
      2: { cellWidth: 27 },
      3: { cellWidth: 36 },
      4: { cellWidth: 26 },
      5: { halign: 'center', cellWidth: 19, fontStyle: 'bold' },
      6: { cellWidth: 28 },
    },
    headStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      fontSize: 8.5,
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
    },
    margin: { left: 14, right: 14 },
    didDrawCell(data) {
      drawCellGridBorder(doc, data.cell);
    },
  });

  addTandaTanganKepala(doc, profil, doc.lastAutoTable?.finalY ?? 120);
  const suffix = scopeLabel ? scopeLabel.replace(/\s+/g, '-') : todayISO();
  doc.save(`Data-PM-BNBA-${suffix}.pdf`);
}

// =========================================================================
// 1C. FORMULIR BNBA PER SEKOLAH & PER POSYANDU (FORMAT BGN SESUAI GODAYA_PIK)
// =========================================================================
export function exportBnbaByInstansiPDF(
  profil: ProfilSppg,
  instansi: InstansiPenerima,
  individuList: PenerimaIndividu[],
  picList: PicKontak[] = []
) {
  const doc: JsPdfWithAutoTable = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  // Cocokkan data BNBA milik instansi ini (by id atau case-insensitive namaInstansi)
  const instNamaLower = instansi.nama.trim().toLowerCase();
  const scopedIndividu = individuList.filter(
    (ind) =>
      (ind.instansiId && ind.instansiId === instansi.id) ||
      ind.namaInstansi.trim().toLowerCase() === instNamaLower
  );

  // Cari PIC / Kader terkait
  const picObj = picList.find(
    (p) =>
      (p.instansiId && p.instansiId === instansi.id) ||
      p.instansiNama.trim().toLowerCase() === instNamaLower
  );
  const picNama = (picObj?.nama || instansi.picNama || '-').trim();
  const picHp = (picObj?.noHp || instansi.picHp || '-').trim();
  const wilayahStr = (instansi.wilayah || profil.kota || '').trim();
  const alamatBaris = [
    instansi.alamat || '-',
    wilayahStr ? `Desa/Kelurahan ${wilayahStr}; Kab./Kota ${profil.kota || 'Majalengka'}` : '',
    'Provinsi Jawa Barat',
  ]
    .filter(Boolean)
    .join('\n');

  // Header Halaman 1: Kop Surat SPPG WERASARI
  let y = drawKopWerasariBlock(doc, profil, 10, false);

  const isPosyandu = instansi.jenis === 'Posyandu';
  const formTitle = isPosyandu
    ? 'FORMULIR PENDATAAN PENERIMA MANFAAT MBG IBU HAMIL, IBU MENYUSUI DAN BALITA'
    : 'FORMULIR PENDATAAN PENERIMA MANFAAT MBG PESERTA DIDIK DAN PENDIDIK';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...INK_BLACK);
  const titleLines = doc.splitTextToSize(formTitle, pageWidth - marginX * 2) as string[];
  titleLines.forEach((ln) => {
    doc.text(ln, pageWidth / 2, y, { align: 'center' });
    y += 5;
  });
  y += 2;

  // Section A. IDENTITAS
  const identityRows: [string, string][] = isPosyandu
    ? [
        ['Nama Posyandu', instansi.nama.toUpperCase()],
        ['ID Posyandu', instansi.kodeInstansi || '-'],
        ['Alamat Posyandu', alamatBaris],
        ['Nama Kader', picNama.toUpperCase()],
        ['Nomor HP Kader', picHp],
        ['SPPG Penyalur', profil.namaInstansi.toUpperCase()],
        [
          'Tanggal Mulai Menerima MBG',
          instansi.tanggalMulaiMbg ? formatTanggalID(instansi.tanggalMulaiMbg) : formatTanggalID(todayISO()),
        ],
        ['Titik/Lokasi Penyaluran MBG', instansi.titikLokasi || instansi.alamat || '-'],
        ['Waktu/Jadwal Penerimaan MBG', instansi.jadwalPenerimaan || '09:00'],
      ]
    : [
        ['Nama Sekolah', instansi.nama.toUpperCase()],
        ['NPSN / ID Sekolah', instansi.kodeInstansi || '-'],
        ['Alamat Sekolah', alamatBaris],
        ['Nama PIC / Kepala Sekolah', picNama.toUpperCase()],
        ['Nomor HP PIC', picHp],
        ['SPPG Penyalur', profil.namaInstansi.toUpperCase()],
        [
          'Tanggal Mulai Menerima MBG',
          instansi.tanggalMulaiMbg ? formatTanggalID(instansi.tanggalMulaiMbg) : formatTanggalID(todayISO()),
        ],
        ['Titik/Lokasi Penyaluran MBG', instansi.titikLokasi || instansi.alamat || '-'],
        ['Waktu/Jadwal Penerimaan MBG', instansi.jadwalPenerimaan || '08:00'],
      ];

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    head: [
      [
        {
          content: isPosyandu
            ? 'A. IDENTITAS POSYANDU DAN INFORMASI PENYALURAN'
            : 'A. IDENTITAS SEKOLAH DAN INFORMASI PENYALURAN',
          colSpan: 2,
          styles: { halign: 'left', fillColor: HEADER_BG, textColor: INK_BLACK, fontStyle: 'bold', fontSize: 9.2 },
        },
      ],
    ],
    body: identityRows,
    styles: {
      fontSize: 8.8,
      cellPadding: { top: 2.0, bottom: 2.0, left: 2.5, right: 2.5 },
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
      valign: 'middle',
    },
    columnStyles: {
      0: { cellWidth: 62, halign: 'left' },
      1: { cellWidth: 120, halign: 'left' },
    },
    didDrawCell(data) {
      drawCellGridBorder(doc, data.cell);
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 65) + 6;

  // Hitung item per kategori BNBA
  const bumilItems = scopedIndividu.filter((i) => i.kategori === 'BUMIL');
  const busuiItems = scopedIndividu.filter((i) => i.kategori === 'BUSUI');
  const balitaItems = scopedIndividu.filter((i) => i.kategori === 'BALITA');

  const tkItems = scopedIndividu.filter((i) => i.kategori === 'TK');
  const sd13Items = scopedIndividu.filter((i) => i.kategori === 'SD_1_3');
  const sd46Items = scopedIndividu.filter((i) => i.kategori === 'SD_4_6');
  const smpItems = scopedIndividu.filter((i) => i.kategori === 'MTS_SMP');
  const smaItems = scopedIndividu.filter((i) => i.kategori === 'SMA_SMK_MA');
  const guruItems = scopedIndividu.filter((i) => i.kategori === 'GURU');

  // Section B. REKAPITULASI
  const recapRows: (string | { content: string; styles?: Record<string, unknown> })[][] = [];
  const lampiranLabels: string[] = [];

  if (isPosyandu) {
    const jmlBumil = bumilItems.length;
    const jmlBusui = busuiItems.length;
    const jmlBalita = balitaItems.length;
    const totalBnba = jmlBumil + jmlBusui + jmlBalita;
    recapRows.push(['Jumlah Ibu Hamil', `${formatAngka(jmlBumil)} orang`]);
    recapRows.push(['Jumlah Ibu Menyusui', `${formatAngka(jmlBusui)} orang`]);
    recapRows.push(['Jumlah Balita', `${formatAngka(jmlBalita)} orang`]);
    recapRows.push([
      { content: 'Total Penerima Manfaat', styles: { fontStyle: 'bold', fillColor: TINT_BG } },
      { content: `${formatAngka(totalBnba)} orang`, styles: { fontStyle: 'bold', fillColor: TINT_BG } },
    ]);
    lampiranLabels.push(
      'Lampiran A. Data Penerima Manfaat Ibu Hamil',
      'Lampiran B. Data Penerima Manfaat Ibu Menyusui',
      'Lampiran C. Data Penerima Manfaat Balita'
    );
  } else {
    const schoolCategories = [
      { kode: 'TK', label: 'Jumlah Siswa TK (Porsi Kecil)', lampiran: 'Data Penerima Manfaat Siswa TK', items: tkItems },
      { kode: 'SD_1_3', label: 'Jumlah Siswa SD Kelas 1–3 (Porsi Kecil)', lampiran: 'Data Penerima Manfaat Siswa SD Kelas 1–3', items: sd13Items },
      { kode: 'SD_4_6', label: 'Jumlah Siswa SD Kelas 4–6 (Porsi Besar)', lampiran: 'Data Penerima Manfaat Siswa SD Kelas 4–6', items: sd46Items },
      { kode: 'MTS_SMP', label: 'Jumlah Siswa MTs / SMP (Porsi Besar)', lampiran: 'Data Penerima Manfaat Siswa MTs / SMP', items: smpItems },
      { kode: 'SMA_SMK_MA', label: 'Jumlah Siswa SMA / SMK / MA (Porsi Besar)', lampiran: 'Data Penerima Manfaat Siswa SMA / SMK / MA', items: smaItems },
      { kode: 'GURU', label: 'Jumlah Guru / Tendik (Porsi Besar)', lampiran: 'Data Penerima Manfaat Guru / Tendik', items: guruItems },
    ];
    const activeCats = schoolCategories.filter((c) => c.items.length > 0);
    if (activeCats.length === 0) {
      recapRows.push(['Jumlah Siswa Porsi Kecil (TK / SD 1–3)', '0 orang']);
      recapRows.push(['Jumlah Siswa Porsi Besar (SD 4–6 / SMP / SMA)', '0 orang']);
      recapRows.push(['Jumlah Guru / Tendik', '0 orang']);
    } else {
      activeCats.forEach((cat, idx) => {
        const letter = String.fromCharCode(65 + idx);
        recapRows.push([cat.label, `${formatAngka(cat.items.length)} orang`]);
        lampiranLabels.push(`Lampiran ${letter}. ${cat.lampiran}`);
      });
    }
    recapRows.push([
      { content: 'Total Penerima Manfaat', styles: { fontStyle: 'bold', fillColor: TINT_BG } },
      { content: `${formatAngka(scopedIndividu.length)} orang`, styles: { fontStyle: 'bold', fillColor: TINT_BG } },
    ]);
  }

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    head: [
      [
        {
          content: 'B. REKAPITULASI JUMLAH PENERIMA MANFAAT',
          colSpan: 2,
          styles: { halign: 'left', fillColor: HEADER_BG, textColor: INK_BLACK, fontStyle: 'bold', fontSize: 9.2 },
        },
      ],
    ],
    body: recapRows,
    styles: {
      fontSize: 8.8,
      cellPadding: { top: 2.0, bottom: 2.0, left: 2.5, right: 2.5 },
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
      valign: 'middle',
    },
    columnStyles: {
      0: { cellWidth: 62, halign: 'left' },
      1: { cellWidth: 120, halign: 'left' },
    },
    didDrawCell(data) {
      drawCellGridBorder(doc, data.cell);
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 32) + 6;

  // Daftar Lampiran
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(...INK_BLACK);
  doc.text('Lampiran:', marginX, y);
  y += 4.5;
  lampiranLabels.forEach((lbl) => {
    doc.text('-', marginX + 6, y);
    doc.text(lbl, marginX + 12, y);
    y += 4.5;
  });

  // Dual Signature Block pada Halaman 1
  const pageHeight = doc.internal.pageSize.getHeight();
  let signY = Math.max(y + 10, 212);
  if (signY + 42 > pageHeight - 10) {
    doc.addPage();
    signY = 24;
  }

  const leftSignX = 56;
  const rightSignX = 150;
  const cityLabel = wilayahStr || profil.kota || 'Kramatjaya';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(...INK_BLACK);

  doc.text(isPosyandu ? 'Kader Posyandu,' : 'PIC Sekolah,', leftSignX, signY + 9.2, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(`(${picNama.toUpperCase()})`, leftSignX, signY + 30, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text(`Nomor HP: ${picHp}`, leftSignX, signY + 34.5, { align: 'center' });

  doc.setFontSize(9.2);
  doc.text(`${cityLabel}, ${formatTanggalID(todayISO())}`, rightSignX, signY, { align: 'center' });
  doc.text('Mengetahui,', rightSignX, signY + 4.6, { align: 'center' });
  doc.text(
    isPosyandu ? `Kepala Desa/Lurah* ${cityLabel}` : `Kepala Sekolah ${instansi.nama}`,
    rightSignX,
    signY + 9.2,
    { align: 'center', maxWidth: 82 }
  );
  doc.setFont('helvetica', 'bold');
  doc.text('( ........................................ )', rightSignX, signY + 30, { align: 'center' });

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(...INK_MUTED);
  doc.text('*Coret yang tidak perlu.', marginX, signY + 43);

  // Helper Render Halaman Lampiran (Halaman 2+)
  const renderAppendixTable = (
    bannerTitle: string,
    headers: string[],
    rows: (string | number)[][],
    colWidths: number[],
    emptyMsg: string
  ) => {
    doc.addPage();
    autoTable(doc, {
      startY: 14,
      margin: { left: marginX, right: marginX, top: 14, bottom: 14 },
      theme: 'grid',
      head: [
        [
          {
            content: bannerTitle,
            colSpan: headers.length,
            styles: {
              halign: 'left',
              fillColor: HEADER_BG,
              textColor: INK_BLACK,
              fontStyle: 'bold',
              fontSize: 9.8,
              cellPadding: { top: 2.5, bottom: 2.5, left: 3, right: 3 },
            },
          },
        ],
        headers,
      ],
      body:
        rows.length > 0
          ? rows
          : [[{ content: emptyMsg, colSpan: headers.length, styles: { halign: 'center', fontStyle: 'italic', textColor: INK_MUTED } }]],
      styles: {
        fontSize: 8.5,
        cellPadding: { top: 1.9, bottom: 1.9, left: 2.4, right: 2.4 },
        lineColor: BORDER_TABLE,
        lineWidth: 0.3,
        textColor: INK_BLACK,
        fillColor: WHITE_BG,
        valign: 'middle',
      },
      headStyles: {
        fillColor: WHITE_BG,
        textColor: INK_BLACK,
        fontStyle: 'bold',
        fontSize: 8.6,
        halign: 'center',
        valign: 'middle',
        lineColor: BORDER_TABLE,
        lineWidth: 0.3,
      },
      columnStyles: {
        0: { cellWidth: colWidths[0], halign: 'center' },
        1: { cellWidth: colWidths[1], halign: 'left' },
        2: { cellWidth: colWidths[2], halign: 'left' },
        3: { cellWidth: colWidths[3], halign: 'left' },
        4: { cellWidth: colWidths[4], halign: 'left' },
      },
      didDrawCell(data) {
        drawCellGridBorder(doc, data.cell);
      },
    });
  };

  if (isPosyandu) {
    renderAppendixTable(
      'LAMPIRAN A. DATA PENERIMA MANFAAT IBU HAMIL',
      ['No.', 'Nama Ibu Hamil', 'NIK', 'Usia Ibu Hamil', 'Hari Pertama Haid Terakhir (HPHT)'],
      bumilItems.map((it, idx) => [
        idx + 1,
        it.nama.toUpperCase(),
        it.nikNisn || '-',
        it.usia || '-',
        it.hpht || it.tanggalLahir || '-',
      ]),
      [12, 46, 38, 30, 56],
      'Belum ada data penerima manfaat Ibu Hamil pada posyandu ini.'
    );

    renderAppendixTable(
      'LAMPIRAN B. DATA PENERIMA MANFAAT IBU MENYUSUI',
      ['No.', 'Nama Ibu', 'NIK', 'Nama Anak', 'Tanggal Lahir Anak'],
      busuiItems.map((it, idx) => [
        idx + 1,
        it.nama.toUpperCase(),
        it.nikNisn || '-',
        (it.namaWali || '-').toUpperCase(),
        it.tanggalLahir || '-',
      ]),
      [12, 46, 38, 44, 42],
      'Belum ada data penerima manfaat Ibu Menyusui pada posyandu ini.'
    );

    renderAppendixTable(
      'LAMPIRAN C. DATA PENERIMA MANFAAT BALITA',
      ['No.', 'Nama Balita', 'NIK', 'Tanggal Lahir Balita', 'Nama Ibu/Wali'],
      balitaItems.map((it, idx) => [
        idx + 1,
        it.nama.toUpperCase(),
        it.nikNisn || '-',
        it.tanggalLahir || '-',
        (it.namaWali || it.alamat || '-').toUpperCase(),
      ]),
      [12, 46, 38, 40, 46],
      'Belum ada data penerima manfaat Balita pada posyandu ini.'
    );
  } else {
    const schoolCategories = [
      { label: 'SISWA TK (PORSI KECIL)', items: tkItems },
      { label: 'SISWA SD KELAS 1–3 (PORSI KECIL)', items: sd13Items },
      { label: 'SISWA SD KELAS 4–6 (PORSI BESAR)', items: sd46Items },
      { label: 'SISWA MTs / SMP (PORSI BESAR)', items: smpItems },
      { label: 'SISWA SMA / SMK / MA (PORSI BESAR)', items: smaItems },
      { label: 'GURU / TENDIK (PORSI BESAR)', items: guruItems },
    ];
    const activeCats = schoolCategories.filter((c) => c.items.length > 0);
    if (activeCats.length === 0) {
      renderAppendixTable(
        'LAMPIRAN A. DATA PENERIMA MANFAAT SEKOLAH',
        ['No.', 'Nama Lengkap', 'NIK / NISN', 'Kelompok / Kelas', 'Alamat'],
        [],
        [12, 48, 36, 36, 50],
        'Belum ada data penerima manfaat BNBA pada sekolah ini.'
      );
    } else {
      activeCats.forEach((cat, idx) => {
        const letter = String.fromCharCode(65 + idx);
        renderAppendixTable(
          `LAMPIRAN ${letter}. DATA PENERIMA MANFAAT ${cat.label}`,
          ['No.', 'Nama Lengkap', 'NIK / NISN', 'Tanggal Lahir / Wali', 'Alamat'],
          cat.items.map((it, i) => [
            i + 1,
            it.nama.toUpperCase(),
            it.nikNisn || '-',
            it.tanggalLahir || it.namaWali || '-',
            it.alamat || '-',
          ]),
          [12, 48, 36, 38, 48],
          `Belum ada data pada kategori ${cat.label}.`
        );
      });
    }
  }

  const safeSlug = instansi.nama.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  doc.save(`BNBA-${instansi.jenis}-${safeSlug}-${todayISO()}.pdf`);
}

// =========================================================================
// 2. DATA PENGISIAN POP — FORMAT BARU RAPIH (A4 PORTRAIT)
// =========================================================================
export function exportPopPDF(
  profil: ProfilSppg,
  records: PopRecord[],
  tanggalFilter: string,
  drivers: Driver[] = []
) {
  const doc: JsPdfWithAutoTable = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const findDriverForInstansi = (instansiId: string): string => {
    const drv = drivers.find((d) => d.instansiIds.includes(instansiId));
    return drv ? drv.nama : '-';
  };

  const sekolahRaw = records.filter((r) => r.jenis === 'Sekolah');
  const posyanduRaw = records.filter((r) => r.jenis === 'Posyandu');

  const aggregateByInst = (list: PopRecord[]) => {
    if (tanggalFilter) return list;
    const map = new Map<string, PopRecord>();
    list.forEach((r) => {
      const existing = map.get(r.instansiId);
      if (existing) {
        existing.porsiBesar += r.porsiBesar;
        existing.porsiKecil += r.porsiKecil;
      } else {
        map.set(r.instansiId, { ...r });
      }
    });
    return Array.from(map.values());
  };

  const sekolahRows = aggregateByInst(sekolahRaw);
  const posyanduRows = aggregateByInst(posyanduRaw);

  const sub = tanggalFilter
    ? `Tanggal Distribusi: ${formatTanggalID(tanggalFilter)}`
    : 'Data Pengisian POP Sekolah & Posyandu';
  let currentY = addKopSurat(doc, profil, 'LAPORAN DATA PENGISIAN POP', sub);

  const secPb = sekolahRows.reduce((a, b) => a + b.porsiBesar, 0);
  const secPk = sekolahRows.reduce((a, b) => a + b.porsiKecil, 0);
  const secTotal = secPb + secPk;

  const posPb = posyanduRows.reduce((a, b) => a + b.porsiBesar, 0);
  const posPk = posyanduRows.reduce((a, b) => a + b.porsiKecil, 0);
  const posTotal = posPb + posPk;

  const grandPb = secPb + posPb;
  const grandPk = secPk + posPk;
  const grandTotal = secTotal + posTotal;

  // Executive Summary Strip (182mm)
  autoTable(doc, {
    startY: currentY,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    head: [['PM SEKOLAH', 'PM POSYANDU', 'TOTAL PORSI BESAR / KECIL', 'TOTAL PM POP']],
    body: [
      [
        `${formatAngka(secTotal)} Porsi`,
        `${formatAngka(posTotal)} Porsi`,
        `PB: ${formatAngka(grandPb)}  ·  PK: ${formatAngka(grandPk)}`,
        `${formatAngka(grandTotal)} Porsi`,
      ],
    ],
    headStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      fontSize: 8.2,
      halign: 'center',
      cellPadding: 2.2,
    },
    bodyStyles: {
      fillColor: WHITE_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      fontSize: 9.8,
      halign: 'center',
      cellPadding: 2.8,
    },
    styles: { lineColor: BORDER_GRAY, lineWidth: 0.25 },
    columnStyles: {
      0: { cellWidth: 40 },
      1: { cellWidth: 40 },
      2: { cellWidth: 58 },
      3: { cellWidth: 44 },
    },
  });

  currentY = (doc.lastAutoTable?.finalY ?? currentY + 18) + 8;

  const tableStyles = {
    theme: 'grid' as const,
    styles: {
      fontSize: 8.8,
      cellPadding: 2.1,
      lineColor: BORDER_GRAY,
      lineWidth: 0.25,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
      valign: 'middle' as const,
    },
    headStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold' as const,
      fontSize: 8.6,
      halign: 'center' as const,
    },
    footStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold' as const,
      fontSize: 9,
    },
    columnStyles: {
      0: { halign: 'center' as const, cellWidth: 10 },
      1: { halign: 'left' as const, cellWidth: 68, fontStyle: 'bold' as const },
      2: { halign: 'right' as const, cellWidth: 23 },
      3: { halign: 'right' as const, cellWidth: 23 },
      4: { halign: 'right' as const, cellWidth: 24, fontStyle: 'bold' as const },
      5: { halign: 'left' as const, cellWidth: 34 },
    },
    margin: { left: 14, right: 14 },
  };

  currentY = drawSectionHeading(doc, 'I. DATA PENGISIAN POP — SEKOLAH', currentY);
  autoTable(doc, {
    ...tableStyles,
    startY: currentY,
    head: [['NO', 'NAMA SEKOLAH', 'PB', 'PK', 'TOTAL', 'DRIVER PENGANTAR']],
    body:
      sekolahRows.length > 0
        ? sekolahRows.map((r, i) => [
            i + 1,
            r.namaInstansi,
            formatAngka(r.porsiBesar),
            formatAngka(r.porsiKecil),
            formatAngka(r.porsiBesar + r.porsiKecil),
            findDriverForInstansi(r.instansiId),
          ])
        : [[{ content: 'Belum ada data POP Sekolah', colSpan: 6, styles: { halign: 'center' } }]],
    foot: [
      [
        '',
        'TOTAL POP SEKOLAH',
        { content: formatAngka(secPb), styles: { halign: 'right' } },
        { content: formatAngka(secPk), styles: { halign: 'right' } },
        { content: formatAngka(secTotal), styles: { halign: 'right' } },
        '',
      ],
    ],
  });

  currentY = (doc.lastAutoTable?.finalY ?? currentY + 40) + 9;

  currentY = drawSectionHeading(doc, 'II. DATA PENGISIAN POP — POSYANDU', currentY);
  autoTable(doc, {
    ...tableStyles,
    startY: currentY,
    head: [['NO', 'NAMA POSYANDU', 'PB', 'PK', 'TOTAL', 'DRIVER PENGANTAR']],
    body:
      posyanduRows.length > 0
        ? posyanduRows.map((r, i) => [
            i + 1,
            r.namaInstansi,
            formatAngka(r.porsiBesar),
            formatAngka(r.porsiKecil),
            formatAngka(r.porsiBesar + r.porsiKecil),
            findDriverForInstansi(r.instansiId),
          ])
        : [[{ content: 'Belum ada data POP Posyandu', colSpan: 6, styles: { halign: 'center' } }]],
    foot: [
      [
        '',
        'TOTAL POP POSYANDU',
        { content: formatAngka(posPb), styles: { halign: 'right' } },
        { content: formatAngka(posPk), styles: { halign: 'right' } },
        { content: formatAngka(posTotal), styles: { halign: 'right' } },
        '',
      ],
    ],
  });

  currentY = (doc.lastAutoTable?.finalY ?? currentY + 40) + 9;

  currentY = drawSectionHeading(doc, 'III. REKAPITULASI PENGISIAN POP', currentY);
  autoTable(doc, {
    theme: 'grid',
    startY: currentY,
    margin: { left: 14, right: 14 },
    head: [['KATEGORI LAYANAN', 'PORSI BESAR (PB)', 'PORSI KECIL (PK)', 'TOTAL PM']],
    body: [
      ['Sekolah', formatAngka(secPb), formatAngka(secPk), formatAngka(secTotal)],
      ['Posyandu (3B)', formatAngka(posPb), formatAngka(posPk), formatAngka(posTotal)],
    ],
    foot: [
      [
        'TOTAL KESELURUHAN POP',
        formatAngka(grandPb),
        formatAngka(grandPk),
        formatAngka(grandTotal),
      ],
    ],
    styles: {
      fontSize: 9,
      cellPadding: 2.5,
      lineColor: BORDER_GRAY,
      lineWidth: 0.25,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
    },
    headStyles: { fillColor: HEADER_BG, textColor: INK_BLACK, fontStyle: 'bold', fontSize: 8.6 },
    footStyles: { fillColor: HEADER_BG, textColor: INK_BLACK, fontStyle: 'bold', fontSize: 9.5, halign: 'right' },
    columnStyles: {
      0: { cellWidth: 74, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: 36, halign: 'right' },
      2: { cellWidth: 36, halign: 'right' },
      3: { cellWidth: 36, halign: 'right', fontStyle: 'bold' },
    },
  });

  addTandaTanganKepala(
    doc,
    profil,
    doc.lastAutoTable?.finalY ?? currentY + 14,
    tanggalFilter || undefined,
    Boolean(tanggalFilter)
  );
  doc.save(`Data-Pengisian-POP-${tanggalFilter || todayISO()}.pdf`);
}

// =========================================================================
// 2B. DATA PM PER DRIVER — A4 PORTRAIT DENGAN KOP SURAT & TABEL LENGKAP
// =========================================================================
export function exportDataPmDriverPDF(
  profil: ProfilSppg,
  drivers: Driver[],
  instansiList: InstansiPenerima[],
  _picList: PicKontak[] = [],
  selectedDriverId?: string
) {
  const doc: JsPdfWithAutoTable = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const targetDrivers =
    selectedDriverId && selectedDriverId !== 'ALL'
      ? drivers.filter((d) => d.id === selectedDriverId)
      : drivers;

  if (targetDrivers.length === 0) {
    const y = addKopSurat(doc, profil, 'DATA PENERIMA MANFAAT PER DRIVER PENGANTAR');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.text('Belum ada data driver yang terdaftar.', 105, y + 14, { align: 'center' });
    doc.save(`Data-PM-Driver-${todayISO()}.pdf`);
    return;
  }

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;

  const renderDriverTable = (
    startY: number,
    sectionTitle: string,
    namaKolomHeader: 'NAMA SEKOLAH' | 'NAMA POSYANDU' | 'NAMA SEKOLAH / POSYANDU',
    totalLabel: string,
    items: InstansiPenerima[],
    compactMode: boolean
  ): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(compactMode ? 9.0 : 9.8);
    doc.setTextColor(...INK_BLACK);
    doc.text(sectionTitle, marginX, startY);
    const y = startY + (compactMode ? 1.8 : 2.5);

    let sumPk = 0;
    let sumPb = 0;
    let sumTotal = 0;

    const rows = items.map((inst, idx) => {
      const calc = hitungPorsiDariRincian(inst.rincian);
      sumPk += calc.porsiKecil;
      sumPb += calc.porsiBesar;
      sumTotal += calc.totalPenerima;
      return [
        idx + 1,
        inst.nama,
        calc.porsiKecil > 0 ? formatAngka(calc.porsiKecil) : '-',
        calc.porsiBesar > 0 ? formatAngka(calc.porsiBesar) : '-',
        formatAngka(calc.totalPenerima),
      ];
    });

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      showFoot: 'lastPage',
      head: [['NO', namaKolomHeader, 'PK', 'PB', 'TOTAL']],
      body:
        rows.length > 0
          ? rows
          : [[{ content: 'Belum ada titik pengantaran.', colSpan: 5, styles: { halign: 'center' } }]],
      foot:
        rows.length > 0
          ? [['', totalLabel, formatAngka(sumPk), formatAngka(sumPb), formatAngka(sumTotal)]]
          : undefined,
      styles: {
        fontSize: compactMode ? 8.2 : 8.8,
        cellPadding: compactMode
          ? { top: 1.35, bottom: 1.35, left: 2.0, right: 2.0 }
          : { top: 1.8, bottom: 1.8, left: 2.2, right: 2.2 },
        lineColor: BORDER_TABLE,
        lineWidth: 0.3,
        textColor: INK_BLACK,
        fillColor: WHITE_BG,
        valign: 'middle',
      },
      headStyles: {
        fillColor: HEADER_BG,
        textColor: INK_BLACK,
        fontStyle: 'bold',
        halign: 'center',
        valign: 'middle',
        fontSize: compactMode ? 8.3 : 8.9,
        lineColor: BORDER_TABLE,
        lineWidth: 0.3,
      },
      footStyles: {
        fillColor: HEADER_BG,
        textColor: INK_BLACK,
        fontStyle: 'bold',
        halign: 'right',
        valign: 'middle',
        fontSize: compactMode ? 8.4 : 9.0,
        lineColor: BORDER_TABLE,
        lineWidth: 0.3,
      },
      columnStyles: {
        0: { cellWidth: 12, halign: 'center' },
        1: { cellWidth: 86, halign: 'left', fontStyle: 'bold' },
        2: { cellWidth: 26, halign: 'right' },
        3: { cellWidth: 26, halign: 'right' },
        4: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
      },
      didParseCell(data) {
        if (data.section === 'foot' && data.column.index === 1) {
          data.cell.styles.halign = 'left';
        }
      },
      didDrawCell(data) {
        drawCellGridBorder(doc, data.cell);
      },
    });

    return (doc.lastAutoTable?.finalY ?? startY + 20) + (compactMode ? 4.2 : 5.8);
  };

  targetDrivers.forEach((drv, drvIdx) => {
    if (drvIdx > 0) doc.addPage();

    const tujuan = drv.instansiIds
      .map((id) => instansiList.find((x) => x.id === id))
      .filter((x): x is InstansiPenerima => Boolean(x));

    const sekolahList = tujuan.filter((inst) => inst.jenis === 'Sekolah');
    const posyanduList = tujuan.filter((inst) => inst.jenis === 'Posyandu');

    const posyanduGroups: Array<{ wilayah: string; items: InstansiPenerima[] }> = [];
    posyanduList.forEach((inst) => {
      const wil = (inst.wilayah || 'Umum').trim();
      const existing = posyanduGroups.find((g) => g.wilayah.toLowerCase() === wil.toLowerCase());
      if (existing) {
        existing.items.push(inst);
      } else {
        posyanduGroups.push({ wilayah: wil, items: [inst] });
      }
    });

    // Gunakan layout compact agar 1 driver muat 1 halaman penuh jika memungkinkan
    const compactMode = tujuan.length >= 6 || posyanduGroups.length > 1;

    let y = drawKopSuratBlock(doc, profil, 7, true);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK_BLACK);
    doc.text('DATA PENERIMA MANFAAT PER DRIVER PENGANTAR', pageWidth / 2, y, { align: 'center' });
    y += 4.5;

    let grandPk = 0;
    let grandPb = 0;
    tujuan.forEach((inst) => {
      const c = hitungPorsiDariRincian(inst.rincian);
      grandPk += c.porsiKecil;
      grandPb += c.porsiBesar;
    });

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      body: [
        [
          { content: 'Nama Driver', styles: { fillColor: TINT_BG, fontStyle: 'bold' } },
          drv.nama.toUpperCase(),
          { content: 'No. Polisi', styles: { fillColor: TINT_BG, fontStyle: 'bold' } },
          drv.noPolisi || '-',
        ],
        [
          { content: 'No. HP / WA', styles: { fillColor: TINT_BG, fontStyle: 'bold' } },
          drv.noHp || '-',
          { content: 'Total Titik / Muatan', styles: { fillColor: TINT_BG, fontStyle: 'bold' } },
          `${tujuan.length} Titik  (PK: ${formatAngka(grandPk)} · PB: ${formatAngka(grandPb)} · Total: ${formatAngka(grandPk + grandPb)})`,
        ],
        [
          { content: 'Rute Pengantaran', styles: { fillColor: TINT_BG, fontStyle: 'bold' } },
          { content: drv.rute || '-', colSpan: 3 },
        ],
      ],
      styles: {
        fontSize: compactMode ? 8.1 : 8.6,
        cellPadding: compactMode
          ? { top: 1.4, bottom: 1.4, left: 2.0, right: 2.0 }
          : { top: 1.7, bottom: 1.7, left: 2.3, right: 2.3 },
        lineColor: BORDER_TABLE,
        lineWidth: 0.3,
        textColor: INK_BLACK,
        fillColor: WHITE_BG,
        valign: 'middle',
      },
      columnStyles: {
        0: { cellWidth: 32 },
        1: { cellWidth: 50 },
        2: { cellWidth: 34 },
        3: { cellWidth: 66 },
      },
      didDrawCell(data) {
        drawCellGridBorder(doc, data.cell);
      },
    });

    y = (doc.lastAutoTable?.finalY ?? y + 18) + (compactMode ? 4.5 : 6);

    let sectionNumber = 1;
    if (sekolahList.length > 0) {
      y = renderDriverTable(
        y,
        `${sectionNumber}. DATA PENERIMA MANFAAT — SEKOLAH`,
        'NAMA SEKOLAH',
        'TOTAL SEKOLAH',
        sekolahList,
        compactMode
      );
      sectionNumber++;
    }

    posyanduGroups.forEach((group) => {
      if (y + 22 > pageHeight - 16) {
        doc.addPage();
        y = 16;
      }
      const wilLabel =
        posyanduGroups.length > 1 && group.wilayah !== 'Umum'
          ? ` — WILAYAH ${group.wilayah.toUpperCase()}`
          : '';
      y = renderDriverTable(
        y,
        `${sectionNumber}. DATA PENERIMA MANFAAT — POSYANDU${wilLabel}`,
        'NAMA POSYANDU',
        `TOTAL POSYANDU${posyanduGroups.length > 1 && group.wilayah !== 'Umum' ? ` (${group.wilayah.toUpperCase()})` : ''}`,
        group.items,
        compactMode
      );
      sectionNumber++;
    });

    if (tujuan.length === 0) {
      y = renderDriverTable(
        y,
        '1. DAFTAR TITIK PENGANTARAN',
        'NAMA SEKOLAH / POSYANDU',
        'TOTAL',
        [],
        compactMode
      );
    } else if (sekolahList.length > 0 && posyanduList.length > 0) {
      if (y + 18 > pageHeight - 14) {
        doc.addPage();
        y = 16;
      }
      autoTable(doc, {
        startY: y - 1,
        margin: { left: marginX, right: marginX },
        theme: 'grid',
        head: [['REKAPITULASI TOTAL MUATAN DRIVER', 'TITIK', 'PK', 'PB', 'TOTAL PM']],
        body: [
          [
            `TOTAL KESELURUHAN (${drv.nama.toUpperCase()})`,
            `${tujuan.length} Unit`,
            formatAngka(grandPk),
            formatAngka(grandPb),
            formatAngka(grandPk + grandPb),
          ],
        ],
        styles: {
          fontSize: compactMode ? 8.3 : 8.9,
          cellPadding: compactMode ? 1.6 : 2.1,
          lineColor: BORDER_TABLE,
          lineWidth: 0.3,
          textColor: INK_BLACK,
          fillColor: TINT_BG,
          fontStyle: 'bold',
          valign: 'middle',
        },
        headStyles: {
          fillColor: HEADER_BG,
          textColor: INK_BLACK,
          fontStyle: 'bold',
          fontSize: compactMode ? 8.1 : 8.5,
          halign: 'center',
          lineColor: BORDER_TABLE,
          lineWidth: 0.3,
        },
        columnStyles: {
          0: { cellWidth: 78, halign: 'left' },
          1: { cellWidth: 20, halign: 'center' },
          2: { cellWidth: 26, halign: 'right' },
          3: { cellWidth: 26, halign: 'right' },
          4: { cellWidth: 32, halign: 'right' },
        },
        didDrawCell(data) {
          drawCellGridBorder(doc, data.cell);
        },
      });
      y = (doc.lastAutoTable?.finalY ?? y + 14) + 2;
    }

    // Tanpa tanggal pada dokumen Data PM Driver
    addTandaTanganKepala(doc, profil, y, undefined, false);
  });

  const suffix = targetDrivers.length === 1 ? targetDrivers[0].nama.replace(/\s+/g, '-') : 'Semua-Driver';
  doc.save(`Data-PM-Driver-${suffix}-${todayISO()}.pdf`);
}

// =========================================================================
// 3. SURAT JALAN / BERITA ACARA — FONT DIPERBESAR UNTUK A4 PORTRAIT
// =========================================================================
export function exportSuratJalanPDF(
  profil: ProfilSppg,
  sj: SuratJalan,
  drivers: Driver[] = [],
  picList: PicKontak[] = [],
  instansiList: InstansiPenerima[] = []
) {
  const doc: JsPdfWithAutoTable = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 16;

  const driverObj = drivers.find((d) => d.id === sj.driverId || d.nama === sj.driverNama);
  const driverPhone = driverObj?.noHp || '-';
  const hariTanggal = formatHariTanggalID(sj.tanggal);
  const batasMakanSekolah = (
    sj.waktuBatasMakanSekolah ||
    sj.waktuBatasMakan ||
    profil.waktuBatasMakanSekolah ||
    profil.waktuBatasMakan ||
    '11.30 WIB'
  ).trim();
  const batasMakanPosyandu = (
    sj.waktuBatasMakanPosyandu ||
    profil.waktuBatasMakanPosyandu ||
    sj.waktuBatasMakan ||
    profil.waktuBatasMakan ||
    '12.00 WIB'
  ).trim();

  const destinations =
    sj.tujuanList.length > 0
      ? sj.tujuanList
      : [
          {
            instansiId: '',
            namaInstansi: 'Semua Tujuan',
            jenis: 'Sekolah' as const,
            porsiBesar: sj.totalPorsiBesar,
            porsiKecil: sj.totalPorsiKecil,
          },
        ];

  destinations.forEach((t, idx) => {
    if (idx > 0) doc.addPage();

    const targetNameLower = t.namaInstansi.trim().toLowerCase();
    const picObj = picList.find(
      (p) =>
        (t.instansiId && p.instansiId === t.instansiId) ||
        p.instansiNama.trim().toLowerCase() === targetNameLower
    );
    const instObj = instansiList.find(
      (ins) =>
        (t.instansiId && ins.id === t.instansiId) ||
        ins.nama.trim().toLowerCase() === targetNameLower
    );

    const picNama = (picObj?.nama || instObj?.picNama || '').trim() || '........................................';
    const picHp = (picObj?.noHp || instObj?.picHp || '').trim() || '........................................';
    const picRole =
      picObj?.jabatan || (t.jenis === 'Posyandu' ? 'Kader Posyandu' : 'PIC Sekolah');
    const totalPaket = t.porsiBesar + t.porsiKecil;

    const drawMengetahuiBox = (boxY: number) => {
      const boxX = 110;
      const boxW = pageWidth - marginX - boxX;
      const boxH = 31;
      doc.setDrawColor(...INK_BLACK);
      doc.setLineWidth(0.35);
      doc.rect(boxX, boxY, boxW, boxH);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...INK_BLACK);
      doc.text('Mengetahui,', boxX + boxW / 2, boxY + 4.8, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(profil.kepalaSppg, boxX + boxW / 2, boxY + boxH - 6.0, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(`Kepala ${profil.namaInstansi.toUpperCase()}`, boxX + boxW / 2, boxY + boxH - 1.8, {
        align: 'center',
        maxWidth: boxW - 4,
      });
    };

    // ----- BAGIAN ATAS: BERITA ACARA PENERIMAAN PAKET -----
    let y = drawKopSuratBlock(doc, profil, 5.5, true);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK_BLACK);
    doc.text('BERITA ACARA PENERIMAAN PAKET', pageWidth / 2, y, { align: 'center' });
    y += 4.3;
    doc.setFontSize(10.2);
    doc.setTextColor(...INK_BLACK);
    doc.text('PROGRAM MAKAN BERGIZI GRATIS', pageWidth / 2, y, { align: 'center' });

    y += 5.0;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.8);
    const batasMakanTujuan = t.jenis === 'Posyandu' ? batasMakanPosyandu : batasMakanSekolah;
    const narasiTerima = `Pada Hari ${hariTanggal}, Pukul ............... telah diterima Paket Makanan sejumlah ${formatAngka(
      totalPaket
    )} Paket (${formatAngka(t.porsiBesar)} Porsi Besar / ${formatAngka(
      t.porsiKecil
    )} Porsi Kecil) Makanan Bergizi dari ${profil.namaInstansi} Yang Melayani ${
      t.namaInstansi
    }, baik dikonsumsi sebelum jam ${batasMakanTujuan}.`;
    const linesTerima = doc.splitTextToSize(narasiTerima, pageWidth - marginX * 2);
    doc.text(linesTerima, marginX, y);
    y += linesTerima.length * 4.2 + 2;

    doc.setFontSize(9.8);
    doc.text('Yang menyerahkan', marginX, y);
    doc.text(`: ${sj.driverNama} (${sj.noPolisi})`, marginX + 38, y);
    y += 4.4;
    doc.text('No. Telepon', marginX, y);
    doc.text(`: ${driverPhone}`, marginX + 38, y);

    y += 9.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.text(`( ${sj.driverNama} )`, marginX, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.0);
    y += 4.0;
    doc.text('Pengemudi / Assisten', marginX, y);

    y += 5.2;
    const boxTop1 = y - 1.5;
    drawMengetahuiBox(boxTop1);

    doc.setFontSize(9.8);
    doc.text('Diterima oleh,', marginX, y);
    y += 4.5;
    doc.text(picRole, marginX, y);
    doc.text(`: ${picNama}`, marginX + 38, y);
    y += 4.5;
    doc.text('No. Telepon', marginX, y);
    doc.text(`: ${picHp}`, marginX + 38, y);

    y += 14.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.text(`( ${picNama} )`, marginX, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.0);
    y += 4.0;
    doc.text(picRole, marginX, y);

    // Garis pemisah potong dokumen
    const splitLineY = Math.max(y + 5.0, boxTop1 + 34.5, 146);
    doc.setDrawColor(...BORDER_GRAY);
    doc.setLineWidth(0.25);
    doc.line(marginX, splitLineY, pageWidth - marginX, splitLineY);

    // ----- BAGIAN BAWAH: BERITA ACARA PENGEMBALIAN ALAT MAKAN -----
    const bottomStart = splitLineY + 3.5;
    let y2 = drawKopSuratBlock(doc, profil, bottomStart, true);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK_BLACK);
    doc.text('BERITA ACARA PENGEMBALIAN ALAT MAKAN', pageWidth / 2, y2, { align: 'center' });
    y2 += 4.3;
    doc.setFontSize(10.2);
    doc.setTextColor(...INK_BLACK);
    doc.text('PROGRAM MAKAN BERGIZI GRATIS', pageWidth / 2, y2, { align: 'center' });

    y2 += 5.0;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.8);
    const narasiKembali = `Pada Hari ${hariTanggal}, Pukul ............... telah diserahkan kembali alat makan sejumlah ${formatAngka(
      totalPaket
    )} Paket Makanan Bergizi dari ${profil.namaInstansi} (${t.namaInstansi}).`;
    const linesKembali = doc.splitTextToSize(narasiKembali, pageWidth - marginX * 2);
    doc.text(linesKembali, marginX, y2);
    y2 += linesKembali.length * 4.2 + 2;

    doc.setFontSize(9.8);
    doc.text('Yang menyerahkan', marginX, y2);
    doc.text(`: ${picNama}`, marginX + 38, y2);
    y2 += 4.4;
    doc.text('No. Telepon', marginX, y2);
    doc.text(`: ${picHp}`, marginX + 38, y2);

    y2 += 9.5;
    const boxTop2 = y2 - 2;
    drawMengetahuiBox(boxTop2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.text(`( ${picNama} )`, marginX, y2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.0);
    y2 += 4.0;
    doc.text(picRole, marginX, y2);

    y2 += 6.0;
    doc.setFontSize(9.8);
    doc.text('Diterima oleh,', marginX, y2);
    y2 += 4.4;
    doc.text('Pengemudi', marginX, y2);
    doc.text(`: ${sj.driverNama}`, marginX + 38, y2);
    y2 += 4.4;
    doc.text('No. Telepon', marginX, y2);
    doc.text(`: ${driverPhone}`, marginX + 38, y2);

    y2 += 11.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.text(`( ${sj.driverNama} )`, marginX, y2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.0);
    doc.text('Pengemudi / Assisten', marginX, y2 + 4.0);
  });

  // Halaman Terakhir: Rekapitulasi Muatan Surat Jalan (Font Besar & Nyaman A4)
  doc.addPage();
  const yRecap = addKopSurat(
    doc,
    profil,
    'REKAPITULASI SURAT JALAN DISTRIBUSI',
    `Nomor: ${sj.nomorSurat}  |  Tanggal: ${formatTanggalID(sj.tanggal)}  |  Driver: ${sj.driverNama} (${sj.noPolisi})`
  );
  autoTable(doc, {
    startY: yRecap,
    theme: 'grid',
    head: [['No', 'Tujuan Sekolah / Posyandu', 'Kategori', 'Porsi Besar', 'Porsi Kecil', 'Total Paket', 'Paraf PIC']],
    body: sj.tujuanList.map((t, idx) => [
      idx + 1,
      t.namaInstansi,
      t.jenis,
      formatAngka(t.porsiBesar),
      formatAngka(t.porsiKecil),
      formatAngka(t.porsiBesar + t.porsiKecil),
      '',
    ]),
    foot: [
      [
        '',
        'TOTAL MUATAN SURAT JALAN',
        '',
        formatAngka(sj.totalPorsiBesar),
        formatAngka(sj.totalPorsiKecil),
        formatAngka(sj.totalPorsiBesar + sj.totalPorsiKecil),
        '',
      ],
    ],
    styles: {
      fontSize: 10,
      cellPadding: 3,
      minCellHeight: 11,
      lineColor: BORDER_GRAY,
      lineWidth: 0.25,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
      valign: 'middle',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 54, fontStyle: 'bold' },
      2: { halign: 'center', cellWidth: 23 },
      3: { halign: 'right', cellWidth: 23 },
      4: { halign: 'right', cellWidth: 23 },
      5: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
      6: { cellWidth: 25 },
    },
    headStyles: { fillColor: HEADER_BG, textColor: INK_BLACK, fontSize: 10, fontStyle: 'bold' },
    footStyles: { fillColor: HEADER_BG, textColor: INK_BLACK, fontStyle: 'bold', fontSize: 10, halign: 'right' },
    margin: { left: 14, right: 14 },
  });

  if (sj.catatan) {
    const afterY = (doc.lastAutoTable?.finalY ?? yRecap + 40) + 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...INK_BLACK);
    doc.text('Catatan Pengiriman:', 14, afterY);
    doc.setFont('helvetica', 'normal');
    doc.text(sj.catatan, 14, afterY + 5, { maxWidth: 182 });
  }
  addTandaTanganKepala(doc, profil, (doc.lastAutoTable?.finalY ?? yRecap + 50) + 14, sj.tanggal);

  doc.save(`Surat-Jalan-${sj.nomorSurat.replace(/[/\\]/g, '-')}.pdf`);
}

// =========================================================================
// 4. LAPORAN PENERIMAAN BARANG (A4 PORTRAIT)
// =========================================================================
export function exportPenerimaanBarangPDF(
  profil: ProfilSppg,
  items: PenerimaanBarang[],
  bulanTahun: string
) {
  const doc: JsPdfWithAutoTable = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const sorted = [...items].sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  if (sorted.length === 0) {
    const startY = addKopSurat(
      doc,
      profil,
      'PENERIMAAN BARANG',
      `Periode: ${formatBulanTahunID(bulanTahun)}`
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('Belum ada data penerimaan barang tercatat pada periode ini.', pageWidth / 2, startY + 15, {
      align: 'center',
    });
    addTandaTanganKepala(doc, profil, startY + 25);
    doc.save(`Laporan-Penerimaan-Barang-${bulanTahun}.pdf`);
    return;
  }

  const byDate = new Map<string, PenerimaanBarang[]>();
  sorted.forEach((item) => {
    const arr = byDate.get(item.tanggal) ?? [];
    arr.push(item);
    byDate.set(item.tanggal, arr);
  });

  const dateEntries = Array.from(byDate.entries());
  const marginX = 14;
  const colW = (pageWidth - marginX * 2) / 4;
  const photoH = 38;
  const captionH = 14;
  const cardH = photoH + captionH;

  let lastY = 20;

  dateEntries.forEach(([tgl, dayItems], dateIdx) => {
    let y = 14;
    if (dateIdx === 0) {
      y = drawKopSuratBlock(doc, profil, 10, false);
    } else {
      doc.addPage();
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...INK_BLACK);
    doc.text('PENERIMAAN BARANG', pageWidth / 2, y, { align: 'center' });
    y += 5.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(...INK_MUTED);
    doc.text(`Tanggal ${formatTanggalID(tgl)}`, pageWidth / 2, y, { align: 'center' });
    y += 5;

    for (let i = 0; i < dayItems.length; i += 4) {
      if (y + cardH > 275) {
        doc.addPage();
        y = 16;
      }
      const rowItems = dayItems.slice(i, i + 4);
      for (let c = 0; c < 4; c++) {
        const x = marginX + c * colW;
        doc.setDrawColor(...BORDER_GRAY);
        doc.setLineWidth(0.3);
        doc.rect(x, y, colW, cardH);
        doc.line(x, y + photoH, x + colW, y + photoH);

        const item = rowItems[c];
        if (!item) continue;

        if (item.fotoDataUrl && item.fotoDataUrl.startsWith('data:image')) {
          const drawn = drawAspectImage(
            doc,
            item.fotoDataUrl,
            x + 2,
            y + 2,
            colW - 4,
            photoH - 4,
            'center'
          );
          if (!drawn) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(...INK_MUTED);
            doc.text('[Foto Tidak Valid]', x + colW / 2, y + photoH / 2, { align: 'center' });
          }
        } else {
          doc.setFillColor(...TINT_BG);
          doc.rect(x + 2, y + 2, colW - 4, photoH - 4, 'F');
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.setTextColor(...INK_MUTED);
          doc.text('[Tanpa Foto]', x + colW / 2, y + photoH / 2, { align: 'center' });
        }

        const caption = `${item.deskripsi} @${item.jumlah}${item.satuan ? item.satuan : ''}`;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(...INK_BLACK);
        const capLines = doc.splitTextToSize(caption, colW - 4);
        doc.text(capLines, x + colW / 2, y + photoH + (capLines.length > 1 ? 5 : 8), {
          align: 'center',
        });
      }
      y += cardH + 3;
    }
    lastY = y;
  });

  // TTD Kepala SPPG tepat di bawah tabel/kotak paling akhir
  addTandaTanganKepala(doc, profil, lastY + 2);
  doc.save(`Laporan-Penerimaan-${formatBulanTahunID(bulanTahun).replace(/\s+/g, '-')}.pdf`);
}

// =========================================================================
// 5. LAPORAN REKAPITULASI LIMBAH MAKANAN (A4 PORTRAIT)
// =========================================================================
export function exportLimbahPDF(profil: ProfilSppg, items: DataLimbah[], bulanTahun: string) {
  const doc: JsPdfWithAutoTable = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const sorted = [...items].sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  const startY = addKopSurat(
    doc,
    profil,
    'LAPORAN REKAPITULASI LIMBAH MAKANAN',
    `Periode: ${formatBulanTahunID(bulanTahun).toUpperCase()}`
  );

  const catKeys: KategoriLimbahKey[] = KATEGORI_LIMBAH_LIST.map((k) => k.key);

  const formatCellText = (entry?: { beratKg: number; keterangan: string; fotoDataUrl: string }) => {
    const berat = entry?.beratKg ?? 0;
    const ket = entry?.keterangan?.trim() || '-';
    const base = `${formatDesimal(berat, berat % 1 === 0 ? 0 : 2)} kg\n(${ket})`;
    if (!entry?.fotoDataUrl || !entry.fotoDataUrl.startsWith('data:image')) {
      return `${base}\n[Tanpa Foto]`;
    }
    return base;
  };

  autoTable(doc, {
    startY,
    theme: 'grid',
    head: [
      ['No', 'Tanggal', 'Karbohidrat', 'P. Hewani', 'P. Nabati', 'Sayuran', 'Buah-buahan', 'Total'],
    ],
    body:
      sorted.length > 0
        ? sorted.map((d, idx) => [
            idx + 1,
            formatTanggalSlash(d.tanggal),
            formatCellText(d.kategori.karbohidrat),
            formatCellText(d.kategori.proteinHewani),
            formatCellText(d.kategori.proteinNabati),
            formatCellText(d.kategori.sayuran),
            formatCellText(d.kategori.buahBuahan),
            `${formatDesimal(d.totalBeratKg || 0, 2)}\nkg`,
          ])
        : [[{ content: 'Belum ada data limbah tercatat pada periode ini.', colSpan: 8 }]],
    styles: {
      fontSize: 7.4,
      cellPadding: 1.8,
      halign: 'center',
      valign: 'top',
      lineColor: BORDER_GRAY,
      lineWidth: 0.25,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
      minCellHeight: 28,
    },
    columnStyles: {
      0: { cellWidth: 9, valign: 'middle' },
      1: { cellWidth: 21, valign: 'middle' },
      2: { cellWidth: 27 },
      3: { cellWidth: 27 },
      4: { cellWidth: 27 },
      5: { cellWidth: 27 },
      6: { cellWidth: 27 },
      7: { cellWidth: 19, valign: 'middle', fontStyle: 'bold' },
    },
    headStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      valign: 'middle',
      minCellHeight: 8.5,
    },
    margin: { left: 13, right: 13 },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index >= 2 && data.column.index <= 6) {
        const rowData = sorted[data.row.index];
        if (!rowData) return;
        const catKey = catKeys[data.column.index - 2];
        const entry = rowData.kategori[catKey];
        if (entry?.fotoDataUrl && entry.fotoDataUrl.startsWith('data:image')) {
          data.cell.styles.minCellHeight = 32;
        }
      }
    },
    didDrawCell(data) {
      if (data.section === 'body' && data.column.index >= 2 && data.column.index <= 6) {
        const rowData = sorted[data.row.index];
        if (!rowData) return;
        const catKey = catKeys[data.column.index - 2];
        const entry = rowData.kategori[catKey];
        if (entry?.fotoDataUrl && entry.fotoDataUrl.startsWith('data:image')) {
          const imgW = 16;
          const imgH = 14;
          const x = data.cell.x + (data.cell.width - imgW) / 2;
          const y = data.cell.y + data.cell.height - imgH - 1.5;
          drawAspectImage(doc, entry.fotoDataUrl, x, y, imgW, imgH, 'center');
        }
      }
    },
  });

  const pageHeight = doc.internal.pageSize.getHeight();
  let signY = (doc.lastAutoTable?.finalY ?? 120) + 14;
  if (signY + 34 > pageHeight - 12) {
    doc.addPage();
    signY = 26;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...INK_BLACK);
  doc.text('Dibuat Oleh,', 48, signY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text('Pengawas Keuangan', 48, signY + 4.8, { align: 'center' });
  doc.text(profil.pengawasKeuangan || 'Resi Riani', 48, signY + 25, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.text('Mengetahui,', 158, signY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text('Kepala SPPG', 158, signY + 4.8, { align: 'center' });
  doc.text(profil.kepalaSppg, 158, signY + 25, { align: 'center' });

  doc.save(`Laporan-Limbah-${formatBulanTahunID(bulanTahun).replace(/\s+/g, '-')}.pdf`);
}

// =========================================================================
// 6. SURAT RESMI & SURAT UNDANGAN PIC (A4 PORTRAIT)
// =========================================================================
export function exportSuratResmiPDF(profil: ProfilSppg, surat: SuratResmi) {
  const doc: JsPdfWithAutoTable = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const useWerasari = surat.kopMode === 'werasari';
  let y = useWerasari ? drawKopWerasariBlock(doc, profil, 10, false) : addKopSurat(doc, profil);
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 20;
  const kotaLabel = useWerasari ? 'Werasari' : profil.kota || 'Kramatjaya';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(...INK_BLACK);

  if (surat.jenisSurat === 'Surat Undangan') {
    doc.text(`${kotaLabel}, ${formatTanggalID(surat.tanggal)}`, pageWidth - marginX, y, { align: 'right' });
    y += 6.5;

    const topBlockY = y;
    doc.text('Nomor', marginX, y);
    doc.text(`: ${surat.nomorSurat}`, marginX + 22, y);
    y += 5.2;
    doc.text('Sifat', marginX, y);
    doc.text(`: ${surat.sifat || 'Segera'}`, marginX + 22, y);
    y += 5.2;
    doc.text('Lampiran', marginX, y);
    doc.text(`: ${surat.lampiran || '-'}`, marginX + 22, y);
    y += 5.2;
    doc.text('Hal', marginX, y);
    doc.setFont('helvetica', 'bold');
    doc.text(`: ${surat.perihal}`, marginX + 22, y, { maxWidth: 66 });

    const rightBlockX = 122;
    doc.setFont('helvetica', 'normal');
    doc.text('Kepada', rightBlockX, topBlockY);
    doc.setFont('helvetica', 'bold');
    doc.text(surat.tujuanNama || 'PIC Sekolah', rightBlockX, topBlockY + 5.2);
    doc.setFont('helvetica', 'normal');
    doc.text('di -', rightBlockX, topBlockY + 10.4);
    doc.text(surat.tujuanInstansi ? `${surat.tujuanInstansi}` : 'T e m p a t', rightBlockX + 12, topBlockY + 15.6);

    y += 14;
    doc.setFont('helvetica', 'bolditalic');
    doc.setFontSize(10.5);
    doc.text("Assalamu'alaikum Wr. Wb.", marginX + 10, y);
    y += 8;

    doc.setFont('helvetica', 'normal');
    const paragraphs = surat.isiSurat.split('\n');
    const introPara = paragraphs[0]?.trim();
    const closingPara = paragraphs.slice(1).join('\n').trim();

    if (introPara) {
      const introLines = doc.splitTextToSize(introPara, pageWidth - marginX * 2 - 4);
      doc.text(introLines, marginX + 10, y, { maxWidth: pageWidth - marginX * 2 - 10 });
      y += introLines.length * 5.2 + 5;
    }

    const detailX = marginX + 18;
    const valX = detailX + 36;
    if (surat.hariTanggalAcara) {
      doc.text('Hari/Tanggal', detailX, y);
      doc.text(`: ${surat.hariTanggalAcara}`, valX, y);
      y += 5.5;
    }
    if (surat.waktuAcara) {
      doc.text('Waktu', detailX, y);
      doc.text(`: ${surat.waktuAcara}`, valX, y);
      y += 5.5;
    }
    if (surat.tempatAcara) {
      doc.text('Tempat', detailX, y);
      doc.text(`: ${surat.tempatAcara}`, valX, y);
      y += 8;
    }

    if (closingPara) {
      const closeLines = doc.splitTextToSize(closingPara, pageWidth - marginX * 2 - 4);
      doc.text(closeLines, marginX + 10, y, { maxWidth: pageWidth - marginX * 2 - 10 });
      y += closeLines.length * 5.2 + 6;
    }

    doc.setFont('helvetica', 'bolditalic');
    doc.text("Wassalamu'alaikum Wr. Wb.", marginX + 10, y);

    const signY = Math.max(y + 12, 188);
    const signX = 122;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.text(`An. ${useWerasari ? 'SPPG Werasari' : profil.namaInstansi}`, signX, signY);
    doc.setFont('helvetica', 'bold');
    const namaTtd = surat.penandatanganNama || profil.kepalaSppg;
    doc.text(namaTtd, signX, signY + 23);
    const nameW = doc.getTextWidth(namaTtd);
    doc.setLineWidth(0.35);
    doc.line(signX, signY + 24.1, signX + nameW, signY + 24.1);
    doc.setFont('helvetica', 'normal');
    doc.text(surat.penandatanganJabatan || 'Kepala SPPG', signX, signY + 28.5);

    if (surat.catatanKaki?.trim()) {
      doc.setFont('helvetica', 'bolditalic');
      doc.setFontSize(9.5);
      doc.text(surat.catatanKaki.trim(), marginX, Math.max(signY + 42, 245));
    }

    doc.save(`${surat.jenisSurat.replace(/\s+/g, '-')}-${surat.nomorSurat.replace(/[/\\]/g, '-')}.pdf`);
    return;
  }

  doc.text(`${kotaLabel}, ${formatTanggalID(surat.tanggal)}`, pageWidth - 20, y, { align: 'right' });

  doc.text('Nomor', 18, y);
  doc.text(`: ${surat.nomorSurat}`, 44, y);
  y += 5.5;
  doc.text('Lampiran', 18, y);
  doc.text(`: ${surat.lampiran || '-'}`, 44, y);
  y += 5.5;
  doc.text('Perihal', 18, y);
  doc.setFont('helvetica', 'bold');
  doc.text(`: ${surat.perihal}`, 44, y, { maxWidth: 110 });
  y += 12;

  doc.setFont('helvetica', 'normal');
  doc.text('Kepada Yth.', 18, y);
  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.text(surat.tujuanNama || '-', 18, y);
  y += 5;
  if (surat.tujuanInstansi) {
    doc.text(surat.tujuanInstansi, 18, y);
    y += 5;
  }
  doc.setFont('helvetica', 'normal');
  if (surat.tujuanAlamat) {
    doc.text(surat.tujuanAlamat, 18, y, { maxWidth: 110 });
    y += 8;
  }

  y += 4;
  const paragraphs = surat.isiSurat.split('\n');
  paragraphs.forEach((p) => {
    const trimmed = p.trim();
    if (!trimmed) {
      y += 4;
      return;
    }
    const lines = doc.splitTextToSize(trimmed, pageWidth - 36);
    if (y + lines.length * 5 > 250) {
      doc.addPage();
      y = 20;
    }
    doc.text(lines, 18, y);
    y += lines.length * 5.2 + 2.2;
  });

  const signY = Math.max(y + 12, 195);
  const signX = pageWidth - 75;
  doc.text(`${surat.penandatanganJabatan},`, signX, signY);
  doc.setFont('helvetica', 'bold');
  doc.text(surat.penandatanganNama, signX, signY + 24);
  if (profil.nipKepala) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(`ID/NIP. ${profil.nipKepala}`, signX, signY + 29);
  }

  doc.save(`${surat.jenisSurat.replace(/\s+/g, '-')}-${surat.nomorSurat.replace(/[/\\]/g, '-')}.pdf`);
}

// =========================================================================
// 7. SURAT PERNYATAAN SEKOLAH & POSYANDU (SESUAI TEMPLATE PDF RESMI)
// =========================================================================
export interface SuratPernyataanSekolahData {
  kopSekolah: string;
  namaKepalaSekolah: string;
  noTelpKepala: string;
  namaSekolah: string;
  npsn: string;
  alamatSekolah: string;
  pesertaDidikL: number;
  pesertaDidikP: number;
  pendidikL: number;
  pendidikP: number;
  tendikL: number;
  tendikP: number;
  statusKesediaan: 'bersedia' | 'tidak bersedia';
  sppgTujuan: string;
  idSppg: string;
  tempatTanggal: string;
}

export function exportSuratPernyataanSekolahPDF(
  profil: ProfilSppg,
  data: SuratPernyataanSekolahData
) {
  const doc: JsPdfWithAutoTable = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 24;

  let y = 22;
  doc.setFont('helvetica', 'bolditalic');
  doc.setFontSize(12);
  doc.setTextColor(...INK_BLACK);
  doc.text(data.kopSekolah.trim() || 'KOP SURAT SEKOLAH', pageWidth / 2, y, { align: 'center' });

  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const judul = 'SURAT PERNYATAAN';
  doc.text(judul, pageWidth / 2, y, { align: 'center' });
  const jW = doc.getTextWidth(judul);
  doc.setLineWidth(0.4);
  doc.line((pageWidth - jW) / 2, y + 1.2, (pageWidth + jW) / 2, y + 1.2);

  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text('Yang bertanda tangan dibawah ini:', marginX, y);
  y += 8;

  const infoRows: [string, string][] = [
    ['Nama lengkap Kepala Sekolah', data.namaKepalaSekolah || ''],
    ['No. Telepon Kepala Sekolah', data.noTelpKepala || ''],
    ['Nama Sekolah', data.namaSekolah || ''],
    ['Nomor Pokok Sekolah Nasional', data.npsn || ''],
    ['Alamat Sekolah', data.alamatSekolah || ''],
  ];
  infoRows.forEach(([label, val]) => {
    doc.text(label, marginX, y);
    doc.text(`: ${val}`, marginX + 60, y, { maxWidth: pageWidth - marginX * 2 - 60 });
    y += 7.5;
  });

  y += 5;
  const rows: (string | number)[][] = [
    [1, 'Peserta Didik', data.pesertaDidikL || 0, data.pesertaDidikP || 0, (data.pesertaDidikL || 0) + (data.pesertaDidikP || 0)],
    [2, 'Tenaga Pendidik', data.pendidikL || 0, data.pendidikP || 0, (data.pendidikL || 0) + (data.pendidikP || 0)],
    [3, 'Tenaga Kependidikan', data.tendikL || 0, data.tendikP || 0, (data.tendikL || 0) + (data.tendikP || 0)],
  ];
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    head: [['No', 'Keterangan', 'Laki-laki', 'Perempuan', 'Jumlah']],
    body: rows,
    styles: {
      fontSize: 10,
      cellPadding: 2.3,
      lineColor: INK_BLACK,
      lineWidth: 0.3,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
      valign: 'middle',
    },
    headStyles: {
      fillColor: WHITE_BG,
      textColor: INK_BLACK,
      fontStyle: 'normal',
      halign: 'center',
      lineColor: INK_BLACK,
      lineWidth: 0.3,
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 66, halign: 'left' },
      2: { cellWidth: 28, halign: 'center' },
      3: { cellWidth: 28, halign: 'center' },
      4: { cellWidth: 28, halign: 'center' },
    },
    didDrawCell(d) {
      drawCellGridBorder(doc, d.cell);
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 32) + 10;
  const maxW = pageWidth - marginX * 2;
  const kesediaanTxt = data.statusKesediaan === 'bersedia' ? 'bersedia' : 'tidak bersedia';
  const sppgDesc = data.sppgTujuan.trim() || 'Satuan Pelayanan Pemenuhan Gizi (SPPG) Majalengka, Malausma, Kramat Jaya';
  const idSppg = data.idSppg.trim() || profil.idSppg || 'GGT329QB';

  const para1 = `        Dengan ini menyatakan bahwa (${kesediaanTxt}) menerima MBG yang disalurkan oleh ${sppgDesc} dengan No. Id. ${idSppg}.`;
  const para2 =
    '        Seluruh data dan informasi yang disampaikan adalah benar dan lengkap sesuai dengan Data Pokok Pendidikan (DAPODIK) serta dapat dipertanggung jawabkan apabila di kemudian hari terbukti data yang disampaikan tidak benar, maka kami bersedia menerima sanksi administratif sesuai ketentuan peraturan perundangan-undangan yang berlaku.';
  const para3 =
    '        Demikian Surat Pernyataan ini dibuat dengan sebenar-benarnya untuk dipergunakan sebagaimana mestinya.';

  [para1, para2, para3].forEach((p) => {
    const lines = doc.splitTextToSize(p, maxW) as string[];
    doc.text(lines, marginX, y);
    y += lines.length * 5.2 + 4;
  });

  const signY = Math.max(y + 10, 224);
  const signX = 128;
  doc.text(data.tempatTanggal || `Malausma, ${formatTanggalID(todayISO())}`, signX, signY);
  doc.text('Yang menyatakan', signX, signY + 5.2);
  doc.setFont('helvetica', 'bold');
  doc.text('Kepala Sekolah', signX, signY + 32);
  if (data.namaKepalaSekolah.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(`(${data.namaKepalaSekolah.trim()})`, signX, signY + 37);
  }

  const slug = (data.namaSekolah || 'Sekolah').replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`Surat-Pernyataan-Sekolah-${slug}.pdf`);
}

export interface SuratPernyataanPosyanduData {
  namaPosyandu: string;
  desa: string;
  kecamatanKabupaten: string;
  namaKader: string;
  noTelpKader: string;
  alamatPosyandu: string;
  balitaL: number;
  balitaP: number;
  bumilP: number;
  busuiL: number;
  busuiP: number;
  statusKesediaan: 'bersedia' | 'tidak bersedia';
  sppgTujuan: string;
  tempatTanggal: string;
}

export function exportSuratPernyataanPosyanduPDF(
  _profil: ProfilSppg,
  data: SuratPernyataanPosyanduData
) {
  const doc: JsPdfWithAutoTable = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 24;

  let y = 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...INK_BLACK);
  const titlePos = data.namaPosyandu.toUpperCase().startsWith('POSYANDU')
    ? data.namaPosyandu.toUpperCase()
    : `POSYANDU ${data.namaPosyandu.toUpperCase()}`;
  doc.text(titlePos, pageWidth / 2, y, { align: 'center' });
  y += 5;
  doc.setFontSize(10.5);
  doc.text(`DESA ${(data.desa || 'WERASARI').toUpperCase()}`, pageWidth / 2, y, { align: 'center' });
  y += 4.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    (data.kecamatanKabupaten || 'KECAMATAN MALAUSMA KABUPATEN MAJALENGKA JAWA BARAT').toUpperCase(),
    pageWidth / 2,
    y,
    { align: 'center' }
  );

  y += 3;
  doc.setLineWidth(0.75);
  doc.line(marginX, y, pageWidth - marginX, y);
  doc.setLineWidth(0.25);
  doc.line(marginX, y + 1.1, pageWidth - marginX, y + 1.1);

  y += 8.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  const judul = 'SURAT PERNYATAAN';
  doc.text(judul, pageWidth / 2, y, { align: 'center' });
  const jW = doc.getTextWidth(judul);
  doc.setLineWidth(0.4);
  doc.line((pageWidth - jW) / 2, y + 1.2, (pageWidth + jW) / 2, y + 1.2);

  y += 9;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text('Yang bertanda tangan dibawah ini:', marginX, y);
  y += 8;

  const infoRows: [string, string][] = [
    ['Nama lengkap PIC Kader', data.namaKader || ''],
    ['No. Telepon PIC Kader', data.noTelpKader || ''],
    ['Nama Posyandu', data.namaPosyandu || ''],
    ['Alamat Posyandu', data.alamatPosyandu || ''],
  ];
  infoRows.forEach(([label, val]) => {
    doc.text(label, marginX, y);
    doc.text(`: ${val}`, marginX + 52, y, { maxWidth: pageWidth - marginX * 2 - 52 });
    y += 7.5;
  });

  y += 5;
  const rows: (string | number)[][] = [
    ['Balita', data.balitaL || 0, data.balitaP || 0, (data.balitaL || 0) + (data.balitaP || 0)],
    ['Bumil', '', data.bumilP || 0, data.bumilP || 0],
    ['Busui', data.busuiL || 0, data.busuiP || 0, (data.busuiL || 0) + (data.busuiP || 0)],
  ];
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    head: [['Keterangan', 'Laki-laki', 'Perempuan', 'Jumlah']],
    body: rows,
    styles: {
      fontSize: 10,
      cellPadding: 2.3,
      lineColor: INK_BLACK,
      lineWidth: 0.3,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
      valign: 'middle',
    },
    headStyles: {
      fillColor: WHITE_BG,
      textColor: INK_BLACK,
      fontStyle: 'normal',
      halign: 'center',
      lineColor: INK_BLACK,
      lineWidth: 0.3,
    },
    columnStyles: {
      0: { cellWidth: 62, halign: 'left' },
      1: { cellWidth: 33, halign: 'center' },
      2: { cellWidth: 33, halign: 'center' },
      3: { cellWidth: 34, halign: 'center' },
    },
    didDrawCell(d) {
      drawCellGridBorder(doc, d.cell);
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 32) + 10;
  const maxW = pageWidth - marginX * 2;
  const kesediaanTxt = data.statusKesediaan === 'bersedia' ? 'bersedia' : 'tidak bersedia';
  const sppgDesc = data.sppgTujuan.trim() || 'Satuan Pelayanan Pemenuhan Gizi (SPPG) Majalengka, Malausma, Kramat Jaya';

  const para1 = `        Dengan ini menyatakan bahwa (${kesediaanTxt}) menerima MBG yang disalurkan oleh ${sppgDesc}.`;
  const para2 =
    '        Seluruh data dan informasi yang disampaikan adalah benar lengkap dan dapat dipertanggung jawabkan apabila di kemudian hari terbukti data yang disampaikan tidak benar, maka kami bersedia menerima sanksi administratif sesuai ketentuan peraturan perundangan-undangan yang berlaku.';
  const para3 =
    '        Demikian Surat Pernyataan ini dibuat dengan sebenar-benarnya untuk dipergunakan sebagaimana mestinya.';

  [para1, para2, para3].forEach((p) => {
    const lines = doc.splitTextToSize(p, maxW) as string[];
    doc.text(lines, marginX, y);
    y += lines.length * 5.2 + 4;
  });

  const signY = Math.max(y + 10, 224);
  const signX = 128;
  doc.text(data.tempatTanggal || `Malausma, ${formatTanggalID(todayISO())}`, signX, signY);
  doc.text('Yang menyatakan', signX, signY + 5.2);
  doc.setFont('helvetica', 'bold');
  doc.text((data.namaKader || 'KADER POSYANDU').toUpperCase(), signX, signY + 32);

  const slug = (data.namaPosyandu || 'Posyandu').replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`Surat-Pernyataan-Posyandu-${slug}.pdf`);
}

// =========================================================================
// 8. DAFTAR KONTAK PIC SEKOLAH & POSYANDU (A4 PORTRAIT)
// =========================================================================
export function exportPicPDF(
  profil: ProfilSppg,
  picList: PicKontak[],
  filterLabel?: string
) {
  const doc: JsPdfWithAutoTable = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const totalSekolah = picList.filter((p) => p.jenis === 'Sekolah').length;
  const totalPosyandu = picList.filter((p) => p.jenis === 'Posyandu').length;

  let y = addKopSurat(
    doc,
    profil,
    'DAFTAR KONTAK PIC SEKOLAH & KADER POSYANDU',
    `${filterLabel ? `${filterLabel}  ·  ` : ''}Total: ${picList.length} Kontak (${totalSekolah} Sekolah, ${totalPosyandu} Posyandu)`
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    head: [['No', 'Nama PIC / Kader', 'Jabatan / Peran', 'Jenis', 'Sekolah / Posyandu', 'No. HP / WA', 'Alamat']],
    body:
      picList.length > 0
        ? picList.map((p, i) => [
            i + 1,
            p.nama,
            p.jabatan || '-',
            p.jenis,
            p.instansiNama,
            p.noHp || '-',
            p.alamat || '-',
          ])
        : [[{ content: 'Belum ada data PIC terdaftar.', colSpan: 7, styles: { halign: 'center' } }]],
    styles: {
      fontSize: 8.3,
      cellPadding: 2.0,
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
      textColor: INK_BLACK,
      fillColor: WHITE_BG,
      valign: 'middle',
    },
    headStyles: {
      fillColor: HEADER_BG,
      textColor: INK_BLACK,
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center',
      lineColor: BORDER_TABLE,
      lineWidth: 0.3,
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 33, fontStyle: 'bold' },
      2: { cellWidth: 26 },
      3: { cellWidth: 18, halign: 'center' },
      4: { cellWidth: 36 },
      5: { cellWidth: 25 },
      6: { cellWidth: 35 },
    },
    didDrawCell(data) {
      drawCellGridBorder(doc, data.cell);
    },
  });

  addTandaTanganKepala(doc, profil, doc.lastAutoTable?.finalY ?? y + 30);
  doc.save(`Daftar-PIC-SPPG-${todayISO()}.pdf`);
}

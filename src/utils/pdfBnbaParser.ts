import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface TextItemPos {
  str: string;
  x: number;
  y: number;
}

const CANONICAL_BNBA_HEADERS = [
  'Nama',
  'NIK / NISN',
  'Sekolah / Posyandu',
  'Kelompok Sasaran',
  'Usia',
  'HPHT',
  'Tanggal Lahir',
  'Nama Anak / Ibu / Wali',
  'Alamat',
];

function extractIdentityValue(cells: string[], pattern: RegExp): string {
  const joined = cells.join(' ').trim();
  if (!pattern.test(joined)) return '';
  if (cells.length >= 2) {
    const rest = cells.slice(1).join(' ').replace(/^[:=\s-]+/, '').trim();
    if (rest && !/^(nama\s*(posyandu|sekolah)|alamat)/i.test(rest)) {
      return rest;
    }
  }
  const match = joined.match(/[:=]\s*(.+)$/);
  return match ? match[1].trim() : '';
}

function detectSectionKategori(lineText: string): string | null {
  const upper = lineText.toUpperCase();
  if (/LAMPIRAN\s*[A-Z]?\s*[.:-]?\s*DATA\s+PENERIMA\s+MANFAAT/i.test(upper) || /^LAMPIRAN\s+[A-Z]/i.test(upper)) {
    if (upper.includes('IBU HAMIL') || upper.includes('BUMIL')) return 'Bumil';
    if (upper.includes('IBU MENYUSUI') || upper.includes('BUSUI')) return 'Busui';
    if (upper.includes('BALITA') || upper.includes('BADUTA') || upper.includes('BATITA')) return 'Balita';
    if (upper.includes('TK') || upper.includes('PAUD')) return 'TK';
    if (upper.includes('SD') && (upper.includes('1') || upper.includes('2') || upper.includes('3'))) return 'SD Kelas 1-3';
    if (upper.includes('SD') && (upper.includes('4') || upper.includes('5') || upper.includes('6'))) return 'SD Kelas 4-6';
    if (upper.includes('SMP') || upper.includes('MTS')) return 'MTs / SMP';
    if (upper.includes('SMA') || upper.includes('SMK') || upper.includes('MA')) return 'SMA / SMK / MA';
    if (upper.includes('GURU') || upper.includes('TENDIK') || upper.includes('PENDIDIK')) return 'Guru';
  }
  if (/^DATA\s+PENERIMA\s+MANFAAT\s+(IBU\s+HAMIL|BUMIL)/i.test(upper)) return 'Bumil';
  if (/^DATA\s+PENERIMA\s+MANFAAT\s+(IBU\s+MENYUSUI|BUSUI)/i.test(upper)) return 'Busui';
  if (/^DATA\s+PENERIMA\s+MANFAAT\s+BALITA/i.test(upper)) return 'Balita';
  return null;
}

function isSectionHeaderRow(cells: string[]): boolean {
  const joined = cells.join(' ').toUpperCase();
  const hasNama = /NAMA/.test(joined);
  const hasIdOrDate = /NIK|NIJ|NISN|HPHT|TANGGAL\s*LAHIR|USIA|ALAMAT|NAMA\s*ANAK|NAMA\s*IBU/.test(joined);
  return hasNama && hasIdOrDate;
}

function inferKategoriFromHeaders(cells: string[], fallbackKategori: string): string {
  const joined = cells.join(' ').toUpperCase();
  if (joined.includes('IBU HAMIL') || joined.includes('HPHT') || joined.includes('HAID TERAKHIR')) {
    return 'Bumil';
  }
  if (joined.includes('NAMA ANAK') || joined.includes('TANGGAL LAHIR ANAK')) {
    return 'Busui';
  }
  if (joined.includes('NAMA BALITA') || joined.includes('TANGGAL LAHIR BALITA') || joined.includes('NIJ')) {
    return 'Balita';
  }
  return fallbackKategori;
}

function cleanNikValue(raw: string): string {
  const s = (raw || '').trim();
  if (/^\d{10,20}$/.test(s.replace(/\s+/g, ''))) {
    return s.replace(/\s+/g, '');
  }
  return s;
}

function looksLikeNikOrNij(val: string): boolean {
  const digits = val.replace(/\s+/g, '');
  return /^\d{8,20}$/.test(digits);
}

function looksLikeAge(val: string): boolean {
  return /^\d{1,2}(\s*(th|thn|tahun))?$/i.test(val.trim());
}

export async function parseBnbaPdfFile(file: File): Promise<{
  headers: string[];
  rows: Record<string, string>[];
  rawLinesCount: number;
}> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const allLines: string[][] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    const items: TextItemPos[] = [];
    for (const rawItem of textContent.items) {
      if ('str' in rawItem && rawItem.str.trim()) {
        const transform = rawItem.transform;
        items.push({
          str: rawItem.str.trim(),
          x: Math.round(transform[4]),
          y: Math.round(transform[5]),
        });
      }
    }

    // Group items by approximate Y line (tolerance 4px)
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines: TextItemPos[][] = [];
    for (const item of items) {
      const lastLine = lines[lines.length - 1];
      if (!lastLine || Math.abs(lastLine[0].y - item.y) > 4) {
        lines.push([item]);
      } else {
        lastLine.push(item);
      }
    }

    for (const line of lines) {
      line.sort((a, b) => a.x - b.x);
      const cells: string[] = [];
      let currentCell = '';
      let prevX = -999;

      for (const tok of line) {
        if (prevX === -999) {
          currentCell = tok.str;
        } else if (tok.x - prevX > 18) {
          cells.push(currentCell.trim());
          currentCell = tok.str;
        } else {
          currentCell += ' ' + tok.str;
        }
        prevX = tok.x + tok.str.length * 4;
      }
      if (currentCell.trim()) cells.push(currentCell.trim());

      if (cells.length >= 2) {
        allLines.push(cells);
      } else if (cells.length === 1) {
        const splitMulti = cells[0].split(/\s{2,}|\||;/).map((s) => s.trim()).filter(Boolean);
        if (splitMulti.length >= 2) {
          allLines.push(splitMulti);
        } else if (cells[0].trim()) {
          allLines.push([cells[0].trim()]);
        }
      }
    }
  }

  if (allLines.length === 0) {
    return { headers: [], rows: [], rawLinesCount: 0 };
  }

  // Deteksi apakah PDF merupakan formulir multi-bagian BNBA (mis. Ibu Hamil, Ibu Menyusui, Balita / Sekolah)
  const hasMultiSections = allLines.some((cols) => {
    const joined = cols.join(' ');
    return (
      detectSectionKategori(joined) !== null ||
      /nama\s+ibu\s+hamil|hari\s+pertama\s+haid|hpht|nama\s+balita|tanggal\s+lahir\s+balita|\bnij\b/i.test(
        joined
      )
    );
  });

  if (hasMultiSections) {
    let detectedInstansi = '';
    let detectedAlamat = '';
    let activeKategori = '';
    let activeHeaders: string[] = [];
    const structuredRows: Record<string, string>[] = [];

    for (const cols of allLines) {
      const lineText = cols.join(' ').trim();
      if (!lineText) continue;

      if (!detectedInstansi && /^nama\s+(posyandu|sekolah)\b/i.test(cols[0])) {
        const val = extractIdentityValue(cols, /^nama\s+(posyandu|sekolah)\b/i);
        if (val) detectedInstansi = val;
        continue;
      }
      if (!detectedAlamat && /^alamat\s+(posyandu|sekolah)?\b/i.test(cols[0])) {
        const val = extractIdentityValue(cols, /^alamat\s+(posyandu|sekolah)?\b/i);
        if (val) detectedAlamat = val;
        continue;
      }

      const secKat = detectSectionKategori(lineText);
      if (secKat) {
        activeKategori = secKat;
        activeHeaders = [];
        continue;
      }

      if (isSectionHeaderRow(cols)) {
        activeHeaders = cols.map((c) => c.trim());
        activeKategori = inferKategoriFromHeaders(cols, activeKategori);
        continue;
      }

      if (!activeKategori) continue;

      // Abaikan baris kosong / catatan footer / "Belum ada data"
      if (
        /belum ada data|jumlah\s+total|total\s+penerima|coret\s+yang\s+tidak/i.test(lineText) ||
        cols.every((c) => c === '-' || c === '')
      ) {
        continue;
      }

      // Hilangkan nomor urut di kolom pertama jika berupa angka 1..9999
      const workingCols = [...cols];
      let hasNoCol = false;
      if (activeHeaders.length > 0 && /^no\.?$/i.test(activeHeaders[0])) {
        hasNoCol = true;
      } else if (/^\d{1,4}\.?$/.test(workingCols[0]) && workingCols.length >= 3) {
        hasNoCol = true;
      }

      const dataCells = hasNoCol ? workingCols.slice(1) : workingCols;
      const dataHeaderList =
        hasNoCol && activeHeaders.length > 0 && /^no\.?$/i.test(activeHeaders[0])
          ? activeHeaders.slice(1)
          : activeHeaders;

      if (dataCells.length === 0 || !dataCells[0] || /^\d+$/.test(dataCells[0])) continue;

      const rowObj: Record<string, string> = {
        Nama: '',
        'NIK / NISN': '',
        'Sekolah / Posyandu': detectedInstansi || '',
        'Kelompok Sasaran': activeKategori,
        Usia: '',
        HPHT: '',
        'Tanggal Lahir': '',
        'Nama Anak / Ibu / Wali': '',
        Alamat: detectedAlamat || '',
      };

      if (activeKategori === 'Bumil') {
        // Format: Nama Ibu Hamil | NIK | Usia | HPHT
        rowObj.Nama = dataCells[0] || '';
        const col1 = dataCells[1] || '';
        const col2 = dataCells[2] || '';
        const col3 = dataCells[3] || '';
        if (looksLikeNikOrNij(col1)) {
          rowObj['NIK / NISN'] = cleanNikValue(col1);
          rowObj.Usia = col2;
          rowObj.HPHT = col3;
        } else if (looksLikeAge(col1)) {
          rowObj.Usia = col1;
          rowObj.HPHT = col2;
        } else {
          rowObj['NIK / NISN'] = cleanNikValue(col1);
          rowObj.Usia = col2;
          rowObj.HPHT = col3;
        }
      } else if (activeKategori === 'Busui') {
        // Format: Nama Ibu | NIK | Nama Anak | Tanggal Lahir Anak
        rowObj.Nama = dataCells[0] || '';
        rowObj['NIK / NISN'] = cleanNikValue(dataCells[1] || '');
        rowObj['Nama Anak / Ibu / Wali'] = dataCells[2] || '';
        rowObj['Tanggal Lahir'] = dataCells[3] || '';
      } else if (activeKategori === 'Balita') {
        // Format: Nama Balita | NIJ / NIK | Tanggal Lahir Balita | Nama Ibu / Wali
        rowObj.Nama = dataCells[0] || '';
        rowObj['NIK / NISN'] = cleanNikValue(dataCells[1] || '');
        rowObj['Tanggal Lahir'] = dataCells[2] || '';
        rowObj['Nama Anak / Ibu / Wali'] = dataCells[3] || '';
      } else {
        // Format Sekolah atau umum berdasarkan header section
        dataCells.forEach((val, idx) => {
          const h = (dataHeaderList[idx] || '').toLowerCase();
          if (idx === 0 || /nama\s*(lengkap|siswa|peserta|guru)?/.test(h)) {
            if (!rowObj.Nama) rowObj.Nama = val;
          } else if (/nik|nij|nisn/.test(h)) {
            rowObj['NIK / NISN'] = cleanNikValue(val);
          } else if (/usia|umur/.test(h)) {
            rowObj.Usia = val;
          } else if (/hpht|haid/.test(h)) {
            rowObj.HPHT = val;
          } else if (/tanggal\s*lahir|tgl\s*lahir/.test(h)) {
            rowObj['Tanggal Lahir'] = val;
          } else if (/anak|ibu|wali|orang\s*tua/.test(h)) {
            rowObj['Nama Anak / Ibu / Wali'] = val;
          } else if (/alamat/.test(h)) {
            rowObj.Alamat = val;
          }
        });
        if (!rowObj.Nama) rowObj.Nama = dataCells[0] || '';
      }

      if (rowObj.Nama && rowObj.Nama !== '-') {
        structuredRows.push(rowObj);
      }
    }

    if (structuredRows.length > 0) {
      return {
        headers: CANONICAL_BNBA_HEADERS,
        rows: structuredRows,
        rawLinesCount: allLines.length,
      };
    }
  }

  // Fallback parser tabel tunggal standar
  const tableLines = allLines.filter((c) => c.length >= 2);
  if (tableLines.length === 0) {
    return { headers: [], rows: [], rawLinesCount: allLines.length };
  }

  let headerIdx = tableLines.findIndex((cols) =>
    cols.some((c) => /nama|nik|nij|nisn|alamat|sekolah|posyandu|sasaran|jenjang|hpht/i.test(c))
  );
  if (headerIdx === -1) headerIdx = 0;

  const maxCols = Math.max(...tableLines.map((l) => l.length));
  const rawHeaders = Array.from({ length: maxCols }, (_, i) => {
    const val = tableLines[headerIdx]?.[i]?.trim();
    return val || `Kolom ${i + 1}`;
  });

  const rows: Record<string, string>[] = [];
  for (let i = headerIdx + 1; i < tableLines.length; i++) {
    const line = tableLines[i];
    const looksLikeHeader =
      line.some((c) => /^nama$/i.test(c.trim())) && line.some((c) => /alamat|nik|nij|hpht/i.test(c));
    if (looksLikeHeader) continue;

    const obj: Record<string, string> = {};
    rawHeaders.forEach((h, idx) => {
      obj[h] = (line[idx] || '').trim();
    });
    rows.push(obj);
  }

  return { headers: rawHeaders, rows, rawLinesCount: allLines.length };
}

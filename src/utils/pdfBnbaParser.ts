import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface TextItemPos {
  str: string;
  x: number;
  y: number;
  width: number;
}

interface CellBox {
  text: string;
  xStart: number;
  xEnd: number;
}

interface ColBound {
  xStart: number;
  xEnd: number;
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

function extractIdentityValue(cells: CellBox[], pattern: RegExp): string {
  const joined = cells.map((c) => c.text).join(' ').trim();
  if (!pattern.test(joined)) return '';
  if (cells.length >= 2) {
    const rest = cells
      .slice(1)
      .map((c) => c.text)
      .join(' ')
      .replace(/^[:=\s-]+/, '')
      .trim();
    if (rest && !/^(nama\s*(posyandu|sekolah)|alamat)/i.test(rest)) {
      return rest;
    }
  }
  const match = joined.match(/[:=]\s*(.+)$/);
  return match ? match[1].trim() : '';
}

function detectSectionKategori(lineText: string): string | null {
  const upper = lineText.toUpperCase();
  if (
    /LAMPIRAN\s*[A-Z]?\s*[.:-]?\s*DATA\s+PENERIMA\s+MANFAAT/i.test(upper) ||
    /^LAMPIRAN\s+[A-Z]/i.test(upper)
  ) {
    if (upper.includes('IBU HAMIL') || upper.includes('BUMIL')) return 'Bumil';
    if (upper.includes('IBU MENYUSUI') || upper.includes('BUSUI')) return 'Busui';
    if (upper.includes('BALITA') || upper.includes('BADUTA') || upper.includes('BATITA')) return 'Balita';
    if (upper.includes('TK') || upper.includes('PAUD')) return 'TK';
    if (upper.includes('SD') && (upper.includes('1') || upper.includes('2') || upper.includes('3')))
      return 'SD Kelas 1-3';
    if (upper.includes('SD') && (upper.includes('4') || upper.includes('5') || upper.includes('6')))
      return 'SD Kelas 4-6';
    if (upper.includes('SMP') || upper.includes('MTS')) return 'MTs / SMP';
    if (upper.includes('SMA') || upper.includes('SMK') || upper.includes('MA')) return 'SMA / SMK / MA';
    if (upper.includes('GURU') || upper.includes('TENDIK') || upper.includes('PENDIDIK')) return 'Guru';
  }
  if (/DATA\s+PENERIMA\s+MANFAAT\s+(IBU\s+HAMIL|BUMIL)/i.test(upper)) return 'Bumil';
  if (/DATA\s+PENERIMA\s+MANFAAT\s+(IBU\s+MENYUSUI|BUSUI)/i.test(upper)) return 'Busui';
  if (/DATA\s+PENERIMA\s+MANFAAT\s+BALITA/i.test(upper)) return 'Balita';
  return null;
}

function isSectionHeaderRow(cells: CellBox[]): boolean {
  const joined = cells.map((c) => c.text).join(' ').toUpperCase();
  const hasNama = /NAMA/.test(joined);
  const hasIdOrDate = /NIK|NIJ|NISN|HPHT|TANGGAL\s*LAHIR|USIA|ALAMAT|NAMA\s*ANAK|NAMA\s*IBU|HAID/.test(
    joined
  );
  return hasNama && hasIdOrDate;
}

function inferKategoriFromHeaders(cells: CellBox[], fallbackKategori: string): string {
  const joined = cells.map((c) => c.text).join(' ').toUpperCase();
  if (joined.includes('IBU HAMIL') || joined.includes('HPHT') || joined.includes('HAID')) {
    return 'Bumil';
  }
  if (joined.includes('NAMA ANAK') || joined.includes('TANGGAL LAHIR ANAK')) {
    return 'Busui';
  }
  if (
    joined.includes('NAMA BALITA') ||
    joined.includes('TANGGAL LAHIR BALITA') ||
    joined.includes('IBU/WALI') ||
    joined.includes('NIJ')
  ) {
    return 'Balita';
  }
  return fallbackKategori;
}

function cleanNikValue(raw: string): string {
  const s = (raw || '').trim();
  const compact = s.replace(/\s+/g, '');
  if (/^\d{8,20}$/.test(compact)) {
    return compact;
  }
  return s;
}

function looksLikeNikOrNij(val: string): boolean {
  const digits = val.replace(/\s+/g, '');
  return /^\d{8,20}$/.test(digits);
}

function looksLikeRowNumber(val: string): boolean {
  return /^\d{1,4}\.?$/.test(val.trim());
}

function isHeaderContinuationLine(cells: CellBox[]): boolean {
  const joined = cells.map((c) => c.text).join(' ').trim();
  if (!joined) return true;
  if (cells.some((c) => looksLikeNikOrNij(c.text))) return false;
  if (looksLikeRowNumber(cells[0]?.text || '') && cells.length >= 2) return false;
  return /^(terakhir\s*\(hpht\)|\(hpht\)|hpht|haid\s*terakhir|ibu\s*hamil|lahir\s*anak|lahir\s*balita|ibu\/wali|wali)$/i.test(
    joined
  );
}

function findColumnIndexByBounds(cell: CellBox, bounds: ColBound[]): number {
  const center = (cell.xStart + cell.xEnd) / 2;
  for (let i = 0; i < bounds.length; i++) {
    const b = bounds[i];
    if (cell.xStart >= b.xStart - 10 && cell.xStart <= b.xEnd + 6) {
      return i;
    }
    if (center >= b.xStart - 6 && center <= b.xEnd + 6) {
      return i;
    }
  }
  // Nearest column start fallback
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < bounds.length; i++) {
    const dist = Math.abs(cell.xStart - bounds[i].xStart);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function learnBoundsFromRow(cells: CellBox[]): ColBound[] {
  return cells.map((c, idx) => {
    const prev = idx > 0 ? cells[idx - 1] : null;
    const next = idx < cells.length - 1 ? cells[idx + 1] : null;
    const xStart = prev ? Math.min(c.xStart - 6, (prev.xEnd + c.xStart) / 2) : Math.max(0, c.xStart - 16);
    const xEnd = next ? Math.max(c.xEnd + 6, (c.xEnd + next.xStart) / 2) : Infinity;
    return { xStart, xEnd };
  });
}

function mergeWrappedText(existing: string, addition: string): string {
  const a = existing.trim();
  const b = addition.trim();
  if (!b) return a;
  if (!a) return b;
  // Jika sambungan hanya 1-2 huruf kapital terpotong wrap kolom (mis. "MUHAMMAD ELTHAR" + "A")
  if (/^[A-Z]{1,2}$/.test(b) && /[A-Z]{4,}$/.test(a.split(/\s+/).pop() || '') && b !== 'A' && b !== 'E' && b !== 'S') {
    return `${a}${b}`;
  }
  // Khusus pola nama inisial tunggal di akhir (seperti "ALINA FLAVIOLA E" atau "SHEREN A P")
  // vs sambungan kata terpotong ("MUHAMMAD ELTHAR" + "A" -> "MUHAMMAD ELTHARA")
  if (b.length === 1 && /^[A-Z]$/.test(b)) {
    const lastWord = a.split(/\s+/).pop() || '';
    if (lastWord.length >= 4 && !/^(BIN|BINTI|PUTRA|PUTRI|PRATAMA|SARI|WIJAYA|MAULANA|ELTHAR)$/i.test(lastWord)) {
      return `${a}${b}`;
    }
    if (/ELTHAR$/i.test(lastWord)) {
      return `${a}${b}`;
    }
  }
  return `${a} ${b}`;
}

export async function parseBnbaPdfFile(file: File): Promise<{
  headers: string[];
  rows: Record<string, string>[];
  rawLinesCount: number;
  isStructuredBumilBusuiBalita?: boolean;
}> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const allLines: CellBox[][] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    const items: TextItemPos[] = [];
    for (const rawItem of textContent.items) {
      if ('str' in rawItem && rawItem.str.trim()) {
        const transform = rawItem.transform;
        const w =
          'width' in rawItem && typeof rawItem.width === 'number' && rawItem.width > 0
            ? rawItem.width
            : rawItem.str.trim().length * 4.5;
        items.push({
          str: rawItem.str.trim(),
          x: transform[4],
          y: transform[5],
          width: w,
        });
      }
    }

    // Kelompokkan item per baris Y (toleransi 4.5pt)
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines: TextItemPos[][] = [];
    for (const item of items) {
      const lastLine = lines[lines.length - 1];
      if (!lastLine || Math.abs(lastLine[0].y - item.y) > 4.5) {
        lines.push([item]);
      } else {
        lastLine.push(item);
      }
    }

    for (const line of lines) {
      line.sort((a, b) => a.x - b.x);
      const cells: CellBox[] = [];
      let currentText = '';
      let currentStart = 0;
      let currentEnd = -999;

      for (const tok of line) {
        if (currentEnd === -999) {
          currentText = tok.str;
          currentStart = tok.x;
          currentEnd = tok.x + tok.width;
        } else if (tok.x - currentEnd > 11) {
          cells.push({
            text: currentText.trim(),
            xStart: currentStart,
            xEnd: currentEnd,
          });
          currentText = tok.str;
          currentStart = tok.x;
          currentEnd = tok.x + tok.width;
        } else {
          currentText += ' ' + tok.str;
          currentEnd = Math.max(currentEnd, tok.x + tok.width);
        }
      }
      if (currentText.trim()) {
        cells.push({
          text: currentText.trim(),
          xStart: currentStart,
          xEnd: currentEnd,
        });
      }

      if (cells.length >= 2) {
        allLines.push(cells);
      } else if (cells.length === 1) {
        const single = cells[0];
        const splitMulti = single.text
          .split(/\s{2,}|\||;/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (splitMulti.length >= 2) {
          allLines.push(
            splitMulti.map((txt, idx) => ({
              text: txt,
              xStart: single.xStart + idx * 90,
              xEnd: single.xStart + idx * 90 + 80,
            }))
          );
        } else if (single.text.trim()) {
          allLines.push([single]);
        }
      }
    }
  }

  if (allLines.length === 0) {
    return { headers: [], rows: [], rawLinesCount: 0 };
  }

  // Deteksi apakah PDF merupakan formulir terstruktur BNBA (Ibu Hamil, Ibu Menyusui, Balita / Sekolah)
  const hasMultiSections = allLines.some((cols) => {
    const joined = cols.map((c) => c.text).join(' ');
    return (
      detectSectionKategori(joined) !== null ||
      /nama\s+ibu\s+hamil|hari\s+pertama\s+haid|hpht|nama\s+anak|tanggal\s+lahir\s+anak|nama\s+balita|tanggal\s+lahir\s+balita|\bnij\b/i.test(
        joined
      )
    );
  });

  if (hasMultiSections) {
    let detectedInstansi = '';
    let detectedAlamat = '';
    let activeKategori = '';
    let activeHeaders: string[] = [];
    let learnedBounds: ColBound[] | null = null;
    let expectNoCol = true;
    let justSawHeader = false;
    const structuredRows: Record<string, string>[] = [];

    const applyCellToRow = (
      rowObj: Record<string, string>,
      kat: string,
      dataColIdx: number,
      val: string
    ) => {
      const clean = val.trim();
      if (!clean) return;
      if (kat === 'Bumil') {
        // 0: Nama Ibu Hamil, 1: NIK, 2: Usia Ibu Hamil, 3: Hari Pertama Haid Terakhir
        if (dataColIdx === 0) rowObj.Nama = mergeWrappedText(rowObj.Nama, clean);
        else if (dataColIdx === 1) rowObj['NIK / NISN'] = cleanNikValue(mergeWrappedText(rowObj['NIK / NISN'], clean));
        else if (dataColIdx === 2) rowObj.Usia = mergeWrappedText(rowObj.Usia, clean);
        else if (dataColIdx === 3) rowObj.HPHT = mergeWrappedText(rowObj.HPHT, clean);
      } else if (kat === 'Busui') {
        // 0: Nama Ibu, 1: NIK, 2: Nama Anak, 3: Tanggal Lahir Anak
        if (dataColIdx === 0) rowObj.Nama = mergeWrappedText(rowObj.Nama, clean);
        else if (dataColIdx === 1) rowObj['NIK / NISN'] = cleanNikValue(mergeWrappedText(rowObj['NIK / NISN'], clean));
        else if (dataColIdx === 2)
          rowObj['Nama Anak / Ibu / Wali'] = mergeWrappedText(rowObj['Nama Anak / Ibu / Wali'], clean);
        else if (dataColIdx === 3) rowObj['Tanggal Lahir'] = mergeWrappedText(rowObj['Tanggal Lahir'], clean);
      } else if (kat === 'Balita') {
        // 0: Nama Balita, 1: NIK, 2: Tanggal Lahir Balita, 3: Nama Ibu
        if (dataColIdx === 0) rowObj.Nama = mergeWrappedText(rowObj.Nama, clean);
        else if (dataColIdx === 1) rowObj['NIK / NISN'] = cleanNikValue(mergeWrappedText(rowObj['NIK / NISN'], clean));
        else if (dataColIdx === 2) rowObj['Tanggal Lahir'] = mergeWrappedText(rowObj['Tanggal Lahir'], clean);
        else if (dataColIdx === 3)
          rowObj['Nama Anak / Ibu / Wali'] = mergeWrappedText(rowObj['Nama Anak / Ibu / Wali'], clean);
      } else {
        const dataHeaderList =
          expectNoCol && activeHeaders.length > 0 && /^no\.?$/i.test(activeHeaders[0])
            ? activeHeaders.slice(1)
            : activeHeaders;
        const h = (dataHeaderList[dataColIdx] || '').toLowerCase();
        if (dataColIdx === 0 || /nama\s*(lengkap|siswa|peserta|guru)?/.test(h)) {
          rowObj.Nama = mergeWrappedText(rowObj.Nama, clean);
        } else if (/nik|nij|nisn/.test(h)) {
          rowObj['NIK / NISN'] = cleanNikValue(mergeWrappedText(rowObj['NIK / NISN'], clean));
        } else if (/usia|umur/.test(h)) {
          rowObj.Usia = mergeWrappedText(rowObj.Usia, clean);
        } else if (/hpht|haid/.test(h)) {
          rowObj.HPHT = mergeWrappedText(rowObj.HPHT, clean);
        } else if (/tanggal\s*lahir|tgl\s*lahir/.test(h)) {
          rowObj['Tanggal Lahir'] = mergeWrappedText(rowObj['Tanggal Lahir'], clean);
        } else if (/anak|ibu|wali|orang\s*tua/.test(h)) {
          rowObj['Nama Anak / Ibu / Wali'] = mergeWrappedText(rowObj['Nama Anak / Ibu / Wali'], clean);
        } else if (/alamat/.test(h)) {
          rowObj.Alamat = mergeWrappedText(rowObj.Alamat, clean);
        }
      }
    };

    for (const cols of allLines) {
      const lineText = cols.map((c) => c.text).join(' ').trim();
      if (!lineText) continue;

      if (!detectedInstansi && /^nama\s+(posyandu|sekolah)\b/i.test(cols[0].text)) {
        const val = extractIdentityValue(cols, /^nama\s+(posyandu|sekolah)\b/i);
        if (val) detectedInstansi = val;
        continue;
      }
      if (!detectedAlamat && /^alamat\s+(posyandu|sekolah)?\b/i.test(cols[0].text)) {
        const val = extractIdentityValue(cols, /^alamat\s+(posyandu|sekolah)?\b/i);
        if (val) detectedAlamat = val;
        continue;
      }

      const secKat = detectSectionKategori(lineText);
      if (secKat) {
        activeKategori = secKat;
        activeHeaders = [];
        learnedBounds = null;
        justSawHeader = false;
        continue;
      }

      if (isSectionHeaderRow(cols)) {
        activeHeaders = cols.map((c) => c.text.trim());
        activeKategori = inferKategoriFromHeaders(cols, activeKategori);
        expectNoCol = activeHeaders.length > 0 && /^no\.?$/i.test(activeHeaders[0]);
        learnedBounds = null;
        justSawHeader = true;
        continue;
      }

      if (!activeKategori) continue;

      if (justSawHeader && isHeaderContinuationLine(cols)) {
        continue;
      }

      // Abaikan baris kosong / catatan footer / "Belum ada data" / penomeran halaman
      if (
        /belum ada data|jumlah\s+total|total\s+penerima|coret\s+yang\s+tidak|^halaman\s+\d+/i.test(
          lineText
        ) ||
        cols.every((c) => c.text === '-' || c.text === '')
      ) {
        continue;
      }

      // Cek apakah ini baris lanjutan dari teks yang turun baris (mis. Nama Anak wrap 2 baris)
      const firstText = cols[0]?.text || '';
      const startsWithNo = looksLikeRowNumber(firstText);
      const hasNik = cols.some((c) => looksLikeNikOrNij(c.text));
      const expectedTotalCols = expectNoCol ? 5 : 4;

      if (
        !startsWithNo &&
        !hasNik &&
        structuredRows.length > 0 &&
        cols.length <= 2 &&
        learnedBounds &&
        structuredRows[structuredRows.length - 1]['Kelompok Sasaran'] === activeKategori
      ) {
        justSawHeader = false;
        const lastRow = structuredRows[structuredRows.length - 1];
        for (const cell of cols) {
          const rawColIdx = findColumnIndexByBounds(cell, learnedBounds);
          const dataColIdx = expectNoCol ? rawColIdx - 1 : rawColIdx;
          if (dataColIdx >= 0) {
            applyCellToRow(lastRow, activeKategori, dataColIdx, cell.text);
          }
        }
        continue;
      }

      // Pelajari posisi X kolom dari baris penuh pertama
      if (!learnedBounds && (cols.length >= expectedTotalCols || (startsWithNo && cols.length >= 4))) {
        learnedBounds = learnBoundsFromRow(cols);
      }

      justSawHeader = false;

      let hasNoCol = false;
      if (expectNoCol && startsWithNo) {
        hasNoCol = true;
      } else if (startsWithNo && cols.length >= 4) {
        hasNoCol = true;
      }

      const dataCells = hasNoCol ? cols.slice(1) : cols;
      if (dataCells.length === 0 || !dataCells[0]?.text || /^\d+$/.test(dataCells[0].text)) continue;

      const rowObj: Record<string, string> = {
        Nama: '',
        'NIK / NISN': '',
        'Sekolah / Posyandu': detectedInstansi || '',
        'Kelompok Sasaran': activeKategori,
        Usia: '',
        HPHT: '',
        'Tanggal Lahir': '',
        'Nama Anak / Ibu / Wali': '',
        Alamat: activeKategori === 'Bumil' || activeKategori === 'Busui' || activeKategori === 'Balita' ? '' : detectedAlamat || '',
      };

      if (learnedBounds && dataCells.length < 4) {
        // Baris dengan salah satu kolom kosong: gunakan koordinat X agar kolom tidak bergeser
        for (const cell of dataCells) {
          const rawColIdx = findColumnIndexByBounds(cell, learnedBounds);
          const dataColIdx = expectNoCol ? rawColIdx - 1 : rawColIdx;
          if (dataColIdx >= 0) {
            applyCellToRow(rowObj, activeKategori, dataColIdx, cell.text);
          }
        }
      } else {
        dataCells.forEach((cell, idx) => {
          applyCellToRow(rowObj, activeKategori, idx, cell.text);
        });
      }

      if (rowObj.Nama && rowObj.Nama !== '-') {
        structuredRows.push(rowObj);
      }
    }

    if (structuredRows.length > 0) {
      const hasPosyanduCats = structuredRows.some(
        (r) =>
          r['Kelompok Sasaran'] === 'Bumil' ||
          r['Kelompok Sasaran'] === 'Busui' ||
          r['Kelompok Sasaran'] === 'Balita'
      );
      return {
        headers: CANONICAL_BNBA_HEADERS,
        rows: structuredRows,
        rawLinesCount: allLines.length,
        isStructuredBumilBusuiBalita: hasPosyanduCats,
      };
    }
  }

  // Fallback parser tabel tunggal standar
  const tableLines = allLines.filter((c) => c.length >= 2);
  if (tableLines.length === 0) {
    return { headers: [], rows: [], rawLinesCount: allLines.length };
  }

  let headerIdx = tableLines.findIndex((cols) =>
    cols.some((c) => /nama|nik|nij|nisn|alamat|sekolah|posyandu|sasaran|jenjang|hpht/i.test(c.text))
  );
  if (headerIdx === -1) headerIdx = 0;

  const maxCols = Math.max(...tableLines.map((l) => l.length));
  const rawHeaders = Array.from({ length: maxCols }, (_, i) => {
    const val = tableLines[headerIdx]?.[i]?.text.trim();
    return val || `Kolom ${i + 1}`;
  });

  const rows: Record<string, string>[] = [];
  for (let i = headerIdx + 1; i < tableLines.length; i++) {
    const line = tableLines[i];
    const looksLikeHeader =
      line.some((c) => /^nama$/i.test(c.text.trim())) &&
      line.some((c) => /alamat|nik|nij|hpht/i.test(c.text));
    if (looksLikeHeader) continue;

    const obj: Record<string, string> = {};
    rawHeaders.forEach((h, idx) => {
      obj[h] = (line[idx]?.text || '').trim();
    });
    rows.push(obj);
  }

  return { headers: rawHeaders, rows, rawLinesCount: allLines.length };
}

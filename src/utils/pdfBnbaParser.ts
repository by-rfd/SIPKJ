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
      // Merge cells that are very close horizontally (within 8px), split columns when gap > 14px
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
        // Check if separated by pipes, semicolons, or multiple spaces
        const splitMulti = cells[0].split(/\s{2,}|\||;/).map((s) => s.trim()).filter(Boolean);
        if (splitMulti.length >= 2) {
          allLines.push(splitMulti);
        }
      }
    }
  }

  if (allLines.length === 0) {
    return { headers: [], rows: [], rawLinesCount: 0 };
  }

  // Detect header line containing keywords like Nama / NIK / Alamat / Sekolah / Sasaran
  let headerIdx = allLines.findIndex((cols) =>
    cols.some((c) => /nama|nik|nisn|alamat|sekolah|posyandu|sasaran|jenjang/i.test(c))
  );
  if (headerIdx === -1) headerIdx = 0;

  const maxCols = Math.max(...allLines.map((l) => l.length));
  const rawHeaders = Array.from({ length: maxCols }, (_, i) => {
    const val = allLines[headerIdx]?.[i]?.trim();
    return val || `Kolom ${i + 1}`;
  });

  const rows: Record<string, string>[] = [];
  for (let i = headerIdx + 1; i < allLines.length; i++) {
    const line = allLines[i];
    // Skip repeated headers on subsequent pages
    const looksLikeHeader = line.some((c) => /^nama$/i.test(c.trim())) && line.some((c) => /alamat|nik/i.test(c));
    if (looksLikeHeader) continue;

    // Strip leading serial number if first column is just "1", "2", etc. and line has > 2 columns
    const obj: Record<string, string> = {};
    rawHeaders.forEach((h, idx) => {
      obj[h] = (line[idx] || '').trim();
    });
    rows.push(obj);
  }

  return { headers: rawHeaders, rows, rawLinesCount: allLines.length };
}

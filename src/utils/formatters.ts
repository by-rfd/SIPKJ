const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const BULAN_SINGKAT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatTanggalID(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('T')[0].split('-');
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  const monthIdx = parseInt(m, 10) - 1;
  if (monthIdx < 0 || monthIdx > 11) return dateStr;
  const dayPadded = d.padStart(2, '0');
  return `${dayPadded} ${BULAN_ID[monthIdx]} ${y}`;
}

export function formatTanggalSingkatID(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('T')[0].split('-');
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  const monthIdx = parseInt(m, 10) - 1;
  if (monthIdx < 0 || monthIdx > 11) return dateStr;
  return `${parseInt(d, 10)} ${BULAN_SINGKAT_ID[monthIdx]} ${y}`;
}

export function formatBulanTahunID(yearMonth: string): string {
  const [y, m] = yearMonth.split('-');
  const idx = parseInt(m, 10) - 1;
  if (idx < 0 || idx > 11 || !y) return yearMonth;
  return `${BULAN_ID[idx]} ${y}`;
}

const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function formatHariTanggalID(dateStr: string): string {
  if (!dateStr) return '-';
  const clean = dateStr.split('T')[0];
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return formatTanggalID(dateStr);
  const hari = HARI_ID[d.getDay()] ?? '';
  return `${hari}, ${formatTanggalID(clean)}`;
}

export function formatTanggalSlash(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('T')[0].split('-');
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
}

export function formatAngka(num: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.round(num));
}

export function formatDesimal(num: number, decimals = 1): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

export function formatGizi(num: number): string {
  const rounded = Math.round((Number(num) || 0) * 100) / 100;
  const hasTwoDecimals = Math.round(rounded * 100) % 10 !== 0;
  const minFrac = rounded % 1 === 0 ? 0 : hasTwoDecimals ? 2 : 1;
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: minFrac,
    maximumFractionDigits: 2,
  }).format(rounded);
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthISO(): string {
  return todayISO().slice(0, 7);
}

export function formatWaUrl(phone: string, text?: string): string {
  let clean = phone.replace(/[^0-9]/g, '');
  if (clean.startsWith('0')) {
    clean = '62' + clean.slice(1);
  } else if (!clean.startsWith('62') && clean.length > 0) {
    clean = '62' + clean;
  }
  const base = `https://wa.me/${clean}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function toRomanMonth(month1To12: number): string {
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  return romans[month1To12 - 1] ?? 'I';
}

export function estimateDataUrlBytes(dataUrl: string): number {
  if (!dataUrl || typeof dataUrl !== 'string') return 0;
  return new Blob([dataUrl]).size;
}

function hasTransparentPixels(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] < 250) return true;
    }
  } catch {
    return true;
  }
  return false;
}

function encodeImageWithTargetSize(
  img: HTMLImageElement,
  maxWidth: number,
  quality: number,
  preserveTransparency: boolean,
  maxBytes: number
): string {
  let targetW = img.width;
  let targetH = img.height;
  if (targetW > maxWidth && targetW > 0) {
    targetH = Math.max(1, Math.round((targetH * maxWidth) / targetW));
    targetW = maxWidth;
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const renderAt = (w: number, h: number, asPng: boolean, q: number): string => {
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    if (!asPng) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    return asPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', q);
  };

  if (preserveTransparency) {
    canvas.width = targetW;
    canvas.height = targetH;
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);
    const hasAlpha = hasTransparentPixels(ctx, targetW, targetH);

    if (hasAlpha) {
      let best = canvas.toDataURL('image/png');
      let scale = 0.8;
      while (best.length > maxBytes && Math.round(targetW * scale) >= 140) {
        best = renderAt(
          Math.round(targetW * scale),
          Math.max(1, Math.round(targetH * scale)),
          true,
          quality
        );
        scale -= 0.15;
      }
      return best;
    }
  }

  const qualitySteps = Array.from(
    new Set([quality, Math.min(quality, 0.56), 0.46, 0.38])
  ).sort((a, b) => b - a);

  let w = targetW;
  let h = targetH;
  let best = '';

  for (let pass = 0; pass < 3; pass++) {
    for (const q of qualitySteps) {
      best = renderAt(w, h, false, q);
      if (best.length <= maxBytes) return best;
    }
    if (w <= 360) break;
    w = Math.max(360, Math.round(w * 0.76));
    h = Math.max(1, Math.round(h * 0.76));
  }

  return best;
}

export async function compressImageFile(
  file: File,
  maxWidth = 640,
  quality = 0.65,
  preserveTransparency = false,
  maxBytes = 52_000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        reject(new Error('Gagal membaca file gambar'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const isPngOrWebp =
          file.type === 'image/png' ||
          file.type === 'image/webp' ||
          file.name.toLowerCase().endsWith('.png');
        const out = encodeImageWithTargetSize(
          img,
          maxWidth,
          quality,
          preserveTransparency && isPngOrWebp,
          maxBytes
        );
        resolve(out || rawDataUrl);
      };
      img.onerror = () => reject(new Error('Gagal memproses gambar'));
      img.src = rawDataUrl;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.readAsDataURL(file);
  });
}

export async function compressDataUrlImage(
  dataUrl: string,
  maxWidth = 640,
  quality = 0.65,
  preserveTransparency = false,
  maxBytes = 52_000
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image')) return dataUrl;
  if (dataUrl.length <= maxBytes) return dataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const isPng = dataUrl.startsWith('data:image/png') || dataUrl.startsWith('data:image/webp');
      const out = encodeImageWithTargetSize(
        img,
        maxWidth,
        quality,
        preserveTransparency && isPng,
        maxBytes
      );
      if (out && out.length < dataUrl.length) {
        resolve(out);
      } else {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export const BULAN_OPTIONS = BULAN_ID.map((nama, idx) => ({
  value: String(idx + 1).padStart(2, '0'),
  label: nama,
}));

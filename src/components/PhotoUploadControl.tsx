import React, { useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Trash2 } from 'lucide-react';
import { compressImageFile } from '../utils/formatters';

interface PhotoUploadControlProps {
  value: string;
  onChange: (dataUrl: string) => void;
  label?: string;
  compact?: boolean;
}

export const PhotoUploadControl: React.FC<PhotoUploadControlProps> = ({
  value,
  onChange,
  label = 'Foto Dokumentasi',
  compact = false,
}) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    try {
      const compressed = await compressImageFile(file, 640, 0.65, false, 52_000);
      onChange(compressed);
    } catch {
      // ignore error
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  const approxKb = value ? Math.max(1, Math.round((value.length * 0.75) / 1024)) : 0;

  return (
    <div className="space-y-2">
      {label && <label className="block text-xs font-medium text-slate-700">{label}</label>}

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFile}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
      />

      {value ? (
        <div className="relative border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
          <img
            src={value}
            alt={label}
            className={`w-full object-cover ${compact ? 'h-32' : 'h-44'}`}
          />
          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-slate-900/70 text-white text-[10px] font-tabular">
            ~{approxKb} KB
          </span>
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white border-t border-slate-200">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] px-2 py-1 rounded-lg hover:bg-blue-50 transition-colors whitespace-nowrap"
              >
                Foto Ulang
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                Ganti Galeri
              </button>
            </div>
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Hapus foto"
              className="text-xs font-medium text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-rose-50 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
          </div>
        </div>
      ) : (
        <div className={`grid grid-cols-2 gap-2 ${compact ? '' : 'pt-0.5'}`}>
          <button
            type="button"
            disabled={processing}
            onClick={() => cameraInputRef.current?.click()}
            className="min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-blue-200 bg-blue-50/75 text-[#1D4ED8] hover:bg-blue-100/80 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>{processing ? 'Memproses...' : 'Ambil Foto'}</span>
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={() => galleryInputRef.current?.click()}
            className="min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors whitespace-nowrap"
          >
            <ImageIcon className="w-4 h-4 shrink-0" />
            <span>Pilih Galeri</span>
          </button>
        </div>
      )}
    </div>
  );
};

import React from 'react';
import { ProfilSppg } from '../types/sipkj';

export const KopSuratPreview: React.FC<{ profil: ProfilSppg }> = ({ profil }) => {
  return (
    <div className="border-b-4 border-double border-slate-900 pb-3 mb-5">
      <div className="flex items-center justify-between gap-3">
        {profil.logoDataUrl ? (
          <img
            src={profil.logoDataUrl}
            alt="Logo Kiri"
            className="h-14 sm:h-16 w-auto max-w-[84px] sm:max-w-[96px] object-contain shrink-0"
          />
        ) : (
          <div className="w-14 h-14 rounded-full border-2 border-amber-400 bg-[#122E5E] flex flex-col items-center justify-center shrink-0 text-white font-display font-bold text-xs">
            <span>BGN</span>
            <span className="text-[9px] text-amber-300">SPPG</span>
          </div>
        )}

        <div className="flex-1 text-center leading-snug">
          <p className="text-[11px] font-medium tracking-wide text-slate-800 uppercase">
            BADAN GIZI NASIONAL
          </p>
          <p className="text-[11px] font-medium tracking-wide text-slate-800 uppercase">
            {profil.subJudulKop || 'SATUAN PEMENUHAN PELAYANAN GIZI (SPPG)'}
          </p>
          <h2 className="font-display text-sm sm:text-base font-bold text-slate-950 uppercase tracking-tight">
            {profil.namaInstansi}
          </h2>
          <p className="text-[11px] font-bold text-slate-800 font-tabular">
            ID SPPG : {profil.idSppg || profil.nipKepala || '-'}
          </p>
          {profil.namaYayasan && (
            <p className="text-xs font-bold text-slate-900 uppercase">{profil.namaYayasan}</p>
          )}
          <p className="text-[10.5px] text-slate-600 mt-0.5">{profil.alamat}</p>
        </div>

        {profil.logoKananDataUrl ? (
          <img
            src={profil.logoKananDataUrl}
            alt="Logo Kanan"
            className="h-14 sm:h-16 w-auto max-w-[116px] sm:max-w-[144px] object-contain shrink-0"
          />
        ) : (
          <div className="w-14 h-14 rounded-xl border border-blue-200 bg-blue-50/80 flex flex-col items-center justify-center shrink-0 text-[#1D4ED8] font-display font-bold text-[10px] text-center px-1">
            <span>YAYASAN</span>
          </div>
        )}
      </div>
    </div>
  );
};

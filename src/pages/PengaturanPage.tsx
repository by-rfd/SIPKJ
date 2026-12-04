import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  Copy,
  Database,
  Download,
  ExternalLink,
  HardDrive,
  ImageDown,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useSipkjStore } from '../store/useSipkjStore';
import { ProfilSppg } from '../types/sipkj';
import {
  compressImageFile,
  estimateDataUrlBytes,
  formatTanggalID,
  todayISO,
} from '../utils/formatters';

interface PengaturanPageProps {
  onOpenVolunteer: (route: '#/relawan/penerimaan-barang' | '#/relawan/limbah') => void;
}

const SUPABASE_SQL_SNIPPET = `CREATE TABLE IF NOT EXISTS public.sipkj_workspaces (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.sipkj_workspaces ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON TABLE public.sipkj_workspaces TO service_role;`;

export const PengaturanPage: React.FC<PengaturanPageProps> = ({ onOpenVolunteer }) => {
  const {
    db,
    supabaseSync,
    setWorkspaceId,
    pushToSupabase,
    pullFromSupabase,
    refreshSupabaseStatus,
    unlockSync,
    claimSyncPasscode,
    lockSync,
    optimizeDatabaseImages,
    pruneOldPhotos,
    updateProfil,
    exportBackupJson,
    importBackupJson,
    resetToSeed,
  } = useSipkjStore();
  const [form, setForm] = useState<ProfilSppg>({ ...db.profil });
  const [savedFlag, setSavedFlag] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [syncMessage, setSyncMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [optimizingImages, setOptimizingImages] = useState(false);
  const [workspaceInput, setWorkspaceInput] = useState<string>(supabaseSync.workspaceId);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeConfirm, setPasscodeConfirm] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const logoKananInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const storageBreakdown = useMemo(() => {
    const logoBytes =
      estimateDataUrlBytes(db.profil.logoDataUrl) +
      estimateDataUrlBytes(db.profil.logoKananDataUrl || '');
    const barangPhotoBytes = db.penerimaanBarang.reduce(
      (sum, x) => sum + estimateDataUrlBytes(x.fotoDataUrl),
      0
    );
    const limbahPhotoBytes = db.dataLimbah.reduce((sum, x) => {
      const k = x.kategori;
      return (
        sum +
        estimateDataUrlBytes(k.karbohidrat.fotoDataUrl) +
        estimateDataUrlBytes(k.proteinHewani.fotoDataUrl) +
        estimateDataUrlBytes(k.proteinNabati.fotoDataUrl) +
        estimateDataUrlBytes(k.sayuran.fotoDataUrl) +
        estimateDataUrlBytes(k.buahBuahan.fotoDataUrl)
      );
    }, 0);
    const totalBytes = supabaseSync.payloadBytes || estimateDataUrlBytes(JSON.stringify(db));
    const mediaBytes = logoBytes + barangPhotoBytes + limbahPhotoBytes;
    const textBytes = Math.max(0, totalBytes - mediaBytes);
    return {
      logoKb: Math.round(logoBytes / 1024),
      barangKb: Math.round(barangPhotoBytes / 1024),
      limbahKb: Math.round(limbahPhotoBytes / 1024),
      textKb: Math.round(textBytes / 1024),
      totalKb: Math.round(totalBytes / 1024),
    };
  }, [db, supabaseSync.payloadBytes]);

  useEffect(() => {
    setForm({ ...db.profil });
  }, [db.profil]);

  useEffect(() => {
    setWorkspaceInput(supabaseSync.workspaceId);
  }, [supabaseSync.workspaceId]);

  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const urlBarang = `${baseUrl}#/relawan/penerimaan-barang`;
  const urlLimbah = `${baseUrl}#/relawan/limbah`;

  const handleSaveProfil = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfil(form);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2000);
  };

  const handleLogoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoDataUrl' | 'logoKananDataUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 320, 0.8, true, 60_000);
      setForm((prev) => ({ ...prev, [field]: compressed }));
    } catch {
      // ignore
    }
    e.target.value = '';
  };

  const handleDownloadJson = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Backup-SIPKJ-SPPG-Kramatjaya-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importBackupJson(text);
    setBackupMessage({ ok: res.ok, text: res.message });
    e.target.value = '';
  };

  const copyLink = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Profil & Kop Surat */}
      <form onSubmit={handleSaveProfil} className="sipkj-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Profil Instansi & Kop Surat SPPG Kramatjaya
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Digunakan otomatis pada header aplikasi, Kop Surat 2-logo BGN/Yayasan, dan seluruh PDF
            </p>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
          >
            {savedFlag ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            <span>{savedFlag ? 'Profil Tersimpan' : 'Simpan Profil'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Logos Column */}
          <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-3">
            {/* Logo Kiri (BGN / Utama) */}
            <div className="border border-blue-100 rounded-2xl p-4 bg-[#F4F8FF] flex flex-col items-center justify-center space-y-2.5">
              <div className="text-[11px] font-semibold text-slate-600">Logo Kiri (BGN / SPPG)</div>
              {form.logoDataUrl ? (
                <img
                  src={form.logoDataUrl}
                  alt="Logo Kiri SPPG"
                  className="h-20 w-auto max-w-[120px] object-contain rounded-xl bg-white p-1.5 border border-blue-100"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#0F296B] to-[#1D4ED8] text-white font-display font-bold text-base flex items-center justify-center shadow-md">
                  BGN
                </div>
              )}
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleLogoUpload(e, 'logoDataUrl')}
                className="hidden"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700"
                >
                  Upload Logo
                </button>
                {form.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, logoDataUrl: '' })}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>

            {/* Logo Kanan (Yayasan) */}
            <div className="border border-blue-100 rounded-2xl p-4 bg-[#F4F8FF] flex flex-col items-center justify-center space-y-2.5">
              <div className="text-[11px] font-semibold text-slate-600">Logo Kanan (Yayasan)</div>
              {form.logoKananDataUrl ? (
                <img
                  src={form.logoKananDataUrl}
                  alt="Logo Kanan Yayasan"
                  className="h-20 w-auto max-w-[180px] object-contain rounded-xl bg-white p-1.5 border border-slate-200"
                />
              ) : (
                <div className="w-28 h-20 rounded-2xl border-2 border-dashed border-slate-300 text-slate-400 font-display font-bold text-xs flex items-center justify-center text-center px-2">
                  Logo Yayasan
                </div>
              )}
              <input
                ref={logoKananInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleLogoUpload(e, 'logoKananDataUrl')}
                className="hidden"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => logoKananInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  Upload Logo
                </button>
                {form.logoKananDataUrl && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, logoKananDataUrl: '' })}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Fields Column */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Instansi SPPG
              </label>
              <input
                type="text"
                required
                value={form.namaInstansi}
                onChange={(e) => setForm({ ...form, namaInstansi: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ID SPPG</label>
              <input
                type="text"
                value={form.idSppg || ''}
                onChange={(e) => setForm({ ...form, idSppg: e.target.value })}
                placeholder="Misal: GGT329QB"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-tabular"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Yayasan</label>
              <input
                type="text"
                value={form.namaYayasan || ''}
                onChange={(e) => setForm({ ...form, namaYayasan: e.target.value })}
                placeholder="Misal: YAYASAN DARMA BANDHAWA KULINARI"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sub-Judul Kop Surat
              </label>
              <input
                type="text"
                value={form.subJudulKop}
                onChange={(e) => setForm({ ...form, subJudulKop: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat Lengkap
              </label>
              <input
                type="text"
                value={form.alamat}
                onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kota / Wilayah Tanda Tangan
              </label>
              <input
                type="text"
                value={form.kota}
                onChange={(e) => setForm({ ...form, kota: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Telepon</label>
              <input
                type="text"
                value={form.telepon}
                onChange={(e) => setForm({ ...form, telepon: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                NIP / ID Kepala SPPG
              </label>
              <input
                type="text"
                value={form.nipKepala}
                onChange={(e) => setForm({ ...form, nipKepala: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Kepala SPPG (Penandatangan PDF)
              </label>
              <input
                type="text"
                value={form.kepalaSppg}
                onChange={(e) => setForm({ ...form, kepalaSppg: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Pengawas Keuangan (TTD Laporan Limbah)
              </label>
              <input
                type="text"
                value={form.pengawasKeuangan || ''}
                onChange={(e) => setForm({ ...form, pengawasKeuangan: e.target.value })}
                placeholder="Misal: Resi Riani"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* Pengaturan PIN Keamanan Relawan */}
        <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={form.pinRelawanEnabled}
              onChange={(e) => setForm({ ...form, pinRelawanEnabled: e.target.checked })}
              className="accent-[#1D4ED8]"
            />
            <span className="font-medium">
              Aktifkan PIN Keamanan pada Halaman Khusus Relawan
            </span>
          </label>
          {form.pinRelawanEnabled && (
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-600">PIN 4-6 Digit:</label>
              <input
                type="text"
                maxLength={6}
                value={form.pinRelawan}
                onChange={(e) => setForm({ ...form, pinRelawan: e.target.value })}
                className="w-28 px-3 py-1.5 text-xs border border-blue-100 rounded-xl font-tabular"
              />
            </div>
          )}
        </div>
      </form>

      {/* Link & QR Code Relawan Siap Cetak */}
      <div className="sipkj-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Link & QR Code Khusus Relawan (Mobile-First)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Bagikan tautan atau tempelkan QR Code ini di area penerimaan bahan & penimbangan limbah
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700 no-print transition-colors"
          >
            Cetak QR Code
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-blue-100 rounded-2xl p-4 flex items-center gap-4 bg-[#F4F8FF]/60">
            <div className="p-2 bg-white border border-blue-100 rounded-xl shrink-0">
              <QRCodeSVG value={urlBarang} size={108} />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="font-display text-sm font-bold text-slate-900">
                Relawan Penerimaan Barang
              </div>
              <div className="text-[11px] font-tabular text-slate-600 truncate">{urlBarang}</div>
              <div className="flex flex-wrap gap-2 no-print">
                <button
                  type="button"
                  onClick={() => copyLink(urlBarang, 'b')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-blue-100 bg-white text-xs font-medium text-slate-700 hover:bg-[#F4F8FF]"
                >
                  {copiedKey === 'b' ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedKey === 'b' ? 'Tersalin' : 'Salin'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenVolunteer('#/relawan/penerimaan-barang')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl btn-blue-gradient text-xs font-semibold"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Buka Pratinjau</span>
                </button>
              </div>
            </div>
          </div>

          <div className="border border-blue-100 rounded-2xl p-4 flex items-center gap-4 bg-[#F4F8FF]/60">
            <div className="p-2 bg-white border border-blue-100 rounded-xl shrink-0">
              <QRCodeSVG value={urlLimbah} size={108} />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="font-display text-sm font-bold text-slate-900">
                Relawan Data Limbah
              </div>
              <div className="text-[11px] font-tabular text-slate-600 truncate">{urlLimbah}</div>
              <div className="flex flex-wrap gap-2 no-print">
                <button
                  type="button"
                  onClick={() => copyLink(urlLimbah, 'l')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-blue-100 bg-white text-xs font-medium text-slate-700 hover:bg-[#F4F8FF]"
                >
                  {copiedKey === 'l' ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedKey === 'l' ? 'Tersalin' : 'Salin'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenVolunteer('#/relawan/limbah')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl btn-blue-gradient text-xs font-semibold"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Buka Pratinjau</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Database Supabase & Sinkronisasi Antar Akun */}
      <div className="sipkj-card p-6 space-y-5 no-print">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-blue-100/80">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0F296B] to-[#1D4ED8] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Database Supabase & Sinkronisasi Antar Akun
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Simpan data SIPKJ secara cloud agar Admin, link Relawan, dan akun lain memakai database yang sama secara otomatis.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {supabaseSync.configured && supabaseSync.tableReady && supabaseSync.unlocked ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                <Cloud className="w-3.5 h-3.5" />
                <span>Terhubung & Terbuka</span>
              </span>
            ) : supabaseSync.configured && supabaseSync.tableReady ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {supabaseSync.authMode === 'unclaimed'
                    ? 'Perlu Atur Passcode'
                    : 'Sinkronisasi Terkunci'}
                </span>
              </span>
            ) : supabaseSync.configured ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                <Cloud className="w-3.5 h-3.5" />
                <span>Perlu Buat Tabel SQL</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-xs font-semibold">
                <CloudOff className="w-3.5 h-3.5" />
                <span>Mode Lokal (Belum Dikonfigurasi)</span>
              </span>
            )}
            {supabaseSync.configured && supabaseSync.tableReady && supabaseSync.unlocked && (
              <button
                type="button"
                onClick={() => {
                  lockSync();
                  setSyncMessage({ ok: true, text: 'Sesi sinkronisasi cloud dikunci.' });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                title="Kunci sesi sinkronisasi"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Kunci</span>
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await refreshSupabaseStatus();
                setSyncMessage({ ok: true, text: 'Status koneksi Supabase diperbarui.' });
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700"
              title="Cek ulang koneksi server"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${supabaseSync.syncing ? 'animate-spin text-[#1D4ED8]' : ''}`} />
              <span>Cek</span>
            </button>
          </div>
        </div>

        {/* Keamanan Passcode Admin untuk Deployment Publik / Vercel */}
        {supabaseSync.configured && supabaseSync.tableReady && !supabaseSync.unlocked && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (supabaseSync.authMode === 'unclaimed') {
                if (passcodeInput.trim().length < 6) {
                  setSyncMessage({ ok: false, text: 'Passcode minimal 6 karakter.' });
                  return;
                }
                if (passcodeInput !== passcodeConfirm) {
                  setSyncMessage({ ok: false, text: 'Konfirmasi passcode tidak cocok.' });
                  return;
                }
                const res = await claimSyncPasscode(passcodeInput);
                setSyncMessage({ ok: res.ok, text: res.message });
                if (res.ok) {
                  setPasscodeInput('');
                  setPasscodeConfirm('');
                }
              } else {
                const res = await unlockSync(passcodeInput);
                setSyncMessage({ ok: res.ok, text: res.message });
                if (res.ok) {
                  setPasscodeInput('');
                }
              }
            }}
            className="rounded-2xl border border-blue-200 bg-[#EFF6FF]/80 p-4 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
                {supabaseSync.authMode === 'unclaimed' ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs font-bold text-[#0F296B]">
                  {supabaseSync.authMode === 'unclaimed'
                    ? 'Aktivasi Passcode Keamanan Cloud (Pertama Kali)'
                    : 'Masukkan Passcode Admin untuk Sinkronisasi Cloud'}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                  {supabaseSync.authMode === 'unclaimed'
                    ? 'Buat passcode admin (minimal 6 karakter) agar data Supabase aman saat aplikasi di-deploy ke Vercel. Anda juga dapat menetapkannya lewat variabel server ADMIN_PASSCODE.'
                    : 'Sinkronisasi otomatis & akses data Supabase dilindungi passcode agar pengunjung publik tidak dapat membaca atau mengubah database.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={
                  supabaseSync.authMode === 'unclaimed'
                    ? 'Buat passcode baru (min. 6 karakter)'
                    : 'Masukkan passcode admin...'
                }
                className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-blue-200 rounded-xl bg-white"
              />
              {supabaseSync.authMode === 'unclaimed' && (
                <input
                  type="password"
                  value={passcodeConfirm}
                  onChange={(e) => setPasscodeConfirm(e.target.value)}
                  placeholder="Ulangi passcode baru"
                  className="flex-1 min-w-[180px] px-3 py-2 text-xs border border-blue-200 rounded-xl bg-white"
                />
              )}
              <button
                type="submit"
                disabled={supabaseSync.syncing}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold disabled:opacity-50"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>
                  {supabaseSync.syncing
                    ? 'Memverifikasi...'
                    : supabaseSync.authMode === 'unclaimed'
                      ? 'Simpan & Buka Sinkronisasi'
                      : 'Buka Sinkronisasi'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* Workspace & Sync Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Kode Workspace Sinkronisasi (Samakan di Semua Akun)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={workspaceInput}
                onChange={(e) => setWorkspaceInput(e.target.value)}
                placeholder="sppg-kramatjaya"
                className="flex-1 px-3 py-2 text-xs border border-blue-100 rounded-xl font-tabular bg-white"
              />
              <button
                type="button"
                onClick={() => {
                  const res = setWorkspaceId(workspaceInput);
                  setSyncMessage({ ok: res.ok, text: res.message });
                }}
                className="px-3.5 py-2 rounded-xl border border-blue-200 bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0F296B] text-xs font-semibold transition-colors"
              >
                Terapkan
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!supabaseSync.configured || !supabaseSync.unlocked || supabaseSync.syncing}
              onClick={async () => {
                const res = await pushToSupabase();
                setSyncMessage({ ok: res.ok, text: res.message });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>{supabaseSync.syncing ? 'Menyinkronkan...' : 'Kirim Data ke Supabase'}</span>
            </button>

            <button
              type="button"
              disabled={!supabaseSync.configured || !supabaseSync.unlocked || supabaseSync.syncing}
              onClick={async () => {
                const res = await pullFromSupabase();
                setSyncMessage({ ok: res.ok, text: res.message });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-blue-200 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-[#0F296B] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <CloudDownload className="w-3.5 h-3.5" />
              <span>Tarik Data Terbaru</span>
            </button>

            <span className="text-[11px] text-slate-500 font-tabular">
              Ukuran data:{' '}
              <strong
                className={
                  supabaseSync.payloadBytes > 3_800_000 ? 'text-amber-700' : 'text-slate-700'
                }
              >
                {Math.round(supabaseSync.payloadBytes / 1024).toLocaleString('id-ID')} KB
              </strong>{' '}
              / 4.300 KB
            </span>

            {supabaseSync.lastSyncedAt && (
              <span className="text-[11px] text-slate-500 font-tabular">
                Sinkron terakhir:{' '}
                <strong className="text-slate-700">
                  {formatTanggalID(supabaseSync.lastSyncedAt.slice(0, 10))}{' '}
                  {new Date(supabaseSync.lastSyncedAt).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  WIB
                </strong>
              </span>
            )}
          </div>
        </div>

        {(syncMessage || supabaseSync.error) && (
          <div
            className={`text-xs px-3.5 py-2.5 rounded-xl border ${
              syncMessage?.ok && !supabaseSync.error
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {supabaseSync.error || syncMessage?.text}
          </div>
        )}

        {/* Optimasi Database, Hemat Egress & Kompresi Foto */}
        <div className="rounded-2xl border border-blue-100 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
                <HardDrive className="w-4 h-4" />
              </div>
              <div>
                <div className="font-display text-xs font-bold text-slate-900">
                  Optimasi Ukuran Database, Egress & Kompresi Foto
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  Foto baru otomatis dikompres (±30–50 KB) dan sinkronisasi memakai cek metadata ringan (hemat kuota Egress 5 GB Supabase). Catatan: 20–27 MB di dashboard Supabase mencakup sistem bawaan PostgreSQL.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={optimizingImages}
                onClick={async () => {
                  setOptimizingImages(true);
                  const res = await optimizeDatabaseImages();
                  setSyncMessage({ ok: res.ok, text: res.message });
                  setOptimizingImages(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-200 bg-[#EFF6FF] hover:bg-[#DBEAFE] text-xs font-semibold text-[#0F296B] disabled:opacity-50"
              >
                <ImageDown className="w-3.5 h-3.5" />
                <span>{optimizingImages ? 'Mengompres...' : 'Kompres Foto & Logo Lama'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = pruneOldPhotos(30);
                  setSyncMessage({ ok: true, text: res.message });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                <span>Bersihkan Foto &gt; 30 Hari</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div className="rounded-xl bg-[#F4F8FF] border border-blue-100/80 px-3 py-2">
              <div className="text-[10px] text-slate-500">Data Teks &amp; BNBA</div>
              <div className="font-tabular text-xs font-bold text-slate-800">
                {storageBreakdown.textKb.toLocaleString('id-ID')} KB
              </div>
            </div>
            <div className="rounded-xl bg-[#F4F8FF] border border-blue-100/80 px-3 py-2">
              <div className="text-[10px] text-slate-500">Logo Kop Surat</div>
              <div className="font-tabular text-xs font-bold text-slate-800">
                {storageBreakdown.logoKb.toLocaleString('id-ID')} KB
              </div>
            </div>
            <div className="rounded-xl bg-[#F4F8FF] border border-blue-100/80 px-3 py-2">
              <div className="text-[10px] text-slate-500">Foto Penerimaan Barang</div>
              <div className="font-tabular text-xs font-bold text-slate-800">
                {storageBreakdown.barangKb.toLocaleString('id-ID')} KB
              </div>
            </div>
            <div className="rounded-xl bg-[#F4F8FF] border border-blue-100/80 px-3 py-2">
              <div className="text-[10px] text-slate-500">Foto Data Limbah</div>
              <div className="font-tabular text-xs font-bold text-slate-800">
                {storageBreakdown.limbahKb.toLocaleString('id-ID')} KB
              </div>
            </div>
          </div>
        </div>

        {/* Panduan Sinkronisasi Multi-Akun & Deploy Vercel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
          <div className="lg:col-span-7 rounded-2xl border border-blue-100 bg-[#F4F8FF]/70 p-4 space-y-2.5">
            <div className="font-display text-xs font-bold text-[#0F296B]">
              Panduan Sinkronisasi Supabase & Deploy di Vercel
            </div>
            <ol className="text-xs text-slate-700 space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>
                Buat <strong>1 project Supabase</strong>, lalu jalankan skrip SQL di sebelah kanan pada{' '}
                <strong>SQL Editor</strong> Supabase untuk membuat tabel{' '}
                <code className="px-1 py-0.5 bg-white rounded border border-blue-100 text-[11px]">sipkj_workspaces</code>.
              </li>
              <li>
                Salin <strong>Project URL</strong> dan <strong>service_role / secret key</strong> dari{' '}
                <strong>Project Settings → API</strong> Supabase.
              </li>
              <li>
                Di <strong>Settings → Environment Variables</strong> Vercel (atau panel{' '}
                <strong>Secrets</strong> AI Studio), isi 3 variabel server:{' '}
                <code className="px-1 py-0.5 bg-white rounded border border-blue-100 text-[11px]">SUPABASE_URL</code>,{' '}
                <code className="px-1 py-0.5 bg-white rounded border border-blue-100 text-[11px]">
                  SUPABASE_SERVICE_ROLE_KEY
                </code>
                , dan{' '}
                <code className="px-1 py-0.5 bg-white rounded border border-blue-100 text-[11px]">
                  ADMIN_PASSCODE
                </code>
                .
              </li>
              <li>
                Pastikan <strong>Kode Workspace</strong> sama di setiap perangkat (misal:{' '}
                <code className="px-1 py-0.5 bg-white rounded border border-blue-100 text-[11px]">
                  {supabaseSync.workspaceId}
                </code>
                ). Setelah passcode dibuka, data otomatis tersinkronisasi aman lewat Serverless API.
              </li>
            </ol>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-900 text-slate-100 p-4 flex flex-col justify-between space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-blue-300">
                SQL Setup (Tempel di Supabase SQL Editor)
              </span>
              <button
                type="button"
                onClick={() => copyLink(SUPABASE_SQL_SNIPPET, 'sql')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors"
              >
                {copiedKey === 'sql' ? (
                  <Check className="w-3 h-3 text-emerald-300" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedKey === 'sql' ? 'Tersalin' : 'Salin SQL'}</span>
              </button>
            </div>
            <pre className="text-[10.5px] leading-relaxed font-mono text-slate-200 overflow-x-auto whitespace-pre">
              {SUPABASE_SQL_SNIPPET}
            </pre>
          </div>
        </div>
      </div>

      {/* Backup & Restore JSON */}
      <div className="sipkj-card p-6 space-y-4 no-print">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Backup & Restore Data JSON
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Data tersimpan otomatis di browser (localStorage). Unduh backup berkala agar data aman.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-blue-gradient text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Backup JSON</span>
          </button>

          <input
            ref={jsonInputRef}
            type="file"
            accept=".json"
            onChange={handleImportJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-blue-100 bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-slate-700 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import / Restore JSON</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetToSeed();
              setBackupMessage({
                ok: true,
                text: 'Data dikembalikan ke data awal SPPG Kramatjaya.',
              });
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset ke Data Awal</span>
          </button>
        </div>

        {backupMessage && (
          <div
            className={`text-xs px-3 py-2 rounded-xl border ${
              backupMessage.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {backupMessage.text}
          </div>
        )}
      </div>
    </motion.div>
  );
};

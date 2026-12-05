import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { INITIAL_SEED_DATA } from '../data/seedData';
import {
  DataLimbah,
  Driver,
  InstansiPenerima,
  JadwalMenuHarian,
  PenerimaIndividu,
  PenerimaanBarang,
  PicKontak,
  PopRecord,
  ProfilSppg,
  SipkjDatabase,
  SuratJalan,
  SuratResmi,
} from '../types/sipkj';
import { compressDataUrlImage, estimateDataUrlBytes, generateId } from '../utils/formatters';

const STORAGE_KEY = 'sipkj_sppg_kramatjaya_v1';
const WORKSPACE_STORAGE_KEY = 'sipkj_workspace_id';
const DEFAULT_WORKSPACE_ID = 'sppg-kramatjaya';
const WORKSPACE_REGEX = /^[a-zA-Z0-9_-]{3,64}$/;

const MAX_CLIENT_PUSH_BYTES = 4_300_000;

export interface SupabaseSyncState {
  configured: boolean;
  tableReady: boolean;
  unlocked: boolean;
  syncing: boolean;
  lastSyncedAt: string | null;
  error: string | null;
  workspaceId: string;
  payloadBytes: number;
}

interface SipkjContextValue {
  db: SipkjDatabase;
  supabaseSync: SupabaseSyncState;
  setWorkspaceId: (id: string) => { ok: boolean; message: string };
  pushToSupabase: () => Promise<{ ok: boolean; message: string }>;
  pullFromSupabase: () => Promise<{ ok: boolean; message: string }>;
  refreshSupabaseStatus: () => Promise<void>;
  optimizeDatabaseImages: () => Promise<{
    ok: boolean;
    compressedCount: number;
    savedKb: number;
    message: string;
  }>;
  pruneOldPhotos: (daysOld?: number) => {
    clearedCount: number;
    savedKb: number;
    message: string;
  };
  updateProfil: (profil: ProfilSppg) => void;
  // Instansi
  upsertInstansi: (item: Omit<InstansiPenerima, 'id'> & { id?: string }) => void;
  upsertManyInstansi: (items: (Omit<InstansiPenerima, 'id'> & { id?: string })[]) => void;
  deleteInstansi: (id: string) => void;
  // Individu / BNBA
  addIndividu: (item: Omit<PenerimaIndividu, 'id' | 'createdAt'>) => void;
  addManyIndividu: (items: Omit<PenerimaIndividu, 'id' | 'createdAt'>[]) => void;
  updateIndividu: (item: PenerimaIndividu) => void;
  deleteIndividu: (id: string) => void;
  deleteManyIndividu: (ids: string[]) => void;
  clearAllIndividu: () => void;
  // POP
  upsertPop: (item: Omit<PopRecord, 'id'> & { id?: string }) => void;
  deletePop: (id: string) => void;
  deleteManyPop: (ids: string[]) => void;
  clearAllPop: () => void;
  // Driver
  upsertDriver: (item: Omit<Driver, 'id'> & { id?: string }) => void;
  deleteDriver: (id: string) => void;
  // Surat Jalan
  upsertSuratJalan: (item: Omit<SuratJalan, 'id' | 'createdAt'> & { id?: string; createdAt?: string }) => void;
  deleteSuratJalan: (id: string) => void;
  // Penerimaan Barang
  addPenerimaanBarang: (item: Omit<PenerimaanBarang, 'id' | 'createdAt'>) => void;
  deletePenerimaanBarang: (id: string) => void;
  // Data Limbah
  addDataLimbah: (item: Omit<DataLimbah, 'id' | 'createdAt'>) => void;
  deleteDataLimbah: (id: string) => void;
  // PIC
  upsertPic: (item: Omit<PicKontak, 'id'> & { id?: string }) => void;
  upsertManyPic: (items: (Omit<PicKontak, 'id'> & { id?: string })[]) => void;
  deletePic: (id: string) => void;
  // Surat Resmi
  addSuratResmi: (item: Omit<SuratResmi, 'id' | 'createdAt'>) => void;
  deleteSuratResmi: (id: string) => void;
  // Jadwal Menu
  upsertJadwalMenu: (item: Omit<JadwalMenuHarian, 'id'> & { id?: string }) => void;
  upsertManyJadwalMenu: (items: Omit<JadwalMenuHarian, 'id'>[]) => void;
  deleteJadwalMenu: (id: string) => void;
  // Backup & Restore
  exportBackupJson: () => string;
  importBackupJson: (jsonString: string) => { ok: boolean; message: string };
  resetToSeed: () => void;
}

const SipkjContext = createContext<SipkjContextValue | null>(null);

function loadWorkspaceId(): string {
  try {
    const saved = localStorage.getItem(WORKSPACE_STORAGE_KEY)?.trim() || '';
    return WORKSPACE_REGEX.test(saved) ? saved : DEFAULT_WORKSPACE_ID;
  } catch {
    return DEFAULT_WORKSPACE_ID;
  }
}

function normalizeDatabase(parsed: Partial<SipkjDatabase>): SipkjDatabase {
  const rawMenus = Array.isArray(parsed.jadwalMenu) ? parsed.jadwalMenu : INITIAL_SEED_DATA.jadwalMenu;
  const jadwalMenu = rawMenus.map((m) => ({
    ...m,
    giziKecil: {
      energiKkal: Number(m.giziKecil?.energiKkal ?? 0),
      karbohidratGram: Number(m.giziKecil?.karbohidratGram ?? 0),
      proteinGram: Number(m.giziKecil?.proteinGram ?? 0),
      lemakGram: Number(m.giziKecil?.lemakGram ?? 0),
      seratGram: Number(m.giziKecil?.seratGram ?? 0),
    },
    giziBesar: {
      energiKkal: Number(m.giziBesar?.energiKkal ?? 0),
      karbohidratGram: Number(m.giziBesar?.karbohidratGram ?? 0),
      proteinGram: Number(m.giziBesar?.proteinGram ?? 0),
      lemakGram: Number(m.giziBesar?.lemakGram ?? 0),
      seratGram: Number(m.giziBesar?.seratGram ?? 0),
    },
    bahanBahan: typeof m.bahanBahan === 'string' ? m.bahanBahan : '',
  }));

  return {
    profil: { ...INITIAL_SEED_DATA.profil, ...(parsed.profil ?? {}) },
    instansi: Array.isArray(parsed.instansi) ? parsed.instansi : INITIAL_SEED_DATA.instansi,
    individu: Array.isArray(parsed.individu) ? parsed.individu : INITIAL_SEED_DATA.individu,
    popRecords: Array.isArray(parsed.popRecords) ? parsed.popRecords : INITIAL_SEED_DATA.popRecords,
    drivers: Array.isArray(parsed.drivers) ? parsed.drivers : INITIAL_SEED_DATA.drivers,
    suratJalan: Array.isArray(parsed.suratJalan) ? parsed.suratJalan : INITIAL_SEED_DATA.suratJalan,
    penerimaanBarang: Array.isArray(parsed.penerimaanBarang)
      ? parsed.penerimaanBarang
      : INITIAL_SEED_DATA.penerimaanBarang,
    dataLimbah: Array.isArray(parsed.dataLimbah) ? parsed.dataLimbah : INITIAL_SEED_DATA.dataLimbah,
    picList: Array.isArray(parsed.picList) ? parsed.picList : INITIAL_SEED_DATA.picList,
    suratResmi: Array.isArray(parsed.suratResmi) ? parsed.suratResmi : INITIAL_SEED_DATA.suratResmi,
    jadwalMenu,
  };
}

function loadInitialDb(): SipkjDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_SEED_DATA;
    return normalizeDatabase(JSON.parse(raw) as Partial<SipkjDatabase>);
  } catch {
    return INITIAL_SEED_DATA;
  }
}

async function safeReadJson(resp: Response): Promise<Record<string, unknown> | null> {
  try {
    const raw = await resp.text();
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function estimatePayloadBytes(snapshot: SipkjDatabase): number {
  try {
    return new Blob([JSON.stringify(snapshot)]).size;
  } catch {
    return 0;
  }
}

export const SipkjProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<SipkjDatabase>(loadInitialDb);
  const [supabaseSync, setSupabaseSync] = useState<SupabaseSyncState>(() => ({
    configured: false,
    tableReady: false,
    unlocked: true,
    syncing: false,
    lastSyncedAt: null,
    error: null,
    workspaceId: loadWorkspaceId(),
    payloadBytes: 0,
  }));

  const dbRef = useRef<SipkjDatabase>(db);
  dbRef.current = db;

  const workspaceIdRef = useRef<string>(supabaseSync.workspaceId);
  workspaceIdRef.current = supabaseSync.workspaceId;

  const isFirstMountRef = useRef(true);
  const skipNextPushRef = useRef(false);
  const initialPullDoneRef = useRef(false);
  const lastRemoteUpdatedAtRef = useRef<string | null>(null);
  const lastPushedDataJsonRef = useRef<string | null>(null);
  const pushTimeoutRef = useRef<number | null>(null);
  const isPushingRef = useRef(false);

  const pullFromSupabaseInternal = useCallback(
    async (wsId: string, silentIfMissing = false) => {
      setSupabaseSync((prev) => ({ ...prev, syncing: true, error: null }));
      try {
        const resp = await fetch(`/api/supabase/pull?workspaceId=${encodeURIComponent(wsId)}`);
        const json = await safeReadJson(resp);

        if (!resp.ok || !json?.ok) {
          const msg =
            typeof json?.message === 'string'
              ? json.message
              : 'Gagal mengambil data dari Supabase.';
          setSupabaseSync((prev) => ({
            ...prev,
            syncing: false,
            tableReady: json?.tableMissing ? false : prev.tableReady,
            error: msg,
          }));
          return { ok: false, message: msg };
        }

        if (json.unchanged) {
          setSupabaseSync((prev) => ({
            ...prev,
            syncing: false,
            tableReady: true,
            error: null,
          }));
          return { ok: true, found: true, message: 'Data lokal sudah paling baru.' };
        }

        if (!json.found || !json.data) {
          setSupabaseSync((prev) => ({ ...prev, syncing: false, error: null }));
          return {
            ok: true,
            found: false,
            message: silentIfMissing
              ? 'Workspace belum memiliki data di Supabase.'
              : 'Workspace ini belum tersimpan di Supabase. Klik "Kirim Data ke Supabase" untuk mengunggah data awal.',
          };
        }

        const updatedAt = typeof json.updatedAt === 'string' ? json.updatedAt : null;
        lastRemoteUpdatedAtRef.current = updatedAt;
        const normalized = normalizeDatabase(json.data as Partial<SipkjDatabase>);
        lastPushedDataJsonRef.current = JSON.stringify(normalized);
        skipNextPushRef.current = true;
        setDb(normalized);
        setSupabaseSync((prev) => ({
          ...prev,
          syncing: false,
          tableReady: true,
          lastSyncedAt: updatedAt || new Date().toISOString(),
          error: null,
        }));
        return { ok: true, found: true, message: 'Data terbaru berhasil ditarik dari Supabase.' };
      } catch {
        const msg = 'Tidak dapat terhubung ke server Supabase.';
        setSupabaseSync((prev) => ({ ...prev, syncing: false, error: msg }));
        return { ok: false, message: msg };
      }
    },
    []
  );

  const pushToSupabaseInternal = useCallback(
    async (wsId: string, snapshot: SipkjDatabase, force = false) => {
      const snapshotJson = JSON.stringify(snapshot);
      if (!force && lastPushedDataJsonRef.current === snapshotJson) {
        return { ok: true, message: 'Tidak ada perubahan baru untuk dikirim.' };
      }

      const bodyStr = JSON.stringify({
        workspaceId: wsId,
        data: snapshot,
        updatedBy: snapshot.profil?.kepalaSppg || 'Admin SIPKJ',
      });
      const byteSize = new Blob([bodyStr]).size;
      if (byteSize > MAX_CLIENT_PUSH_BYTES) {
        const mb = (byteSize / (1024 * 1024)).toFixed(2);
        const msg = `Ukuran data (${mb} MB) melebihi batas unggah serverless Vercel (4,3 MB). Kurangi foto atau arsipkan log lama terlebih dahulu.`;
        setSupabaseSync((prev) => ({
          ...prev,
          syncing: false,
          payloadBytes: byteSize,
          error: msg,
        }));
        return { ok: false, message: msg };
      }

      isPushingRef.current = true;
      setSupabaseSync((prev) => ({ ...prev, syncing: true, payloadBytes: byteSize, error: null }));
      try {
        const resp = await fetch('/api/supabase/push', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: bodyStr,
        });
        const json = await safeReadJson(resp);

        if (resp.status === 413) {
          const msg =
            typeof json?.message === 'string'
              ? json.message
              : 'Ukuran data melebihi batas unggah Vercel (4,5 MB). Kurangi lampiran foto terlebih dahulu.';
          setSupabaseSync((prev) => ({ ...prev, syncing: false, error: msg }));
          isPushingRef.current = false;
          return { ok: false, message: msg };
        }

        if (!resp.ok || !json?.ok) {
          const msg =
            typeof json?.message === 'string'
              ? json.message
              : 'Gagal menyimpan data ke Supabase.';
          setSupabaseSync((prev) => ({
            ...prev,
            syncing: false,
            tableReady: json?.tableMissing ? false : prev.tableReady,
            error: msg,
          }));
          isPushingRef.current = false;
          return { ok: false, message: msg };
        }

        const updatedAt = typeof json.updatedAt === 'string' ? json.updatedAt : null;
        lastRemoteUpdatedAtRef.current = updatedAt;
        lastPushedDataJsonRef.current = snapshotJson;
        setSupabaseSync((prev) => ({
          ...prev,
          syncing: false,
          configured: true,
          tableReady: true,
          lastSyncedAt: updatedAt || new Date().toISOString(),
          error: null,
        }));
        isPushingRef.current = false;
        return { ok: true, message: 'Data berhasil disimpan ke Supabase.' };
      } catch {
        const msg = 'Gagal menghubungi server sinkronisasi Supabase.';
        setSupabaseSync((prev) => ({ ...prev, syncing: false, error: msg }));
        isPushingRef.current = false;
        return { ok: false, message: msg };
      }
    },
    []
  );

  const refreshSupabaseStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/supabase/status?check=1');
      if (!resp.ok) return;
      const status = await safeReadJson(resp);
      if (!status) return;
      const configured = Boolean(status.configured);
      const tableReady = Boolean(status.tableReady);

      setSupabaseSync((prev) => ({
        ...prev,
        configured,
        tableReady,
        unlocked: true,
        error: typeof status.message === 'string' ? status.message : null,
      }));
      if (configured && tableReady) {
        const pullRes = await pullFromSupabaseInternal(workspaceIdRef.current, true);
        if (pullRes.ok && pullRes.found === false) {
          await pushToSupabaseInternal(workspaceIdRef.current, dbRef.current, true);
        }
        initialPullDoneRef.current = true;
      }
    } catch {
      // ignore offline or static preview errors
    }
  }, [pullFromSupabaseInternal, pushToSupabaseInternal]);

  // Cek koneksi Supabase saat aplikasi pertama kali dibuka
  useEffect(() => {
    void refreshSupabaseStatus();
  }, [refreshSupabaseStatus]);

  // Sinkronkan favicon & apple-touch-icon tab browser dengan Logo BGN yang diupload di Pengaturan
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const iconUrl = db.profil.logoDataUrl || '/bgn-logo.svg';
    const links = document.querySelectorAll<HTMLLinkElement>(
      "link[rel='icon'], link[rel='apple-touch-icon']"
    );
    links.forEach((link) => {
      link.href = iconUrl;
      if (link.rel === 'icon') {
        link.type = iconUrl.startsWith('data:image/png')
          ? 'image/png'
          : iconUrl.startsWith('data:image/jpeg') || iconUrl.startsWith('data:image/jpg')
            ? 'image/jpeg'
            : iconUrl.startsWith('data:image/webp')
              ? 'image/webp'
              : 'image/svg+xml';
      }
    });
  }, [db.profil.logoDataUrl]);

  // Simpan ke localStorage & jadwalkan push otomatis ke Supabase saat ada perubahan lokal
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (err) {
      console.error('Gagal menyimpan ke localStorage:', err);
    }

    const bytes = estimatePayloadBytes(db);
    setSupabaseSync((prev) => (prev.payloadBytes === bytes ? prev : { ...prev, payloadBytes: bytes }));

    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }

    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    if (!supabaseSync.configured || !supabaseSync.tableReady || !initialPullDoneRef.current) {
      return;
    }

    if (pushTimeoutRef.current) {
      window.clearTimeout(pushTimeoutRef.current);
    }
    const targetWs = workspaceIdRef.current;
    pushTimeoutRef.current = window.setTimeout(() => {
      void pushToSupabaseInternal(targetWs, dbRef.current);
    }, 2500);

    return () => {
      if (pushTimeoutRef.current) {
        window.clearTimeout(pushTimeoutRef.current);
      }
    };
  }, [db, supabaseSync.configured, supabaseSync.tableReady, pushToSupabaseInternal]);

  // Sinkronisasi ringan setiap 20 detik + langsung cek saat tab kembali aktif (HP/Komputer)
  useEffect(() => {
    if (!supabaseSync.configured || !supabaseSync.tableReady) return;

    const checkRemoteChanges = async () => {
      if (document.visibilityState !== 'visible' || isPushingRef.current) return;
      try {
        const sinceQuery = lastRemoteUpdatedAtRef.current
          ? `&since=${encodeURIComponent(lastRemoteUpdatedAtRef.current)}`
          : '';
        const resp = await fetch(
          `/api/supabase/pull?workspaceId=${encodeURIComponent(workspaceIdRef.current)}${sinceQuery}`
        );
        if (!resp.ok) return;
        const json = await safeReadJson(resp);
        if (json?.unchanged) return;
        if (
          json?.ok &&
          json.found &&
          json.data &&
          typeof json.updatedAt === 'string' &&
          json.updatedAt !== lastRemoteUpdatedAtRef.current
        ) {
          lastRemoteUpdatedAtRef.current = json.updatedAt;
          const normalized = normalizeDatabase(json.data as Partial<SipkjDatabase>);
          lastPushedDataJsonRef.current = JSON.stringify(normalized);
          skipNextPushRef.current = true;
          setDb(normalized);
          setSupabaseSync((prev) => ({
            ...prev,
            lastSyncedAt: json.updatedAt as string,
            error: null,
          }));
        }
      } catch {
        // ignore transient network errors during background poll
      }
    };

    const interval = window.setInterval(() => {
      void checkRemoteChanges();
    }, 20000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkRemoteChanges();
      }
    };
    const onFocus = () => {
      void checkRemoteChanges();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
  }, [supabaseSync.configured, supabaseSync.tableReady]);

  // Listen to storage events across tabs (e.g., volunteer link open in another tab)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const updated = normalizeDatabase(JSON.parse(e.newValue) as Partial<SipkjDatabase>);
          skipNextPushRef.current = true;
          setDb(updated);
        } catch {
          // ignore invalid JSON
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setWorkspaceId = (rawId: string) => {
    const clean = rawId.trim();
    if (!WORKSPACE_REGEX.test(clean)) {
      return {
        ok: false,
        message: 'Kode Workspace harus 3–64 karakter (huruf, angka, tanda "-" atau "_").',
      };
    }
    try {
      localStorage.setItem(WORKSPACE_STORAGE_KEY, clean);
    } catch {
      // ignore
    }
    lastRemoteUpdatedAtRef.current = null;
    initialPullDoneRef.current = false;
    setSupabaseSync((prev) => ({ ...prev, workspaceId: clean, error: null }));
    if (supabaseSync.configured && supabaseSync.tableReady) {
      void pullFromSupabaseInternal(clean, true).then((pullRes) => {
        if (pullRes.ok && pullRes.found === false) {
          void pushToSupabaseInternal(clean, dbRef.current, true);
        }
        initialPullDoneRef.current = true;
      });
    }
    return { ok: true, message: `Kode Workspace diubah ke "${clean}".` };
  };

  const pushToSupabase = () => pushToSupabaseInternal(workspaceIdRef.current, dbRef.current);
  const pullFromSupabase = () => pullFromSupabaseInternal(workspaceIdRef.current, false);

  const updateProfil = (profil: ProfilSppg) => {
    setDb((prev) => ({ ...prev, profil }));
  };

  const upsertInstansi = (item: Omit<InstansiPenerima, 'id'> & { id?: string }) => {
    setDb((prev) => {
      if (item.id) {
        return {
          ...prev,
          instansi: prev.instansi.map((x) => (x.id === item.id ? { ...item, id: item.id } : x)),
        };
      }
      return {
        ...prev,
        instansi: [...prev.instansi, { ...item, id: generateId('inst') }],
      };
    });
  };

  const upsertManyInstansi = (items: (Omit<InstansiPenerima, 'id'> & { id?: string })[]) => {
    setDb((prev) => {
      const next = [...prev.instansi];
      for (const item of items) {
        const cleanName = item.nama.trim().toLowerCase();
        if (!cleanName) continue;
        const idx = next.findIndex(
          (x) =>
            (item.id && x.id === item.id) ||
            (x.nama.trim().toLowerCase() === cleanName && x.jenis === item.jenis)
        );
        if (idx >= 0) {
          next[idx] = { ...next[idx], ...item, id: next[idx].id };
        } else {
          next.push({ ...item, id: generateId('inst') });
        }
      }
      return { ...prev, instansi: next };
    });
  };

  const deleteInstansi = (id: string) => {
    setDb((prev) => ({
      ...prev,
      instansi: prev.instansi.filter((x) => x.id !== id),
    }));
  };

  const addIndividu = (item: Omit<PenerimaIndividu, 'id' | 'createdAt'>) => {
    setDb((prev) => ({
      ...prev,
      individu: [
        { ...item, id: generateId('ind'), createdAt: new Date().toISOString() },
        ...prev.individu,
      ],
    }));
  };

  const addManyIndividu = (items: Omit<PenerimaIndividu, 'id' | 'createdAt'>[]) => {
    const now = new Date().toISOString();
    const mapped: PenerimaIndividu[] = items.map((item) => ({
      ...item,
      id: generateId('ind'),
      createdAt: now,
    }));
    setDb((prev) => ({
      ...prev,
      individu: [...mapped, ...prev.individu],
    }));
  };

  const updateIndividu = (item: PenerimaIndividu) => {
    setDb((prev) => ({
      ...prev,
      individu: prev.individu.map((x) => (x.id === item.id ? item : x)),
    }));
  };

  const deleteIndividu = (id: string) => {
    setDb((prev) => ({
      ...prev,
      individu: prev.individu.filter((x) => x.id !== id),
    }));
  };

  const deleteManyIndividu = (ids: string[]) => {
    const idSet = new Set(ids);
    setDb((prev) => ({
      ...prev,
      individu: prev.individu.filter((x) => !idSet.has(x.id)),
    }));
  };

  const clearAllIndividu = () => {
    setDb((prev) => ({
      ...prev,
      individu: [],
    }));
  };

  const upsertPop = (item: Omit<PopRecord, 'id'> & { id?: string }) => {
    setDb((prev) => {
      if (item.id) {
        return {
          ...prev,
          popRecords: prev.popRecords.map((x) => (x.id === item.id ? { ...item, id: item.id } : x)),
        };
      }
      return {
        ...prev,
        popRecords: [{ ...item, id: generateId('pop') }, ...prev.popRecords],
      };
    });
  };

  const deletePop = (id: string) => {
    setDb((prev) => ({
      ...prev,
      popRecords: prev.popRecords.filter((x) => x.id !== id),
    }));
  };

  const deleteManyPop = (ids: string[]) => {
    const idSet = new Set(ids);
    setDb((prev) => ({
      ...prev,
      popRecords: prev.popRecords.filter((x) => !idSet.has(x.id)),
    }));
  };

  const clearAllPop = () => {
    setDb((prev) => ({
      ...prev,
      popRecords: [],
    }));
  };

  const upsertDriver = (item: Omit<Driver, 'id'> & { id?: string }) => {
    setDb((prev) => {
      if (item.id) {
        return {
          ...prev,
          drivers: prev.drivers.map((x) => (x.id === item.id ? { ...item, id: item.id } : x)),
        };
      }
      return {
        ...prev,
        drivers: [...prev.drivers, { ...item, id: generateId('drv') }],
      };
    });
  };

  const deleteDriver = (id: string) => {
    setDb((prev) => ({
      ...prev,
      drivers: prev.drivers.filter((x) => x.id !== id),
    }));
  };

  const upsertSuratJalan = (
    item: Omit<SuratJalan, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  ) => {
    setDb((prev) => {
      if (item.id) {
        return {
          ...prev,
          suratJalan: prev.suratJalan.map((x) =>
            x.id === item.id ? { ...item, id: item.id, createdAt: item.createdAt ?? x.createdAt } : x
          ),
        };
      }
      return {
        ...prev,
        suratJalan: [
          { ...item, id: generateId('sj'), createdAt: new Date().toISOString() },
          ...prev.suratJalan,
        ],
      };
    });
  };

  const deleteSuratJalan = (id: string) => {
    setDb((prev) => ({
      ...prev,
      suratJalan: prev.suratJalan.filter((x) => x.id !== id),
    }));
  };

  const addPenerimaanBarang = (item: Omit<PenerimaanBarang, 'id' | 'createdAt'>) => {
    setDb((prev) => ({
      ...prev,
      penerimaanBarang: [
        { ...item, id: generateId('pb'), createdAt: new Date().toISOString() },
        ...prev.penerimaanBarang,
      ],
    }));
  };

  const deletePenerimaanBarang = (id: string) => {
    setDb((prev) => ({
      ...prev,
      penerimaanBarang: prev.penerimaanBarang.filter((x) => x.id !== id),
    }));
  };

  const addDataLimbah = (item: Omit<DataLimbah, 'id' | 'createdAt'>) => {
    setDb((prev) => ({
      ...prev,
      dataLimbah: [
        { ...item, id: generateId('lmb'), createdAt: new Date().toISOString() },
        ...prev.dataLimbah,
      ],
    }));
  };

  const deleteDataLimbah = (id: string) => {
    setDb((prev) => ({
      ...prev,
      dataLimbah: prev.dataLimbah.filter((x) => x.id !== id),
    }));
  };

  const upsertPic = (item: Omit<PicKontak, 'id'> & { id?: string }) => {
    setDb((prev) => {
      if (item.id) {
        return {
          ...prev,
          picList: prev.picList.map((x) => (x.id === item.id ? { ...item, id: item.id } : x)),
        };
      }
      return {
        ...prev,
        picList: [...prev.picList, { ...item, id: generateId('pic') }],
      };
    });
  };

  const upsertManyPic = (items: (Omit<PicKontak, 'id'> & { id?: string })[]) => {
    setDb((prev) => {
      const next = [...prev.picList];
      for (const item of items) {
        const cleanNama = item.nama.trim().toLowerCase();
        const cleanInst = item.instansiNama.trim().toLowerCase();
        if (!cleanNama || !cleanInst) continue;
        const matchedInst = prev.instansi.find(
          (ins) => ins.nama.trim().toLowerCase() === cleanInst
        );
        const resolvedInstId = item.instansiId || matchedInst?.id || '';
        const idx = next.findIndex(
          (x) =>
            (item.id && x.id === item.id) ||
            (x.nama.trim().toLowerCase() === cleanNama &&
              x.instansiNama.trim().toLowerCase() === cleanInst)
        );
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            ...item,
            instansiId: resolvedInstId || next[idx].instansiId,
            id: next[idx].id,
          };
        } else {
          next.push({
            ...item,
            instansiId: resolvedInstId,
            id: generateId('pic'),
          });
        }
      }
      return { ...prev, picList: next };
    });
  };

  const deletePic = (id: string) => {
    setDb((prev) => ({
      ...prev,
      picList: prev.picList.filter((x) => x.id !== id),
    }));
  };

  const addSuratResmi = (item: Omit<SuratResmi, 'id' | 'createdAt'>) => {
    setDb((prev) => ({
      ...prev,
      suratResmi: [
        { ...item, id: generateId('srt'), createdAt: new Date().toISOString() },
        ...prev.suratResmi,
      ],
    }));
  };

  const deleteSuratResmi = (id: string) => {
    setDb((prev) => ({
      ...prev,
      suratResmi: prev.suratResmi.filter((x) => x.id !== id),
    }));
  };

  const upsertJadwalMenu = (item: Omit<JadwalMenuHarian, 'id'> & { id?: string }) => {
    setDb((prev) => {
      if (item.id) {
        return {
          ...prev,
          jadwalMenu: prev.jadwalMenu.map((x) => (x.id === item.id ? { ...item, id: item.id } : x)),
        };
      }
      return {
        ...prev,
        jadwalMenu: [{ ...item, id: generateId('menu') }, ...prev.jadwalMenu],
      };
    });
  };

  const upsertManyJadwalMenu = (items: Omit<JadwalMenuHarian, 'id'>[]) => {
    setDb((prev) => {
      const next = [...prev.jadwalMenu];
      for (const item of items) {
        const idx = next.findIndex((x) => x.tanggal === item.tanggal);
        if (idx >= 0) {
          next[idx] = { ...item, id: next[idx].id };
        } else {
          next.unshift({ ...item, id: generateId('menu') });
        }
      }
      return { ...prev, jadwalMenu: next };
    });
  };

  const deleteJadwalMenu = (id: string) => {
    setDb((prev) => ({
      ...prev,
      jadwalMenu: prev.jadwalMenu.filter((x) => x.id !== id),
    }));
  };

  const exportBackupJson = () => JSON.stringify(db, null, 2);

  const importBackupJson = (jsonString: string) => {
    try {
      const parsed = JSON.parse(jsonString) as Partial<SipkjDatabase>;
      if (!parsed || typeof parsed !== 'object' || !parsed.instansi || !parsed.profil) {
        return { ok: false, message: 'Format file backup JSON tidak valid.' };
      }
      setDb({
        profil: { ...INITIAL_SEED_DATA.profil, ...parsed.profil },
        instansi: Array.isArray(parsed.instansi) ? parsed.instansi : [],
        individu: Array.isArray(parsed.individu) ? parsed.individu : [],
        popRecords: Array.isArray(parsed.popRecords) ? parsed.popRecords : [],
        drivers: Array.isArray(parsed.drivers) ? parsed.drivers : [],
        suratJalan: Array.isArray(parsed.suratJalan) ? parsed.suratJalan : [],
        penerimaanBarang: Array.isArray(parsed.penerimaanBarang) ? parsed.penerimaanBarang : [],
        dataLimbah: Array.isArray(parsed.dataLimbah) ? parsed.dataLimbah : [],
        picList: Array.isArray(parsed.picList) ? parsed.picList : [],
        suratResmi: Array.isArray(parsed.suratResmi) ? parsed.suratResmi : [],
        jadwalMenu: Array.isArray(parsed.jadwalMenu) ? parsed.jadwalMenu : [],
      });
      return { ok: true, message: 'Backup data SIPKJ berhasil dipulihkan.' };
    } catch {
      return { ok: false, message: 'Gagal membaca file JSON. Pastikan file tidak rusak.' };
    }
  };

  const optimizeDatabaseImages = useCallback(async () => {
    const snapshot = dbRef.current;
    let compressedCount = 0;
    let savedBytes = 0;

    const tryCompress = async (
      src: string,
      maxWidth: number,
      quality: number,
      preserveTransparency: boolean,
      maxBytes: number
    ): Promise<string> => {
      if (!src || !src.startsWith('data:image')) return src;
      const before = estimateDataUrlBytes(src);
      if (before <= maxBytes) return src;
      const out = await compressDataUrlImage(src, maxWidth, quality, preserveTransparency, maxBytes);
      const after = estimateDataUrlBytes(out);
      if (after < before) {
        compressedCount += 1;
        savedBytes += before - after;
        return out;
      }
      return src;
    };

    const nextLogo = await tryCompress(snapshot.profil.logoDataUrl, 320, 0.8, true, 60_000);
    const nextLogoKanan = await tryCompress(
      snapshot.profil.logoKananDataUrl || '',
      320,
      0.8,
      true,
      60_000
    );

    const nextBarang = await Promise.all(
      snapshot.penerimaanBarang.map(async (item) => ({
        ...item,
        fotoDataUrl: await tryCompress(item.fotoDataUrl, 640, 0.62, false, 52_000),
      }))
    );

    const nextLimbah = await Promise.all(
      snapshot.dataLimbah.map(async (item) => ({
        ...item,
        kategori: {
          karbohidrat: {
            ...item.kategori.karbohidrat,
            fotoDataUrl: await tryCompress(
              item.kategori.karbohidrat.fotoDataUrl,
              640,
              0.62,
              false,
              52_000
            ),
          },
          proteinHewani: {
            ...item.kategori.proteinHewani,
            fotoDataUrl: await tryCompress(
              item.kategori.proteinHewani.fotoDataUrl,
              640,
              0.62,
              false,
              52_000
            ),
          },
          proteinNabati: {
            ...item.kategori.proteinNabati,
            fotoDataUrl: await tryCompress(
              item.kategori.proteinNabati.fotoDataUrl,
              640,
              0.62,
              false,
              52_000
            ),
          },
          sayuran: {
            ...item.kategori.sayuran,
            fotoDataUrl: await tryCompress(item.kategori.sayuran.fotoDataUrl, 640, 0.62, false, 52_000),
          },
          buahBuahan: {
            ...item.kategori.buahBuahan,
            fotoDataUrl: await tryCompress(
              item.kategori.buahBuahan.fotoDataUrl,
              640,
              0.62,
              false,
              52_000
            ),
          },
        },
      }))
    );

    const savedKb = Math.round(savedBytes / 1024);
    if (compressedCount === 0) {
      return {
        ok: true,
        compressedCount: 0,
        savedKb: 0,
        message: 'Semua foto dan logo sudah berukuran optimal.',
      };
    }

    setDb((prev) => ({
      ...prev,
      profil: {
        ...prev.profil,
        logoDataUrl: nextLogo,
        logoKananDataUrl: nextLogoKanan,
      },
      penerimaanBarang: nextBarang,
      dataLimbah: nextLimbah,
    }));

    return {
      ok: true,
      compressedCount,
      savedKb,
      message: `${compressedCount} gambar berhasil dikompres ulang (hemat ${savedKb.toLocaleString('id-ID')} KB).`,
    };
  }, []);

  const pruneOldPhotos = useCallback((daysOld = 30) => {
    const cutoffMs = Date.now() - daysOld * 24 * 60 * 60 * 1000;
    const isOlderThanCutoff = (dateStr?: string) => {
      if (!dateStr) return false;
      const t = new Date(dateStr).getTime();
      return !Number.isNaN(t) && t < cutoffMs;
    };

    const snapshot = dbRef.current;
    let clearedCount = 0;
    let savedBytes = 0;

    const clearIfOld = (foto: string, dateStr?: string): string => {
      if (!foto || !isOlderThanCutoff(dateStr)) return foto;
      clearedCount += 1;
      savedBytes += estimateDataUrlBytes(foto);
      return '';
    };

    const nextBarang = snapshot.penerimaanBarang.map((item) => ({
      ...item,
      fotoDataUrl: clearIfOld(item.fotoDataUrl, item.tanggal || item.createdAt),
    }));

    const nextLimbah = snapshot.dataLimbah.map((item) => ({
      ...item,
      kategori: {
        karbohidrat: {
          ...item.kategori.karbohidrat,
          fotoDataUrl: clearIfOld(item.kategori.karbohidrat.fotoDataUrl, item.tanggal || item.createdAt),
        },
        proteinHewani: {
          ...item.kategori.proteinHewani,
          fotoDataUrl: clearIfOld(
            item.kategori.proteinHewani.fotoDataUrl,
            item.tanggal || item.createdAt
          ),
        },
        proteinNabati: {
          ...item.kategori.proteinNabati,
          fotoDataUrl: clearIfOld(
            item.kategori.proteinNabati.fotoDataUrl,
            item.tanggal || item.createdAt
          ),
        },
        sayuran: {
          ...item.kategori.sayuran,
          fotoDataUrl: clearIfOld(item.kategori.sayuran.fotoDataUrl, item.tanggal || item.createdAt),
        },
        buahBuahan: {
          ...item.kategori.buahBuahan,
          fotoDataUrl: clearIfOld(item.kategori.buahBuahan.fotoDataUrl, item.tanggal || item.createdAt),
        },
      },
    }));

    const savedKb = Math.round(savedBytes / 1024);
    if (clearedCount === 0) {
      return {
        clearedCount: 0,
        savedKb: 0,
        message: `Tidak ada foto dokumentasi yang lebih lama dari ${daysOld} hari.`,
      };
    }

    setDb((prev) => ({
      ...prev,
      penerimaanBarang: nextBarang,
      dataLimbah: nextLimbah,
    }));

    return {
      clearedCount,
      savedKb,
      message: `${clearedCount} foto lama (> ${daysOld} hari) dibersihkan tanpa menghapus catatan angka (hemat ${savedKb.toLocaleString('id-ID')} KB).`,
    };
  }, []);

  const resetToSeed = () => {
    setDb(INITIAL_SEED_DATA);
  };

  return (
    <SipkjContext.Provider
      value={{
        db,
        supabaseSync,
        setWorkspaceId,
        pushToSupabase: () => pushToSupabaseInternal(workspaceIdRef.current, dbRef.current, true),
        pullFromSupabase,
        refreshSupabaseStatus,
        optimizeDatabaseImages,
        pruneOldPhotos,
        updateProfil,
        upsertInstansi,
        upsertManyInstansi,
        deleteInstansi,
        addIndividu,
        addManyIndividu,
        updateIndividu,
        deleteIndividu,
        deleteManyIndividu,
        clearAllIndividu,
        upsertPop,
        deletePop,
        deleteManyPop,
        clearAllPop,
        upsertDriver,
        deleteDriver,
        upsertSuratJalan,
        deleteSuratJalan,
        addPenerimaanBarang,
        deletePenerimaanBarang,
        addDataLimbah,
        deleteDataLimbah,
        upsertPic,
        upsertManyPic,
        deletePic,
        addSuratResmi,
        deleteSuratResmi,
        upsertJadwalMenu,
        upsertManyJadwalMenu,
        deleteJadwalMenu,
        exportBackupJson,
        importBackupJson,
        resetToSeed,
      }}
    >
      {children}
    </SipkjContext.Provider>
  );
};

export function useSipkjStore() {
  const ctx = useContext(SipkjContext);
  if (!ctx) throw new Error('useSipkjStore must be used inside SipkjProvider');
  return ctx;
}

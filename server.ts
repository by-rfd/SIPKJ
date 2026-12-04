import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TABLE_NAME = 'sipkj_workspaces';
const WORKSPACE_ID_REGEX = /^[a-zA-Z0-9_-]{3,64}$/;

const ALLOWED_DB_ARRAY_KEYS = [
  'instansi',
  'individu',
  'popRecords',
  'drivers',
  'suratJalan',
  'penerimaanBarang',
  'dataLimbah',
  'picList',
  'suratResmi',
  'jadwalMenu',
] as const;

function getSupabaseUrlCheck(): {
  url: string | null;
  serviceKey: string | null;
  urlError?: string;
} {
  const rawUrl = process.env.SUPABASE_URL?.trim().replace(/^["']|["']$/g, '') || '';
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim().replace(/^["']|["']$/g, '') || '';

  if (!rawUrl || !serviceKey) {
    return { url: null, serviceKey: null };
  }

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        url: null,
        serviceKey: null,
        urlError: 'SUPABASE_URL harus diawali https:// (contoh: https://xxxx.supabase.co).',
      };
    }
    if (parsed.hostname === 'supabase.com' || parsed.hostname === 'www.supabase.com') {
      return {
        url: null,
        serviceKey: null,
        urlError:
          'SUPABASE_URL yang dimasukkan adalah URL dashboard supabase.com. Gunakan Project URL dari Project Settings → Data API (format: https://xxxx.supabase.co).',
      };
    }
    if (serviceKey.startsWith('sb_publishable_')) {
      return {
        url: null,
        serviceKey: null,
        urlError:
          'Kunci yang dimasukkan adalah Publishable Key (sb_publishable_...). Ganti SUPABASE_SERVICE_ROLE_KEY dengan Secret Key (sb_secret_...) atau service_role key.',
      };
    }
    return { url: parsed.origin, serviceKey };
  } catch {
    return {
      url: null,
      serviceKey: null,
      urlError: 'Format SUPABASE_URL tidak valid. Gunakan format https://xxxx.supabase.co.',
    };
  }
}

function getSupabaseAdminClient(): SupabaseClient | null {
  const { url, serviceKey } = getSupabaseUrlCheck();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function sanitizeWorkspaceId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return WORKSPACE_ID_REGEX.test(trimmed) ? trimmed : null;
}

function sanitizeDatabasePayload(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const src = raw as Record<string, unknown>;
  if (!src.profil || typeof src.profil !== 'object' || Array.isArray(src.profil)) {
    return null;
  }

  const sanitized: Record<string, unknown> = {
    profil: { ...(src.profil as Record<string, unknown>) },
  };

  for (const key of ALLOWED_DB_ARRAY_KEYS) {
    const val = src[key];
    sanitized[key] = Array.isArray(val) ? val : [];
  }

  return sanitized;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '15mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Cek status konfigurasi Supabase di server (tanpa membocorkan secret/key)
  app.get('/api/supabase/status', async (req, res) => {
    const urlCheck = getSupabaseUrlCheck();
    const client = getSupabaseAdminClient();
    if (!client) {
      res.json({
        configured: Boolean(urlCheck.urlError),
        tableReady: false,
        message:
          urlCheck.urlError ||
          'SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diatur di Secrets server.',
      });
      return;
    }

    if (req.query.check !== '1') {
      res.json({ configured: true, tableReady: true });
      return;
    }

    try {
      const { error } = await client.from(TABLE_NAME).select('id').limit(1);
      if (error) {
        const msgLower = (error.message || '').toLowerCase();
        const code = error.code || '';
        const keyMode = urlCheck.serviceKey?.startsWith('sb_secret_')
          ? 'sb_secret'
          : urlCheck.serviceKey?.startsWith('eyJ')
            ? 'jwt'
            : 'other';

        const missingTable =
          code === '42P01' ||
          code === 'PGRST205' ||
          msgLower.includes('does not exist') ||
          msgLower.includes('could not find the table') ||
          msgLower.includes('schema cache');

        const invalidKey =
          msgLower.includes('invalid api key') ||
          msgLower.includes('jwt') ||
          code === '401';

        const rlsDenied =
          code === '42501' ||
          msgLower.includes('permission denied') ||
          msgLower.includes('row-level security');

        let friendly = `Gagal mengakses Supabase (${code || 'error'}): periksa URL & Service Role Key.`;
        if (missingTable) {
          friendly =
            'Koneksi Supabase aktif, namun tabel sipkj_workspaces belum ditemukan. Pastikan skrip CREATE TABLE sudah dijalankan (Run) di SQL Editor project Supabase yang sama.';
        } else if (invalidKey) {
          friendly =
            'Kunci Supabase ditolak (Invalid API Key). Pastikan SUPABASE_SERVICE_ROLE_KEY diisi dengan service_role / secret key yang benar.';
        } else if (rlsDenied) {
          friendly =
            'Akses ditolak (42501). Pastikan memakai service_role / Secret key (bukan anon key) dan jalankan GRANT ALL ON TABLE public.sipkj_workspaces TO service_role; di SQL Editor.';
        } else if (code === 'PGRST125') {
          friendly =
            'Path SUPABASE_URL tidak valid (PGRST125). Gunakan Project URL murni tanpa path tambahan (contoh: https://xxxx.supabase.co).';
        } else if (msgLower.includes('fetch failed') || msgLower.includes('enotfound')) {
          friendly =
            'URL Supabase tidak dapat dijangkau. Periksa kembali format SUPABASE_URL (contoh: https://xxxx.supabase.co).';
        }

        res.json({
          configured: true,
          tableReady: false,
          code: code || undefined,
          keyMode,
          detail: error.message,
          message: friendly,
        });
        return;
      }
      res.json({ configured: true, tableReady: true });
    } catch {
      res.json({
        configured: true,
        tableReady: false,
        message: 'Tidak dapat menghubungi server Supabase. Periksa format SUPABASE_URL.',
      });
    }
  });

  // Ambil snapshot database dari Supabase berdasarkan workspaceId
  app.get('/api/supabase/pull', async (req, res) => {
    const client = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({
        ok: false,
        configured: false,
        message: 'Supabase belum dikonfigurasi di server.',
      });
      return;
    }

    const workspaceId = sanitizeWorkspaceId(req.query.workspaceId);
    if (!workspaceId) {
      res.status(400).json({
        ok: false,
        message: 'Kode Workspace tidak valid (gunakan 3-64 karakter huruf, angka, "-" atau "_").',
      });
      return;
    }

    try {
      const { data, error } = await client
        .from(TABLE_NAME)
        .select('id, data, updated_at, updated_by')
        .eq('id', workspaceId)
        .maybeSingle();

      if (error) {
        const missingTable =
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          error.message?.toLowerCase().includes('does not exist') ||
          error.message?.toLowerCase().includes('could not find the table') ||
          error.message?.toLowerCase().includes('schema cache');
        res.status(500).json({
          ok: false,
          tableMissing: missingTable,
          message: missingTable
            ? 'Tabel sipkj_workspaces belum dibuat di Supabase SQL Editor.'
            : 'Gagal mengambil data dari Supabase.',
        });
        return;
      }

      if (!data) {
        res.json({ ok: true, configured: true, found: false, data: null, updatedAt: null });
        return;
      }

      res.json({
        ok: true,
        configured: true,
        found: true,
        data: data.data,
        updatedAt: data.updated_at,
        updatedBy: data.updated_by || null,
      });
    } catch {
      res.status(500).json({ ok: false, message: 'Terjadi kesalahan saat membaca data Supabase.' });
    }
  });

  // Simpan snapshot database ke Supabase (upsert per workspaceId)
  app.post('/api/supabase/push', async (req, res) => {
    const client = getSupabaseAdminClient();
    if (!client) {
      res.status(503).json({
        ok: false,
        configured: false,
        message: 'Supabase belum dikonfigurasi di server.',
      });
      return;
    }

    const workspaceId = sanitizeWorkspaceId(req.body?.workspaceId);
    if (!workspaceId) {
      res.status(400).json({
        ok: false,
        message: 'Kode Workspace tidak valid (gunakan 3-64 karakter huruf, angka, "-" atau "_").',
      });
      return;
    }

    const sanitizedData = sanitizeDatabasePayload(req.body?.data);
    if (!sanitizedData) {
      res.status(400).json({ ok: false, message: 'Payload data SIPKJ tidak valid.' });
      return;
    }

    const updatedBy =
      typeof req.body?.updatedBy === 'string'
        ? req.body.updatedBy.trim().slice(0, 80)
        : 'SPPG Admin';
    const updatedAt = new Date().toISOString();

    try {
      const { error } = await client.from(TABLE_NAME).upsert(
        {
          id: workspaceId,
          data: sanitizedData,
          updated_by: updatedBy,
          updated_at: updatedAt,
        },
        { onConflict: 'id' }
      );

      if (error) {
        const missingTable =
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          error.message?.toLowerCase().includes('does not exist') ||
          error.message?.toLowerCase().includes('could not find the table') ||
          error.message?.toLowerCase().includes('schema cache');
        res.status(500).json({
          ok: false,
          tableMissing: missingTable,
          message: missingTable
            ? 'Tabel sipkj_workspaces belum dibuat di Supabase SQL Editor.'
            : 'Gagal menyimpan data ke Supabase.',
        });
        return;
      }

      res.json({ ok: true, updatedAt });
    } catch {
      res.status(500).json({ ok: false, message: 'Terjadi kesalahan saat mengirim data ke Supabase.' });
    }
  });

  // Vite middlewares di mode development, static build di production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SIPKJ Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

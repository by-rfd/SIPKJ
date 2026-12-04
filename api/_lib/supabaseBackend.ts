import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const TABLE_NAME = 'sipkj_workspaces';
export const AUTH_RECORD_ID = '__sipkj_auth__';
export const WORKSPACE_ID_REGEX = /^[a-zA-Z0-9_-]{3,64}$/;
export const MAX_SERVERLESS_BODY_BYTES = 4_400_000; // ~4.4 MB safe guard under Vercel's 4.5 MB limit
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 jam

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

// In-memory random fallback signing secret when no env vars are present
const EPHEMERAL_SIGNING_SECRET = crypto.randomBytes(32);

interface StoredAuthRecord {
  salt: string;
  hash: string;
  version?: number;
  claimedAt?: string;
}

interface AuthTokenPayload {
  sub: string;
  iat: number;
  exp: number;
  v: number;
}

export interface SupabaseUrlCheck {
  url: string | null;
  serviceKey: string | null;
  urlError?: string;
}

export function getSupabaseUrlCheck(): SupabaseUrlCheck {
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

export function getSupabaseAdminClient(): SupabaseClient | null {
  const { url, serviceKey } = getSupabaseUrlCheck();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function sanitizeWorkspaceId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!WORKSPACE_ID_REGEX.test(trimmed)) return null;
  // Block reserved internal IDs (such as __sipkj_auth__) from workspace pull/push
  if (trimmed.startsWith('__')) return null;
  return trimmed;
}

export function sanitizeDatabasePayload(raw: unknown): Record<string, unknown> | null {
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

function getEnvAdminPasscode(): string | null {
  const val = process.env.ADMIN_PASSCODE?.trim();
  return val && val.length > 0 ? val : null;
}

function getSigningSecret(): Buffer {
  const configuredSecret = process.env.AUTH_SECRET?.trim();
  if (configuredSecret && configuredSecret.length >= 16) {
    return crypto.createHash('sha256').update(configuredSecret).digest();
  }
  const { serviceKey } = getSupabaseUrlCheck();
  if (serviceKey) {
    // Deterministic server-only key derivation so stateless Bearer tokens stay valid across Vercel serverless cold starts
    return crypto.createHmac('sha256', serviceKey).update('sipkj-session-hmac-v1').digest();
  }
  return EPHEMERAL_SIGNING_SECRET;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function hashPasscodeScrypt(passcode: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64);
  return { salt, hash: derived.toString('hex') };
}

function verifyPasscodeScrypt(passcode: string, record: StoredAuthRecord): boolean {
  if (!record || typeof record.salt !== 'string' || typeof record.hash !== 'string') {
    return false;
  }
  try {
    const expectedBuf = Buffer.from(record.hash, 'hex');
    if (expectedBuf.length !== 64) return false;
    const actualBuf = crypto.scryptSync(passcode, record.salt, 64);
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function issueSessionToken(): { token: string; expiresAt: string } {
  const now = Date.now();
  const exp = now + TOKEN_TTL_MS;
  const payload: AuthTokenPayload = {
    sub: 'sipkj-admin',
    iat: now,
    exp,
    v: 1,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifySessionToken(req: IncomingMessage): boolean {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') return false;
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/);
  if (!match) return false;

  const token = match[1];
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;

  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');

  const bufProvided = Buffer.from(providedSig, 'utf8');
  const bufExpected = Buffer.from(expectedSig, 'utf8');
  if (bufProvided.length !== bufExpected.length) return false;
  if (!crypto.timingSafeEqual(bufProvided, bufExpected)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<AuthTokenPayload>;
    if (parsed.sub !== 'sipkj-admin' || typeof parsed.exp !== 'number') return false;
    return parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export function getQueryParam(req: IncomingMessage, key: string): string | null {
  const reqAny = req as IncomingMessage & { query?: Record<string, unknown> };
  if (reqAny.query && typeof reqAny.query[key] === 'string') {
    return reqAny.query[key] as string;
  }
  try {
    const parsed = new URL(req.url || '/', 'http://localhost');
    return parsed.searchParams.get(key);
  } catch {
    return null;
  }
}

export class PayloadTooLargeError extends Error {}
export class InvalidJsonError extends Error {}

export async function readJsonBody(
  req: IncomingMessage,
  maxBytes = MAX_SERVERLESS_BODY_BYTES
): Promise<Record<string, unknown>> {
  const reqAny = req as IncomingMessage & { body?: unknown };
  if (reqAny.body !== undefined) {
    if (typeof reqAny.body === 'string') {
      if (Buffer.byteLength(reqAny.body, 'utf8') > maxBytes) {
        throw new PayloadTooLargeError('Ukuran data melebihi batas maksimum.');
      }
      try {
        const parsed = JSON.parse(reqAny.body);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : {};
      } catch {
        throw new InvalidJsonError('Format JSON tidak valid.');
      }
    }
    if (reqAny.body && typeof reqAny.body === 'object' && !Array.isArray(reqAny.body)) {
      const approxBytes = Buffer.byteLength(JSON.stringify(reqAny.body), 'utf8');
      if (approxBytes > maxBytes) {
        throw new PayloadTooLargeError('Ukuran data melebihi batas maksimum.');
      }
      return reqAny.body as Record<string, unknown>;
    }
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      throw new PayloadTooLargeError('Ukuran data melebihi batas maksimum.');
    }
    chunks.push(buf);
  }

  if (chunks.length === 0) return {};
  const raw = Buffer.concat(chunks).toString('utf8');
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new InvalidJsonError('Body harus berupa objek JSON.');
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof InvalidJsonError) throw err;
    throw new InvalidJsonError('Format JSON tidak valid.');
  }
}

function classifySupabaseError(
  error: { code?: string; message?: string },
  urlCheck: SupabaseUrlCheck
) {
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
    msgLower.includes('invalid api key') || msgLower.includes('jwt') || code === '401';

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

  return { code, keyMode, missingTable, friendly };
}

export async function handleHealth(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { ok: false, message: 'Metode tidak diizinkan.' });
    return;
  }
  sendJson(res, 200, { ok: true });
}

export async function handleSupabaseStatus(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { ok: false, message: 'Metode tidak diizinkan.' });
    return;
  }

  const urlCheck = getSupabaseUrlCheck();
  const client = getSupabaseAdminClient();
  const envPasscode = getEnvAdminPasscode();

  if (!client) {
    sendJson(res, 200, {
      configured: Boolean(urlCheck.urlError),
      tableReady: false,
      authRequired: Boolean(envPasscode),
      authClaimed: Boolean(envPasscode),
      authMode: envPasscode ? 'env' : 'unclaimed',
      message:
        urlCheck.urlError ||
        'SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diatur di Secrets server.',
    });
    return;
  }

  if (getQueryParam(req, 'check') !== '1') {
    sendJson(res, 200, {
      configured: true,
      tableReady: true,
      authRequired: true,
      authClaimed: Boolean(envPasscode),
      authMode: envPasscode ? 'env' : 'claimed',
    });
    return;
  }

  try {
    const { error } = await client.from(TABLE_NAME).select('id').limit(1);
    if (error) {
      const info = classifySupabaseError(error, urlCheck);
      sendJson(res, 200, {
        configured: true,
        tableReady: false,
        authRequired: true,
        authClaimed: Boolean(envPasscode),
        authMode: envPasscode ? 'env' : 'unclaimed',
        code: info.code || undefined,
        keyMode: info.keyMode,
        detail: error.message,
        message: info.friendly,
      });
      return;
    }

    let authClaimed = Boolean(envPasscode);
    let authMode: 'env' | 'claimed' | 'unclaimed' = envPasscode ? 'env' : 'unclaimed';

    if (!envPasscode) {
      const { data: authRow } = await client
        .from(TABLE_NAME)
        .select('id')
        .eq('id', AUTH_RECORD_ID)
        .maybeSingle();
      if (authRow) {
        authClaimed = true;
        authMode = 'claimed';
      }
    }

    sendJson(res, 200, {
      configured: true,
      tableReady: true,
      authRequired: true,
      authClaimed,
      authMode,
    });
  } catch {
    sendJson(res, 200, {
      configured: true,
      tableReady: false,
      authRequired: true,
      authClaimed: Boolean(envPasscode),
      authMode: envPasscode ? 'env' : 'unclaimed',
      message: 'Tidak dapat menghubungi server Supabase. Periksa format SUPABASE_URL.',
    });
  }
}

export async function handleSupabaseAuth(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, message: 'Metode tidak diizinkan.' });
    return;
  }

  const client = getSupabaseAdminClient();
  if (!client) {
    sendJson(res, 503, {
      ok: false,
      configured: false,
      message: 'Supabase belum dikonfigurasi di server.',
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req, 16_384);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      sendJson(res, 413, { ok: false, message: 'Permintaan terlalu besar.' });
      return;
    }
    sendJson(res, 400, { ok: false, message: 'Format permintaan tidak valid.' });
    return;
  }

  const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
  const mode = body.mode === 'claim' ? 'claim' : 'verify';

  if (!passcode || passcode.length > 128) {
    sendJson(res, 400, {
      ok: false,
      message: 'Passcode wajib diisi (maksimal 128 karakter).',
    });
    return;
  }

  const envPasscode = getEnvAdminPasscode();

  // Environment variable ADMIN_PASSCODE always takes precedence over claimed fallback
  if (envPasscode) {
    if (!timingSafeStringEqual(passcode, envPasscode)) {
      sendJson(res, 401, {
        ok: false,
        authMode: 'env',
        message: 'Passcode admin salah. Periksa kembali ADMIN_PASSCODE.',
      });
      return;
    }
    const { token, expiresAt } = issueSessionToken();
    sendJson(res, 200, {
      ok: true,
      token,
      expiresAt,
      authMode: 'env',
      message: 'Sinkronisasi cloud berhasil dibuka.',
    });
    return;
  }

  try {
    const { data: existingAuth, error: selectErr } = await client
      .from(TABLE_NAME)
      .select('id, data')
      .eq('id', AUTH_RECORD_ID)
      .maybeSingle();

    if (selectErr) {
      sendJson(res, 500, {
        ok: false,
        message: 'Gagal memeriksa kredensial di tabel sipkj_workspaces.',
      });
      return;
    }

    if (!existingAuth) {
      if (mode !== 'claim') {
        sendJson(res, 409, {
          ok: false,
          needsClaim: true,
          authMode: 'unclaimed',
          message: 'Passcode admin belum diatur. Silakan buat passcode baru terlebih dahulu.',
        });
        return;
      }

      if (passcode.length < 6) {
        sendJson(res, 400, {
          ok: false,
          needsClaim: true,
          message: 'Passcode minimal 6 karakter agar aman untuk deployment publik.',
        });
        return;
      }

      const { salt, hash } = hashPasscodeScrypt(passcode);
      const now = new Date().toISOString();
      const { error: insertErr } = await client.from(TABLE_NAME).insert({
        id: AUTH_RECORD_ID,
        data: { salt, hash, version: 1, claimedAt: now },
        updated_by: 'system',
        updated_at: now,
      });

      if (insertErr) {
        const isConflict = insertErr.code === '23505';
        sendJson(res, isConflict ? 409 : 500, {
          ok: false,
          message: isConflict
            ? 'Passcode admin sudah diatur oleh sesi lain. Silakan masukkan passcode yang berlaku.'
            : 'Gagal menyimpan passcode admin ke Supabase.',
        });
        return;
      }

      const { token, expiresAt } = issueSessionToken();
      sendJson(res, 200, {
        ok: true,
        token,
        expiresAt,
        authMode: 'claimed',
        message: 'Passcode admin berhasil dibuat dan sinkronisasi cloud aktif.',
      });
      return;
    }

    const storedRecord = existingAuth.data as StoredAuthRecord;
    if (!verifyPasscodeScrypt(passcode, storedRecord)) {
      sendJson(res, 401, {
        ok: false,
        authMode: 'claimed',
        message: 'Passcode admin salah.',
      });
      return;
    }

    const { token, expiresAt } = issueSessionToken();
    sendJson(res, 200, {
      ok: true,
      token,
      expiresAt,
      authMode: 'claimed',
      message: 'Sinkronisasi cloud berhasil dibuka.',
    });
  } catch {
    sendJson(res, 500, {
      ok: false,
      message: 'Terjadi kesalahan server saat memverifikasi passcode.',
    });
  }
}

export async function handleSupabasePull(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { ok: false, message: 'Metode tidak diizinkan.' });
    return;
  }

  const client = getSupabaseAdminClient();
  if (!client) {
    sendJson(res, 503, {
      ok: false,
      configured: false,
      message: 'Supabase belum dikonfigurasi di server.',
    });
    return;
  }

  if (!verifySessionToken(req)) {
    sendJson(res, 401, {
      ok: false,
      authRequired: true,
      message: 'Sinkronisasi cloud terkunci. Masukkan Passcode Admin untuk menarik data.',
    });
    return;
  }

  const workspaceId = sanitizeWorkspaceId(getQueryParam(req, 'workspaceId'));
  if (!workspaceId) {
    sendJson(res, 400, {
      ok: false,
      message: 'Kode Workspace tidak valid (gunakan 3-64 karakter huruf, angka, "-" atau "_").',
    });
    return;
  }

  const since = getQueryParam(req, 'since')?.trim() || '';

  try {
    // Cek metadata ringan terlebih dahulu agar polling tidak menyedot Egress kolom data JSONB saat tidak ada perubahan
    const { data: meta, error: metaError } = await client
      .from(TABLE_NAME)
      .select('id, updated_at, updated_by')
      .eq('id', workspaceId)
      .maybeSingle();

    if (metaError) {
      const missingTable =
        metaError.code === '42P01' ||
        metaError.code === 'PGRST205' ||
        metaError.message?.toLowerCase().includes('does not exist') ||
        metaError.message?.toLowerCase().includes('could not find the table') ||
        metaError.message?.toLowerCase().includes('schema cache');
      sendJson(res, 500, {
        ok: false,
        tableMissing: missingTable,
        message: missingTable
          ? 'Tabel sipkj_workspaces belum dibuat di Supabase SQL Editor.'
          : 'Gagal mengambil data dari Supabase.',
      });
      return;
    }

    if (!meta) {
      sendJson(res, 200, {
        ok: true,
        configured: true,
        found: false,
        data: null,
        updatedAt: null,
      });
      return;
    }

    if (since && meta.updated_at === since) {
      sendJson(res, 200, {
        ok: true,
        configured: true,
        found: true,
        unchanged: true,
        updatedAt: meta.updated_at,
        updatedBy: meta.updated_by || null,
      });
      return;
    }

    const { data, error } = await client
      .from(TABLE_NAME)
      .select('id, data, updated_at, updated_by')
      .eq('id', workspaceId)
      .maybeSingle();

    if (error) {
      sendJson(res, 500, {
        ok: false,
        message: 'Gagal mengambil data dari Supabase.',
      });
      return;
    }

    if (!data) {
      sendJson(res, 200, {
        ok: true,
        configured: true,
        found: false,
        data: null,
        updatedAt: null,
      });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      configured: true,
      found: true,
      unchanged: false,
      data: data.data,
      updatedAt: data.updated_at,
      updatedBy: data.updated_by || null,
    });
  } catch {
    sendJson(res, 500, {
      ok: false,
      message: 'Terjadi kesalahan saat membaca data Supabase.',
    });
  }
}

export async function handleSupabasePush(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, message: 'Metode tidak diizinkan.' });
    return;
  }

  const client = getSupabaseAdminClient();
  if (!client) {
    sendJson(res, 503, {
      ok: false,
      configured: false,
      message: 'Supabase belum dikonfigurasi di server.',
    });
    return;
  }

  if (!verifySessionToken(req)) {
    sendJson(res, 401, {
      ok: false,
      authRequired: true,
      message: 'Sinkronisasi cloud terkunci. Masukkan Passcode Admin untuk menyimpan data.',
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req, MAX_SERVERLESS_BODY_BYTES);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      sendJson(res, 413, {
        ok: false,
        message:
          'Ukuran data melebihi batas serverless Vercel (4,5 MB). Kurangi foto atau arsipkan log lama terlebih dahulu.',
      });
      return;
    }
    sendJson(res, 400, { ok: false, message: 'Format payload JSON tidak valid.' });
    return;
  }

  const workspaceId = sanitizeWorkspaceId(body.workspaceId);
  if (!workspaceId) {
    sendJson(res, 400, {
      ok: false,
      message: 'Kode Workspace tidak valid (gunakan 3-64 karakter huruf, angka, "-" atau "_").',
    });
    return;
  }

  const sanitizedData = sanitizeDatabasePayload(body.data);
  if (!sanitizedData) {
    sendJson(res, 400, { ok: false, message: 'Payload data SIPKJ tidak valid.' });
    return;
  }

  const updatedBy =
    typeof body.updatedBy === 'string' ? body.updatedBy.trim().slice(0, 80) : 'SPPG Admin';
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
      sendJson(res, 500, {
        ok: false,
        tableMissing: missingTable,
        message: missingTable
          ? 'Tabel sipkj_workspaces belum dibuat di Supabase SQL Editor.'
          : 'Gagal menyimpan data ke Supabase.',
      });
      return;
    }

    sendJson(res, 200, { ok: true, updatedAt });
  } catch {
    sendJson(res, 500, {
      ok: false,
      message: 'Terjadi kesalahan saat mengirim data ke Supabase.',
    });
  }
}

import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  handleHealth,
  handleSupabaseAuth,
  handleSupabasePull,
  handleSupabasePush,
  handleSupabaseStatus,
} from './api/_lib/supabaseBackend.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '5mb' }));

  app.use((err: { type?: string; status?: number }, _req: Request, res: Response, next: NextFunction) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({
        ok: false,
        message:
          'Ukuran data melebihi batas unggah serverless (4,5 MB). Kurangi foto atau arsipkan log lama terlebih dahulu.',
      });
      return;
    }
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ ok: false, message: 'Format JSON tidak valid.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', async (req, res) => {
    await handleHealth(req, res);
  });

  app.get('/api/supabase/status', async (req, res) => {
    await handleSupabaseStatus(req, res);
  });

  app.post('/api/supabase/auth', async (req, res) => {
    await handleSupabaseAuth(req, res);
  });

  app.get('/api/supabase/pull', async (req, res) => {
    await handleSupabasePull(req, res);
  });

  app.post('/api/supabase/push', async (req, res) => {
    await handleSupabasePush(req, res);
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

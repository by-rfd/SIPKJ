import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleHealth } from './_lib/supabaseBackend.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await handleHealth(req, res);
}

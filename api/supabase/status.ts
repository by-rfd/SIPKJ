import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleSupabaseStatus } from '../_lib/supabaseBackend.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await handleSupabaseStatus(req, res);
}

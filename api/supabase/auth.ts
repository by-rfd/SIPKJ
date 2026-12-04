import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleSupabaseAuth } from '../_lib/supabaseBackend.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await handleSupabaseAuth(req, res);
}

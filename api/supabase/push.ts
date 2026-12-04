import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleSupabasePush } from '../_lib/supabaseBackend.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await handleSupabasePush(req, res);
}

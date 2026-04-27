// GRADUS scheduling — cancellation check
// Polls schedule_generation_logs.status directly (no separate table needed)

import { supabaseAdmin } from '@/lib/supabaseAdmin';

export async function isCancelled(logId) {
  if (!logId) return false;
  try {
    const { data } = await supabaseAdmin
      .from('schedule_generation_logs')
      .select('status')
      .eq('id', logId)
      .maybeSingle();
    return data?.status === 'cancelled';
  } catch {
    return false;
  }
}

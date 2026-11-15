import { supabaseAdmin } from '../supabaseAdmin';

const SELECT_COLUMNS = 'id, label, name, title, signature_url, display_order';

export async function getSignatories() {
  const { data, error } = await supabaseAdmin
    .from('report_signatories')
    .select(SELECT_COLUMNS)
    .order('display_order');
  if (error) throw error;
  return data ?? [];
}

export async function createSignatory({ label, name, title, signature_url }) {
  const { data: maxRow } = await supabaseAdmin
    .from('report_signatories')
    .select('display_order')
    .order('display_order', { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextOrder = maxRow ? maxRow.display_order + 1 : 0;

  const { data, error } = await supabaseAdmin
    .from('report_signatories')
    .insert({
      label: label?.trim() ?? '',
      name: name?.trim() ?? '',
      title: title?.trim() ?? '',
      signature_url: signature_url ?? null,
      display_order: nextOrder,
    })
    .select(SELECT_COLUMNS)
    .single();
  if (error) throw error;
  return data;
}

export async function updateSignatory(id, { label, name, title, signature_url }) {
  const patch = {};
  if (label !== undefined) patch.label = label?.trim() ?? '';
  if (name !== undefined) patch.name = name?.trim() ?? '';
  if (title !== undefined) patch.title = title?.trim() ?? '';
  if (signature_url !== undefined) patch.signature_url = signature_url;

  const { data, error } = await supabaseAdmin
    .from('report_signatories')
    .update(patch)
    .eq('id', id)
    .select(SELECT_COLUMNS)
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSignatory(id) {
  // Fetched up front since there is nothing left to read back once the
  // signatory row itself is deleted below.
  const { data: signatory, error: fetchErr } = await supabaseAdmin
    .from('report_signatories')
    .select('name, label')
    .eq('id', id)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  const { error } = await supabaseAdmin.from('report_signatories').delete().eq('id', id);
  if (error) throw error;

  return signatory;
}

// Swaps this signatory's display_order with its immediate neighbor —
// simple adjacent-swap reordering, reliable for a list this small (a
// handful of rows), no fractional-ordering bookkeeping needed.
export async function moveSignatory(id, direction) {
  const all = await getSignatories();
  const idx = all.findIndex((s) => s.id === id);
  if (idx === -1) return { moved: false };

  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= all.length) return { moved: false };

  const current = all[idx];
  const target = all[targetIdx];

  await Promise.all([
    supabaseAdmin.from('report_signatories').update({ display_order: target.display_order }).eq('id', current.id),
    supabaseAdmin.from('report_signatories').update({ display_order: current.display_order }).eq('id', target.id),
  ]);

  return { moved: true, name: current.name };
}

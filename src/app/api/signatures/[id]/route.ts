import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await supabase
      .from('signatures')
      .update({ is_default: false })
      .eq('user_id', user.id)
      .is('document_id', null);

    const { data, error } = await supabase
      .from('signatures')
      .update({ is_default: true })
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ signature: data });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถตั้งค่าเริ่มต้นได้' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: existing } = await supabase
      .from('signatures')
      .select('storage_path')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (existing?.storage_path) {
      await supabase.storage.from('user-signatures').remove([existing.storage_path]);
    }

    const { error } = await supabase
      .from('signatures')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถลบลายเซ็นได้' }, { status: 500 });
  }
}

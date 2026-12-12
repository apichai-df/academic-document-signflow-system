import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const updates = {
      phone: typeof body.phone === 'string' ? body.phone.trim() : undefined,
      notify_new_doc:
        typeof body.notify_new_doc === 'boolean' ? body.notify_new_doc : undefined,
      notify_returned:
        typeof body.notify_returned === 'boolean' ? body.notify_returned : undefined,
      notify_completed:
        typeof body.notify_completed === 'boolean' ? body.notify_completed : undefined,
    };

    const cleanUpdates = Object.fromEntries(
      Object.entries(updates).filter(([, v]) => v !== undefined)
    );

    const { data, error } = await supabase
      .from('users')
      .update(cleanUpdates)
      .eq('id', user.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ profile: data });
  } catch {
    return NextResponse.json(
      { error: 'ไม่สามารถบันทึกข้อมูลบัญชีได้' },
      { status: 500 }
    );
  }
}

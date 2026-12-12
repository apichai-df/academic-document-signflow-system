import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ROLE_LABELS } from '@/lib/roles';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: adminProfile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    if (!adminProfile || adminProfile.role_code !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const body = await request.json();
    const { documentId, docCode, documentTitle, targetRoleLabel } = body;

    await supabase.from('audit_logs').insert({
      document_id: documentId || null,
      doc_code: docCode || 'DOC',
      document_title: documentTitle || 'เอกสารวิชาการ',
      actor_id: adminProfile.id,
      actor_name: adminProfile.full_name,
      actor_role: ROLE_LABELS.admin,
      action_type: 'notify',
      action_label: 'ส่งแจ้งเตือนเร่งด่วน',
      note: `แจ้งเตือนผู้ลงนามปัจจุบัน (${targetRoleLabel || 'ผู้ตรวจสอบ'}) ให้ดำเนินการตรวจสอบเอกสาร`,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถส่งแจ้งเตือนได้' }, { status: 500 });
  }
}

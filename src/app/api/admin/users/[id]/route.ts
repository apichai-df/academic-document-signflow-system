import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ROLE_LABELS } from '@/lib/roles';
import type { RoleCode } from '@/types/database';

export async function PATCH(
  request: Request,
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

    const { data: adminProfile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    if (!adminProfile || adminProfile.role_code !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const body = await request.json();
    const nextRole = body.role_code as RoleCode | undefined;

    const updates: Record<string, unknown> = {};
    if (typeof body.full_name === 'string') updates.full_name = body.full_name.trim();
    if (typeof body.department === 'string') updates.department = body.department.trim();
    if (typeof body.classroom === 'string') updates.classroom = body.classroom.trim();
    if (nextRole) updates.role_code = nextRole;
    if (typeof body.can_read === 'boolean') updates.can_read = body.can_read;
    if (typeof body.can_update === 'boolean') updates.can_update = body.can_update;
    if (typeof body.can_delete === 'boolean') updates.can_delete = body.can_delete;
    if (typeof body.is_active === 'boolean') updates.is_active = body.is_active;

    if (nextRole === 'admin') {
      updates.can_submit = false;
    } else if (typeof body.can_submit === 'boolean') {
      // Check current role if role_code wasn't passed
      if (!nextRole) {
        const { data: target } = await supabase
          .from('users')
          .select('role_code')
          .eq('id', id)
          .single();
        updates.can_submit = target?.role_code === 'admin' ? false : body.can_submit;
      } else {
        updates.can_submit = body.can_submit;
      }
    }

    const { data: updated, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await supabase.from('audit_logs').insert({
      document_id: null,
      doc_code: 'SYS-USER',
      document_title: `แก้ไขสิทธิ์ผู้ใช้งาน: ${updated.full_name}`,
      actor_id: adminProfile.id,
      actor_name: adminProfile.full_name,
      actor_role: ROLE_LABELS[adminProfile.role_code as RoleCode],
      action_type: 'user',
      action_label: 'อัปเดตสิทธิ์ผู้ใช้งาน',
      note: `บทบาท: ${ROLE_LABELS[updated.role_code as RoleCode] || updated.role_code}`,
    });

    return NextResponse.json({ user: updated });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถอัปเดตข้อมูลผู้ใช้งานได้' }, { status: 500 });
  }
}

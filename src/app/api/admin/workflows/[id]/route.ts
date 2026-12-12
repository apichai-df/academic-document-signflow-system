import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ROLE_LABELS } from '@/lib/roles';
import type { RoleCode, WorkflowStepConfig } from '@/types/database';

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
    const updates: Record<string, unknown> = {};

    if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
    if (typeof body.document_type === 'string' && body.document_type.trim()) {
      updates.document_type = body.document_type.trim();
    }
    if (typeof body.allow_all_submit === 'boolean') {
      updates.allow_all_submit = body.allow_all_submit;
    }
    if (typeof body.allow_owner_crud === 'boolean') {
      updates.allow_owner_crud = body.allow_owner_crud;
    }
    if (typeof body.is_active === 'boolean') {
      updates.is_active = body.is_active;
    }
    if (Array.isArray(body.steps) && body.steps.length > 0) {
      const rawSteps = body.steps as WorkflowStepConfig[];
      updates.steps = rawSteps.map((s, idx) => ({
        step_order: idx + 1,
        role_code: s.role_code,
        role_name_th: ROLE_LABELS[s.role_code as RoleCode] || s.role_name_th || s.role_code,
        rule:
          s.rule ||
          (idx === rawSteps.length - 1
            ? 'ลงนามอนุมัติขั้นสุดท้าย'
            : 'ต้องลากวางลายเซ็นบน PDF'),
      }));
    }

    const { data, error } = await supabase
      .from('workflow_routes')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await supabase.from('audit_logs').insert({
      document_id: null,
      doc_code: 'SYS-WF',
      document_title: `อัปเดตเส้นทางอนุมัติ: ${data.name}`,
      actor_id: adminProfile.id,
      actor_name: adminProfile.full_name,
      actor_role: ROLE_LABELS.admin,
      action_type: 'workflow',
      action_label: 'บันทึกการแก้ไข Workflow',
      note: `${(data.steps as WorkflowStepConfig[]).length} ขั้นตอน`,
    });

    return NextResponse.json({ workflow: data });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถบันทึกเส้นทางอนุมัติได้' }, { status: 500 });
  }
}

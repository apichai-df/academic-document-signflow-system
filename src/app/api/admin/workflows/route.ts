import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ROLE_LABELS } from '@/lib/roles';
import type { RoleCode, WorkflowStepConfig } from '@/types/database';

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('workflow_routes')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ workflows: data || [] });
}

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
    const name = String(body.name || 'เส้นทางอนุมัติใหม่').trim();
    const documentType = String(body.document_type || 'IEP').trim();
    const rawSteps = Array.isArray(body.steps) ? (body.steps as WorkflowStepConfig[]) : [];

    if (rawSteps.length === 0) {
      return NextResponse.json({ error: 'กรุณากำหนดขั้นตอนอย่างน้อย 1 ขั้นตอน' }, { status: 400 });
    }

    const normalizedSteps = rawSteps.map((s, idx) => ({
      step_order: idx + 1,
      role_code: s.role_code,
      role_name_th: ROLE_LABELS[s.role_code as RoleCode] || s.role_name_th || s.role_code,
      rule: s.rule || (idx === rawSteps.length - 1 ? 'ลงนามอนุมัติขั้นสุดท้าย' : 'ต้องลากวางลายเซ็นบน PDF'),
    }));

    const code = `wf_${Date.now()}`;
    const { data, error } = await supabase
      .from('workflow_routes')
      .insert({
        code,
        name,
        document_type: documentType,
        steps: normalizedSteps,
        allow_all_submit: Boolean(body.allow_all_submit ?? true),
        allow_owner_crud: Boolean(body.allow_owner_crud ?? true),
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await supabase.from('audit_logs').insert({
      document_id: null,
      doc_code: 'SYS-WF',
      document_title: `สร้างเส้นทางอนุมัติ: ${name}`,
      actor_id: adminProfile.id,
      actor_name: adminProfile.full_name,
      actor_role: ROLE_LABELS.admin,
      action_type: 'workflow',
      action_label: 'สร้างเส้นทาง Workflow',
      note: `${normalizedSteps.length} ขั้นตอน`,
    });

    return NextResponse.json({ workflow: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถสร้างเส้นทางอนุมัติได้' }, { status: 500 });
  }
}

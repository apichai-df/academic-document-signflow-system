import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ROLE_LABELS, formatThaiDateTime } from '@/lib/roles';
import type { DocumentStepRecord, RoleCode } from '@/types/database';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    if (!profile || !['deputy_academic', 'director'].includes(profile.role_code)) {
      return NextResponse.json(
        { error: 'สิทธิ์นี้เฉพาะรองฝ่ายบริหารงานวิชาการและผู้อำนวยการ' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const documentIds: string[] = Array.isArray(body.documentIds) ? body.documentIds : [];

    if (documentIds.length === 0) {
      return NextResponse.json({ error: 'กรุณาเลือกเอกสารอย่างน้อย 1 ฉบับ' }, { status: 400 });
    }

    const { data: defaultSig } = await supabase
      .from('signatures')
      .select('*')
      .eq('user_id', user.id)
      .is('document_id', null)
      .order('is_default', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nowIso = new Date().toISOString();
    let approvedCount = 0;

    for (const docId of documentIds) {
      const { data: doc } = await supabase
        .from('documents')
        .select('*, document_steps(*)')
        .eq('id', docId)
        .eq('status', 'pending')
        .eq('current_role_code', profile.role_code)
        .single();

      if (!doc) continue;

      const steps = [...((doc.document_steps || []) as DocumentStepRecord[])].sort(
        (a, b) => a.step_order - b.step_order
      );
      const currentStep = steps.find((s) => s.step_order === doc.current_step_order);
      if (!currentStep) continue;

      if (defaultSig) {
        await supabase.from('signatures').insert({
          user_id: user.id,
          document_id: doc.id,
          step_id: currentStep.id,
          label: `ลงนามกลุ่ม (${currentStep.role_name_th})`,
          source_type: defaultSig.source_type,
          storage_path: defaultSig.storage_path,
          is_default: false,
          page_number: 1,
          pos_x: 65,
          pos_y: 80,
          signed_at: nowIso,
        });
      }

      await supabase
        .from('document_steps')
        .update({
          status: 'approved',
          actor_id: user.id,
          actor_name: profile.full_name,
          acted_at: nowIso,
          comment: `ลงนามอนุมัติแบบกลุ่มเมื่อ ${formatThaiDateTime(nowIso)}`,
        })
        .eq('id', currentStep.id);

      const nextStep = steps.find((s) => s.step_order === currentStep.step_order + 1);
      const isCompleted = !nextStep;

      if (nextStep) {
        await supabase
          .from('document_steps')
          .update({ status: 'current' })
          .eq('id', nextStep.id);
      }

      await supabase
        .from('documents')
        .update({
          status: isCompleted ? 'completed' : 'pending',
          current_step_order: nextStep ? nextStep.step_order : currentStep.step_order,
          current_role_code: nextStep ? nextStep.role_code : currentStep.role_code,
        })
        .eq('id', doc.id);

      await supabase.from('audit_logs').insert({
        document_id: doc.id,
        doc_code: doc.doc_code,
        document_title: doc.title,
        student_name: doc.student_name,
        academic_year: doc.academic_year,
        actor_id: user.id,
        actor_name: profile.full_name,
        actor_role: ROLE_LABELS[profile.role_code as RoleCode] || profile.role_code,
        action_type: isCompleted ? 'complete' : 'approve',
        action_label: isCompleted ? 'อนุมัติครบถ้วน (กลุ่ม)' : 'เซ็นอนุมัติ (กลุ่ม)',
        note: isCompleted
          ? 'ลงนามอนุมัติขั้นสุดท้ายแบบกลุ่มเรียบร้อยแล้ว'
          : `ส่งต่อ ${nextStep.role_name_th}`,
      });

      approvedCount += 1;
    }

    return NextResponse.json({ ok: true, approvedCount });
  } catch {
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการลงนามแบบกลุ่ม' }, { status: 500 });
  }
}

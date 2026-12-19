import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ROLE_LABELS } from '@/lib/roles';
import type { RoleCode, WorkflowStepConfig } from '@/types/database';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim();
    const status = searchParams.get('status') || 'all';
    const docType = searchParams.get('type') || 'all';
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const pageSize = Math.min(50, Math.max(1, Number(searchParams.get('pageSize') || 10)));

    let query = supabase
      .from('documents')
      .select(
        '*, owner:users!documents_owner_id_fkey(id, full_name, username, classroom, department), workflow_route:workflow_routes(id, code, name, document_type, allow_owner_crud), document_steps(*)',
        { count: 'exact' }
      )
      .order('updated_at', { ascending: false });

    if (status !== 'all') {
      query = query.eq('status', status);
    }
    if (docType !== 'all') {
      query = query.eq('document_type', docType);
    }
    if (q) {
      query = query.or(
        `doc_code.ilike.%${q}%,title.ilike.%${q}%,student_name.ilike.%${q}%`
      );
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await query.range(from, to);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      documents: data || [],
      total: count || 0,
      page,
      pageSize,
    });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถดึงรายการเอกสารได้' }, { status: 500 });
  }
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

    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    if (!profile || !profile.is_active) {
      return NextResponse.json({ error: 'ไม่พบสิทธิ์ผู้ใช้งาน' }, { status: 403 });
    }

    if (profile.role_code === 'admin' || !profile.can_submit) {
      return NextResponse.json(
        { error: 'ผู้ดูแลระบบหรือบัญชีที่ไม่ได้รับสิทธิ์ไม่สามารถส่งเอกสารเข้าคิวได้' },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const title = String(formData.get('title') || '').trim();
    const studentName = String(formData.get('student_name') || '').trim();
    const department = String(formData.get('department') || profile.department || '').trim();
    const classroom = String(formData.get('classroom') || profile.classroom || '').trim();
    const workflowRouteId = String(formData.get('workflow_route_id') || '').trim();
    const file = formData.get('file') as File | null;

    if (!title || !workflowRouteId || !file) {
      return NextResponse.json(
        { error: 'กรุณากรอกชื่อเอกสาร เลือกสายงานอนุมัติ และแนบไฟล์ PDF' },
        { status: 400 }
      );
    }
    if (file.type !== 'application/pdf') {
      return NextResponse.json({ error: 'รองรับเฉพาะไฟล์ PDF เท่านั้น' }, { status: 400 });
    }
    if (file.size > 20 * 1024 * 1024) {
      return NextResponse.json({ error: 'ขนาดไฟล์ PDF ต้องไม่เกิน 20 MB' }, { status: 400 });
    }

    const { data: route, error: routeErr } = await supabase
      .from('workflow_routes')
      .select('*')
      .eq('id', workflowRouteId)
      .eq('is_active', true)
      .single();

    if (routeErr || !route) {
      return NextResponse.json({ error: 'ไม่พบเส้นทางอนุมัติที่เลือก' }, { status: 400 });
    }

    const steps = (route.steps || []) as WorkflowStepConfig[];
    if (steps.length === 0) {
      return NextResponse.json({ error: 'เส้นทางอนุมัตินี้ยังไม่มีขั้นตอน' }, { status: 400 });
    }

    const docCode = `DOC-2569-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const storagePath = `${user.id}/${docCode}-${Date.now()}.pdf`;
    const fileBuffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadErr } = await supabase.storage
      .from('academic-pdfs')
      .upload(storagePath, fileBuffer, { contentType: 'application/pdf', upsert: false });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 400 });
    }

    const sortedSteps = [...steps].sort((a, b) => a.step_order - b.step_order);
    const firstStep = sortedSteps[0];
    const dueDate = new Date(Date.now() + 5 * 86400000).toISOString();

    const { data: insertedDoc, error: insertErr } = await supabase
      .from('documents')
      .insert({
        doc_code: docCode,
        title,
        document_type: route.document_type,
        student_name: studentName,
        academic_year: '2569',
        semester: '2/2569',
        department,
        classroom,
        owner_id: user.id,
        workflow_route_id: route.id,
        current_step_order: 1,
        total_steps: sortedSteps.length,
        current_role_code: firstStep.role_code,
        status: 'pending',
        pdf_storage_path: storagePath,
        due_date: dueDate,
      })
      .select()
      .single();

    if (insertErr || !insertedDoc) {
      await supabase.storage.from('academic-pdfs').remove([storagePath]);
      return NextResponse.json(
        { error: insertErr?.message || 'ไม่สามารถสร้างเอกสารได้' },
        { status: 400 }
      );
    }

    const stepRows = sortedSteps.map((s, idx) => ({
      document_id: insertedDoc.id,
      step_order: idx + 1,
      role_code: s.role_code,
      role_name_th: s.role_name_th || ROLE_LABELS[s.role_code as RoleCode] || s.role_code,
      rule_description: s.rule || 'ต้องลากวางลายเซ็นบน PDF',
      status: idx === 0 ? 'current' : 'waiting',
    }));

    const { error: stepsErr } = await supabase.from('document_steps').insert(stepRows);
    if (stepsErr) {
      await supabase.from('documents').delete().eq('id', insertedDoc.id);
      await supabase.storage.from('academic-pdfs').remove([storagePath]);
      return NextResponse.json({ error: stepsErr.message }, { status: 400 });
    }

    const { error: auditErr } = await supabase.from('audit_logs').insert({
      document_id: insertedDoc.id,
      doc_code: insertedDoc.doc_code,
      document_title: insertedDoc.title,
      student_name: insertedDoc.student_name,
      academic_year: insertedDoc.academic_year,
      actor_id: user.id,
      actor_name: profile.full_name,
      actor_role: ROLE_LABELS[profile.role_code as RoleCode] || profile.role_code,
      action_type: 'submit',
      action_label: 'ส่งเอกสารใหม่เข้าสายงาน',
      note: `สายงาน: ${route.name} • รอขั้นตอนที่ 1 (${firstStep.role_name_th})`,
    });
    if (auditErr) {
      console.error('Audit log insert error:', auditErr.message);
    }

    return NextResponse.json({ document: insertedDoc }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการส่งเอกสาร' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { createSignedStorageUrl } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { ROLE_LABELS } from '@/lib/roles';
import type { RoleCode } from '@/types/database';

export async function GET(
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

    const { data: doc, error } = await supabase
      .from('documents')
      .select(
        '*, owner:users!documents_owner_id_fkey(id, full_name, username, classroom, department), workflow_route:workflow_routes(id, code, name, document_type, allow_owner_crud), document_steps(*)'
      )
      .eq('id', id)
      .single();

    if (error || !doc) {
      return NextResponse.json({ error: 'ไม่พบเอกสารหรือไม่มีสิทธิ์เข้าถึง' }, { status: 404 });
    }

    const pdfPath = doc.signed_pdf_storage_path || doc.pdf_storage_path;
    const pdfUrl = await createSignedStorageUrl('academic-pdfs', pdfPath);

    return NextResponse.json({ document: doc, pdfUrl });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถดึงรายละเอียดเอกสารได้' }, { status: 500 });
  }
}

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

    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: existingDoc } = await supabase
      .from('documents')
      .select('*, document_steps(*)')
      .eq('id', id)
      .single();

    if (!existingDoc) {
      return NextResponse.json({ error: 'ไม่พบเอกสาร' }, { status: 404 });
    }

    const isAdmin = profile.role_code === 'admin';
    const isOwner = existingDoc.owner_id === user.id && profile.can_update;
    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์แก้ไขเอกสารนี้' }, { status: 403 });
    }

    const contentType = request.headers.get('content-type') || '';
    let title = existingDoc.title;
    let studentName = existingDoc.student_name;
    let department = existingDoc.department;
    let classroom = existingDoc.classroom;
    let newPdfPath: string | null = null;
    let resubmit = false;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      if (formData.get('title')) title = String(formData.get('title')).trim();
      if (formData.has('student_name')) studentName = String(formData.get('student_name')).trim();
      if (formData.get('department')) department = String(formData.get('department')).trim();
      if (formData.has('classroom')) classroom = String(formData.get('classroom')).trim();
      resubmit = formData.get('resubmit') === 'true';

      const file = formData.get('file') as File | null;
      if (file && file.size > 0) {
        if (file.type !== 'application/pdf') {
          return NextResponse.json({ error: 'รองรับเฉพาะไฟล์ PDF เท่านั้น' }, { status: 400 });
        }
        const path = `${existingDoc.owner_id}/${existingDoc.doc_code}-v${Date.now()}.pdf`;
        const buffer = Buffer.from(await file.arrayBuffer());
        const { error: uploadErr } = await supabase.storage
          .from('academic-pdfs')
          .upload(path, buffer, { contentType: 'application/pdf', upsert: false });
        if (uploadErr) {
          return NextResponse.json({ error: uploadErr.message }, { status: 400 });
        }
        newPdfPath = path;
      }
    } else {
      const body = await request.json();
      if (typeof body.title === 'string' && body.title.trim()) title = body.title.trim();
      if (typeof body.student_name === 'string') studentName = body.student_name.trim();
      if (typeof body.department === 'string' && body.department.trim()) {
        department = body.department.trim();
      }
      if (typeof body.classroom === 'string') classroom = body.classroom.trim();
      resubmit = Boolean(body.resubmit);
    }

    const updates: Record<string, unknown> = {
      title,
      student_name: studentName,
      department,
      classroom,
    };

    if (newPdfPath) {
      updates.pdf_storage_path = newPdfPath;
      updates.signed_pdf_storage_path = null;
    }

    if (resubmit && existingDoc.status === 'returned') {
      const steps = [...(existingDoc.document_steps || [])].sort(
        (a, b) => a.step_order - b.step_order
      );
      const firstStep = steps[0];
      updates.status = 'pending';
      updates.current_step_order = 1;
      updates.current_role_code = firstStep?.role_code || existingDoc.current_role_code;
      updates.return_reason = null;
      updates.returned_by_name = null;
      updates.returned_at = null;

      await supabase
        .from('document_steps')
        .update({ status: 'waiting', actor_id: null, actor_name: null, acted_at: null, comment: null })
        .eq('document_id', id);

      if (firstStep) {
        await supabase
          .from('document_steps')
          .update({ status: 'current' })
          .eq('id', firstStep.id);
      }
    }

    const { data: updated, error: updateErr } = await supabase
      .from('documents')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 400 });
    }

    await supabase.from('audit_logs').insert({
      document_id: id,
      doc_code: existingDoc.doc_code,
      document_title: title,
      student_name: studentName,
      academic_year: existingDoc.academic_year,
      actor_id: user.id,
      actor_name: profile.full_name,
      actor_role: ROLE_LABELS[profile.role_code as RoleCode] || profile.role_code,
      action_type: resubmit ? 'submit' : 'edit',
      action_label: resubmit ? 'ส่งเอกสารฉบับแก้ไขใหม่' : 'แก้ไขข้อมูลเอกสาร',
      note: newPdfPath ? 'อัปโหลดไฟล์ PDF ฉบับแก้ไขใหม่เรียบร้อย' : 'ปรับปรุงข้อมูลเอกสาร',
    });

    return NextResponse.json({ document: updated });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถแก้ไขเอกสารได้' }, { status: 500 });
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

    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    const { data: existingDoc } = await supabase
      .from('documents')
      .select('*')
      .eq('id', id)
      .single();

    if (!profile || !existingDoc) {
      return NextResponse.json({ error: 'ไม่พบเอกสาร' }, { status: 404 });
    }

    const canDel =
      profile.role_code === 'admin' ||
      (existingDoc.owner_id === user.id && profile.can_delete);
    if (!canDel) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์ลบเอกสารนี้' }, { status: 403 });
    }

    await supabase.from('audit_logs').insert({
      document_id: null,
      doc_code: existingDoc.doc_code,
      document_title: existingDoc.title,
      student_name: existingDoc.student_name,
      academic_year: existingDoc.academic_year,
      actor_id: user.id,
      actor_name: profile.full_name,
      actor_role: ROLE_LABELS[profile.role_code as RoleCode] || profile.role_code,
      action_type: 'delete',
      action_label: 'ลบเอกสารออกจากระบบ',
      note: `ลบโดย ${profile.full_name}`,
    });

    const paths = [existingDoc.pdf_storage_path, existingDoc.signed_pdf_storage_path].filter(
      Boolean
    ) as string[];
    if (paths.length > 0) {
      await supabase.storage.from('academic-pdfs').remove(paths);
    }

    const { error: delErr } = await supabase.from('documents').delete().eq('id', id);
    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถลบเอกสารได้' }, { status: 500 });
  }
}

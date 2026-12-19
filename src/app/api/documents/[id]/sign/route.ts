import { NextResponse } from 'next/server';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { createClient } from '@/lib/supabase/server';
import { ROLE_LABELS, formatThaiDateTime } from '@/lib/roles';
import type { DocumentStepRecord, RoleCode } from '@/types/database';

export async function POST(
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

    if (!profile || !profile.is_active) {
      return NextResponse.json({ error: 'ไม่พบสิทธิ์ผู้ใช้งาน' }, { status: 403 });
    }

    const { data: doc, error: docErr } = await supabase
      .from('documents')
      .select('*, document_steps(*)')
      .eq('id', id)
      .single();

    if (docErr || !doc) {
      return NextResponse.json({ error: 'ไม่พบเอกสาร' }, { status: 404 });
    }

    if (doc.status !== 'pending') {
      return NextResponse.json(
        { error: 'เอกสารนี้ไม่ได้อยู่ในสถานะรอลงนาม' },
        { status: 400 }
      );
    }

    const steps = [...((doc.document_steps || []) as DocumentStepRecord[])].sort(
      (a, b) => a.step_order - b.step_order
    );
    const currentStep = steps.find((s) => s.step_order === doc.current_step_order);

    if (!currentStep) {
      return NextResponse.json({ error: 'ไม่พบขั้นตอนปัจจุบันของเอกสาร' }, { status: 400 });
    }

    const canAct =
      profile.role_code === currentStep.role_code ||
      (currentStep.role_code === 'parent' && doc.owner_id === user.id);

    if (!canAct) {
      return NextResponse.json(
        {
          error: `ขั้นตอนนี้ต้องดำเนินการโดย "${currentStep.role_name_th}"`,
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const action = body.action as 'approve' | 'return';

    if (action === 'return') {
      const reason = String(body.reason || '').trim();
      if (!reason) {
        return NextResponse.json(
          { error: 'กรุณาระบุเหตุผลที่ต้องแก้ไขก่อนส่งกลับ' },
          { status: 400 }
        );
      }

      const nowIso = new Date().toISOString();
      await supabase
        .from('document_steps')
        .update({
          status: 'returned',
          actor_id: user.id,
          actor_name: profile.full_name,
          acted_at: nowIso,
          comment: reason,
        })
        .eq('id', currentStep.id);

      const { data: updatedDoc, error: updErr } = await supabase
        .from('documents')
        .update({
          status: 'returned',
          return_reason: reason,
          returned_by_name: `${profile.full_name} (${currentStep.role_name_th})`,
          returned_at: nowIso,
        })
        .eq('id', id)
        .select()
        .single();

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 400 });
      }

      await supabase.from('audit_logs').insert({
        document_id: id,
        doc_code: doc.doc_code,
        document_title: doc.title,
        student_name: doc.student_name,
        academic_year: doc.academic_year,
        actor_id: user.id,
        actor_name: profile.full_name,
        actor_role: ROLE_LABELS[profile.role_code as RoleCode] || profile.role_code,
        action_type: 'return',
        action_label: 'ส่งกลับแก้ไข',
        note: reason,
      });

      return NextResponse.json({ document: updatedDoc });
    }

    // Approve & stamp signature onto PDF
    const signatureDataUrl = typeof body.signatureDataUrl === 'string' ? body.signatureDataUrl : '';
    const vaultSignatureId = typeof body.vaultSignatureId === 'string' ? body.vaultSignatureId : '';
    const pageNumber = Math.max(1, Number(body.pageNumber || 1));
    const normX = Math.min(0.85, Math.max(0.02, Number(body.normX ?? 0.35)));
    const normY = Math.min(0.88, Math.max(0.02, Number(body.normY ?? 0.72)));
    const includeDateStamp = Boolean(body.includeDateStamp);
    const dateNormX = Math.min(0.85, Math.max(0.02, Number(body.dateNormX ?? normX)));
    const dateNormY = Math.min(0.92, Math.max(0.02, Number(body.dateNormY ?? Math.min(0.9, normY + 0.09))));

    let sigStoragePath = '';
    let sigBytes: Buffer | null = null;
    let sigMime: 'image/png' | 'image/jpeg' = 'image/png';
    let sourceType: 'draw' | 'upload' = 'draw';

    if (signatureDataUrl) {
      const match = signatureDataUrl.match(/^data:(image\/png|image\/jpeg|image\/webp);base64,(.+)$/);
      if (!match) {
        return NextResponse.json({ error: 'รูปแบบข้อมูลลายเซ็นไม่ถูกต้อง' }, { status: 400 });
      }
      sigMime = match[1] === 'image/jpeg' ? 'image/jpeg' : 'image/png';
      sigBytes = Buffer.from(match[2], 'base64');
      sourceType = body.sourceType === 'upload' ? 'upload' : 'draw';
      const ext = sigMime === 'image/jpeg' ? 'jpg' : 'png';
      sigStoragePath = `${user.id}/doc-${doc.doc_code}-step${currentStep.step_order}-${Date.now()}.${ext}`;

      const { error: uploadSigErr } = await supabase.storage
        .from('user-signatures')
        .upload(sigStoragePath, sigBytes, { contentType: sigMime, upsert: false });
      if (uploadSigErr) {
        return NextResponse.json(
          { error: `อัปโหลดรูปลายเซ็นไม่สำเร็จ: ${uploadSigErr.message}` },
          { status: 400 }
        );
      }
    } else if (vaultSignatureId) {
      const { data: vaultSig } = await supabase
        .from('signatures')
        .select('*')
        .eq('id', vaultSignatureId)
        .eq('user_id', user.id)
        .single();

      if (!vaultSig) {
        return NextResponse.json({ error: 'ไม่พบลายเซ็นที่เลือกในคลัง' }, { status: 400 });
      }
      sigStoragePath = vaultSig.storage_path;
      sourceType = vaultSig.source_type;
      const { data: fileBlob } = await supabase.storage
        .from('user-signatures')
        .download(vaultSig.storage_path);
      if (fileBlob) {
        sigBytes = Buffer.from(await fileBlob.arrayBuffer());
        sigMime = vaultSig.storage_path.endsWith('.jpg') || vaultSig.storage_path.endsWith('.jpeg')
          ? 'image/jpeg'
          : 'image/png';
      }
    } else {
      return NextResponse.json(
        { error: 'กรุณาวาดลายเซ็น อัปโหลดรูปลายเซ็น หรือเลือกจากคลังก่อนยืนยัน' },
        { status: 400 }
      );
    }

    // Stamp signature onto actual PDF in Supabase Storage
    const sourcePdfPath = doc.signed_pdf_storage_path || doc.pdf_storage_path;
    let nextSignedPdfPath = doc.signed_pdf_storage_path;

    if (sourcePdfPath && sigBytes) {
      const { data: pdfBlob } = await supabase.storage
        .from('academic-pdfs')
        .download(sourcePdfPath);

      if (pdfBlob) {
        const pdfDoc = await PDFDocument.load(await pdfBlob.arrayBuffer());
        const pages = pdfDoc.getPages();
        const targetPage = pages[Math.min(pages.length - 1, pageNumber - 1)];
        const { width: pageW, height: pageH } = targetPage.getSize();

        let embeddedImg;
        try {
          embeddedImg =
            sigMime === 'image/jpeg'
              ? await pdfDoc.embedJpg(sigBytes)
              : await pdfDoc.embedPng(sigBytes);
        } catch {
          // Fallback: attempt opposite decoder if image bytes don't match header mime
          embeddedImg =
            sigMime === 'image/jpeg'
              ? await pdfDoc.embedPng(sigBytes)
              : await pdfDoc.embedJpg(sigBytes);
        }

        const maxW = 140;
        const maxH = 54;
        const imgRatio = embeddedImg.width / Math.max(1, embeddedImg.height);
        let sigBoxW = maxW;
        let sigBoxH = maxW / imgRatio;
        if (sigBoxH > maxH) {
          sigBoxH = maxH;
          sigBoxW = maxH * imgRatio;
        }
        const pdfX = Math.max(12, Math.min(pageW - sigBoxW - 12, normX * pageW));
        const pdfY = Math.max(12, Math.min(pageH - sigBoxH - 12, pageH - normY * pageH - sigBoxH));

        targetPage.drawImage(embeddedImg, {
          x: pdfX,
          y: pdfY,
          width: sigBoxW,
          height: sigBoxH,
        });

        if (includeDateStamp) {
          const monoFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
          const dX = Math.max(12, Math.min(pageW - 130, dateNormX * pageW));
          const dY = Math.max(12, Math.min(pageH - 24, pageH - dateNormY * pageH - 18));
          targetPage.drawText(`Date: ${new Date().toISOString().slice(0, 10)}`, {
            x: dX,
            y: dY,
            size: 9,
            font: monoFont,
            color: rgb(0.06, 0.07, 0.08),
          });
        }

        const outBytes = Buffer.from(await pdfDoc.save());
        nextSignedPdfPath = `${doc.owner_id}/${doc.doc_code}-signed-step${currentStep.step_order}-${Date.now()}.pdf`;
        const { error: pdfUploadErr } = await supabase.storage
          .from('academic-pdfs')
          .upload(nextSignedPdfPath, outBytes, { contentType: 'application/pdf', upsert: false });
        if (pdfUploadErr) {
          return NextResponse.json(
            { error: `บันทึกไฟล์ PDF ที่ลงนามไม่สำเร็จ: ${pdfUploadErr.message}` },
            { status: 400 }
          );
        }
      }
    }

    const nowIso = new Date().toISOString();

    await supabase.from('signatures').insert({
      user_id: user.id,
      document_id: id,
      step_id: currentStep.id,
      label: `ลายเซ็น ${currentStep.role_name_th}`,
      source_type: sourceType,
      storage_path: sigStoragePath,
      is_default: false,
      page_number: pageNumber,
      pos_x: Math.round(normX * 1000) / 10,
      pos_y: Math.round(normY * 1000) / 10,
      width: 140,
      height: 54,
      date_stamp_x: includeDateStamp ? Math.round(dateNormX * 1000) / 10 : null,
      date_stamp_y: includeDateStamp ? Math.round(dateNormY * 1000) / 10 : null,
      signed_at: nowIso,
    });

    await supabase
      .from('document_steps')
      .update({
        status: 'approved',
        actor_id: user.id,
        actor_name: profile.full_name,
        acted_at: nowIso,
        comment: `ลงนามเมื่อ ${formatThaiDateTime(nowIso)}`,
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

    const { data: updatedDoc, error: docUpdErr } = await supabase
      .from('documents')
      .update({
        status: isCompleted ? 'completed' : 'pending',
        current_step_order: nextStep ? nextStep.step_order : currentStep.step_order,
        current_role_code: nextStep ? nextStep.role_code : currentStep.role_code,
        signed_pdf_storage_path: nextSignedPdfPath,
      })
      .eq('id', id)
      .select()
      .single();

    if (docUpdErr) {
      return NextResponse.json({ error: docUpdErr.message }, { status: 400 });
    }

    await supabase.from('audit_logs').insert({
      document_id: id,
      doc_code: doc.doc_code,
      document_title: doc.title,
      student_name: doc.student_name,
      academic_year: doc.academic_year,
      actor_id: user.id,
      actor_name: profile.full_name,
      actor_role: ROLE_LABELS[profile.role_code as RoleCode] || profile.role_code,
      action_type: isCompleted ? 'complete' : 'approve',
      action_label: isCompleted ? 'อนุมัติครบถ้วน' : 'เซ็นอนุมัติ',
      note: isCompleted
        ? `ลงนามขั้นตอนสุดท้าย (${currentStep.step_order}/${doc.total_steps}) เสร็จสมบูรณ์`
        : `ส่งต่อ ${nextStep.role_name_th} (ขั้นตอนที่ ${nextStep.step_order}/${doc.total_steps})`,
    });

    return NextResponse.json({
      document: updatedDoc,
      completed: isCompleted,
    });
  } catch (err) {
    console.error('Sign error:', err);
    const detail = err instanceof Error ? err.message : '';
    return NextResponse.json(
      {
        error: detail
          ? `เกิดข้อผิดพลาดในการบันทึกลายเซ็น: ${detail}`
          : 'เกิดข้อผิดพลาดในการบันทึกลายเซ็น',
      },
      { status: 500 }
    );
  }
}

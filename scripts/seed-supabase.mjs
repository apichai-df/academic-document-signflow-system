import { createClient } from '@supabase/supabase-js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function createSamplePdfBuffer(docCode, titleEn, studentCode, pages = 2) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  for (let p = 1; p <= pages; p++) {
    const page = pdfDoc.addPage([595.28, 841.89]); // A4
    const { height } = page.getSize();

    page.drawRectangle({
      x: 36,
      y: 36,
      width: 523.28,
      height: height - 72,
      borderColor: rgb(0.75, 0.78, 0.79),
      borderWidth: 1,
    });

    page.drawText('LSEC LAMPHUN - ACADEMIC DOCUMENT SIGNFLOW', {
      x: 56,
      y: height - 74,
      size: 13,
      font: boldFont,
      color: rgb(0, 0.26, 0.29),
    });

    page.drawText(`Document Code: ${docCode}   |   Page ${p} of ${pages}`, {
      x: 56,
      y: height - 96,
      size: 10,
      font,
      color: rgb(0.25, 0.28, 0.29),
    });

    page.drawLine({
      start: { x: 56, y: height - 110 },
      end: { x: 539, y: height - 110 },
      thickness: 1,
      color: rgb(0.75, 0.78, 0.79),
    });

    page.drawText(`Reference: ${titleEn}`, {
      x: 56,
      y: height - 140,
      size: 11,
      font: boldFont,
      color: rgb(0.06, 0.11, 0.14),
    });

    page.drawText(`Student / Case Ref: ${studentCode}`, {
      x: 56,
      y: height - 162,
      size: 10,
      font,
      color: rgb(0.25, 0.28, 0.29),
    });

    page.drawText(
      'Academic Term: Semester 2 / 2569  |  Lamphun Special Education Center',
      {
        x: 56,
        y: height - 182,
        size: 10,
        font,
        color: rgb(0.25, 0.28, 0.29),
      }
    );

    if (p === 1) {
      page.drawRectangle({
        x: 56,
        y: height - 370,
        width: 483,
        height: 150,
        color: rgb(0.93, 0.95, 0.96),
        borderColor: rgb(0.75, 0.78, 0.79),
        borderWidth: 1,
      });
      page.drawText('1. Long-Term Academic Goals & Behavioral Objectives', {
        x: 72,
        y: height - 245,
        size: 10,
        font: boldFont,
        color: rgb(0.06, 0.11, 0.14),
      });
      page.drawText('- Communication & Literacy Skill Assessment: 80% target mastery', {
        x: 72,
        y: height - 270,
        size: 9.5,
        font,
        color: rgb(0.25, 0.28, 0.29),
      });
      page.drawText('- Fine Motor & Daily Living Adaptation: Weekly guided evaluation', {
        x: 72,
        y: height - 290,
        size: 9.5,
        font,
        color: rgb(0.25, 0.28, 0.29),
      });
      page.drawText('- Individualized Support & Therapy Schedule verified by Academic Team', {
        x: 72,
        y: height - 310,
        size: 9.5,
        font,
        color: rgb(0.25, 0.28, 0.29),
      });
    }

    // Signature Grid Footer on last page
    if (p === pages) {
      const boxY = 80;
      for (let i = 0; i < 3; i++) {
        page.drawRectangle({
          x: 56 + i * 165,
          y: boxY,
          width: 152,
          height: 82,
          borderColor: rgb(0.65, 0.7, 0.72),
          borderWidth: 1,
        });
        page.drawText(`Signer Slot ${i + 1}`, {
          x: 68 + i * 165,
          y: boxY + 62,
          size: 8.5,
          font,
          color: rgb(0.4, 0.45, 0.46),
        });
      }
    }
  }

  return Buffer.from(await pdfDoc.save());
}

async function ensureAuthUser({ username, email, password, full_name, role_code, department, classroom, phone, can_submit, can_read, can_update, can_delete }) {
  const { data: listData } = await supabase.auth.admin.listUsers({ perPage: 200 });
  let authUser = listData?.users?.find((u) => u.email === email);

  if (!authUser) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username, full_name, role_code },
    });
    if (error) throw error;
    authUser = data.user;
  }

  const { error: upsertError } = await supabase.from('users').upsert(
    {
      id: authUser.id,
      username,
      full_name,
      email,
      phone,
      department,
      classroom,
      role_code,
      can_submit,
      can_read,
      can_update,
      can_delete,
      is_active: true,
    },
    { onConflict: 'id' }
  );

  if (upsertError) throw upsertError;
  return authUser.id;
}

async function run() {
  console.log('Seeding LSEC Academic DocFlow...');

  const users = [
    {
      username: 'somying.j',
      email: 'somying.j@lsec.ac.th',
      password: 'Password123!',
      full_name: 'ครูสมหญิง ใจดี',
      role_code: 'teacher',
      department: 'งานการศึกษาพิเศษ ระดับปฐมวัย',
      classroom: 'ห้องเรียน 1/2',
      phone: '089-432-8810',
      can_submit: true,
      can_read: true,
      can_update: true,
      can_delete: true,
    },
    {
      username: 'noppadon.i',
      email: 'noppadon.i@lsec.ac.th',
      password: 'Password123!',
      full_name: 'ครูนพดล อินทร์แก้ว',
      role_code: 'homeroom_lead',
      department: 'หน่วยบริการอำเภอเมืองลำพูน',
      classroom: 'ห้องเรียน 1/2',
      phone: '081-224-1901',
      can_submit: true,
      can_read: true,
      can_update: true,
      can_delete: true,
    },
    {
      username: 'suphawadee.k',
      email: 'suphawadee.k@lsec.ac.th',
      password: 'Password123!',
      full_name: 'น.ส.สุภาวดี แก้วมณี',
      role_code: 'academic_head',
      department: 'กลุ่มบริหารงานวิชาการ',
      classroom: '',
      phone: '081-776-4520',
      can_submit: true,
      can_read: true,
      can_update: true,
      can_delete: true,
    },
    {
      username: 'prasit.m',
      email: 'prasit.m@lsec.ac.th',
      password: 'Password123!',
      full_name: 'นายประสิทธิ์ มั่นคง',
      role_code: 'deputy_academic',
      department: 'กลุ่มบริหารงานวิชาการ',
      classroom: '',
      phone: '081-885-3321',
      can_submit: true,
      can_read: true,
      can_update: true,
      can_delete: true,
    },
    {
      username: 'wichai.s',
      email: 'wichai.s@lsec.ac.th',
      password: 'Password123!',
      full_name: 'ดร.วิชัย ศิริวัฒน์',
      role_code: 'director',
      department: 'ผู้บริหารสถานศึกษา',
      classroom: '',
      phone: '081-990-1122',
      can_submit: false,
      can_read: true,
      can_update: true,
      can_delete: false,
    },
    {
      username: 'admin.lsec',
      email: 'admin@lsec.ac.th',
      password: 'AdminPassword123!',
      full_name: 'ผู้ดูแลระบบงานวิชาการ',
      role_code: 'admin',
      department: 'ศูนย์เทคโนโลยีสารสนเทศ',
      classroom: '',
      phone: '053-511-900',
      can_submit: false,
      can_read: true,
      can_update: true,
      can_delete: true,
    },
  ];

  const userIds = {};
  for (const u of users) {
    userIds[u.username] = await ensureAuthUser(u);
  }
  console.log('Users seeded:', Object.keys(userIds).length);

  // Seed Workflow Routes
  const routes = [
    {
      code: 'iep_6',
      name: 'เส้นทางอนุมัติ IEP 6 ขั้นตอน',
      document_type: 'IEP',
      allow_all_submit: true,
      allow_owner_crud: true,
      is_active: true,
      steps: [
        { step_order: 1, role_code: 'teacher', role_name_th: 'ครู', rule: 'จัดทำและลงนามรับรองแผน IEP' },
        { step_order: 2, role_code: 'homeroom_lead', role_name_th: 'หัวหน้าห้องเรียน', rule: 'กลั่นกรองและลงนามบน PDF' },
        { step_order: 3, role_code: 'academic_head', role_name_th: 'หัวหน้าฝ่ายบริหารงานวิชาการ', rule: 'ตรวจมาตรฐานวิชาการและลงนาม' },
        { step_order: 4, role_code: 'deputy_academic', role_name_th: 'รองฝ่ายบริหารงานวิชาการ', rule: 'พิจารณาเห็นชอบและลงนาม' },
        { step_order: 5, role_code: 'director', role_name_th: 'ผู้อำนวยการ', rule: 'ลงนามอนุมัติขั้นสุดท้าย' },
      ],
    },
    {
      code: 'iip_5',
      name: 'เส้นทางอนุมัติ IIP 4 ขั้นตอน',
      document_type: 'IIP',
      allow_all_submit: true,
      allow_owner_crud: true,
      is_active: true,
      steps: [
        { step_order: 1, role_code: 'teacher', role_name_th: 'ครู', rule: 'ต้องลากวางลายเซ็นบน PDF' },
        { step_order: 2, role_code: 'homeroom_lead', role_name_th: 'หัวหน้าห้องเรียน', rule: 'กลั่นกรองระดับห้องเรียน' },
        { step_order: 3, role_code: 'academic_head', role_name_th: 'หัวหน้าฝ่ายบริหารงานวิชาการ', rule: 'ตรวจแผนการสอน IIP' },
        { step_order: 4, role_code: 'director', role_name_th: 'ผู้อำนวยการ', rule: 'ลงนามอนุมัติขั้นสุดท้าย' },
      ],
    },
    {
      code: 'iip_supervision',
      name: 'เส้นทางนิเทศ IIP 4 ขั้นตอน',
      document_type: 'นิเทศ IIP',
      allow_all_submit: true,
      allow_owner_crud: true,
      is_active: true,
      steps: [
        { step_order: 1, role_code: 'teacher', role_name_th: 'ครู', rule: 'ต้องลากวางลายเซ็นบน PDF' },
        { step_order: 2, role_code: 'homeroom_lead', role_name_th: 'หัวหน้าห้องเรียน', rule: 'รับรองการนิเทศ' },
        { step_order: 3, role_code: 'academic_head', role_name_th: 'หัวหน้าฝ่ายบริหารงานวิชาการ', rule: 'กลั่นกรองผลนิเทศ' },
        { step_order: 4, role_code: 'deputy_academic', role_name_th: 'รองฝ่ายบริหารงานวิชาการ', rule: 'อนุมัติปิดงานนิเทศ' },
      ],
    },
    {
      code: 'home_visit',
      name: 'เส้นทางเอกสารเยี่ยมบ้าน 3 ขั้นตอน',
      document_type: 'เยี่ยมบ้าน',
      allow_all_submit: true,
      allow_owner_crud: true,
      is_active: true,
      steps: [
        { step_order: 1, role_code: 'teacher', role_name_th: 'ครู', rule: 'ลงนามผู้เยี่ยมบ้าน' },
        { step_order: 2, role_code: 'homeroom_lead', role_name_th: 'หัวหน้าห้องเรียน', rule: 'รับทราบรายงานเยี่ยมบ้าน' },
        { step_order: 3, role_code: 'academic_head', role_name_th: 'หัวหน้าฝ่ายบริหารงานวิชาการ', rule: 'รับรองสิ้นสุด' },
      ],
    },
    {
      code: 'academic_memo',
      name: 'เส้นทางอนุมัติบันทึกข้อความวิชาการ 4 ขั้นตอน',
      document_type: 'บันทึกข้อความ',
      allow_all_submit: true,
      allow_owner_crud: true,
      is_active: true,
      steps: [
        { step_order: 1, role_code: 'teacher', role_name_th: 'ครู', rule: 'ต้องลากวางลายเซ็นบน PDF' },
        { step_order: 2, role_code: 'academic_head', role_name_th: 'หัวหน้าฝ่ายบริหารงานวิชาการ', rule: 'กลั่นกรองเสนอความเห็น' },
        { step_order: 3, role_code: 'deputy_academic', role_name_th: 'รองฝ่ายบริหารงานวิชาการ', rule: 'พิจารณาเห็นชอบ' },
        { step_order: 4, role_code: 'director', role_name_th: 'ผู้อำนวยการ', rule: 'ลงนามอนุมัติขั้นสุดท้าย' },
      ],
    },
  ];

  const { data: upsertedRoutes, error: routeErr } = await supabase
    .from('workflow_routes')
    .upsert(routes, { onConflict: 'code' })
    .select();
  if (routeErr) throw routeErr;

  const routeMap = Object.fromEntries(upsertedRoutes.map((r) => [r.code, r]));
  console.log('Workflow routes seeded:', upsertedRoutes.length);

  // Sample Documents
  const teacherId = userIds['somying.j'];
  const sampleDocs = [
    {
      doc_code: 'DOC-2569-0140',
      title: 'แผนการจัดการศึกษาเฉพาะบุคคล (IEP) ด.ญ.กัญญารัตน์ ใจมั่น',
      document_type: 'IEP',
      student_name: 'ด.ญ.กัญญารัตน์ ใจมั่น',
      academic_year: '2569',
      semester: '2/2569',
      department: 'งานการศึกษาพิเศษ ระดับปฐมวัย',
      classroom: 'ห้องเรียน 1/2',
      owner_id: teacherId,
      route_code: 'iep_6',
      current_step_order: 1,
      status: 'pending',
      due_days: 3,
      created_days_ago: 1,
    },
    {
      doc_code: 'DOC-2569-0139',
      title: 'แผนการสอนเฉพาะบุคคล (IIP) ด.ญ.นลินี ปันแก้ว',
      document_type: 'IIP',
      student_name: 'ด.ญ.นลินี ปันแก้ว',
      academic_year: '2569',
      semester: '2/2569',
      department: 'งานการศึกษาพิเศษ ระดับปฐมวัย',
      classroom: 'ห้องเรียน 1/2',
      owner_id: teacherId,
      route_code: 'iip_5',
      current_step_order: 2,
      status: 'pending',
      due_days: 2,
      created_days_ago: 2,
    },
    {
      doc_code: 'DOC-2569-0142',
      title: 'แผนการจัดการศึกษาเฉพาะบุคคล (IEP) ด.ช.ธนกฤต วงศ์คำ',
      document_type: 'IEP',
      student_name: 'ด.ช.ธนกฤต วงศ์คำ',
      academic_year: '2569',
      semester: '2/2569',
      department: 'งานการศึกษาพิเศษ ระดับปฐมวัย',
      classroom: 'ห้องเรียน 1/2',
      owner_id: teacherId,
      route_code: 'iep_6',
      current_step_order: 3,
      status: 'pending',
      due_days: 1,
      created_days_ago: 5,
    },
    {
      doc_code: 'DOC-2569-0138',
      title: 'แบบบันทึกการนิเทศแผนการสอนเฉพาะบุคคล (นิเทศ IIP) ด.ช.ธนกฤต วงศ์คำ',
      document_type: 'นิเทศ IIP',
      student_name: 'ด.ช.ธนกฤต วงศ์คำ',
      academic_year: '2569',
      semester: '2/2569',
      department: 'งานกิจกรรมบำบัดและฟื้นฟู',
      classroom: 'ห้องเรียน 1/2',
      owner_id: teacherId,
      route_code: 'iip_supervision',
      current_step_order: 1,
      status: 'returned',
      return_reason: 'กรุณาปรับแก้ไขตัวชี้วัดเป้าหมายระยะยาวในหน้า 3 ให้สอดคล้องกับเกณฑ์ประเมินใหม่ และแนบตารางเวลาฝึกทักษะเพิ่มเติม',
      returned_by_name: 'หัวหน้าฝ่ายบริหารงานวิชาการ',
      due_days: 4,
      created_days_ago: 4,
    },
    {
      doc_code: 'DOC-2569-0134',
      title: 'บันทึกข้อความขออนุมัติใช้สื่อการสอนดิจิทัลสำหรับเด็กบกพร่องทางการเรียนรู้',
      document_type: 'บันทึกข้อความ',
      student_name: '',
      academic_year: '2569',
      semester: '2/2569',
      department: 'กลุ่มบริหารงานวิชาการ',
      classroom: 'ห้องเรียน 1/2',
      owner_id: teacherId,
      route_code: 'academic_memo',
      current_step_order: 3,
      status: 'pending',
      due_days: 2,
      created_days_ago: 4,
    },
    {
      doc_code: 'DOC-2569-0131',
      title: 'แผนการจัดการศึกษาเฉพาะบุคคล (IEP) ด.ช.กิตติกวิน แสงคำ',
      document_type: 'IEP',
      student_name: 'ด.ช.กิตติกวิน แสงคำ',
      academic_year: '2569',
      semester: '2/2569',
      department: 'งานการศึกษาพิเศษ ระดับประถม',
      classroom: 'ห้องเรียน 2/1',
      owner_id: teacherId,
      route_code: 'iep_6',
      current_step_order: 5,
      status: 'pending',
      due_days: 1,
      created_days_ago: 6,
    },
    {
      doc_code: 'DOC-2569-0126',
      title: 'รายงานการเยี่ยมบ้านนักเรียนภาคเรียนที่ 2/2569 ด.ช.กิตติกวิน แสงคำ',
      document_type: 'เยี่ยมบ้าน',
      student_name: 'ด.ช.กิตติกวิน แสงคำ',
      academic_year: '2569',
      semester: '2/2569',
      department: 'งานการศึกษาพิเศษ ระดับประถม',
      classroom: 'ห้องเรียน 2/1',
      owner_id: teacherId,
      route_code: 'home_visit',
      current_step_order: 3,
      status: 'completed',
      due_days: 0,
      created_days_ago: 10,
    },
  ];

  for (const item of sampleDocs) {
    const route = routeMap[item.route_code];
    const steps = route.steps;
    const currentStep = steps.find((s) => s.step_order === item.current_step_order) || steps[0];
    const pdfPath = `${teacherId}/${item.doc_code}.pdf`;
    const pdfBuffer = await createSamplePdfBuffer(
      item.doc_code,
      `${item.document_type} Academic Record`,
      item.doc_code,
      2
    );

    await supabase.storage
      .from('academic-pdfs')
      .upload(pdfPath, pdfBuffer, { contentType: 'application/pdf', upsert: true });

    const createdAt = new Date(Date.now() - item.created_days_ago * 86400000).toISOString();
    const dueDate = new Date(Date.now() + item.due_days * 86400000).toISOString();

    const { data: docRow, error: docErr } = await supabase
      .from('documents')
      .upsert(
        {
          doc_code: item.doc_code,
          title: item.title,
          document_type: item.document_type,
          student_name: item.student_name,
          academic_year: item.academic_year,
          semester: item.semester,
          department: item.department,
          classroom: item.classroom,
          owner_id: item.owner_id,
          workflow_route_id: route.id,
          current_step_order: item.current_step_order,
          total_steps: steps.length,
          current_role_code: currentStep.role_code,
          status: item.status,
          pdf_storage_path: pdfPath,
          return_reason: item.return_reason || null,
          returned_by_name: item.returned_by_name || null,
          returned_at: item.status === 'returned' ? createdAt : null,
          due_date: dueDate,
          created_at: createdAt,
          updated_at: createdAt,
        },
        { onConflict: 'doc_code' }
      )
      .select()
      .single();

    if (docErr) throw docErr;

    await supabase.from('document_steps').delete().eq('document_id', docRow.id);

    const stepRows = steps.map((s) => {
      let stepStatus = 'waiting';
      if (item.status === 'completed') {
        stepStatus = 'approved';
      } else if (item.status === 'returned') {
        stepStatus = s.step_order === 1 ? 'returned' : 'waiting';
      } else if (s.step_order < item.current_step_order) {
        stepStatus = 'approved';
      } else if (s.step_order === item.current_step_order) {
        stepStatus = 'current';
      }
      return {
        document_id: docRow.id,
        step_order: s.step_order,
        role_code: s.role_code,
        role_name_th: s.role_name_th,
        rule_description: s.rule,
        status: stepStatus,
        actor_name: stepStatus === 'approved' ? s.role_name_th : null,
        acted_at: stepStatus === 'approved' ? createdAt : null,
      };
    });

    const { error: stepErr } = await supabase.from('document_steps').insert(stepRows);
    if (stepErr) throw stepErr;

    await supabase.from('audit_logs').insert({
      document_id: docRow.id,
      doc_code: docRow.doc_code,
      document_title: docRow.title,
      student_name: docRow.student_name,
      academic_year: docRow.academic_year,
      actor_id: teacherId,
      actor_name: 'ครูสมหญิง ใจดี',
      actor_role: 'ครู',
      action_type: item.status === 'completed' ? 'complete' : item.status === 'returned' ? 'return' : 'submit',
      action_label:
        item.status === 'completed'
          ? 'อนุมัติครบถ้วน'
          : item.status === 'returned'
            ? 'ส่งกลับแก้ไข'
            : 'ยื่นเอกสารเข้าสู่สายงาน',
      note: item.return_reason || `ลำดับปัจจุบัน: ${currentStep.role_name_th}`,
      created_at: createdAt,
    });
  }

  console.log('Seed completed successfully!');
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

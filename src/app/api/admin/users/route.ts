import { NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { ROLE_LABELS } from '@/lib/roles';
import type { RoleCode } from '@/types/database';

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('users')
    .select('*')
    .eq('id', user.id)
    .single();
  if (!profile || profile.role_code !== 'admin' || !profile.is_active) return null;
  return { supabase, profile };
}

export async function GET(request: Request) {
  const ctx = await requireAdmin();
  if (!ctx) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') || '').trim();
  const roleFilter = searchParams.get('role') || 'all';
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const pageSize = Math.min(50, Math.max(1, Number(searchParams.get('pageSize') || 10)));

  let query = ctx.supabase
    .from('users')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false });

  if (roleFilter === 'executives') {
    query = query.in('role_code', ['academic_head', 'deputy_academic', 'director']);
  } else if (roleFilter !== 'all') {
    query = query.eq('role_code', roleFilter);
  }

  if (q) {
    query = query.or(
      `full_name.ilike.%${q}%,username.ilike.%${q}%,email.ilike.%${q}%,department.ilike.%${q}%`
    );
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data, count, error } = await query.range(from, to);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ users: data || [], total: count || 0, page, pageSize });
}

export async function POST(request: Request) {
  const ctx = await requireAdmin();
  if (!ctx) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const username = String(body.username || '').trim().toLowerCase();
    const fullName = String(body.full_name || '').trim();
    const email = String(body.email || `${username}@lsec.ac.th`).trim().toLowerCase();
    const password = String(body.password || 'Password123!');
    const roleCode = String(body.role_code || 'teacher') as RoleCode;
    const department = String(body.department || 'ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน').trim();
    const classroom = String(body.classroom || '').trim();

    if (!username || !fullName) {
      return NextResponse.json(
        { error: 'กรุณาระบุชื่อผู้ใช้งานและชื่อ-นามสกุล' },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();
    const { data: authCreated, error: authErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username, full_name: fullName, role_code: roleCode },
    });

    if (authErr || !authCreated.user) {
      return NextResponse.json(
        { error: authErr?.message || 'ไม่สามารถสร้างบัญชี Auth ได้' },
        { status: 400 }
      );
    }

    const canSubmit = roleCode === 'admin' ? false : Boolean(body.can_submit ?? true);

    const { data: insertedUser, error: insertErr } = await adminClient
      .from('users')
      .insert({
        id: authCreated.user.id,
        username,
        full_name: fullName,
        email,
        department,
        classroom,
        role_code: roleCode,
        can_submit: canSubmit,
        can_read: Boolean(body.can_read ?? true),
        can_update: Boolean(body.can_update ?? true),
        can_delete: Boolean(body.can_delete ?? false),
        is_active: true,
      })
      .select()
      .single();

    if (insertErr) {
      await adminClient.auth.admin.deleteUser(authCreated.user.id);
      return NextResponse.json({ error: insertErr.message }, { status: 400 });
    }

    await ctx.supabase.from('audit_logs').insert({
      document_id: null,
      doc_code: 'SYS-USER',
      document_title: `เพิ่มผู้ใช้งาน: ${fullName} (${username})`,
      actor_id: ctx.profile.id,
      actor_name: ctx.profile.full_name,
      actor_role: ROLE_LABELS[ctx.profile.role_code as RoleCode],
      action_type: 'user',
      action_label: 'เพิ่มผู้ใช้งานใหม่',
      note: `บทบาท: ${ROLE_LABELS[roleCode] || roleCode}`,
    });

    return NextResponse.json({ user: insertedUser }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการสร้างผู้ใช้งาน' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { createAdminClient, createClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { ROLE_DASHBOARD_PATH } from '@/lib/roles';
import type { RoleCode } from '@/types/database';

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase (.env.local)' },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const username = String(body.username || '').trim();
    const password = String(body.password || '');

    if (!username || !password) {
      return NextResponse.json(
        { error: 'กรุณากรอกชื่อผู้ใช้งานและรหัสผ่านให้ครบถ้วน' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Look up email by username using SECURITY DEFINER RPC (safe for anon)
    let email: string | null = null;
    if (username.includes('@')) {
      email = username;
    } else {
      const { data: rpcEmail, error: rpcErr } = await supabase.rpc(
        'get_login_email_by_username',
        { p_username: username }
      );
      if (!rpcErr && typeof rpcEmail === 'string') {
        email = rpcEmail;
      } else if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
        const admin = createAdminClient();
        const { data: userRow } = await admin
          .from('users')
          .select('email, is_active')
          .ilike('username', username)
          .single();
        if (userRow?.is_active) {
          email = userRow.email;
        }
      }
    }

    if (!email) {
      return NextResponse.json(
        { error: 'ไม่พบชื่อผู้ใช้งานนี้ในระบบ หรือบัญชีถูกระงับการใช้งาน' },
        { status: 401 }
      );
    }

    const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authErr || !authData.user) {
      return NextResponse.json(
        { error: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง' },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from('users')
      .select('role_code, full_name, is_active')
      .eq('id', authData.user.id)
      .single();

    if (!profile || !profile.is_active) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: 'บัญชีผู้ใช้งานนี้ถูกปิดการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' },
        { status: 403 }
      );
    }

    const roleCode = profile.role_code as RoleCode;
    return NextResponse.json({
      ok: true,
      fullName: profile.full_name,
      roleCode,
      redirectTo: ROLE_DASHBOARD_PATH[roleCode] || '/dashboard',
    });
  } catch {
    return NextResponse.json(
      { error: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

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
    const year = searchParams.get('year') || 'all';
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const pageSize = Math.min(50, Math.max(1, Number(searchParams.get('pageSize') || 10)));

    let query = supabase
      .from('audit_logs')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (year !== 'all') {
      query = query.eq('academic_year', year);
    }

    if (q) {
      query = query.or(
        `doc_code.ilike.%${q}%,document_title.ilike.%${q}%,student_name.ilike.%${q}%,actor_name.ilike.%${q}%`
      );
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await query.range(from, to);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ logs: data || [], total: count || 0, page, pageSize });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถดึงประวัติการตรวจสอบได้' }, { status: 500 });
  }
}

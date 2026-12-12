import { NextResponse } from 'next/server';
import { createSignedStorageUrl } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: rows, error } = await supabase
      .from('signatures')
      .select('*')
      .eq('user_id', user.id)
      .is('document_id', null)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const signatures = await Promise.all(
      (rows || []).map(async (sig) => ({
        ...sig,
        signedUrl: await createSignedStorageUrl('user-signatures', sig.storage_path),
      }))
    );

    return NextResponse.json({ signatures });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถดึงคลังลายเซ็นได้' }, { status: 500 });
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

    const contentType = request.headers.get('content-type') || '';
    let label = 'ลายเซ็นส่วนตัว';
    let sourceType: 'draw' | 'upload' = 'draw';
    let fileBuffer: Buffer;
    let mimeType = 'image/png';
    let ext = 'png';
    let setDefault = false;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') as File | null;
      label = String(formData.get('label') || file?.name || 'ลายเซ็นอัปโหลด').trim();
      setDefault = formData.get('is_default') === 'true';
      sourceType = 'upload';

      if (!file) {
        return NextResponse.json({ error: 'กรุณาเลือกไฟล์รูปลายเซ็น' }, { status: 400 });
      }
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        return NextResponse.json(
          { error: 'รองรับเฉพาะไฟล์ PNG, JPG หรือ WebP เท่านั้น' },
          { status: 400 }
        );
      }
      if (file.size > 2 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'ขนาดไฟล์ลายเซ็นต้องไม่เกิน 2 MB' },
          { status: 400 }
        );
      }
      mimeType = file.type;
      ext = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/webp' ? 'webp' : 'png';
      fileBuffer = Buffer.from(await file.arrayBuffer());
    } else {
      const body = await request.json();
      label = String(body.label || 'ลายเซ็นวาดด้วยมือ').trim();
      setDefault = Boolean(body.is_default);
      sourceType = 'draw';
      const dataUrl = String(body.dataUrl || '');
      const match = dataUrl.match(/^data:(image\/png|image\/jpeg);base64,(.+)$/);
      if (!match) {
        return NextResponse.json({ error: 'รูปแบบข้อมูลลายเซ็นไม่ถูกต้อง' }, { status: 400 });
      }
      mimeType = match[1];
      ext = mimeType === 'image/jpeg' ? 'jpg' : 'png';
      fileBuffer = Buffer.from(match[2], 'base64');
    }

    const storagePath = `${user.id}/vault-${Date.now()}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from('user-signatures')
      .upload(storagePath, fileBuffer, { contentType: mimeType, upsert: false });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 400 });
    }

    const { count } = await supabase
      .from('signatures')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .is('document_id', null);

    const shouldBeDefault = setDefault || (count ?? 0) === 0;
    if (shouldBeDefault) {
      await supabase
        .from('signatures')
        .update({ is_default: false })
        .eq('user_id', user.id)
        .is('document_id', null);
    }

    const { data: inserted, error: insertErr } = await supabase
      .from('signatures')
      .insert({
        user_id: user.id,
        document_id: null,
        label,
        source_type: sourceType,
        storage_path: storagePath,
        is_default: shouldBeDefault,
      })
      .select()
      .single();

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 400 });
    }

    const signedUrl = await createSignedStorageUrl('user-signatures', storagePath);
    return NextResponse.json({ signature: { ...inserted, signedUrl } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถบันทึกลายเซ็นได้' }, { status: 500 });
  }
}

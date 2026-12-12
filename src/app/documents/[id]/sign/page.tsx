import { notFound } from 'next/navigation';
import { PdfSigningClient } from '@/components/PdfSigningClient';
import { createSignedStorageUrl, requireUserProfile } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { DocumentRecord, SignatureRecord } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function DocumentSignPage(context: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await context.params;
  const profile = await requireUserProfile();
  const supabase = await createClient();

  const { data: doc } = await supabase
    .from('documents')
    .select(
      '*, owner:users!documents_owner_id_fkey(id, full_name, username, classroom, department), workflow_route:workflow_routes(id, code, name, document_type, allow_owner_crud), document_steps(*)'
    )
    .eq('id', id)
    .single();

  if (!doc) {
    notFound();
  }

  const typedDoc = doc as DocumentRecord;
  const pdfPath = typedDoc.signed_pdf_storage_path || typedDoc.pdf_storage_path;

  const [pdfUrl, { data: sigRows }] = await Promise.all([
    createSignedStorageUrl('academic-pdfs', pdfPath),
    supabase
      .from('signatures')
      .select('*')
      .eq('user_id', profile.id)
      .is('document_id', null)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  const vaultSignatures: SignatureRecord[] = await Promise.all(
    ((sigRows as SignatureRecord[] | null) ?? []).map(async (sig) => ({
      ...sig,
      signedUrl: await createSignedStorageUrl('user-signatures', sig.storage_path),
    }))
  );

  return (
    <PdfSigningClient
      profile={profile}
      document={typedDoc}
      pdfUrl={pdfUrl}
      vaultSignatures={vaultSignatures}
    />
  );
}

import { AppShell } from '@/components/AppShell';
import { SettingsClient } from '@/components/SettingsClient';
import { createSignedStorageUrl, requireUserProfile } from '@/lib/auth';
import { getActiveWorkflowRoutes } from '@/lib/queries';
import { createClient } from '@/lib/supabase/server';
import type { SignatureRecord } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const profile = await requireUserProfile();
  const supabase = await createClient();

  const [{ data: sigRows }, workflows] = await Promise.all([
    supabase
      .from('signatures')
      .select('*')
      .eq('user_id', profile.id)
      .is('document_id', null)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false }),
    getActiveWorkflowRoutes(),
  ]);

  const signatures: SignatureRecord[] = await Promise.all(
    ((sigRows as SignatureRecord[] | null) ?? []).map(async (sig) => ({
      ...sig,
      signedUrl: await createSignedStorageUrl('user-signatures', sig.storage_path),
    }))
  );

  return (
    <AppShell profile={profile} workflows={workflows}>
      <SettingsClient initialProfile={profile} initialSignatures={signatures} />
    </AppShell>
  );
}

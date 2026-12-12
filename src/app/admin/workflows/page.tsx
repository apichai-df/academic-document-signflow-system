import { AppShell } from '@/components/AppShell';
import { AdminWorkflowsClient } from '@/components/admin/AdminWorkflowsClient';
import { requireUserProfile } from '@/lib/auth';
import { getAllWorkflowRoutes } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function AdminWorkflowsPage() {
  const profile = await requireUserProfile(['admin']);
  const workflows = await getAllWorkflowRoutes();

  return (
    <AppShell profile={profile}>
      <AdminWorkflowsClient initialWorkflows={workflows} />
    </AppShell>
  );
}

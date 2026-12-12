import { AppShell } from '@/components/AppShell';
import { AdminDashboardClient } from '@/components/admin/AdminDashboardClient';
import { requireUserProfile } from '@/lib/auth';
import {
  getAdminUsersInitial,
  getAllWorkflowRoutes,
  getDashboardDocuments,
} from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const profile = await requireUserProfile(['admin']);
  const [documents, { total: totalUsers }, workflows] = await Promise.all([
    getDashboardDocuments(),
    getAdminUsersInitial(),
    getAllWorkflowRoutes(),
  ]);

  return (
    <AppShell profile={profile}>
      <AdminDashboardClient
        documents={documents}
        totalUsers={totalUsers}
        activeWorkflowCount={workflows.filter((w) => w.is_active).length}
      />
    </AppShell>
  );
}

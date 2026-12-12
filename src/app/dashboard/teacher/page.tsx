import { AppShell } from '@/components/AppShell';
import { TeacherDashboardClient } from '@/components/dashboards/TeacherDashboardClient';
import { requireUserProfile } from '@/lib/auth';
import { getActiveWorkflowRoutes, getDashboardDocuments } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function TeacherDashboardPage() {
  const profile = await requireUserProfile(['teacher', 'parent']);
  const [documents, workflows] = await Promise.all([
    getDashboardDocuments(),
    getActiveWorkflowRoutes(),
  ]);

  return (
    <AppShell profile={profile} workflows={workflows}>
      <TeacherDashboardClient
        profile={profile}
        initialDocuments={documents}
        workflows={workflows}
      />
    </AppShell>
  );
}

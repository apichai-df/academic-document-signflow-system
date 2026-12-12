import { AppShell } from '@/components/AppShell';
import { ReviewerDashboardClient } from '@/components/dashboards/ReviewerDashboardClient';
import { requireUserProfile } from '@/lib/auth';
import { getActiveWorkflowRoutes, getDashboardDocuments } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function AcademicHeadDashboardPage() {
  const profile = await requireUserProfile(['academic_head']);
  const [documents, workflows] = await Promise.all([
    getDashboardDocuments(),
    getActiveWorkflowRoutes(),
  ]);

  return (
    <AppShell profile={profile} workflows={workflows}>
      <ReviewerDashboardClient
        profile={profile}
        roleVariant="academic_head"
        initialDocuments={documents}
      />
    </AppShell>
  );
}

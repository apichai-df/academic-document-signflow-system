import { AppShell } from '@/components/AppShell';
import { HistoryClient } from '@/components/HistoryClient';
import { requireUserProfile } from '@/lib/auth';
import {
  getActiveWorkflowRoutes,
  getDashboardDocuments,
  getInitialAuditLogs,
} from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function HistoryPage() {
  const profile = await requireUserProfile();
  const [{ logs, total }, docs, workflows] = await Promise.all([
    getInitialAuditLogs(10),
    getDashboardDocuments(),
    getActiveWorkflowRoutes(),
  ]);

  const folderMap = new Map<string, { count: number; completedCount: number }>();
  for (const d of docs) {
    if (!d.student_name) continue;
    const prev = folderMap.get(d.student_name) || { count: 0, completedCount: 0 };
    prev.count += 1;
    if (d.status === 'completed') prev.completedCount += 1;
    folderMap.set(d.student_name, prev);
  }

  const studentFolders = Array.from(folderMap.entries()).map(([studentName, counts]) => ({
    studentName,
    count: counts.count,
    completedCount: counts.completedCount,
  }));

  return (
    <AppShell profile={profile} workflows={workflows}>
      <HistoryClient
        initialLogs={logs}
        initialTotal={total}
        studentFolders={studentFolders}
      />
    </AppShell>
  );
}

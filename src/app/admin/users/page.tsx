import { AppShell } from '@/components/AppShell';
import { AdminUsersClient } from '@/components/admin/AdminUsersClient';
import { requireUserProfile } from '@/lib/auth';
import { getAdminUsersInitial } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  const profile = await requireUserProfile(['admin']);
  const { users, total } = await getAdminUsersInitial();

  return (
    <AppShell profile={profile}>
      <AdminUsersClient initialUsers={users} initialTotal={total} />
    </AppShell>
  );
}

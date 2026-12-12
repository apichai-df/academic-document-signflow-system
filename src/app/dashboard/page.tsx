import { redirect } from 'next/navigation';
import { requireUserProfile } from '@/lib/auth';
import { ROLE_DASHBOARD_PATH } from '@/lib/roles';

export const dynamic = 'force-dynamic';

export default async function DashboardRouterPage() {
  const profile = await requireUserProfile();
  redirect(ROLE_DASHBOARD_PATH[profile.role_code] || '/login');
}

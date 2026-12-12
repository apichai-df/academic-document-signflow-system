import { redirect } from 'next/navigation';
import { getCurrentUserProfile } from '@/lib/auth';
import { ROLE_DASHBOARD_PATH } from '@/lib/roles';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    redirect('/login');
  }
  redirect(ROLE_DASHBOARD_PATH[profile.role_code] || '/login');
}

import { LoginForm } from '@/components/login-form';
import { getSafeNextPath } from '@/lib/auth';

export default function LoginPage({
  searchParams,
}: {
  searchParams?: { next?: string; error?: string };
}) {
  const nextPath = getSafeNextPath(searchParams?.next ?? '/');
  return (
    <LoginForm
      nextPath={nextPath}
      configError={searchParams?.error === 'config'}
    />
  );
}


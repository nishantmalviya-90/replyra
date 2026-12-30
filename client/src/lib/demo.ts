import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useAuth } from './auth.tsx';
import { useToast } from './toast.tsx';
import type { Role } from './types.ts';

/** One click opens a demo account and goes to the page that shows that role best. */
export function useDemoLogin() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();
  return useMutation({
    mutationFn: (role: Role) => signIn('/auth/demo', { role }),
    onSuccess: (user) => navigate(user.role === 'admin' ? '/app/reports' : '/app/tickets'),
    onError: (err) => showToast(err.message, { tone: 'error' }),
  });
}

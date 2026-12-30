import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useDemoLogin } from '../lib/demo.ts';
import { Logo } from '../components/Logo.tsx';
import { ThemeToggle } from '../components/ThemeToggle.tsx';
import { Button, Field, inputClass } from '../components/ui.tsx';
import { ApiError } from '../lib/api.ts';
import { useAuth } from '../lib/auth.tsx';

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const signup = mode === 'signup';
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const target: string = useLocation().state?.from ?? '/app/tickets';
  const [showPassword, setShowPassword] = useState(false);
  const demo = useDemoLogin();
  const submit = useMutation({
    mutationFn: (form: object) => signIn(signup ? '/auth/signup' : '/auth/login', form),
    onSuccess: () => navigate(target, { replace: true }),
  });

  if (user && submit.isIdle && demo.isIdle) return <Navigate to="/app/tickets" replace />;

  const error = submit.error;
  const fieldError = (name: string) => (error instanceof ApiError && error.field === name ? error.message : undefined);
  const generalError = error && !(error instanceof ApiError && error.field) ? error.message : undefined;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    submit.mutate(Object.fromEntries(new FormData(e.currentTarget)));
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex items-center justify-between px-4 py-3 sm:px-6"><Logo /><ThemeToggle /></div>
      <main className="mx-auto w-full max-w-md grow px-4 pt-6 pb-16 sm:pt-12">
        <h1 className="display text-4xl">{signup ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mt-2 text-muted">
          {signup ? 'Already have an account? ' : 'New here? '}
          <Link to={signup ? '/login' : '/signup'} onClick={() => submit.reset()} className="font-semibold text-brand underline underline-offset-4">{signup ? 'Log in' : 'Create an account'}</Link>
        </p>

        <form key={mode} onSubmit={onSubmit} className="mt-8 space-y-5">
          {signup && (
            <Field id="name" label="Name" error={fieldError('name')}>
              <input id="name" name="name" autoComplete="name" required minLength={2} maxLength={60} className={inputClass} />
            </Field>
          )}
          <Field id="email" label="Email" error={fieldError('email')}>
            <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
          </Field>
          <Field id="password" label="Password" hint={signup ? 'At least 8 characters.' : undefined} error={fieldError('password')}>
            <div className="relative">
              <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} required minLength={signup ? 8 : 1} maxLength={72} className={`${inputClass} pr-12`} />
              <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-ink">
                {showPassword ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
              </button>
            </div>
          </Field>
          {generalError && <p role="alert" className="rounded-lg bg-urgent-soft px-4 py-3 text-urgent">{generalError}</p>}
          <Button type="submit" busy={submit.isPending} className="w-full">{signup ? 'Create account' : 'Log in'}</Button>
        </form>

        <div className="mt-10 border-t border-line pt-6">
          <h2 className="font-bold">Just looking around?</h2>
          <p className="text-muted">Open a demo account in one click.</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {(['customer', 'agent', 'admin'] as const).map((role) => (
              <Button key={role} kind="outline" disabled={demo.isPending} onClick={() => demo.mutate(role)} className="px-2 capitalize">{role}</Button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

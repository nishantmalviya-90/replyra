import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Avatar, LoadError, PageTitle, Select } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { useAuth } from '../lib/auth.tsx';
import { useToast } from '../lib/toast.tsx';
import type { Person } from '../lib/types.ts';

export function People() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const showToast = useToast();
  const { data, error, refetch } = useQuery({ queryKey: ['people'], queryFn: () => api.get<{ users: Person[] }>('/users') });
  const change = useMutation({
    mutationFn: ({ id, role }: { id: number; role: string }) => api.patch(`/users/${id}`, { role }),
    onSuccess: () => showToast('Role changed'),
    onError: (err) => showToast(err.message, { tone: 'error' }),
    onSettled: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['people'] }), queryClient.invalidateQueries({ queryKey: ['staff'] })]),
  });

  return (
    <>
      <PageTitle title="People" />
      {user!.is_demo && <p className="mb-4 text-muted">The demo admin can look at roles here but cannot change them.</p>}
      {error && !data ? <LoadError error={error} retry={refetch} /> : !data ? <div role="status" aria-label="Loading people" className="skeleton h-80 rounded-xl" /> : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {data.users.map((person) => (
            <li key={person.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
              <Avatar name={person.name} staff={person.role !== 'customer'} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{person.name}{person.id === user!.id && ' (you)'}</p>
                <p className="truncate text-base text-muted">{person.email}</p>
              </div>
              <span className="hidden text-muted sm:block">{person.role === 'customer' && `${person.tickets} ${person.tickets === 1 ? 'ticket' : 'tickets'}`}</span>
              <Select
                label={`Role of ${person.name}`} hideLabel className="w-32"
                options={[['customer', 'Customer'], ['agent', 'Agent'], ['admin', 'Admin']]}
                value={person.role}
                disabled={user!.is_demo || person.is_demo || person.id === user!.id || change.isPending}
                onChange={(e) => change.mutate({ id: person.id, role: e.target.value })}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

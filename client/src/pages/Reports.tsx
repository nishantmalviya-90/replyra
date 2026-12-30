import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CountUp } from '../components/CountUp.tsx';
import { Button, LoadError, PageTitle } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { duration, LABELS } from '../lib/format.ts';
import type { Report } from '../lib/types.ts';

const shortDay = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const tick = { fill: 'var(--muted)', fontSize: 14 };
const tooltip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--ink)' }, itemStyle: { color: 'var(--ink)' }, labelStyle: { color: 'var(--muted)' } };

export function Reports() {
  const [days, setDays] = useState(14);
  const [asTable, setAsTable] = useState(false);
  const { data, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['reports', days],
    queryFn: () => api.get<Report>(`/reports?days=${days}`),
    placeholderData: keepPreviousData,
  });

  const heading = (
    <PageTitle title="Reports">
      <div role="group" aria-label="Period" className="flex rounded-lg bg-sunk p-1">
        {[7, 14, 30].map((n) => <button key={n} type="button" aria-pressed={days === n} onClick={() => setDays(n)} className="min-h-10 rounded-md px-3.5 font-semibold text-muted transition-colors aria-pressed:bg-surface aria-pressed:text-ink">{n} days</button>)}
      </div>
    </PageTitle>
  );
  if (error && !data) return <>{heading}<LoadError error={error} retry={refetch} /></>;
  if (!data) return <>{heading}<div role="status" aria-label="Loading reports" className="space-y-5"><div className="skeleton h-24 rounded-xl" /><div className="skeleton h-80 rounded-xl" /></div></>;

  const { totals, daily, categories, agents } = data;
  return (
    <>
      {heading}
      <div className={`space-y-6 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
        <section aria-label="Right now" className="grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-line">
          <NowTile to="/app/tickets?status=open&sort=due" value={totals.open} label="Open" />
          <NowTile to="/app/tickets?sort=due" value={totals.overdue} label="Past deadline" alert={totals.overdue > 0} />
          <NowTile to="/app/tickets?assignee=none&sort=due" value={totals.unassigned} label="Not assigned" />
        </section>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-5">
          <Stat label="Solved by AI" value={totals.ai_answered ? `${totals.ai_solved} of ${totals.ai_answered}` : 'No AI answers yet'} />
          <Stat label="New tickets" value={String(totals.created)} />
          <Stat label="Average first reply" value={totals.first_response_minutes === null ? 'No replies yet' : duration(totals.first_response_minutes)} />
          <Stat label="Solved before deadline" value={totals.sla_percent === null ? 'None solved yet' : `${Math.round(totals.sla_percent)}%`} />
          <Stat label={`Customer rating (${totals.rating_count})`} value={totals.rating === null ? 'No ratings yet' : `${totals.rating.toFixed(1)} of 5`} />
        </dl>

        <Card title="New and solved tickets per day" action={<Button kind="ghost" onClick={() => setAsTable(!asTable)}>{asTable ? 'Show chart' : 'Show table'}</Button>}>
          {asTable ? (
            <div className="max-h-72 overflow-auto">
              <Table head={['Day', 'New', 'Solved']} rows={daily.map((d) => [shortDay(d.day), d.created, d.resolved])} />
            </div>
          ) : (
            <div className="h-72">
              <ResponsiveContainer>
                <LineChart data={daily} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} accessibilityLayer>
                  <CartesianGrid vertical={false} stroke="var(--line)" />
                  <XAxis dataKey="day" tickFormatter={shortDay} tick={tick} tickLine={false} axisLine={{ stroke: 'var(--line)' }} minTickGap={28} />
                  <YAxis width={26} allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
                  <Tooltip {...tooltip} labelFormatter={(day) => shortDay(String(day))} cursor={{ stroke: 'var(--muted)' }} />
                  <Legend verticalAlign="top" align="left" height={34} iconType="plainline" formatter={(text) => <span style={{ color: 'var(--ink)' }}>{text}</span>} />
                  <Line name="New" dataKey="created" stroke="var(--chart-1)" strokeWidth={2} dot={false} activeDot={{ r: 5 }} />
                  <Line name="Solved" dataKey="resolved" stroke="var(--chart-2)" strokeWidth={2} dot={false} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="What customers ask about">
            {categories.length === 0 ? <p className="text-muted">No tickets in this period.</p> : (
              <div style={{ height: categories.length * 46 }}>
                <ResponsiveContainer>
                  <BarChart data={categories.map((c) => ({ ...c, name: LABELS[c.category] }))} layout="vertical" margin={{ top: 0, right: 36, left: 0, bottom: 0 }} accessibilityLayer>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="name" width={82} tick={{ ...tick, fill: 'var(--ink)', fontSize: 16 }} tickLine={false} axisLine={false} />
                    <Tooltip {...tooltip} cursor={{ fill: 'var(--sunk)' }} />
                    <Bar name="Tickets" dataKey="total" fill="var(--chart-1)" barSize={18} radius={[0, 4, 4, 0]}>
                      <LabelList dataKey="total" position="right" fill="var(--ink)" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
          <Card title="Team">
            {agents.length === 0 ? <p className="text-muted">No assigned tickets in this period.</p> : <Table head={['Agent', 'Active', 'Solved', 'Rating']} rows={agents.map((a) => [a.name, a.active, a.resolved, a.rating === null ? 'None' : a.rating.toFixed(1)])} />}
          </Card>
        </div>
      </div>
    </>
  );
}

function NowTile({ to, value, label, alert }: { to: string; value: number; label: string; alert?: boolean }) {
  return (
    <Link to={to} className="bg-surface p-4 transition-colors hover:bg-brand-soft sm:p-5">
      <span className={`block text-4xl font-bold ${alert ? 'text-urgent' : ''}`}><CountUp value={value} /></span>
      <span className="text-muted">{label}</span>
    </Link>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return <div className="flex flex-col-reverse justify-end border-l-2 border-line pl-4"><dt className="text-base text-muted">{label}</dt><dd className="text-2xl font-bold">{value}</dd></div>;
}
function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="mb-4 flex min-h-11 items-center justify-between gap-3"><h2 className="text-xl font-bold">{title}</h2>{action}</div>
      {children}
    </section>
  );
}
function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full tabular-nums">
      <thead><tr>{head.map((h, i) => <th key={h} scope="col" className={`sticky top-0 border-b border-line bg-surface py-2 font-semibold text-muted ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={String(row[0])} className="border-b border-line last:border-0">{row.map((cell, i) => <td key={i} className={`py-2.5 ${i ? 'text-right' : 'font-medium'}`}>{cell}</td>)}</tr>)}</tbody>
    </table>
  );
}

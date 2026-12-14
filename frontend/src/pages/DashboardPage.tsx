import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bug, CircleAlert, ListTodo, UserRound } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import type { BugPriority, BugStatus, DashboardSummary } from '../api/types';
import {
  Card,
  EmptyState,
  ErrorAlert,
  PriorityBadge,
  Spinner,
  StatusBadge,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { PRIORITY_LABELS, relativeDate, STATUS_LABELS } from '../utils/labels';
import { errorMessage } from '../utils/validation';

const STATUS_COLORS: Record<BugStatus, string> = {
  ABIERTO: 'var(--chart-open)',
  EN_PROGRESO: 'var(--chart-progress)',
  RESUELTO: 'var(--chart-resolved)',
  CERRADO: 'var(--chart-neutral)',
};
const PRIORITY_COLORS: Record<BugPriority, string> = {
  BAJA: 'var(--chart-neutral)',
  MEDIA: 'var(--chart-warning)',
  ALTA: 'var(--chart-high)',
  CRITICA: 'var(--chart-critical)',
};

export function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    document.title = 'Dashboard · BugPilot';
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSummary(await api.dashboard());
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, retryCount]);

  const statusData = useMemo(
    () =>
      summary
        ? (Object.keys(STATUS_LABELS) as BugStatus[]).map((status) => ({
            status,
            name: STATUS_LABELS[status],
            count: summary.byStatus[status],
          }))
        : [],
    [summary],
  );
  const priorityData = useMemo(
    () =>
      summary
        ? (Object.keys(PRIORITY_LABELS) as BugPriority[]).map((priority) => ({
            priority,
            name: PRIORITY_LABELS[priority],
            count: summary.byPriority[priority],
          }))
        : [],
    [summary],
  );

  if (loading && !summary)
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="flex items-center justify-between">
          <h1 className="page-title">Dashboard</h1>
          <Spinner label="Cargando dashboard…" />
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="skeleton h-28"
            />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="skeleton h-64" />
          <div className="skeleton h-64" />
        </div>
      </div>
    );
  if (error || !summary)
    return (
      <div className="space-y-5">
        <h1 className="page-title">Dashboard</h1>
        <ErrorAlert
          message={error || 'No se pudo cargar el dashboard.'}
          onRetry={() => setRetryCount((count) => count + 1)}
        />
      </div>
    );

  const recent = summary.recent.slice(0, 5);
  const statusSummary = statusData.map((item) => `${item.name} ${item.count}`).join(', ');
  const prioritySummary = priorityData.map((item) => `${item.name} ${item.count}`).join(', ');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Dashboard</h1>
        <Link
          to="/bugs/new"
          className="inline-flex min-h-10 items-center rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          + Nuevo bug
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        {[
          { label: 'Total', value: summary.total, to: '/bugs', Icon: Bug },
          { label: 'Abiertos', value: summary.byStatus.ABIERTO, to: '/bugs?status=ABIERTO', Icon: ListTodo },
          { label: 'Críticos abiertos', value: summary.openCritical, to: '/bugs?priority=CRITICA', Icon: CircleAlert },
          { label: 'Asignados a mí', value: summary.assignedToMe, to: user ? `/bugs?assigneeId=${user.id}` : '/bugs', Icon: UserRound },
        ].map(({ label, value, to, Icon }) => (
          <Link
            key={label}
            to={to}
            className="group rounded-panel border border-line bg-surface p-4 shadow-card transition-[border-color,transform] duration-150 hover:-translate-y-0.5 hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-muted">{label}</p>
              <span className="grid h-9 w-9 place-items-center rounded-control bg-subtle text-accent transition-colors group-hover:bg-open-bg">
                <Icon size={19} aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 tabular-nums text-3xl font-semibold tracking-tight text-ink">{value}</p>
          </Link>
        ))}
      </div>

      {summary.total === 0 ? (
        <EmptyState
          title="Aún no hay bugs registrados."
          description="Crea el primero para ver el resumen del proyecto."
          action={
            <Link
              to="/bugs/new"
              className="inline-flex min-h-10 items-center rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              Crear el primer bug
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <Card title="Bugs por estado">
            <div
              role="img"
              aria-label={`Bugs por estado: ${statusSummary}`}
              className="h-60 w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData} margin={{ top: 8, right: 12, bottom: 8, left: -18 }}>
                  <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3" />
                  <XAxis dataKey="name" interval={0} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--line)' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(value) => [value, 'Bugs']} contentStyle={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--ink)', borderRadius: 12 }} />
                  <Bar dataKey="count" name="Bugs" radius={[4, 4, 0, 0]}>
                    {statusData.map((entry) => (
                      <Cell key={entry.status} fill={STATUS_COLORS[entry.status]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <table className="sr-only">
              <caption>Bugs por estado</caption>
              <thead>
                <tr>
                  <th scope="col">Estado</th>
                  <th scope="col">Cantidad</th>
                </tr>
              </thead>
              <tbody>
                {statusData.map((item) => (
                  <tr key={item.status}>
                    <th scope="row">{item.name}</th>
                    <td>{item.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card title="Bugs por prioridad">
            <div
              role="img"
              aria-label={`Bugs por prioridad: ${prioritySummary}`}
              className="relative h-60 w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={priorityData}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={2}
                  >
                    {priorityData.map((entry) => (
                      <Cell key={entry.priority} fill={PRIORITY_COLORS[entry.priority]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [value, 'Bugs']} />
                  <Legend verticalAlign="bottom" height={30} />
                </PieChart>
              </ResponsiveContainer>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 text-xl font-semibold"
              >
                {summary.total}
              </span>
            </div>
            <table className="sr-only">
              <caption>Bugs por prioridad</caption>
              <thead>
                <tr>
                  <th scope="col">Prioridad</th>
                  <th scope="col">Cantidad</th>
                </tr>
              </thead>
              <tbody>
                {priorityData.map((item) => (
                  <tr key={item.priority}>
                    <th scope="row">{item.name}</th>
                    <td>{item.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      <Card title="Últimos bugs">
        {recent.length ? (
          <ul className="divide-y divide-gray-200">
            {recent.map((bug) => (
              <li
                key={bug.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <Link
                  to={`/bugs/${bug.id}`}
                  className="text-link min-w-0 flex-1"
                >
                  #{bug.id} {bug.title}
                </Link>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge value={bug.status} />
                  <PriorityBadge value={bug.priority} />
                  <time className="text-sm text-gray-600" dateTime={bug.createdAt}>
                    {relativeDate(bug.createdAt)}
                  </time>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-gray-600">Aún no hay bugs recientes.</p>
        )}
      </Card>
    </div>
  );
}

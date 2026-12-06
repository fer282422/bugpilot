import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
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
  ABIERTO: '#3b82f6',
  EN_PROGRESO: '#8b5cf6',
  RESUELTO: '#22c55e',
  CERRADO: '#4b5563',
};
const PRIORITY_COLORS: Record<BugPriority, string> = {
  BAJA: '#64748b',
  MEDIA: '#eab308',
  ALTA: '#f97316',
  CRITICA: '#b91c1c',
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
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <Spinner label="Cargando dashboard…" />
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-28 animate-pulse rounded-lg bg-gray-200 motion-reduce:animate-none"
            />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-72 animate-pulse rounded-lg bg-gray-200 motion-reduce:animate-none" />
          <div className="h-72 animate-pulse rounded-lg bg-gray-200 motion-reduce:animate-none" />
        </div>
      </div>
    );
  if (error || !summary)
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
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
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <Link
          to="/bugs/new"
          className="inline-flex min-h-10 items-center rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          + Nuevo bug
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Link
          to="/bugs"
          className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm hover:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <p className="text-sm font-medium text-gray-600">Total</p>
          <p className="mt-2 text-3xl font-semibold">{summary.total}</p>
        </Link>
        <Link
          to="/bugs?status=ABIERTO"
          className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm hover:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <p className="text-sm font-medium text-gray-600">Abiertos</p>
          <p className="mt-2 text-3xl font-semibold">{summary.byStatus.ABIERTO}</p>
        </Link>
        <Link
          to="/bugs?priority=CRITICA&status=ABIERTO"
          className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm hover:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <p className="text-sm font-medium text-gray-600">Críticos abiertos</p>
          <p className="mt-2 text-3xl font-semibold">{summary.openCritical}</p>
        </Link>
        <Link
          to={user ? `/bugs?assigneeId=${user.id}` : '/bugs'}
          className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm hover:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <p className="text-sm font-medium text-gray-600">Asignados a mí</p>
          <p className="mt-2 text-3xl font-semibold">{summary.assignedToMe}</p>
        </Link>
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
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip formatter={(value) => [value, 'Bugs']} />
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
                  className="min-w-0 flex-1 font-medium text-blue-800 underline"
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

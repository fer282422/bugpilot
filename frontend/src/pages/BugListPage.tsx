import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Bug, BugPriority, BugStatus, PaginatedBugs, User } from '../api/types';
import {
  Button,
  Card,
  EmptyState,
  ErrorAlert,
  Input,
  Select,
  Spinner,
  StatusBadge,
  PriorityBadge,
  Table,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../utils/validation';
import { relativeDate } from '../utils/labels';
import { UserIdentity } from '../components/UserIdentity';

const PAGE_SIZE = 10;
const STATUS_OPTIONS = [
  { value: 'ABIERTO', label: 'Abierto' },
  { value: 'EN_PROGRESO', label: 'En progreso' },
  { value: 'RESUELTO', label: 'Resuelto' },
  { value: 'CERRADO', label: 'Cerrado' },
];
const PRIORITY_OPTIONS = [
  { value: 'BAJA', label: 'Baja' },
  { value: 'MEDIA', label: 'Media' },
  { value: 'ALTA', label: 'Alta' },
  { value: 'CRITICA', label: 'Crítica' },
];
const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Más recientes' },
  { value: 'createdAt', label: 'Más antiguos' },
  { value: '-updatedAt', label: 'Actualizados recientemente' },
  { value: 'updatedAt', label: 'Actualizados hace más tiempo' },
];

function useDebouncedSearch(
  searchText: string,
  currentQuery: string,
  setSearchParams: ReturnType<typeof useSearchParams>[1],
) {
  useEffect(() => {
    if (searchText.trim() === currentQuery) return;
    const timer = window.setTimeout(() => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (searchText.trim()) next.set('q', searchText.trim());
          else next.delete('q');
          next.set('page', '1');
          return next;
        },
        { replace: true },
      );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [currentQuery, searchText, setSearchParams]);
}

export function BugListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: currentUser } = useAuth();
  const [searchText, setSearchText] = useState(searchParams.get('q') ?? '');
  const [bugs, setBugs] = useState<PaginatedBugs | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [usersError, setUsersError] = useState('');
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const query = searchParams.get('q') ?? '';
  const status = searchParams.get('status') ?? '';
  const priority = searchParams.get('priority') ?? '';
  const assigneeId = searchParams.get('assigneeId') ?? '';
  const page = Number(searchParams.get('page') ?? 1);
  const sort = searchParams.get('sort') ?? '-createdAt';
  const pageCount = Math.max(1, Math.ceil((bugs?.total ?? 0) / PAGE_SIZE));
  const hasFilters = Boolean(query || status || priority || assigneeId);
  const isMyBugs = Boolean(currentUser && assigneeId === String(currentUser.id));

  useEffect(() => {
    document.title = 'Bugs · BugPilot';
  }, []);

  useEffect(() => {
    setSearchText(query);
  }, [query]);
  useDebouncedSearch(searchText, query, setSearchParams);

  useEffect(() => {
    let active = true;
    let redirected = false;
    setLoading(true);
    setError('');
    const params = {
      ...(status ? { status: status as BugStatus } : {}),
      ...(priority ? { priority: priority as BugPriority } : {}),
      ...(assigneeId ? { assigneeId: Number(assigneeId) } : {}),
      ...(query ? { q: query } : {}),
      page,
      pageSize: PAGE_SIZE,
      sort: sort as '-createdAt' | 'createdAt' | '-updatedAt' | 'updatedAt',
    };
    api
      .listBugs(params)
      .then((result) => {
        if (!active) return;
        if (result.data.length === 0 && result.total > 0) {
          const lastValidPage = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
          if (page > lastValidPage) {
            redirected = true;
            setSearchParams(
              (current) => {
                if (Number(current.get('page') ?? 1) !== page) return current;
                const next = new URLSearchParams(current);
                next.set('page', String(lastValidPage));
                return next;
              },
              { replace: true },
            );
            return;
          }
        }
        setBugs(result);
      })
      .catch((reason: unknown) => {
        if (active) setError(errorMessage(reason));
      })
      .finally(() => {
        if (active && !redirected) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [assigneeId, page, priority, query, retryCount, setSearchParams, sort, status]);

  useEffect(() => {
    let active = true;
    api
      .listUsers()
      .then((result) => {
        if (active) setUsers(result);
      })
      .catch((reason: unknown) => {
        if (active) setUsersError(errorMessage(reason));
      });
    return () => {
      active = false;
    };
  }, []);

  const userOptions = useMemo(
    () => users.map((item) => ({ value: String(item.id), label: item.name })),
    [users],
  );

  function updateFilter(key: string, value: string) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      next.set('page', '1');
      return next;
    });
  }

  function changePage(nextPage: number) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set('page', String(nextPage));
      return next;
    });
  }

  function clearFilters() {
    setSearchText('');
    setSearchParams(new URLSearchParams());
  }

  const columns = [
    { key: 'id', header: '#', render: (bug: Bug) => <span>{bug.id}</span> },
    {
      key: 'title',
      header: 'Título',
      render: (bug: Bug) => (
        <Link className="text-link" to={`/bugs/${bug.id}`}>
          {bug.title}
        </Link>
      ),
    },
    { key: 'status', header: 'Estado', render: (bug: Bug) => <StatusBadge value={bug.status} /> },
    {
      key: 'priority',
      header: 'Prioridad',
      render: (bug: Bug) => <PriorityBadge value={bug.priority} />,
    },
    {
      key: 'assignee',
      header: 'Asignado',
      render: (bug: Bug) => (bug.assignee ? <UserIdentity user={bug.assignee} /> : '—'),
    },
    {
      key: 'reporter',
      header: 'Reportado por',
      render: (bug: Bug) => <UserIdentity user={bug.reporter} />,
    },
    {
      key: 'updatedAt',
      header: 'Actualizado',
      render: (bug: Bug) => <time dateTime={bug.updatedAt}>{relativeDate(bug.updatedAt)}</time>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Bugs</h1>
        <Link
          to="/bugs/new"
          className="inline-flex min-h-10 items-center rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          + Nuevo bug
        </Link>
      </div>

      <Card>
        <div className="mb-3 flex items-center justify-between md:hidden">
          <h2 className="text-lg font-semibold">Filtros</h2>
          <Button
            variant="secondary"
            aria-expanded={showMobileFilters}
            aria-controls="bug-filters"
            onClick={() => setShowMobileFilters((shown) => !shown)}
          >
            Filtros
          </Button>
        </div>
        <div
          id="bug-filters"
          className={`${showMobileFilters ? 'grid' : 'hidden'} grid-cols-1 gap-4 md:grid md:grid-cols-2 lg:grid-cols-4`}
        >
          <Input
            label="Buscar"
            type="search"
            placeholder="Título o descripción"
            maxLength={100}
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
          <Select
            label="Estado"
            options={STATUS_OPTIONS}
            placeholder="Todos"
            value={status}
            onChange={(event) => updateFilter('status', event.target.value)}
          />
          <Select
            label="Prioridad"
            options={PRIORITY_OPTIONS}
            placeholder="Todas"
            value={priority}
            onChange={(event) => updateFilter('priority', event.target.value)}
          />
          <Select
            label="Asignado"
            options={userOptions}
            placeholder="Todos"
            value={assigneeId}
            onChange={(event) => updateFilter('assigneeId', event.target.value)}
          />
          <Select
            label="Ordenar"
            options={SORT_OPTIONS}
            value={sort}
            onChange={(event) => updateFilter('sort', event.target.value)}
          />
          <label className="flex min-h-10 items-center gap-2 pt-5 text-sm text-gray-900">
            <input
              type="checkbox"
              checked={isMyBugs}
              disabled={!currentUser}
              onChange={(event) =>
                updateFilter(
                  'assigneeId',
                  event.target.checked && currentUser ? String(currentUser.id) : '',
                )
              }
              className="h-4 w-4 rounded border-gray-300 text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-600"
            />
            Solo mis bugs
          </label>
          <div className="flex items-end">
            <Button type="button" variant="ghost" onClick={clearFilters}>
              Limpiar filtros
            </Button>
          </div>
        </div>
      </Card>

      {usersError && (
        <ErrorAlert message={`No se pudieron cargar los usuarios para el filtro. ${usersError}`} />
      )}
      {error ? (
        <ErrorAlert message={error} onRetry={() => setRetryCount((count) => count + 1)} />
      ) : loading ? (
        <div aria-busy="true" className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
          <Spinner label="Cargando bugs…" />
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              className="skeleton h-10"
            />
          ))}
        </div>
      ) : bugs?.data.length ? (
        <>
          <Table
            caption="Lista de bugs"
            columns={columns}
            rows={bugs.data}
            mobileTitle={(bug) => (
              <Link to={`/bugs/${bug.id}`} className="text-link">
                #{bug.id} · {bug.title}
              </Link>
            )}
            mobileHiddenKeys={['id', 'title', 'assignee', 'updatedAt', 'reporter']}
            mobileDetails={(bug) => (
              <p>
                Asignado: {bug.assignee ? <UserIdentity user={bug.assignee} /> : '—'} ·{' '}
                <time dateTime={bug.updatedAt}>{relativeDate(bug.updatedAt)}</time>
              </p>
            )}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-gray-700">
            <p>
              Mostrando {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, bugs.total)} de{' '}
              {bugs.total}
            </p>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => changePage(page - 1)}
              >
                ‹ Anterior
              </Button>
              <span aria-live="polite">
                Página {page} de {pageCount}
              </span>
              <Button
                type="button"
                variant="secondary"
                disabled={page >= pageCount}
                onClick={() => changePage(page + 1)}
              >
                Siguiente ›
              </Button>
            </div>
          </div>
        </>
      ) : hasFilters ? (
        <EmptyState
          title="No hay bugs que coincidan con los filtros."
          action={
            <Button type="button" variant="secondary" onClick={clearFilters}>
              Limpiar filtros
            </Button>
          }
        />
      ) : (
        <EmptyState
          title="Aún no hay bugs registrados."
          action={
            <Link
              to="/bugs/new"
              className="inline-flex min-h-10 items-center rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              Crear el primer bug
            </Link>
          }
        />
      )}
    </div>
  );
}

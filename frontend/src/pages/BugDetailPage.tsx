import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, api, getFieldErrors } from '../api/client';
import type {
  BugDetail,
  BugPriority,
  BugStatus,
  Comment,
  HistoryEntry,
  UpdateBugInput,
  User,
} from '../api/types';
import {
  Button,
  Card,
  EmptyState,
  ErrorAlert,
  Input,
  Modal,
  PriorityBadge,
  Select,
  Spinner,
  StatusBadge,
  Tabs,
  TabPanel,
  Textarea,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { UserIdentity } from '../components/UserIdentity';
import { formatDate, PRIORITY_LABELS, STATUS_LABELS } from '../utils/labels';
import {
  errorMessage,
  validateBug,
  type BugFormField,
  type BugFormValues,
} from '../utils/validation';

interface StatusAction {
  target: BugStatus;
  buttonLabel: string;
  confirmLabel: string;
  successMessage: string;
  kind: 'normal' | 'close' | 'reopen';
}

const HISTORY_FIELD_LABELS: Record<string, string> = {
  status: 'Estado',
  priority: 'Prioridad',
  assigneeId: 'Asignado',
  assignee: 'Asignado',
  title: 'Título',
  description: 'Descripción',
  stepsToReproduce: 'Pasos para reproducir',
};

function historyValue(field: string, value: string | null, users: User[]): string {
  if (value === null)
    return field === 'assigneeId' || field === 'assignee' ? '(sin asignar)' : '(vacío)';
  if (field === 'status' && value in STATUS_LABELS) return STATUS_LABELS[value as BugStatus];
  if (field === 'priority' && value in PRIORITY_LABELS)
    return PRIORITY_LABELS[value as BugPriority];
  if (field === 'assigneeId' || field === 'assignee') {
    const id = Number(value);
    const assignee = users.find((item) => item.id === id);
    return assignee?.isAgent ? 'Agente IA' : assignee?.name ?? `#${value}`;
  }
  return value || '(vacío)';
}

function historyAgentValue(field: string, value: string | null, users: User[]) {
  if (value === null || (field !== 'assigneeId' && field !== 'assignee')) return undefined;
  const id = Number(value);
  return users.find((item) => item.id === id && item.isAgent);
}

function HistoryValue({
  field,
  value,
  users,
  id,
}: {
  field: string;
  value: string | null;
  users: User[];
  id: string;
}) {
  const agent = historyAgentValue(field, value, users);
  if (agent) return <UserIdentity user={agent} />;
  return <HistoryText id={id} value={historyValue(field, value, users)} />;
}

function HistoryText({ value, id }: { value: string; id: string }) {
  const [expanded, setExpanded] = useState(false);
  if (value.length <= 120) return <span className="whitespace-pre-wrap">{value}</span>;
  return (
    <span className="whitespace-pre-wrap">
      {expanded ? value : `${value.slice(0, 117)}…`}{' '}
      <Button
        type="button"
        variant="ghost"
        className="min-h-8 px-2 py-1"
        aria-expanded={expanded}
        aria-controls={`history-value-${id}`}
        onClick={() => setExpanded((open) => !open)}
      >
        {expanded ? 'Ver menos' : 'Ver completo'}
      </Button>
      <span id={`history-value-${id}`} className="sr-only">
        {expanded ? value : ''}
      </span>
    </span>
  );
}

function HistoryList({ history, users }: { history: HistoryEntry[]; users: User[] }) {
  if (!history.length) return <EmptyState title="Este bug aún no tiene cambios registrados." />;
  return (
    <ol className="space-y-4">
      {history.map((entry) => {
        const label = HISTORY_FIELD_LABELS[entry.field] ?? entry.field;
        return (
          <li key={entry.id} className="border-l-2 border-gray-200 pl-4">
            <p className="text-sm text-gray-600">
              <time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time> ·{' '}
              <UserIdentity user={entry.user} />
            </p>
            <p className="mt-1 font-medium">
              {label}:{' '}
              <HistoryValue
                id={`${entry.id}-old`}
                field={entry.field}
                value={entry.oldValue}
                users={users}
              />{' '}
              →{' '}
              <HistoryValue
                id={`${entry.id}-new`}
                field={entry.field}
                value={entry.newValue}
                users={users}
              />
            </p>
          </li>
        );
      })}
    </ol>
  );
}

function EditBugModal({
  open,
  bug,
  canEditPriority,
  saving,
  onClose,
  onSave,
}: {
  open: boolean;
  bug: BugDetail;
  canEditPriority: boolean;
  saving: boolean;
  onClose: () => void;
  onSave: (patch: UpdateBugInput) => Promise<void>;
}) {
  const initialValues: BugFormValues = {
    title: bug.title,
    description: bug.description,
    stepsToReproduce: bug.stepsToReproduce ?? '',
    priority: bug.priority,
  };
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Partial<Record<BugFormField, string>>>({});
  const [requestError, setRequestError] = useState('');

  useEffect(() => {
    if (open) {
      setValues(initialValues);
      setErrors({});
      setRequestError('');
    }
    // `bug` supplies the current form values each time the modal opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, bug.id]);

  function changeField(field: BugFormField, value: string) {
    const next = { ...values, [field]: value };
    setValues(next);
    if (errors[field]) setErrors((current) => ({ ...current, [field]: validateBug(next)[field] }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateBug(values);
    setErrors(validation);
    setRequestError('');
    const invalid = (
      ['title', 'description', 'priority', 'stepsToReproduce'] as BugFormField[]
    ).find((field) => validation[field]);
    if (invalid) {
      document.getElementById(`edit-${invalid}`)?.focus();
      return;
    }
    const patch: UpdateBugInput = {};
    if (values.title.trim() !== bug.title) patch.title = values.title.trim();
    if (values.description.trim() !== bug.description)
      patch.description = values.description.trim();
    const steps = values.stepsToReproduce.trim() || null;
    if (steps !== bug.stepsToReproduce) patch.stepsToReproduce = steps;
    if (canEditPriority && values.priority !== bug.priority)
      patch.priority = values.priority as BugPriority;
    if (!Object.keys(patch).length) {
      onClose();
      return;
    }
    try {
      await onSave(patch);
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 400 && error.details) {
        setErrors((current) => ({ ...current, ...getFieldErrors(error.details) }));
        setRequestError('Revisa los campos marcados.');
        const field = Object.keys(getFieldErrors(error.details))[0];
        if (field) requestAnimationFrame(() => document.getElementById(`edit-${field}`)?.focus());
      } else {
        setRequestError(errorMessage(error));
      }
    }
  }

  return (
    <Modal
      title="Editar bug"
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      {requestError && (
        <div className="mb-4">
          {requestError === 'Revisa los campos marcados.' ? (
            <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-red-800">
              {requestError}
            </p>
          ) : (
            <ErrorAlert message={requestError} />
          )}
        </div>
      )}
      <p className="mb-4 text-sm text-gray-600">Los campos con * son obligatorios.</p>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input
          id="edit-title"
          label="Título"
          required
          maxLength={120}
          value={values.title}
          error={errors.title}
          hint={`${values.title.length} / 120`}
          onChange={(event) => changeField('title', event.target.value)}
        />
        <Textarea
          id="edit-description"
          label="Descripción"
          required
          maxLength={5000}
          rows={5}
          value={values.description}
          error={errors.description}
          onChange={(event) => changeField('description', event.target.value)}
        />
        <Textarea
          id="edit-stepsToReproduce"
          label="Pasos para reproducir"
          maxLength={5000}
          rows={4}
          value={values.stepsToReproduce}
          error={errors.stepsToReproduce}
          onChange={(event) => changeField('stepsToReproduce', event.target.value)}
        />
        {canEditPriority && (
          <Select
            id="edit-priority"
            label="Prioridad"
            required
            options={[
              { value: 'BAJA', label: 'Baja' },
              { value: 'MEDIA', label: 'Media' },
              { value: 'ALTA', label: 'Alta' },
              { value: 'CRITICA', label: 'Crítica' },
            ]}
            value={values.priority}
            error={errors.priority}
            onChange={(event) => changeField('priority', event.target.value)}
          />
        )}
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving} loadingText="Guardando…">
            Guardar cambios
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function BugDetailPage() {
  const { id = '' } = useParams();
  const bugId = Number(id);
  const validId = /^\d+$/.test(id) && Number.isSafeInteger(bugId) && bugId > 0;
  const { user } = useAuth();
  const { showToast } = useToast();
  const [bug, setBug] = useState<BugDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState('');
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState('comments');
  const [users, setUsers] = useState<User[]>([]);
  const [usersError, setUsersError] = useState('');
  const [selectedAssignee, setSelectedAssignee] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [pendingAction, setPendingAction] = useState<StatusAction | null>(null);
  const [actionComment, setActionComment] = useState('');
  const [actionCommentError, setActionCommentError] = useState('');
  const [changingStatus, setChangingStatus] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [newCommentError, setNewCommentError] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    document.title = bug ? `Bug #${bug.id} · BugPilot` : 'Detalle de bug · BugPilot';
  }, [bug]);

  const loadBug = useCallback(async () => {
    try {
      const result = await api.getBug(bugId);
      setBug(result);
      setPageError('');
      setNotFound(false);
      return result;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) setNotFound(true);
      else setPageError(errorMessage(error));
      throw error;
    }
  }, [bugId]);

  const loadComments = useCallback(async () => {
    setCommentsLoading(true);
    setCommentsError('');
    try {
      setComments(await api.listComments(bugId));
    } catch (error) {
      setCommentsError(errorMessage(error));
    } finally {
      setCommentsLoading(false);
    }
  }, [bugId]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      setHistory(await api.listHistory(bugId));
      setHistoryLoaded(true);
    } catch (error) {
      setHistoryError(errorMessage(error));
    } finally {
      setHistoryLoading(false);
    }
  }, [bugId]);

  useEffect(() => {
    if (!validId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void loadBug()
      .catch(() => undefined)
      .finally(() => setLoading(false));
    void loadComments();
  }, [loadBug, loadComments, validId]);

  useEffect(() => {
    if (activeTab === 'history' && !historyLoaded) void loadHistory();
  }, [activeTab, historyLoaded, loadHistory]);

  useEffect(() => {
    if (!bug) return;
    let current = true;
    setUsersError('');
    api
      .listUsers()
      .then((users) => {
        if (current) setUsers(users);
      })
      .catch((error: unknown) => {
        if (current) setUsersError(errorMessage(error));
      });
    return () => {
      current = false;
    };
  }, [bug]);

  useEffect(() => {
    setSelectedAssignee(String(bug?.assignee?.id ?? ''));
  }, [bug?.assignee?.id]);

  const refreshData = useCallback(async () => {
    const tasks: Promise<unknown>[] = [loadBug().catch(() => undefined), loadComments()];
    if (historyLoaded) tasks.push(loadHistory());
    await Promise.all(tasks);
  }, [historyLoaded, loadBug, loadComments, loadHistory]);

  const statusActions = useMemo(() => {
    if (!bug || !user) return [];
    const isAdmin = user.role === 'ADMIN';
    const assignedToCurrentUser = bug.assignee?.id === user.id;
    const actions: StatusAction[] = [];
    if (bug.status === 'ABIERTO') {
      if (isAdmin || !bug.assignee || assignedToCurrentUser)
        actions.push({
          target: 'EN_PROGRESO',
          buttonLabel: 'Pasar a En progreso',
          confirmLabel: 'Confirmar',
          successMessage: 'Estado actualizado a En progreso.',
          kind: 'normal',
        });
      if (isAdmin)
        actions.push({
          target: 'CERRADO',
          buttonLabel: 'Cerrar bug',
          confirmLabel: 'Cerrar bug',
          successMessage: 'Bug cerrado.',
          kind: 'close',
        });
    } else if (bug.status === 'EN_PROGRESO') {
      if (isAdmin || assignedToCurrentUser)
        actions.push({
          target: 'RESUELTO',
          buttonLabel: 'Marcar como resuelto',
          confirmLabel: 'Confirmar',
          successMessage: 'Estado actualizado a Resuelto.',
          kind: 'normal',
        });
      if (isAdmin)
        actions.push({
          target: 'CERRADO',
          buttonLabel: 'Cerrar bug',
          confirmLabel: 'Cerrar bug',
          successMessage: 'Bug cerrado.',
          kind: 'close',
        });
    } else if (bug.status === 'RESUELTO') {
      if (isAdmin || assignedToCurrentUser)
        actions.push({
          target: 'EN_PROGRESO',
          buttonLabel: 'Rechazar solución',
          confirmLabel: 'Confirmar',
          successMessage: 'Estado actualizado a En progreso.',
          kind: 'normal',
        });
      if (isAdmin)
        actions.push({
          target: 'CERRADO',
          buttonLabel: 'Cerrar bug',
          confirmLabel: 'Cerrar bug',
          successMessage: 'Bug cerrado.',
          kind: 'close',
        });
    } else if (isAdmin) {
      actions.push({
        target: 'ABIERTO',
        buttonLabel: 'Reabrir bug',
        confirmLabel: 'Reabrir',
        successMessage: 'Bug reabierto.',
        kind: 'reopen',
      });
    }
    return actions;
  }, [bug, user]);

  function openStatusAction(action: StatusAction) {
    setActionComment('');
    setActionCommentError('');
    setPendingAction(action);
  }

  async function confirmStatusAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingAction) return;
    const requiredReason = pendingAction.kind === 'close' && bug?.status !== 'RESUELTO';
    const text = actionComment.trim();
    if (requiredReason && !text) {
      setActionCommentError('Indica el motivo del cierre.');
      return;
    }
    if (text.length > 2000) {
      setActionCommentError(
        requiredReason
          ? 'El motivo no puede superar 2000 caracteres.'
          : 'El comentario no puede superar 2000 caracteres.',
      );
      return;
    }
    setActionCommentError('');
    setChangingStatus(true);
    try {
      await api.changeBugStatus(bugId, pendingAction.target, text || undefined);
      await refreshData();
      showToast('success', pendingAction.successMessage);
      setPendingAction(null);
    } catch (error) {
      showToast('error', errorMessage(error));
    } finally {
      setChangingStatus(false);
    }
  }

  async function saveAssignee() {
    if (!bug || assigning || selectedAssignee === String(bug.assignee?.id ?? '')) return;
    const assigneeId = selectedAssignee ? Number(selectedAssignee) : null;
    setAssigning(true);
    try {
      await api.assignBug(bugId, assigneeId);
      await refreshData();
      showToast('success', assigneeId === null ? 'Bug desasignado.' : 'Responsable actualizado.');
    } catch (error) {
      showToast('error', errorMessage(error));
    } finally {
      setAssigning(false);
    }
  }

  async function addComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = newComment.trim();
    if (!text) {
      setNewCommentError('El comentario no puede estar vacío.');
      return;
    }
    if (text.length > 2000) {
      setNewCommentError('El comentario no puede superar 2000 caracteres.');
      return;
    }
    setPostingComment(true);
    setNewCommentError('');
    try {
      await api.createComment(bugId, text);
      setNewComment('');
      await refreshData();
      showToast('success', 'Comentario agregado.');
    } catch (error) {
      showToast('error', errorMessage(error));
    } finally {
      setPostingComment(false);
    }
  }

  async function saveEdit(patch: UpdateBugInput) {
    setSavingEdit(true);
    try {
      await api.updateBug(bugId, patch);
      await refreshData();
      showToast('success', 'Cambios guardados.');
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 400 && error.details))
        showToast('error', errorMessage(error));
      throw error;
    } finally {
      setSavingEdit(false);
    }
  }

  if (!validId || notFound)
    return (
      <div className="space-y-4">
        <h1 className="page-title">Bug no encontrado</h1>
        <p className="text-gray-600">No encontramos el bug solicitado.</p>
        <Link to="/bugs" className="inline-flex min-h-10 items-center text-blue-800 underline">
          Volver a la lista de bugs
        </Link>
      </div>
    );
  if (loading)
    return (
      <div className="space-y-4" aria-busy="true">
        <Spinner label="Cargando bug…" />
        <div className="skeleton h-24" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="skeleton h-48" />
          <div className="skeleton h-48" />
        </div>
      </div>
    );
  if (pageError || !bug)
    return (
      <div className="space-y-4">
        <ErrorAlert
          message={pageError || 'No se pudo cargar el bug.'}
          onRetry={() => {
            setLoading(true);
            void loadBug()
              .catch(() => undefined)
              .finally(() => setLoading(false));
            void loadComments();
          }}
        />
        <Link to="/bugs" className="inline-flex min-h-10 items-center text-blue-800 underline">
          Volver a la lista de bugs
        </Link>
      </div>
    );

  const isAdmin = user?.role === 'ADMIN';
  const canEdit = bug.status !== 'CERRADO' && (isAdmin || bug.reporter.id === user?.id);
  const canAssign = isAdmin && bug.status !== 'CERRADO';
  const commentClosedNotice = bug.status === 'CERRADO';
  const assignOptions = [
    { value: '', label: 'Sin asignar' },
    ...users
      .filter((item) => item.active && !item.isAgent)
      .map((item) => ({ value: String(item.id), label: item.name, group: 'Personas' })),
    ...users
      .filter((item) => item.active && item.isAgent)
      .map((item) => ({ value: String(item.id), label: '🤖 Agente IA · IA', group: 'Agentes IA' })),
  ];
  const selectedAssigneeUser = users.find((item) => item.id === Number(selectedAssignee));

  return (
    <div className="space-y-6">
      <Link
        to="/bugs"
        className="inline-flex min-h-10 items-center text-sm font-medium text-blue-800 underline"
      >
        ‹ Volver a bugs
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <h1 className="page-title">
            #{bug.id} {bug.title}
          </h1>
          <div className="flex flex-wrap gap-2">
            <StatusBadge value={bug.status} />
            <PriorityBadge value={bug.priority} />
          </div>
        </div>
        {canEdit && (
          <Button type="button" variant="secondary" onClick={() => setEditOpen(true)}>
            Editar
          </Button>
        )}
      </div>

      {commentClosedNotice && (
        <div
          role="status"
          className="rounded-md border border-gray-300 bg-gray-100 p-4 text-gray-800"
        >
          Este bug está cerrado. Para editarlo o comentar, primero debe reabrirse.
        </div>
      )}
      {pageError && (
        <ErrorAlert
          message={pageError}
          onRetry={() => {
            setLoading(true);
            void loadBug()
              .catch(() => undefined)
              .finally(() => setLoading(false));
          }}
        />
      )}

      <div className="grid items-start gap-4 md:grid-cols-2">
        <Card title="Descripción">
          <p className="whitespace-pre-wrap text-gray-800">{bug.description}</p>
          {bug.stepsToReproduce && (
            <div className="mt-5">
              <h2 className="mb-2 text-lg font-semibold">Pasos para reproducir</h2>
              <p className="whitespace-pre-wrap text-gray-800">{bug.stepsToReproduce}</p>
            </div>
          )}
        </Card>
        <Card title="Detalles">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="font-medium text-gray-600">Reportado por</dt>
              <dd><UserIdentity user={bug.reporter} /></dd>
            </div>
            <div>
              <dt className="font-medium text-gray-600">Asignado a</dt>
              <dd>{bug.assignee ? <UserIdentity user={bug.assignee} /> : 'Sin asignar'}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-600">Creado</dt>
              <dd>
                <time dateTime={bug.createdAt}>{formatDate(bug.createdAt)}</time>
              </dd>
            </div>
            <div>
              <dt className="font-medium text-gray-600">Actualizado</dt>
              <dd>
                <time dateTime={bug.updatedAt}>{formatDate(bug.updatedAt)}</time>
              </dd>
            </div>
            <div>
              <dt className="font-medium text-gray-600">Cerrado</dt>
              <dd>
                {bug.closedAt ? (
                  <time dateTime={bug.closedAt}>{formatDate(bug.closedAt)}</time>
                ) : (
                  '—'
                )}
              </dd>
            </div>
          </dl>
          {canAssign && (
            <div className="mt-5 space-y-3 border-t border-gray-200 pt-4">
              {usersError && (
                <ErrorAlert
                  message={usersError}
                  onRetry={() => {
                    setUsersError('');
                    api
                      .listUsers()
                      .then(setUsers)
                      .catch((error: unknown) => setUsersError(errorMessage(error)));
                  }}
                />
              )}
              <Select
                label="Responsable"
                options={assignOptions}
                value={selectedAssignee}
                onChange={(event) => setSelectedAssignee(event.target.value)}
              />
              {selectedAssigneeUser?.isAgent && (
                <div className="space-y-1 text-sm text-violet-900 dark:text-violet-100">
                  <UserIdentity user={selectedAssigneeUser} />
                  <p>El Agente IA analizará y corregirá este bug automáticamente. Un administrador debe revisar y cerrar.</p>
                </div>
              )}
              <Button
                type="button"
                loading={assigning}
                loadingText="Guardando…"
                disabled={selectedAssignee === String(bug.assignee?.id ?? '')}
                onClick={saveAssignee}
              >
                Guardar
              </Button>
            </div>
          )}
        </Card>
      </div>

      <Card title="Acciones de estado">
        {bug.status === 'ABIERTO' &&
          !bug.assignee &&
          statusActions.some((action) => action.target === 'EN_PROGRESO') && (
            <p className="mb-3 text-sm text-gray-600">Requiere un responsable asignado.</p>
          )}
        {statusActions.length ? (
          <div className="flex flex-wrap gap-3">
            {statusActions.map((action) => (
              <Button
                key={`${action.target}-${action.buttonLabel}`}
                type="button"
                variant={
                  action.kind === 'close'
                    ? 'danger'
                    : action.kind === 'normal'
                      ? 'primary'
                      : 'secondary'
                }
                disabled={changingStatus || assigning || postingComment || savingEdit}
                onClick={() => openStatusAction(action)}
              >
                {action.buttonLabel}
              </Button>
            ))}
          </div>
        ) : (
          <p className="text-gray-600">No tienes acciones disponibles para este bug.</p>
        )}
      </Card>

      <Card>
        <Tabs
          tabs={[
            { id: 'comments', label: `Comentarios (${comments.length})` },
            { id: 'history', label: 'Historial' },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
        />
        <TabPanel id="comments" active={activeTab === 'comments'}>
          {commentsError ? (
            <ErrorAlert message={commentsError} onRetry={() => void loadComments()} />
          ) : commentsLoading ? (
            <Spinner label="Cargando comentarios…" />
          ) : comments.length ? (
            <ol className="space-y-4">
              {comments.map((comment) => (
                <li
                  key={comment.id}
                  className={
                    comment.author.isAgent
                      ? 'rounded-md border border-violet-200 bg-violet-50 p-4 last:border-violet-200 dark:border-violet-500 dark:bg-violet-950/40'
                      : 'border-b border-gray-100 pb-4 last:border-0'
                  }
                >
                  <p className="flex flex-wrap items-center gap-1.5 text-sm text-gray-600">
                    <UserIdentity user={comment.author} /> ·{' '}
                    <time dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-gray-900">{comment.body}</p>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState title="Todavía no hay comentarios. Sé el primero en comentar." />
          )}
          {!commentClosedNotice && (
            <form
              onSubmit={addComment}
              noValidate
              className="mt-5 space-y-3 border-t border-gray-200 pt-4"
            >
              <Textarea
                label="Nuevo comentario"
                rows={4}
                maxLength={2000}
                value={newComment}
                error={newCommentError}
                hint={`${newComment.length} / 2000`}
                onChange={(event) => {
                  setNewComment(event.target.value);
                  setNewCommentError('');
                }}
              />
              <div className="flex justify-end">
                <Button
                  type="submit"
                  loading={postingComment}
                  loadingText="Enviando…"
                  disabled={changingStatus || assigning || savingEdit}
                >
                  Comentar
                </Button>
              </div>
            </form>
          )}
        </TabPanel>
        <TabPanel id="history" active={activeTab === 'history'}>
          {historyError ? (
            <ErrorAlert message={historyError} onRetry={() => void loadHistory()} />
          ) : historyLoading ? (
            <Spinner label="Cargando historial…" />
          ) : (
            <HistoryList history={history} users={users} />
          )}
        </TabPanel>
      </Card>

      <Modal
        title={
          pendingAction?.kind === 'close'
            ? 'Cerrar bug'
            : pendingAction?.kind === 'reopen'
              ? 'Reabrir bug'
              : 'Cambiar estado'
        }
        open={Boolean(pendingAction)}
        onClose={() => {
          if (!changingStatus) setPendingAction(null);
        }}
      >
        {pendingAction && (
          <form onSubmit={confirmStatusAction} noValidate className="space-y-4">
            {pendingAction.kind === 'normal' && (
              <p>
                ¿Cambiar el estado de {STATUS_LABELS[bug.status]} a{' '}
                {STATUS_LABELS[pendingAction.target]}?
              </p>
            )}
            {pendingAction.kind === 'close' && bug.status !== 'RESUELTO' && (
              <Textarea
                label="Motivo del cierre"
                required
                maxLength={2000}
                rows={4}
                value={actionComment}
                error={actionCommentError}
                onChange={(event) => {
                  setActionComment(event.target.value);
                  setActionCommentError('');
                }}
              />
            )}
            {pendingAction.kind === 'close' && bug.status === 'RESUELTO' && (
              <>
                <p>¿Cerrar este bug? No se podrá editar ni comentar hasta reabrirlo.</p>
                <Textarea
                  label="Comentario (opcional)"
                  maxLength={2000}
                  rows={4}
                  value={actionComment}
                  error={actionCommentError}
                  onChange={(event) => {
                    setActionComment(event.target.value);
                    setActionCommentError('');
                  }}
                />
              </>
            )}
            {pendingAction.kind === 'reopen' && (
              <>
                <p>¿Reabrir este bug? Volverá al estado Abierto.</p>
                <Textarea
                  label="Comentario (opcional)"
                  maxLength={2000}
                  rows={4}
                  value={actionComment}
                  error={actionCommentError}
                  onChange={(event) => {
                    setActionComment(event.target.value);
                    setActionCommentError('');
                  }}
                />
              </>
            )}
            {pendingAction.kind === 'normal' && (
              <Textarea
                label="Comentario (opcional)"
                maxLength={2000}
                rows={4}
                value={actionComment}
                error={actionCommentError}
                onChange={(event) => {
                  setActionComment(event.target.value);
                  setActionCommentError('');
                }}
              />
            )}
            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={changingStatus}
                onClick={() => setPendingAction(null)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant={pendingAction.kind === 'close' ? 'danger' : 'primary'}
                loading={changingStatus}
                loadingText="Guardando…"
              >
                {pendingAction.confirmLabel}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <EditBugModal
        open={editOpen}
        bug={bug}
        canEditPriority={Boolean(isAdmin)}
        saving={savingEdit}
        onClose={() => setEditOpen(false)}
        onSave={saveEdit}
      />
    </div>
  );
}

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, getFieldErrors } from '../api/client';
import type { CreateUserInput, Role, UpdateUserInput, User } from '../api/types';
import {
  Button,
  EmptyState,
  ErrorAlert,
  Input,
  Modal,
  Select,
  Spinner,
  Table,
  type TableColumn,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ROLE_LABELS } from '../utils/labels';
import { errorMessage } from '../utils/validation';

type UserField = keyof CreateUserInput;
type PendingUserChange =
  { kind: 'role'; user: User; role: Role } | { kind: 'deactivate'; user: User };

const INITIAL_FORM: CreateUserInput = { name: '', email: '', password: '', role: 'DEVELOPER' };
const ROLE_OPTIONS = [
  { value: 'DEVELOPER', label: 'Developer' },
  { value: 'ADMIN', label: 'Admin' },
];

function validateUser(values: CreateUserInput): Partial<Record<UserField, string>> {
  const errors: Partial<Record<UserField, string>> = {};
  const name = values.name.trim();
  const email = values.email.trim();
  if (!name) errors.name = 'El nombre es obligatorio.';
  else if (name.length < 2) errors.name = 'El nombre debe tener al menos 2 caracteres.';
  else if (name.length > 80) errors.name = 'El nombre no puede superar 80 caracteres.';
  if (!email) errors.email = 'El correo es obligatorio.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Ingresa un correo válido.';
  if (!values.password) errors.password = 'La contraseña es obligatoria.';
  else if (values.password.length < 8)
    errors.password = 'La contraseña debe tener al menos 8 caracteres.';
  else if (values.password.length > 128)
    errors.password = 'La contraseña no puede superar 128 caracteres.';
  if (!values.role) errors.role = 'Selecciona un rol.';
  return errors;
}

export function UserAdminPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [busyUsers, setBusyUsers] = useState<Record<number, boolean>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [formValues, setFormValues] = useState<CreateUserInput>(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<UserField, string>>>({});
  const [formError, setFormError] = useState('');
  const [pendingChange, setPendingChange] = useState<PendingUserChange | null>(null);

  useEffect(() => {
    document.title = 'Usuarios · BugPilot';
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setPageError('');
    try {
      setUsers(await api.listUsers());
    } catch (error) {
      setPageError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers, retryCount]);

  function updateFormField(field: UserField, value: string) {
    const next = { ...formValues, [field]: value } as CreateUserInput;
    setFormValues(next);
    if (formErrors[field])
      setFormErrors((current) => ({ ...current, [field]: validateUser(next)[field] }));
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateUser(formValues);
    setFormErrors(validation);
    setFormError('');
    if (Object.keys(validation).length) {
      const field = (['name', 'email', 'password', 'role'] as UserField[]).find(
        (key) => validation[key],
      );
      if (field) document.getElementById(`user-${field}`)?.focus();
      return;
    }
    setCreateLoading(true);
    try {
      await api.createUser({
        ...formValues,
        name: formValues.name.trim(),
        email: formValues.email.trim().toLowerCase(),
      });
      await loadUsers();
      setFormValues(INITIAL_FORM);
      setFormErrors({});
      setCreateOpen(false);
      showToast('success', 'Usuario creado correctamente.');
    } catch (error) {
      if (error instanceof ApiError && error.status === 400 && error.details) {
        setFormErrors((current) => ({ ...current, ...getFieldErrors(error.details) }));
        setFormError('Revisa los campos marcados.');
        const field = Object.keys(getFieldErrors(error.details))[0];
        if (field) requestAnimationFrame(() => document.getElementById(`user-${field}`)?.focus());
      } else if (error instanceof ApiError && error.code === 'EMAIL_IN_USE') {
        setFormErrors((current) => ({ ...current, email: error.message }));
      } else {
        showToast('error', errorMessage(error));
      }
    } finally {
      setCreateLoading(false);
    }
  }

  function setRowLoading(id: number, value: boolean) {
    setBusyUsers((current) => ({ ...current, [id]: value }));
  }

  async function updateUser(user: User, changes: UpdateUserInput, successMessage: string) {
    setRowLoading(user.id, true);
    try {
      const updated = await api.updateUser(user.id, changes);
      setUsers((current) =>
        current
          .map((item) => (item.id === updated.id ? updated : item))
          .sort((a, b) => a.name.localeCompare(b.name, 'es')),
      );
      setPendingChange(null);
      showToast('success', successMessage);
    } catch (error) {
      showToast('error', errorMessage(error));
    } finally {
      setRowLoading(user.id, false);
    }
  }

  async function confirmChange() {
    if (!pendingChange) return;
    if (pendingChange.kind === 'role') {
      await updateUser(pendingChange.user, { role: pendingChange.role }, 'Rol actualizado.');
    } else {
      await updateUser(pendingChange.user, { active: false }, 'Usuario desactivado.');
    }
  }

  const columns: TableColumn<User>[] = [
    {
      key: 'name',
      header: 'Nombre',
      render: (item) => (
        <span>
          {item.name}
          {item.id === currentUser?.id && <span className="ml-1 text-gray-600">(tú)</span>}
        </span>
      ),
    },
    { key: 'email', header: 'Correo', render: (item) => item.email },
    {
      key: 'role',
      header: 'Rol',
      render: (item) =>
        item.id === currentUser?.id ? (
          ROLE_LABELS[item.role]
        ) : (
          <Select
            label={`Rol de ${item.name}`}
            value={item.role}
            disabled={Boolean(busyUsers[item.id])}
            options={ROLE_OPTIONS}
            onChange={(event) =>
              setPendingChange({ kind: 'role', user: item, role: event.target.value as Role })
            }
          />
        ),
    },
    {
      key: 'active',
      header: 'Estado',
      render: (item) => (
        <span
          aria-label={`Estado: ${item.active ? 'Activo' : 'Inactivo'}`}
          className={`inline-flex items-center gap-1.5 rounded-badge px-2.5 py-1 text-xs font-semibold ${item.active ? 'bg-resolved-bg text-resolved' : 'bg-neutral-bg text-neutral'}`}
        >
          <span aria-hidden="true">●</span>
          {item.active ? 'Activo' : 'Inactivo'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      render: (item) =>
        item.id === currentUser?.id ? (
          <span className="text-gray-600">(tú)</span>
        ) : (
          <Button
            type="button"
            variant={item.active ? 'danger' : 'secondary'}
            loading={Boolean(busyUsers[item.id])}
            loadingText="Guardando…"
            onClick={() =>
              item.active
                ? setPendingChange({ kind: 'deactivate', user: item })
                : void updateUser(item, { active: true }, 'Usuario activado.')
            }
          >
            {item.active ? 'Desactivar' : 'Activar'}
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Usuarios</h1>
        <Button
          type="button"
          onClick={() => {
            setFormValues(INITIAL_FORM);
            setFormErrors({});
            setFormError('');
            setCreateOpen(true);
          }}
        >
          + Nuevo usuario
        </Button>
      </div>
      {pageError ? (
        <ErrorAlert message={pageError} onRetry={() => setRetryCount((count) => count + 1)} />
      ) : loading ? (
        <div aria-busy="true" className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
          <Spinner label="Cargando usuarios…" />
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              className="skeleton h-10"
            />
          ))}
        </div>
      ) : users.length ? (
        <Table
          caption="Usuarios registrados"
          columns={columns}
          rows={users}
          mobileTitleKey="name"
          mobileTitle={(item) => item.name}
        />
      ) : (
        <EmptyState title="No hay usuarios registrados." />
      )}

      <Modal
        title="Nuevo usuario"
        open={createOpen}
        onClose={() => {
          if (!createLoading) setCreateOpen(false);
        }}
      >
        {formError && (
          <p
            role="alert"
            className="mb-4 rounded-md border border-red-300 bg-red-50 p-3 text-red-800"
          >
            {formError}
          </p>
        )}
        <p className="mb-4 text-sm text-gray-600">Los campos con * son obligatorios.</p>
        <form onSubmit={createUser} noValidate className="space-y-4">
          <Input
            id="user-name"
            label="Nombre"
            required
            minLength={2}
            maxLength={80}
            value={formValues.name}
            error={formErrors.name}
            onChange={(event) => updateFormField('name', event.target.value)}
          />
          <Input
            id="user-email"
            label="Correo electrónico"
            type="email"
            required
            autoComplete="email"
            value={formValues.email}
            error={formErrors.email}
            onChange={(event) => updateFormField('email', event.target.value)}
          />
          <Input
            id="user-password"
            label="Contraseña"
            type="password"
            required
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            hint="Mínimo 8 caracteres."
            value={formValues.password}
            error={formErrors.password}
            onChange={(event) => updateFormField('password', event.target.value)}
          />
          <Select
            id="user-role"
            label="Rol"
            required
            options={ROLE_OPTIONS}
            value={formValues.role}
            error={formErrors.role}
            onChange={(event) => updateFormField('role', event.target.value)}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={createLoading}
              onClick={() => setCreateOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={createLoading} loadingText="Creando…">
              Crear
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        title="Confirmar cambio"
        open={Boolean(pendingChange)}
        onClose={() => {
          if (!pendingChange || !busyUsers[pendingChange.user.id]) setPendingChange(null);
        }}
      >
        {pendingChange && (
          <div className="space-y-5">
            <p>
              {pendingChange.kind === 'role'
                ? `¿Cambiar el rol de ${pendingChange.user.name} a ${ROLE_LABELS[pendingChange.role]}?`
                : `¿Desactivar a ${pendingChange.user.name}? No podrá iniciar sesión ni ser asignado a bugs.`}
            </p>
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="secondary"
                disabled={Boolean(busyUsers[pendingChange.user.id])}
                onClick={() => setPendingChange(null)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant={pendingChange.kind === 'deactivate' ? 'danger' : 'primary'}
                loading={Boolean(busyUsers[pendingChange.user.id])}
                loadingText="Guardando…"
                onClick={() => void confirmChange()}
              >
                {pendingChange.kind === 'deactivate' ? 'Desactivar' : 'Confirmar'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

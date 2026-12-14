import { Inbox } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import type { BugPriority, BugStatus } from '../api/types';
import { PRIORITY_LABELS, STATUS_LABELS } from '../utils/labels';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
  loadingText?: string;
};

const BUTTON_VARIANTS = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  secondary: 'border border-control bg-surface text-ink hover:bg-subtle',
  danger: 'border border-critical bg-critical-bg text-critical hover:brightness-95 dark:hover:brightness-110',
  ghost: 'text-muted hover:bg-subtle hover:text-ink',
};

export function Spinner({ label = 'Cargando…' }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-muted">
      <span
        aria-hidden="true"
        className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent motion-reduce:animate-none"
      />
      <span>{label}</span>
    </span>
  );
}

export function Button({
  variant = 'primary',
  loading = false,
  loadingText = 'Guardando…',
  disabled,
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`action disabled:cursor-not-allowed disabled:opacity-60 ${BUTTON_VARIANTS[variant]} ${className}`}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
        />
      )}
      {loading ? loadingText : children}
    </button>
  );
}

type FieldProps = { label: string; error?: string; hint?: string; required?: boolean; id?: string };
type InputProps = InputHTMLAttributes<HTMLInputElement> & FieldProps;

export function Input({ label, error, hint, required, id, className = '', ...props }: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = error ? `${fieldId}-error` : undefined;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  return (
    <div className="space-y-1">
      <label htmlFor={fieldId} className="block text-sm font-medium text-ink">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      <input
        {...props}
        id={fieldId}
        required={required}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={[errorId, hintId].filter(Boolean).join(' ') || undefined}
        className={`field shadow-sm ${error ? 'border-critical' : ''} ${className}`}
      />
      {hint && (
        <p id={hintId} className="text-sm text-gray-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function Textarea({
  label,
  error,
  hint,
  required,
  id,
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = error ? `${fieldId}-error` : undefined;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  return (
    <div className="space-y-1">
      <label htmlFor={fieldId} className="block text-sm font-medium text-ink">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      <textarea
        {...props}
        id={fieldId}
        required={required}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={[errorId, hintId].filter(Boolean).join(' ') || undefined}
        className={`field min-h-[6rem] shadow-sm ${error ? 'border-critical' : ''} ${className}`}
      />
      {hint && (
        <p id={hintId} className="text-sm text-gray-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  group?: string;
}

export function Select({
  label,
  error,
  hint,
  required,
  id,
  options,
  placeholder,
  className = '',
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> &
  FieldProps & { options: SelectOption[]; placeholder?: string }) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = error ? `${fieldId}-error` : undefined;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  return (
    <div className="space-y-1">
      <label htmlFor={fieldId} className="block text-sm font-medium text-ink">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      <select
        {...props}
        id={fieldId}
        required={required}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={[errorId, hintId].filter(Boolean).join(' ') || undefined}
        className={`field ${error ? 'border-critical' : ''} ${className}`}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options
          .filter((option) => !option.group)
          .map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        {[...new Set(options.flatMap((option) => (option.group ? [option.group] : [])))].map(
          (group) => (
            <optgroup key={group} label={group}>
              {options
                .filter((option) => option.group === group)
                .map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
            </optgroup>
          ),
        )}
      </select>
      {hint && (
        <p id={hintId} className="text-sm text-gray-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

const STATUS_CLASSES: Record<BugStatus, string> = {
  ABIERTO: 'bg-open-bg text-open',
  EN_PROGRESO: 'bg-progress-bg text-progress',
  RESUELTO: 'bg-resolved-bg text-resolved',
  CERRADO: 'bg-neutral-bg text-neutral',
};
const PRIORITY_CLASSES: Record<BugPriority, string> = {
  BAJA: 'bg-neutral-bg text-neutral',
  MEDIA: 'bg-warning-bg text-warning',
  ALTA: 'bg-high-bg text-high',
  CRITICA: 'bg-critical-bg font-semibold text-critical',
};

export function Badge({
  kind,
  value,
}: { kind: 'status'; value: BugStatus } | { kind: 'priority'; value: BugPriority }) {
  const isStatus = kind === 'status';
  const label = isStatus
    ? STATUS_LABELS[value as BugStatus]
    : PRIORITY_LABELS[value as BugPriority];
  const classes = `${isStatus ? 'rounded-full' : 'rounded-md'} ${isStatus ? STATUS_CLASSES[value as BugStatus] : PRIORITY_CLASSES[value as BugPriority]}`;
  return (
    <span
      aria-label={`${isStatus ? 'Estado' : 'Prioridad'}: ${label}`}
      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium ${classes}`}
    >
      {!isStatus && <span aria-hidden="true">●</span>}
      {label}
    </span>
  );
}

export function StatusBadge({ value }: { value: BugStatus }) {
  return <Badge kind="status" value={value} />;
}
export function PriorityBadge({ value }: { value: BugPriority }) {
  return <Badge kind="priority" value={value} />;
}

export function Card({
  title,
  children,
  className = '',
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel p-4 sm:p-5 ${className}`}>
      {title && <h2 className="mb-3 text-lg font-semibold text-ink">{title}</h2>}
      {children}
    </section>
  );
}

export interface TableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
}

export function Table<T extends { id: number }>({
  caption,
  columns,
  rows,
  mobileTitle,
  mobileTitleKey = 'title',
  mobileHiddenKeys = [],
  mobileDetails,
  busy = false,
}: {
  caption: string;
  columns: TableColumn<T>[];
  rows: T[];
  mobileTitle: (row: T) => ReactNode;
  mobileTitleKey?: string;
  mobileHiddenKeys?: string[];
  mobileDetails?: (row: T) => ReactNode;
  busy?: boolean;
}) {
  return (
    <div aria-busy={busy}>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b border-line bg-subtle text-muted">
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope="col" className="px-3 py-3 font-semibold">
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-subtle">
                {columns.map((column) => (
                  <td key={column.key} className="px-3 py-3 align-top">
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <article
            key={row.id}
            className="panel p-4"
          >
            <h3 className="font-semibold text-gray-900">{mobileTitle(row)}</h3>
            {mobileDetails && (
              <div className="mt-2 space-y-2 text-sm text-gray-700">{mobileDetails(row)}</div>
            )}
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              {columns
                .filter(
                  (column) =>
                    column.key !== mobileTitleKey && !mobileHiddenKeys.includes(column.key),
                )
                .map((column) => (
                  <div key={column.key}>
                    <dt className="text-gray-600">{column.header}</dt>
                    <dd>{column.render(row)}</dd>
                  </div>
                ))}
            </dl>
          </article>
        ))}
      </div>
    </div>
  );
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  title,
  open,
  onClose,
  children,
  className = 'max-w-lg',
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') onCloseRef.current();
      if (event.key !== 'Tab' || !dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previous?.focus();
    };
  }, [open]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`max-h-[calc(100vh-2rem)] w-full overflow-y-auto rounded-panel border border-line bg-surface p-5 shadow-overlay ${className}`}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-xl font-semibold">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            className="grid min-h-10 min-w-10 place-items-center rounded-control text-2xl text-muted hover:bg-subtle"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Tabs({
  tabs,
  activeTab,
  onChange,
}: {
  tabs: { id: string; label: string }[];
  activeTab: string;
  onChange: (id: string) => void;
}) {
  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const index = tabs.findIndex((tab) => tab.id === activeTab);
    const next =
      event.key === 'ArrowRight'
        ? (index + 1) % tabs.length
        : (index - 1 + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    document.getElementById(`tab-${tabs[next].id}`)?.focus();
  }
  return (
    <div
      role="tablist"
      aria-label="Contenido del bug"
      onKeyDown={onKeyDown}
      className="flex gap-2 border-b border-line"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          id={`tab-${tab.id}`}
          role="tab"
          type="button"
          aria-selected={activeTab === tab.id}
          aria-controls={`panel-${tab.id}`}
          tabIndex={activeTab === tab.id ? 0 : -1}
          onClick={() => onChange(tab.id)}
          className={`min-h-10 border-b-2 px-3 text-sm font-semibold transition-colors ${activeTab === tab.id ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'}`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({
  id,
  active,
  children,
}: {
  id: string;
  active: boolean;
  children: ReactNode;
}) {
  return active ? (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className="pt-4">
      {children}
    </div>
  ) : null;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-panel border border-dashed border-line bg-surface p-8 text-center">
      <div aria-hidden="true" className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-subtle text-muted">
        <Inbox size={24} strokeWidth={1.8} />
      </div>
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      {description && <p className="mt-1 text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorAlert({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-critical bg-critical-bg p-4 text-critical"
    >
      <p>{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  );
}

export function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm text-red-700">
      {children}
    </p>
  );
}

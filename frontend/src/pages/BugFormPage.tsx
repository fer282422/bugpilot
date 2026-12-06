import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, api, getFieldErrors } from '../api/client';
import type { BugPriority } from '../api/types';
import { Button, ErrorAlert, Input, Modal, Select, Textarea } from '../components/ui';
import { useToast } from '../context/ToastContext';
import {
  errorMessage,
  validateBug,
  type BugFormField,
  type BugFormValues,
} from '../utils/validation';

const PRIORITY_OPTIONS = [
  { value: 'BAJA', label: 'Baja' },
  { value: 'MEDIA', label: 'Media' },
  { value: 'ALTA', label: 'Alta' },
  { value: 'CRITICA', label: 'Crítica' },
];

const INITIAL_VALUES: BugFormValues = {
  title: '',
  description: '',
  stepsToReproduce: '',
  priority: '',
};

export function BugFormPage() {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState<Partial<Record<BugFormField, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<BugFormField, boolean>>>({});
  const [requestError, setRequestError] = useState('');
  const [loading, setLoading] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    document.title = 'Nuevo bug · BugPilot';
  }, []);

  function changeField(field: BugFormField, value: string) {
    const next = { ...values, [field]: value };
    setValues(next);
    if (touched[field] || errors[field])
      setErrors((current) => ({ ...current, [field]: validateBug(next)[field] }));
  }

  function blurField(field: BugFormField) {
    setTouched((current) => ({ ...current, [field]: true }));
    setErrors((current) => ({ ...current, [field]: validateBug(values)[field] }));
  }

  function goBack() {
    if (values.title || values.description || values.stepsToReproduce || values.priority)
      setDiscardOpen(true);
    else navigate('/bugs');
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateBug(values);
    setErrors(validation);
    setTouched({ title: true, description: true, stepsToReproduce: true, priority: true });
    setRequestError('');
    const firstInvalid = (
      ['title', 'description', 'priority', 'stepsToReproduce'] as BugFormField[]
    ).find((field) => validation[field]);
    if (firstInvalid) {
      document.getElementById(`bug-${firstInvalid}`)?.focus();
      return;
    }
    setLoading(true);
    try {
      const created = await api.createBug({
        title: values.title.trim(),
        description: values.description.trim(),
        stepsToReproduce: values.stepsToReproduce.trim() || null,
        priority: values.priority as BugPriority,
      });
      showToast('success', 'Bug creado correctamente.');
      navigate(`/bugs/${created.id}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 400 && error.details) {
        const fieldErrors = getFieldErrors(error.details);
        setErrors((current) => ({ ...current, ...fieldErrors }));
        setRequestError('Revisa los campos marcados.');
        const firstField = Object.keys(fieldErrors)[0];
        if (firstField)
          requestAnimationFrame(() => document.getElementById(`bug-${firstField}`)?.focus());
      } else {
        setRequestError(errorMessage(error));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <Link
        to="/bugs"
        className="inline-flex min-h-10 items-center text-sm font-medium text-blue-800 underline"
      >
        ‹ Volver a bugs
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">Nuevo bug</h1>
        <p className="mt-2 text-sm text-gray-600">Los campos con * son obligatorios.</p>
      </div>
      {requestError && <ErrorAlert message={requestError} />}
      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-4 rounded-lg border border-gray-200 bg-white p-5 shadow-sm"
      >
        <Input
          id="bug-title"
          label="Título"
          required
          maxLength={120}
          value={values.title}
          error={errors.title}
          hint={`${values.title.length} / 120`}
          onChange={(event) => changeField('title', event.target.value)}
          onBlur={() => blurField('title')}
        />
        <Textarea
          id="bug-description"
          label="Descripción"
          required
          rows={6}
          maxLength={5000}
          value={values.description}
          error={errors.description}
          onChange={(event) => changeField('description', event.target.value)}
          onBlur={() => blurField('description')}
        />
        <Textarea
          id="bug-stepsToReproduce"
          label="Pasos para reproducir"
          rows={4}
          maxLength={5000}
          value={values.stepsToReproduce}
          error={errors.stepsToReproduce}
          onChange={(event) => changeField('stepsToReproduce', event.target.value)}
          onBlur={() => blurField('stepsToReproduce')}
        />
        <Select
          id="bug-priority"
          label="Prioridad"
          required
          options={PRIORITY_OPTIONS}
          placeholder="Selecciona una prioridad"
          value={values.priority}
          error={errors.priority}
          onChange={(event) => changeField('priority', event.target.value)}
          onBlur={() => blurField('priority')}
        />
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={goBack} disabled={loading}>
            Cancelar
          </Button>
          <Button type="submit" loading={loading} loadingText="Creando…">
            Crear bug
          </Button>
        </div>
      </form>
      <Modal title="Descartar cambios" open={discardOpen} onClose={() => setDiscardOpen(false)}>
        <p>¿Descartar los cambios? Lo que escribiste se perderá.</p>
        <div className="mt-5 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={() => setDiscardOpen(false)}>
            Seguir editando
          </Button>
          <Button type="button" variant="danger" onClick={() => navigate('/bugs')}>
            Descartar
          </Button>
        </div>
      </Modal>
    </div>
  );
}

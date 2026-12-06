import type { BugPriority } from '../api/types';

export interface BugFormValues {
  title: string;
  description: string;
  stepsToReproduce: string;
  priority: BugPriority | '';
}

export type BugFormField = keyof BugFormValues;

export function validateBug(values: BugFormValues): Partial<Record<BugFormField, string>> {
  const errors: Partial<Record<BugFormField, string>> = {};
  const title = values.title.trim();
  const description = values.description.trim();
  if (!title) errors.title = 'El título es obligatorio.';
  else if (title.length < 5) errors.title = 'El título debe tener al menos 5 caracteres.';
  else if (title.length > 120) errors.title = 'El título no puede superar 120 caracteres.';
  if (!description) errors.description = 'La descripción es obligatoria.';
  else if (description.length < 10)
    errors.description = 'La descripción debe tener al menos 10 caracteres.';
  else if (description.length > 5000)
    errors.description = 'La descripción no puede superar 5000 caracteres.';
  if (!values.priority) errors.priority = 'Selecciona una prioridad.';
  if (values.stepsToReproduce.length > 5000)
    errors.stepsToReproduce = 'Los pasos no pueden superar 5000 caracteres.';
  return errors;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
}

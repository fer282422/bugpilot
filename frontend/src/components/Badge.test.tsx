import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PriorityBadge, StatusBadge } from './ui';

describe('badges', () => {
  it('muestra el estado legible y accesible', () => {
    render(<StatusBadge value="EN_PROGRESO" />);
    expect(screen.getByLabelText('Estado: En progreso')).toBeInTheDocument();
    expect(screen.getByText('En progreso')).toBeInTheDocument();
  });

  it('muestra la prioridad legible y accesible', () => {
    render(<PriorityBadge value="CRITICA" />);
    expect(screen.getByLabelText('Prioridad: Crítica')).toBeInTheDocument();
    expect(screen.getByText('Crítica')).toBeInTheDocument();
  });
});

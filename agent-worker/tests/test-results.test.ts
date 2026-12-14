import { describe, expect, it } from 'vitest';
import { assertBugRegressionPassed } from '../src/test-results.js';

function report(title: string, status: string, unrelatedStatus = 'skipped'): string {
  return JSON.stringify({
    testResults: [{
      assertionResults: [
        { title, status },
        { title: 'bug plantado: otra regresión no relacionada', status: unrelatedStatus },
      ],
    }],
  });
}

describe('validación del reporte JSON de Vitest', () => {
  it('requiere que la prueba del bug haya pasado aunque otras regresiones sigan omitidas', () => {
    expect(() => assertBugRegressionPassed(
      report('bug plantado: escapa el término HTML reflejado', 'passed'),
      'La búsqueda refleja HTML del término sin escapar',
    )).not.toThrow();
  });

  it('falla si la prueba de regresión correspondiente sigue omitida', () => {
    expect(() => assertBugRegressionPassed(
      report('bug plantado: aplica una vez el cupón y redondea a dos decimales', 'skipped'),
      'El cupón de bienvenida se aplica dos veces al total del carrito',
    )).toThrow('no pasó (estado: skipped)');
  });

  it('falla si no encuentra una prueba de regresión correspondiente', () => {
    expect(() => assertBugRegressionPassed(
      report('bug plantado: exige sesión antes de devolver datos de clientes', 'passed'),
      'Un error distinto sin relación con la regresión',
    )).toThrow('No se encontró una prueba de regresión');
  });
});

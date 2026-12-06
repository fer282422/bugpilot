import { describe, expect, it } from 'vitest';
import { BUG_STATUS, type BugStatus } from '../../constants';
import { getTransition, isValidTransition } from '../../modules/bugs/bug-status';

const expected: Record<string, boolean> = {
  'ABIERTO:EN_PROGRESO': true,
  'ABIERTO:CERRADO': true,
  'EN_PROGRESO:RESUELTO': true,
  'EN_PROGRESO:CERRADO': true,
  'RESUELTO:EN_PROGRESO': true,
  'RESUELTO:CERRADO': true,
  'CERRADO:ABIERTO': true,
};

describe('status transition table', () => {
  it.each(BUG_STATUS.flatMap((from) => BUG_STATUS.map((to) => [from, to] as const)))(
    '%s -> %s is classified against the complete table',
    (from, to) => {
      const valid = expected[`${from}:${to}`] ?? false;
      expect(isValidTransition(from, to)).toBe(valid);
      expect(Boolean(getTransition(from, to))).toBe(valid);
    },
  );

  it('marks every allowed transition with its role and input requirements', () => {
    const requirements: Array<[BugStatus, BugStatus, boolean, boolean, boolean]> = [
      ['ABIERTO', 'EN_PROGRESO', false, true, false],
      ['EN_PROGRESO', 'RESUELTO', false, false, false],
      ['RESUELTO', 'EN_PROGRESO', false, true, false],
      ['RESUELTO', 'CERRADO', true, false, false],
      ['ABIERTO', 'CERRADO', true, false, true],
      ['EN_PROGRESO', 'CERRADO', true, false, true],
      ['CERRADO', 'ABIERTO', true, false, false],
    ];
    for (const [from, to, adminOnly, requiresAssignee, requiresComment] of requirements) {
      expect(getTransition(from, to)).toMatchObject({ from, to, adminOnly, requiresAssignee, requiresComment });
    }
  });
});

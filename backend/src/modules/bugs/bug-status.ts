import type { BugStatus } from '../../constants';

export interface StatusTransition {
  from: BugStatus;
  to: BugStatus;
  adminOnly: boolean;
  requiresAssignee: boolean;
  requiresComment: boolean;
}

export const STATUS_TRANSITIONS: readonly StatusTransition[] = [
  { from: 'ABIERTO', to: 'EN_PROGRESO', adminOnly: false, requiresAssignee: true, requiresComment: false },
  { from: 'EN_PROGRESO', to: 'RESUELTO', adminOnly: false, requiresAssignee: false, requiresComment: false },
  { from: 'RESUELTO', to: 'EN_PROGRESO', adminOnly: false, requiresAssignee: true, requiresComment: false },
  { from: 'RESUELTO', to: 'CERRADO', adminOnly: true, requiresAssignee: false, requiresComment: false },
  { from: 'ABIERTO', to: 'CERRADO', adminOnly: true, requiresAssignee: false, requiresComment: true },
  { from: 'EN_PROGRESO', to: 'CERRADO', adminOnly: true, requiresAssignee: false, requiresComment: true },
  { from: 'CERRADO', to: 'ABIERTO', adminOnly: true, requiresAssignee: false, requiresComment: false },
];

export function getTransition(from: BugStatus, to: BugStatus): StatusTransition | undefined {
  return STATUS_TRANSITIONS.find((transition) => transition.from === from && transition.to === to);
}

export function isValidTransition(from: BugStatus, to: BugStatus): boolean {
  return getTransition(from, to) !== undefined;
}

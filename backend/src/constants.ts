export const ROLES = ['ADMIN', 'DEVELOPER'] as const;
export const BUG_STATUS = ['ABIERTO', 'EN_PROGRESO', 'RESUELTO', 'CERRADO'] as const;
export const BUG_PRIORITY = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'] as const;

export type Role = (typeof ROLES)[number];
export type BugStatus = (typeof BUG_STATUS)[number];
export type BugPriority = (typeof BUG_PRIORITY)[number];

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  isAgent: boolean;
  createdAt: Date;
}

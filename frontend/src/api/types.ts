export const ROLES = ['ADMIN', 'DEVELOPER'] as const;
export type Role = (typeof ROLES)[number];

export const BUG_STATUSES = ['ABIERTO', 'EN_PROGRESO', 'RESUELTO', 'CERRADO'] as const;
export type BugStatus = (typeof BUG_STATUSES)[number];

export const BUG_PRIORITIES = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'] as const;
export type BugPriority = (typeof BUG_PRIORITIES)[number];

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  isAgent: boolean;
  createdAt: string;
}

export type UserRef = Pick<User, 'id' | 'name' | 'email' | 'isAgent'>;

export interface Bug {
  id: number;
  title: string;
  status: BugStatus;
  priority: BugPriority;
  reporter: UserRef;
  assignee: UserRef | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}

export interface BugDetail extends Bug {
  description: string;
  stepsToReproduce: string | null;
}

export interface Comment {
  id: number;
  bugId: number;
  body: string;
  author: UserRef;
  createdAt: string;
}

export type HistoryField =
  'status' | 'priority' | 'assigneeId' | 'title' | 'description' | 'stepsToReproduce';

export interface HistoryEntry {
  id: number;
  bugId: number;
  field: HistoryField | (string & {});
  oldValue: string | null;
  newValue: string | null;
  user: UserRef;
  createdAt: string;
}

export interface PaginatedBugs {
  data: Bug[];
  page: number;
  pageSize: number;
  total: number;
}

export interface DashboardSummary {
  total: number;
  byStatus: Record<BugStatus, number>;
  byPriority: Record<BugPriority, number>;
  openCritical: number;
  assignedToMe: number;
  recent: Bug[];
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: ValidationIssue[] | Record<string, unknown>;
  };
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface CreateBugInput {
  title: string;
  description: string;
  stepsToReproduce?: string | null;
  priority: BugPriority;
}

export interface UpdateBugInput {
  title?: string;
  description?: string;
  stepsToReproduce?: string | null;
  priority?: BugPriority;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: Role;
}

export interface UpdateUserInput {
  name?: string;
  role?: Role;
  active?: boolean;
}

export interface BugListParams {
  status?: BugStatus;
  priority?: BugPriority;
  assigneeId?: number;
  reporterId?: number;
  q?: string;
  page?: number;
  pageSize?: number;
  sort?: 'createdAt' | '-createdAt' | 'updatedAt' | '-updatedAt';
}

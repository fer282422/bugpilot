import { prisma } from '../../config/prisma';
import { BUG_PRIORITY, BUG_STATUS, type AuthUser } from '../../constants';
import type { Prisma } from '@prisma/client';

const bugInclude = {
  reporter: { select: { id: true, name: true, email: true, isAgent: true } },
  assignee: { select: { id: true, name: true, email: true, isAgent: true } },
} satisfies Prisma.BugInclude;

export async function getDashboardSummary(user: AuthUser) {
  // RD-05: incluir cada valor del catálogo y aplicar filtros de abiertos/asignados a la sesión.
  const [total, statuses, priorities, openCritical, assignedToMe, recent] = await Promise.all([
    prisma.bug.count(),
    prisma.bug.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.bug.groupBy({ by: ['priority'], _count: { _all: true } }),
    prisma.bug.count({ where: { priority: 'CRITICA', status: { in: ['ABIERTO', 'EN_PROGRESO'] } } }),
    prisma.bug.count({ where: { assigneeId: user.id, status: { not: 'CERRADO' } } }),
    prisma.bug.findMany({
      take: 5,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: bugInclude,
    }),
  ]);
  const byStatus = Object.fromEntries(BUG_STATUS.map((status) => [status, 0])) as Record<
    (typeof BUG_STATUS)[number],
    number
  >;
  const byPriority = Object.fromEntries(BUG_PRIORITY.map((priority) => [priority, 0])) as Record<
    (typeof BUG_PRIORITY)[number],
    number
  >;
  for (const entry of statuses) {
    if (entry.status in byStatus) byStatus[entry.status as keyof typeof byStatus] = entry._count._all;
  }
  for (const entry of priorities) {
    if (entry.priority in byPriority) {
      byPriority[entry.priority as keyof typeof byPriority] = entry._count._all;
    }
  }
  return { total, byStatus, byPriority, openCritical, assignedToMe, recent };
}

import { prisma } from '../../config/prisma';
import { AppError } from '../../errors/AppError';

export async function listHistory(bugId: number) {
  const bug = await prisma.bug.findUnique({ where: { id: bugId }, select: { id: true } });
  if (!bug) throw new AppError(404, 'NOT_FOUND', 'Bug no encontrado');
  // RN-10: historial inmutable, solo lectura, en orden cronológico estable.
  return prisma.bugHistory.findMany({
    where: { bugId },
    include: { user: { select: { id: true, name: true, email: true, isAgent: true } } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
}

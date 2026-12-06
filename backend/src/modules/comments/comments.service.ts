import { prisma } from '../../config/prisma';
import { AppError } from '../../errors/AppError';
import type { CreateCommentInput } from './comments.schemas';

const commentInclude = {
  author: { select: { id: true, name: true, email: true } },
};

export async function listComments(bugId: number) {
  const bug = await prisma.bug.findUnique({ where: { id: bugId }, select: { id: true } });
  if (!bug) throw new AppError(404, 'NOT_FOUND', 'Bug no encontrado');
  return prisma.comment.findMany({
    where: { bugId },
    include: commentInclude,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
}

export async function createComment(bugId: number, authorId: number, input: CreateCommentInput) {
  return prisma.$transaction(async (tx) => {
    const bug = await tx.bug.findUnique({ where: { id: bugId }, select: { id: true, status: true } });
    if (!bug) throw new AppError(404, 'NOT_FOUND', 'Bug no encontrado');
    // RN-09, RN-11: cualquier usuario activo comenta bugs abiertos; los comentarios son inmutables.
    if (bug.status === 'CERRADO') {
      throw new AppError(409, 'BUG_CLOSED', 'El bug está cerrado; reábrelo para comentar');
    }
    return tx.comment.create({
      data: { bugId, authorId, body: input.body },
      include: commentInclude,
    });
  });
}

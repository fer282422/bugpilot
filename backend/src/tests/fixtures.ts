import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Bug, User } from '@prisma/client';
import { config } from '../config/env';
import { prisma } from '../config/prisma';

export async function resetDatabase() {
  await prisma.bugHistory.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.bug.deleteMany();
  await prisma.user.deleteMany();
}

export async function makeUser(
  overrides: Partial<Pick<User, 'name' | 'email' | 'role' | 'active' | 'isAgent'>> = {},
) {
  const index = await prisma.user.count();
  return prisma.user.create({
    data: {
      name: overrides.name ?? `User ${index}`,
      email: overrides.email ?? `user${index}@bugpilot.dev`,
      role: overrides.role ?? 'DEVELOPER',
      active: overrides.active ?? true,
      isAgent: overrides.isAgent ?? false,
      passwordHash: await bcrypt.hash('TestPass123!', 4),
    },
  });
}

export function tokenFor(user: Pick<User, 'id' | 'role'>) {
  return jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, { expiresIn: '8h' });
}

export async function makeBug(
  reporterId: number,
  overrides: Partial<Pick<Bug, 'title' | 'description' | 'stepsToReproduce' | 'status' | 'priority' | 'assigneeId' | 'closedAt' | 'createdAt' | 'updatedAt'>> = {},
) {
  return prisma.bug.create({
    data: {
      title: overrides.title ?? 'A sample bug title',
      description: overrides.description ?? 'A sufficiently long description for the bug.',
      stepsToReproduce: overrides.stepsToReproduce ?? null,
      status: overrides.status ?? 'ABIERTO',
      priority: overrides.priority ?? 'MEDIA',
      reporterId,
      assigneeId: overrides.assigneeId ?? null,
      closedAt: overrides.closedAt ?? null,
      ...(overrides.createdAt ? { createdAt: overrides.createdAt } : {}),
      ...(overrides.updatedAt ? { updatedAt: overrides.updatedAt } : {}),
    },
  });
}

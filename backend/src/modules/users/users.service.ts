import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma';
import { AppError } from '../../errors/AppError';
import type { AuthUser } from '../../constants';
import type { CreateUserInput, UpdateUserInput } from './users.schemas';

function publicUser(user: {
  id: number;
  name: string;
  email: string;
  role: string;
  active: boolean;
  isAgent: boolean;
  createdAt: Date;
  passwordHash: string;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
    isAgent: user.isAgent,
    createdAt: user.createdAt,
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

export async function listUsers(active?: boolean) {
  // RN-01: la API solo devuelve campos públicos y nunca expone passwordHash.
  const users = await prisma.user.findMany({
    where: active === undefined ? undefined : { active },
    orderBy: { name: 'asc' },
  });
  return users.map(publicUser);
}

export async function createUser(input: CreateUserInput) {
  // RN-01, RN-13, RN-15: la creación es solo ADMIN; los usuarios API no son agentes.
  const passwordHash = await bcrypt.hash(input.password, 10);
  try {
    const user = await prisma.user.create({
      data: { name: input.name, email: input.email, passwordHash, role: input.role, active: true, isAgent: false },
    });
    return publicUser(user);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new AppError(409, 'EMAIL_IN_USE', 'El email ya está registrado');
    }
    throw error;
  }
}

export async function updateUser(actor: AuthUser, id: number, input: UpdateUserInput) {
  // RN-01: no se borran usuarios; solo se modifica su perfil, rol o estado activo.
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw new AppError(404, 'NOT_FOUND', 'Usuario no encontrado');

  // RN-15: la cuenta sistema conserva su rol DEVELOPER.
  if (target.isAgent && input.role !== undefined && input.role !== target.role) {
    throw new AppError(409, 'AGENT_IMMUTABLE', 'La identidad del Agente IA es administrada por el sistema');
  }

  // RN-01: un ADMIN no puede desactivarse ni quitarse el rol de ADMIN a sí mismo.
  if (actor.id === target.id && (input.active === false || input.role === 'DEVELOPER')) {
    throw new AppError(409, 'SELF_MODIFICATION', 'No puedes desactivarte ni quitarte el rol ADMIN');
  }

  const user = await prisma.user.update({ where: { id }, data: input });
  return publicUser(user);
}

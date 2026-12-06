import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../../config/env';
import { prisma } from '../../config/prisma';
import { AppError } from '../../errors/AppError';
import type { LoginInput } from './auth.schemas';

export async function login(input: LoginInput) {
  // RN-13: comparar el hash bcrypt y emitir un JWT con expiración de ocho horas.
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Credenciales inválidas');
  }
  // RN-02: una cuenta inactiva no obtiene sesión.
  if (!user.active) {
    throw new AppError(403, 'USER_INACTIVE', 'El usuario está desactivado');
  }

  const token = jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, {
    expiresIn: '8h',
  });
  const publicUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
    createdAt: user.createdAt,
  };
  return { token, user: publicUser };
}

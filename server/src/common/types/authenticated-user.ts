import type { Request } from 'express';
import type { Role } from '../../generated/prisma/enums';

/** Contenido del JWT que firma la API. */
export interface JwtPayload {
  sub: number;
  username: string;
  role: Role;
}

/** Usuario autenticado que JwtAuthGuard deja en request.user. */
export interface AuthenticatedUser {
  id: number;
  username: string;
  role: Role;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

import type { Role } from '../generated/prisma/enums';

/**
 * Usuarios que crea la carga inicial (credenciales que pide la prueba).
 * SOLO para desarrollo local: en un entorno real se crean con contraseñas propias.
 * Se guardan con hash bcrypt; si el usuario ya existe no se modifica.
 */
export const SEED_USERS: ReadonlyArray<{
  username: string;
  password: string;
  role: Role;
}> = [
  { username: 'admin@prueba.local', password: 'Admin123!', role: 'admin' },
  {
    username: 'manager@prueba.local',
    password: 'Manager123!',
    role: 'manager',
  },
];

export const BCRYPT_ROUNDS = 10;

import type { AuthenticatedUser } from '../../common/types/authenticated-user';

export class LoginResponseDto {
  accessToken!: string;
  tokenType!: 'Bearer';
  expiresIn!: string;
  user!: AuthenticatedUser;
}

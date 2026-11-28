import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Trim } from '../../common/validation/transforms';

// Los decoradores se evalúan de abajo hacia arriba (ver CreateProductDto).
export class LoginDto {
  @MaxLength(50, { message: 'El usuario no puede superar los 50 caracteres' })
  @IsString({ message: 'El usuario debe ser texto' })
  @IsNotEmpty({ message: 'El usuario es obligatorio' })
  @Trim()
  username!: string;

  // bcrypt solo usa los primeros 72 bytes.
  @MaxLength(72, {
    message: 'La contraseña no puede superar los 72 caracteres',
  })
  @IsString({ message: 'La contraseña debe ser texto' })
  @IsNotEmpty({ message: 'La contraseña es obligatoria' })
  password!: string;
}

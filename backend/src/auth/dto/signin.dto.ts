import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { EMAIL_MAX, PASSWORD_MAX, trimLowercase } from '../../common/validation.js';

export class SigninDto {
  @Transform(trimLowercase)
  @IsEmail()
  @MaxLength(EMAIL_MAX)
  email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(PASSWORD_MAX)
  password: string;
}

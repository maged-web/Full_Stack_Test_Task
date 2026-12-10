import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';
import {
  EMAIL_MAX, NAME_MAX, NAME_MIN, PASSWORD_REGEX, trim, trimLowercase,
} from '../../common/validation.js';

export class SignupDto {
  @Transform(trimLowercase)
  @IsEmail()
  @MaxLength(EMAIL_MAX)
  email: string;

  @Transform(trim)
  @IsString()
  @Length(NAME_MIN, NAME_MAX)
  name: string;

  @IsString()
  @Matches(PASSWORD_REGEX, {
    message: 'password must be 8-64 characters with at least one letter, one number and one special character',
  })
  password: string;
}

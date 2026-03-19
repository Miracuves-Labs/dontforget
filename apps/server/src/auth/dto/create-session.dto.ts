import { IsString, IsEnum, IsNotEmpty, IsOptional } from 'class-validator';

export enum AuthProvider {
  APPLE = 'apple',
  GOOGLE = 'google',
}

export class CreateSessionDto {
  @IsEnum(AuthProvider)
  @IsNotEmpty()
  provider!: AuthProvider;

  @IsString()
  @IsNotEmpty()
  token!: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  name?: string;
}
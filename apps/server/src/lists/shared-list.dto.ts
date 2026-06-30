import { IsArray, IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateSharedListDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  memberUserIds?: string[];
}

export class UpdateSharedListDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  archived?: boolean;
}

export class AddSharedListMemberDto {
  @IsString()
  userId!: string;

  @IsOptional()
  @IsString()
  role?: 'owner' | 'editor' | 'viewer';
}

export class SharedListDeepLinkDto {
  @IsString()
  listId!: string;
}

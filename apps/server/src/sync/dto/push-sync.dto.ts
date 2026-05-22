import { IsArray, IsString, IsOptional, ValidateNested, IsDateString, IsBoolean, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class SyncListDto {
  @IsString()
  id!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsString()
  emoji?: string;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;

  @IsDateString()
  createdAt!: string;

  @IsDateString()
  updatedAt!: string;

  @IsBoolean()
  isDeleted!: boolean;
}

export class SyncTaskDto {
  @IsString()
  id!: string;

  @IsString()
  listId!: string;

  @IsOptional()
  @IsString()
  parentId?: string;

  @IsString()
  content!: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsBoolean()
  completed!: boolean;

  @IsOptional()
  @IsDateString()
  completedAt?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsNumber()
  priority?: number;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;

  @IsOptional()
  @IsNumber()
  duration?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  urls?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tagIds?: string[];

  @IsDateString()
  createdAt!: string;

  @IsDateString()
  updatedAt!: string;

  @IsBoolean()
  isDeleted!: boolean;
}

export class SyncReminderDto {
  @IsString()
  id!: string;

  @IsString()
  taskId!: string;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsNumber()
  locationLatitude?: number;

  @IsOptional()
  @IsNumber()
  locationLongitude?: number;

  @IsOptional()
  @IsNumber()
  locationRadius?: number;

  @IsOptional()
  @IsString()
  locationName?: string;

  @IsBoolean()
  isActive!: boolean;

  @IsDateString()
  createdAt!: string;

  @IsDateString()
  updatedAt!: string;

  @IsBoolean()
  isDeleted!: boolean;
}

export class PushSyncDto {
  @IsString()
  deviceId!: string;

  @IsOptional()
  @IsString()
  platform?: string;

  @IsOptional()
  @IsString()
  pushToken?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncListDto)
  lists!: SyncListDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncTaskDto)
  tasks!: SyncTaskDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncReminderDto)
  reminders!: SyncReminderDto[];

  @IsOptional()
  @IsDateString()
  lastSyncAt?: string;
}

import { z } from 'zod';
import { ulid } from 'ulid';
import type { ISODateTime } from './types';
import { ISODateTimeSchema } from './types';

/**
 * ULID Schema and Type
 */
export const ULIDSchema = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, 'Invalid ULID format');
export type ULID = z.infer<typeof ULIDSchema>;

/**
 * Generate a new ULID
 */
export const generateULID = (): ULID => ulid() as ULID;

/**
 * Task Status
 */
export const TaskStatusSchema = z.enum(['pending', 'done', 'snoozed']);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

/**
 * Task Priority (0=low, 1=normal, 2=high)
 */
export const TaskPrioritySchema = z.number().int().min(0).max(2);
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;

/**
 * Reminder Type
 */
export const ReminderTypeSchema = z.enum(['time', 'location']);
export type ReminderType = z.infer<typeof ReminderTypeSchema>;

/**
 * Device Platform
 */
export const DevicePlatformSchema = z.enum(['ios', 'android']);
export type DevicePlatform = z.infer<typeof DevicePlatformSchema>;

/**
 * IANA Timezone Schema
 */
export const TimezoneSchema = z.string().min(1);
export type Timezone = z.infer<typeof TimezoneSchema>;

/**
 * User Entity
 */
export const UserSchema = z.object({
  id: ULIDSchema,
  tz: TimezoneSchema,
  createdAt: ISODateTimeSchema,
});
export type User = z.infer<typeof UserSchema>;

/**
 * List Entity
 */
export const ListSchema = z.object({
  id: ULIDSchema,
  userId: ULIDSchema,
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  color: z.string().optional(),
  emoji: z.string().optional(),
  sortOrder: z.number().default(0),
  createdAt: ISODateTimeSchema,
  updatedAt: ISODateTimeSchema,
});
export type List = z.infer<typeof ListSchema>;

/**
 * Task Entity
 */
export const TaskSchema = z.object({
  id: ULIDSchema,
  userId: ULIDSchema,
  listId: ULIDSchema.optional(),
  parentId: ULIDSchema.optional(),
  title: z.string().min(1).max(500),
  notes: z.string().max(2000).optional(),
  status: TaskStatusSchema,
  priority: TaskPrioritySchema,
  sortOrder: z.number().default(0),
  duration: z.number().int().optional(),
  urls: z.array(z.string().url()).optional(),
  tagIds: z.array(z.string()).optional(),
  createdAt: ISODateTimeSchema,
  updatedAt: ISODateTimeSchema,
});
export type Task = z.infer<typeof TaskSchema>;

/**
 * Reminder Entity
 */
export const ReminderSchema = z.object({
  id: ULIDSchema,
  taskId: ULIDSchema,
  type: ReminderTypeSchema,
  whenTs: ISODateTimeSchema,
  repeatRule: z.string().optional(), // iCal RRULE format
  geoLat: z.number().optional(),
  geoLng: z.number().optional(),
  radiusM: z.number().int().min(10).max(10000).optional(),
  lastFiredTs: ISODateTimeSchema.optional(),
  nextFireTs: ISODateTimeSchema,
  shiftedByQuietHours: z.boolean().optional(),
  lastShiftReason: z.string().optional(),
  notificationId: z.string().optional(), // Platform notification ID for cancellation
  createdAt: ISODateTimeSchema,
  updatedAt: ISODateTimeSchema,
});
export type Reminder = z.infer<typeof ReminderSchema>;

/**
 * Device Entity
 */
export const DeviceSchema = z.object({
  id: ULIDSchema,
  userId: ULIDSchema,
  platform: DevicePlatformSchema.optional(),
  pushToken: z.string().optional(),
  lastSeenAt: ISODateTimeSchema,
});
export type Device = z.infer<typeof DeviceSchema>;

/**
 * Tag Entity
 */
export const TagSchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string().min(1).max(50),
  color: z.string().optional(),
  createdAt: ISODateTimeSchema,
  updatedAt: ISODateTimeSchema,
});
export type Tag = z.infer<typeof TagSchema>;

/**
 * Create schemas (without timestamps)
 */
export const CreateUserSchema = UserSchema.omit({ createdAt: true });
export type CreateUser = z.infer<typeof CreateUserSchema>;

export const CreateListSchema = z.object({
  userId: ULIDSchema,
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  color: z.string().optional(),
  emoji: z.string().optional(),
  sortOrder: z.number().optional(),
});
export type CreateList = z.infer<typeof CreateListSchema>;

export const CreateTaskSchema = z.object({
  userId: ULIDSchema,
  listId: ULIDSchema.optional(),
  parentId: ULIDSchema.optional(),
  title: z.string().min(1).max(500),
  notes: z.string().max(2000).optional(),
  status: TaskStatusSchema,
  priority: TaskPrioritySchema,
  sortOrder: z.number().optional(),
  duration: z.number().int().optional(),
  urls: z.array(z.string().url()).optional(),
  tagIds: z.array(z.string()).optional(),
});
export type CreateTask = z.infer<typeof CreateTaskSchema>;

export const CreateReminderSchema = ReminderSchema.omit({ id: true, createdAt: true, updatedAt: true });
export type CreateReminder = z.infer<typeof CreateReminderSchema>;

export const CreateDeviceSchema = DeviceSchema.omit({ id: true, lastSeenAt: true });
export type CreateDevice = z.infer<typeof CreateDeviceSchema>;

/**
 * Update schemas (partial without id and createdAt)
 */
export const UpdateListSchema = ListSchema.omit({ id: true, userId: true, createdAt: true, updatedAt: true }).partial();
export type UpdateList = z.infer<typeof UpdateListSchema>;

export const UpdateTaskSchema = TaskSchema.omit({ id: true, userId: true, createdAt: true, updatedAt: true }).partial();
export type UpdateTask = z.infer<typeof UpdateTaskSchema>;

export const UpdateReminderSchema = ReminderSchema.omit({ id: true, taskId: true, createdAt: true, updatedAt: true }).partial();
export type UpdateReminder = z.infer<typeof UpdateReminderSchema>;

/**
 * Result types for repository operations
 */
export type Result<T, E = Error> = {
  success: true;
  data: T;
} | {
  success: false;
  error: E;
};

/**
 * Create a success result
 */
export const success = <T>(data: T): Result<T> => ({
  success: true,
  data,
});

/**
 * Create an error result
 */
export const error = <E = Error>(err: E): Result<never, E> => ({
  success: false,
  error: err,
});

/**
 * Repository Error types
 */
export class NotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`${entity} with id ${id} not found`);
    this.name = 'NotFoundError';
  }
}

export class ValidationError extends Error {
  constructor(message: string, public issues?: any[]) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class DatabaseError extends Error {
  constructor(message: string, public originalError?: Error) {
    super(message);
    this.name = 'DatabaseError';
  }
}
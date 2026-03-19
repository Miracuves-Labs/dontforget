import { z } from 'zod';

/**
 * Base identifier schemas and types
 */
export const UserIdSchema = z.string().uuid();
export type UserId = z.infer<typeof UserIdSchema>;

export const TaskIdSchema = z.string().uuid();
export type TaskId = z.infer<typeof TaskIdSchema>;

export const ListIdSchema = z.string().uuid();
export type ListId = z.infer<typeof ListIdSchema>;

/**
 * Date/time related schemas
 */
export const ISODateTimeSchema = z.string().datetime();
export type ISODateTime = z.infer<typeof ISODateTimeSchema>;

export const ISODateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export type ISODate = z.infer<typeof ISODateSchema>;



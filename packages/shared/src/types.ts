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

export const SharedListRoleSchema = z.enum(['owner', 'editor', 'viewer']);
export type SharedListRole = z.infer<typeof SharedListRoleSchema>;

export const RecurringTemplateSchema = z.enum([
  'daily',
  'weekdays',
  'weekly',
  'monthly',
  'custom',
]);
export type RecurringTemplate = z.infer<typeof RecurringTemplateSchema>;

export const AttachmentSchema = z.object({
  id: z.string().min(1),
  listId: z.string().min(1),
  fileName: z.string().min(1),
  contentType: z.string().min(1),
  sizeBytes: z.number().int().nonnegative(),
  storageKey: z.string().min(1),
  createdAt: ISODateTimeSchema,
});
export type Attachment = z.infer<typeof AttachmentSchema>;

export const ListMemberSchema = z.object({
  userId: z.string().min(1),
  role: SharedListRoleSchema,
  addedAt: ISODateTimeSchema,
});
export type ListMember = z.infer<typeof ListMemberSchema>;

export const SharedListSchema = z.object({
  id: z.string().min(1),
  ownerUserId: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  archived: z.boolean().default(false),
  members: z.array(ListMemberSchema),
  createdAt: ISODateTimeSchema,
  updatedAt: ISODateTimeSchema,
});
export type SharedList = z.infer<typeof SharedListSchema>;

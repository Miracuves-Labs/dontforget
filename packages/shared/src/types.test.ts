import { describe, it, expect } from '@jest/globals';
import { UserIdSchema, TaskIdSchema, ISODateTimeSchema } from './types';

describe('Types', () => {
  it('should validate UUID for UserIdSchema', () => {
    const validUUID = '123e4567-e89b-12d3-a456-426614174000';
    const result = UserIdSchema.safeParse(validUUID);
    expect(result.success).toBe(true);
  });

  it('should validate UUID for TaskIdSchema', () => {
    const validUUID = '123e4567-e89b-12d3-a456-426614174000';
    const result = TaskIdSchema.safeParse(validUUID);
    expect(result.success).toBe(true);
  });

  it('should validate ISO datetime string', () => {
    const validDateTime = '2024-01-01T12:00:00.000Z';
    const result = ISODateTimeSchema.safeParse(validDateTime);
    expect(result.success).toBe(true);
  });

  it('should reject invalid UUID', () => {
    const invalidUUID = 'not-a-uuid';
    const result = UserIdSchema.safeParse(invalidUUID);
    expect(result.success).toBe(false);
  });
});
import { z } from 'zod';

const emailSchema = z.email().transform((value) => value.trim().toLowerCase());

export const authSignupRequestSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  email: emailSchema,
  password: z.string().min(8).max(128),
});

export const authLoginRequestSchema = authSignupRequestSchema;

export const authVerifyEmailRequestSchema = z.object({
  token: z.string().min(12),
});

export const createAgentRequestSchema = z.object({
  localPart: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/),
});

export const createScheduleRequestSchema = z.object({
  type: z.enum(['reminder', 'prompt-run']),
  scheduleKind: z.enum(['once', 'recurring']),
  cronExpr: z.string().trim().min(5).max(128).nullable().optional(),
  runAt: z.string().datetime().nullable().optional(),
  payload: z.record(z.string(), z.unknown()),
});

export const inboundEmailEnvelopeSchema = z.object({
  providerEventId: z.string().trim().min(1),
  recipient: emailSchema,
  sender: emailSchema,
  subject: z.string().default(''),
  textBody: z.string().default(''),
  htmlBody: z.string().nullable().optional(),
  messageId: z.string().nullable().optional(),
  inReplyTo: z.string().nullable().optional(),
  references: z.array(z.string()).default([]),
  rawStorageKey: z.string().nullable().optional(),
});

export type AuthSignupRequest = z.infer<typeof authSignupRequestSchema>;
export type AuthLoginRequest = z.infer<typeof authLoginRequestSchema>;
export type AuthVerifyEmailRequest = z.infer<typeof authVerifyEmailRequestSchema>;
export type CreateAgentRequest = z.infer<typeof createAgentRequestSchema>;
export type CreateScheduleRequest = z.infer<typeof createScheduleRequestSchema>;
export type InboundEmailEnvelope = z.infer<typeof inboundEmailEnvelopeSchema>;

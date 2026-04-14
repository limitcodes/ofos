import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const timestamps = {
  createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
};

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
    passwordHash: text('password_hash'),
    verificationTokenHash: text('verification_token_hash'),
    ...timestamps,
  },
  (table) => [uniqueIndex('users_email_unique').on(table.email)],
);

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index('sessions_user_idx').on(table.userId), uniqueIndex('sessions_token_unique').on(table.tokenHash)],
);

export const agents = sqliteTable(
  'agents',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    localPart: text('local_part').notNull(),
    fullAddress: text('full_address').notNull(),
    status: text('status').notNull().default('active'),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('agents_user_unique').on(table.userId),
    uniqueIndex('agents_local_part_unique').on(table.localPart),
    uniqueIndex('agents_full_address_unique').on(table.fullAddress),
  ],
);

export const threads = sqliteTable(
  'threads',
  {
    id: text('id').primaryKey(),
    agentId: text('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    subject: text('subject').notNull().default(''),
    rootMessageId: text('root_message_id').notNull(),
    status: text('status').notNull().default('open'),
    ...timestamps,
  },
  (table) => [
    index('threads_agent_idx').on(table.agentId),
    index('threads_user_idx').on(table.userId),
    uniqueIndex('threads_root_message_unique').on(table.rootMessageId),
  ],
);

export const messages = sqliteTable(
  'messages',
  {
    id: text('id').primaryKey(),
    threadId: text('thread_id')
      .notNull()
      .references(() => threads.id, { onDelete: 'cascade' }),
    direction: text('direction', { enum: ['inbound', 'outbound'] }).notNull(),
    providerMessageId: text('provider_message_id'),
    inReplyTo: text('in_reply_to'),
    references: text('references').notNull().default('[]'),
    fromEmail: text('from_email').notNull(),
    toEmail: text('to_email').notNull(),
    subject: text('subject').notNull().default(''),
    textBody: text('text_body').notNull().default(''),
    htmlBody: text('html_body'),
    rawStorageKey: text('raw_storage_key'),
    createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('messages_thread_idx').on(table.threadId),
    index('messages_provider_idx').on(table.providerMessageId),
  ],
);

export const memoryItems = sqliteTable(
  'memory_items',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    agentId: text('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    tokenEstimate: integer('token_estimate').notNull().default(0),
    updatedAt: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index('memory_user_agent_idx').on(table.userId, table.agentId)],
);

export const scheduledJobs = sqliteTable(
  'scheduled_jobs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    agentId: text('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    scheduleKind: text('schedule_kind', { enum: ['once', 'recurring'] }).notNull(),
    cronExpr: text('cron_expr'),
    runAt: text('run_at'),
    payloadJson: text('payload_json').notNull(),
    status: text('status').notNull().default('pending'),
    lastRunAt: text('last_run_at'),
    nextRunAt: text('next_run_at'),
    ...timestamps,
  },
  (table) => [index('scheduled_jobs_due_idx').on(table.status, table.nextRunAt, table.runAt)],
);

export const toolRuns = sqliteTable(
  'tool_runs',
  {
    id: text('id').primaryKey(),
    threadId: text('thread_id').references(() => threads.id, { onDelete: 'set null' }),
    agentId: text('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    toolName: text('tool_name').notNull(),
    inputJson: text('input_json').notNull(),
    outputJson: text('output_json'),
    status: text('status').notNull().default('running'),
    createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
    completedAt: text('completed_at'),
  },
  (table) => [index('tool_runs_agent_idx').on(table.agentId), index('tool_runs_thread_idx').on(table.threadId)],
);

export const inboundEvents = sqliteTable(
  'inbound_events',
  {
    id: text('id').primaryKey(),
    providerEventId: text('provider_event_id').notNull(),
    recipient: text('recipient').notNull(),
    sender: text('sender').notNull(),
    authorized: integer('authorized', { mode: 'boolean' }).notNull().default(false),
    disposition: text('disposition').notNull().default('received'),
    createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [uniqueIndex('inbound_events_provider_unique').on(table.providerEventId)],
);

export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Agent = typeof agents.$inferSelect;
export type Thread = typeof threads.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type MemoryItem = typeof memoryItems.$inferSelect;
export type ScheduledJob = typeof scheduledJobs.$inferSelect;
export type ToolRun = typeof toolRuns.$inferSelect;
export type InboundEvent = typeof inboundEvents.$inferSelect;

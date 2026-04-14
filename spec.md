Ofos v1 Architecture
Goal
Build Ofos (Open Lefos) as an email-native AI agent platform where each user gets a dedicated agent address such as:
alice@ofos.limit.codes
The user can talk to their agent by email. A new email creates a new chat, and replies in the same thread continue that chat. The platform should be Cloudflare-first, low-cost, and written in TypeScript.
The web app will live at:
ofos.limit.codes

Product Summary
Each signed-in user can:
create one agent
choose the agent name alice --> alice@ofos.limit.codes
email the agent from their own verified email address
continue the conversation through normal email threading
let the agent schedule future work and reminders
maintain memory that can be used in future threads
agent will have tools such as web search, memory which it can read and update, scheduling tasks like every morning summary email etc.
Core rule
Only the creator’s verified email address is allowed to talk to that agent.
If any other sender emails the agent address:
the system does not invoke the AI
the system either silently ignores the message less compute on our side as possible
This is a critical v1 security rule and should be enforced before any model/tool execution.

Recommended Addressing Scheme
Use:
{name}@ofos.limit.codes
Examples:
lefos@ofos.limit.codes
atlas@ofos.limit.codes
mira@ofos.limit.codes

High-Level System Design
Main runtime
A single Cloudflare Worker should handle the main application responsibilities for v1:
signup/login/session APIs
agent settings APIs
inbound email event handling
outbound email reply sending
scheduled task orchestration endpoints
tool execution coordination
memory loading and updating
This keeps the system simple, deployable, and cheap for early-stage development.
Supporting Cloudflare services
Cloudflare Workers — application runtime
Cloudflare Email Routing + Email Workers — receive and reply to emails
Cloudflare D1 — primary relational database for v1
Cloudflare KV — lightweight config/cache/idempotency keys
Cloudflare Queues — async work and deferred processing
Cloudflare Cron Triggers — scheduled execution
Cloudflare R2 — optional raw email storage, attachments, logs
Cloudflare Pages or Worker-served frontend — website at ofos.limit.codes

Database
For v1 use:
Cloudflare D1
Drizzle ORM
The schema should stay portable enough that moving to Postgres later is possible, but D1 is the database for v1.

Auth Recommendation
For v1, use a simple auth system that works cleanly on Workers with sessions stored in D1.
Use:
users table
password hash if supporting password auth
session table
signed cookies or session tokens
email verification flow
The email used during signup becomes the canonical owner email for the user.
Identity and authorization
Each user has exactly one verified owner email in v1. That email is the only sender allowed to talk to that user’s agent.
When an inbound email arrives for alice@ofos.limit.codes, the Worker must verify:
the agent exists
the sender matches the owner’s verified email
the message passes email authenticity checks you rely on
the thread belongs to that same owner
If sender mismatch occurs, stop before llm execution.

Security Model
This is one of the most important parts of the product.
Primary rule
Agent access is bound to the creator’s verified email address.
Required enforcement on inbound mail
On every inbound email:
parse the destination address
load the target agent
normalize the sender address
compare sender with the owner’s verified email
if mismatch: do not run the agent
record the event as unauthorized access attempt
v1 behavior for unauthorized senders
Silent deny
safest against abuse loops
simplest
less information disclosure
Additional recommended protections
rate limit inbound attempts per sender/IP pattern if available
store idempotency key per inbound message
prevent duplicate replies to the same inbound message
log SPF/DKIM/DMARC-related metadata if available
restrict tool execution until sender is authorized
never use Reply-To as the source of truth for ownership
use normalized RFC email parsing for exact sender matching
Important product rule
For v1, one agent should have one owner email identity. Do not support shared agent access.

Email Conversation Model
Conversation semantics
New inbound email = create a new chat thread
Reply to an existing email thread = continue that chat
Thread resolution strategy
Use email headers plus your own DB mapping.
On inbound email:
inspect recipient address
inspect Message-ID
inspect In-Reply-To
inspect References
match to an existing thread if present
otherwise create a new thread
Internal model
A thread should have:
platform thread id
agent id
owner user id
origin message id
current subject
status
created at / updated at
Messages should store:
inbound/outbound direction
raw email metadata
normalized plain text content
HTML content if needed
model response metadata
tool calls made
send/reply status

Tool Model
The agent will support a small set of tools in v1:
web search
memory read
memory update
scheduling / reminders
time/date utilities
Scheduling is the only non-immediate tool behavior in v1. When the model schedules a reminder or recurring task, it stores a time and a prompt. At the scheduled time, the system starts a fresh agent run with that prompt and sends a fresh email to the user.

Scheduling Model
Use:
D1 for schedule definitions
Cron Triggers for periodic scheduler ticks
Cloudflare Queues for dispatching due jobs
Example flow
user emails: “send me AI news every morning at 10:00 AM IST”
agent creates a schedule record with time and prompt
cron-triggered Worker wakes on a fixed cadence
scheduler queries D1 for due jobs
due jobs are pushed to Queue
queue consumer starts a fresh agent run with the stored prompt
the system sends a fresh email to the user
v1 scope
Keep scheduled jobs simple:
one-time reminders
recurring reminders
recurring prompt-based agent runs

Memory Model
For v1, keep memory very simple.
There is only one memory type: memory.
The model is instructed to store only relevant long-term details. Memory is capped to roughly 10K tokens. When memory grows too large, the model should keep the most relevant information and discard older or less useful details.
At reply time, the system loads the current memory and includes it with the thread context.

Data Model (v1)
Suggested relational tables in D1 via Drizzle.
users
id
email
email_verified
password_hash nullable
created_at
updated_at
sessions
id
user_id
token_hash
expires_at
created_at
agents
id
user_id
local_part
full_address
status
created_at
updated_at
threads
id
agent_id
user_id
subject
root_message_id
status
created_at
updated_at
messages
id
thread_id
direction
provider_message_id
in_reply_to
references
from_email
to_email
subject
text_body
html_body
raw_storage_key nullable
created_at
memory_items
id
user_id
agent_id
content
token_estimate
updated_at
scheduled_jobs
id
user_id
agent_id
type
schedule_kind
cron_expr nullable
run_at nullable
payload_json
status
last_run_at nullable
next_run_at nullable
created_at
updated_at
tool_runs
id
thread_id nullable
agent_id
tool_name
input_json
output_json nullable
status
created_at
completed_at nullable
inbound_events
id
provider_event_id
recipient
sender
authorized
disposition
created_at

Request Flow: Inbound Email
Inbound processing pipeline
Cloudflare receives inbound email for agent@ofos.limit.codes
Email Worker is invoked
parse recipient/local-part
load matching agent from D1
normalize sender email
verify sender matches owner’s verified email
deduplicate message event
resolve thread from email headers
store inbound message
assemble prompt/context
run model + tools
store outbound message
send reply in-thread
Abort conditions
Immediately stop if:
no matching agent exists
sender is unauthorized
duplicate inbound event
malformed message cannot be processed safely

Request Flow: Web App
The frontend at ofos.limit.codes should support:
signup/login
email verification
choose agent local-part
view threads
view scheduled jobs
inspect memory
v1 web app purpose
The email channel is the product, but the web app is the control plane.

Frontend Recommendation
Use a TypeScript web app with a straightforward developer experience.
Suggested stack:
React-based frontend
deployed on Cloudflare Pages or as static assets through Worker
calls Worker APIs for auth, settings, and thread management
The specific frontend framework is less important than keeping the backend contract clean.

Monorepo Recommendation
Use a pnpm monorepo/workspace.
Suggested repo layout
ofos/
  apps/
    web/
    edge/
  packages/
    shared/
    db/
    agent-core/
    tools/

Package responsibilities
apps/web
frontend UI
auth screens
agent setup
thread viewer
schedule and memory views
apps/edge
Worker entrypoint
API routes
inbound email handling
outbound email sending
cron handlers
queue consumers
packages/shared
types
validation schemas
constants
email normalization utilities
packages/db
Drizzle schema
migrations
query helpers
packages/agent-core
prompt assembly
thread runner
memory assembly
tool orchestration
packages/tools
web search tool
scheduling tool
memory tool
future tools

Risks and Mitigations
Risk: spoofed or unauthorized senders
Mitigation:
exact sender verification
rely on verified owner email mapping
store and inspect email auth metadata where available
never run the agent before authorization completes
Risk: duplicate inbound processing
Mitigation:
idempotency record keyed on provider message/event id
durable processing flow
Risk: scheduled task execution issues
Mitigation:
keep scheduled jobs prompt-based and simple
store enough job state for retries
isolate scheduler, queue dispatch, and email sending clearly
Risk: context bloat from memory
Mitigation:
layered memory
summarized memory
selective retrieval only
Risk: vendor constraints in early auth choice
Mitigation:
keep auth/session schema simple
prefer portable DB schema through Drizzle

Final Architecture
For Ofos v1, build the system as a Cloudflare-first TypeScript monorepo using:
pnpm workspace
Cloudflare Workers as the main backend runtime
Email Routing + Email Worker for the email chat interface
D1 + Drizzle for relational storage
KV / Queues / Cron Triggers for support workflows
{name}@ofos.limit.codes as the agent address model
strict owner-email-only access control as a hard security boundary
The single Worker is responsible for:
signup/login/session APIs
agent settings APIs
inbound email event handling
outbound email reply sending
scheduled task orchestration endpoints
tool execution coordination
memory loading and updating

Proposed Next Step
After this doc is verified, the next document should define:
exact v1 feature scope
DB schema in Drizzle
Worker route map
inbound email processing contract
auth/session design
queue + cron job flow
MVP implementation plan by milestones

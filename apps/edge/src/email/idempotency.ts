import { createDb, inboundQueries } from '@ofos/db';

import type { Env } from '../env';

export async function recordInboundAndCheckDuplicate(params: {
  env: Env;
  providerEventId: string;
  recipient: string;
  sender: string;
  authorized: boolean;
  disposition: string;
}): Promise<{ eventId: string; duplicate: boolean }> {
  const db = createDb(params.env.OFOS_DB);
  const result = await inboundQueries.recordInboundEvent({
    db,
    providerEventId: params.providerEventId,
    recipient: params.recipient,
    sender: params.sender,
    authorized: params.authorized,
    disposition: params.disposition,
  });

  return {
    eventId: result.id,
    duplicate: result.duplicate,
  };
}

import { FormEvent, useEffect, useState } from 'react';

import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { api, type Agent } from '../lib/api';

export function AgentPage() {
  const [localPart, setLocalPart] = useState('');
  const [agent, setAgent] = useState<Agent | null>(null);
  const [status, setStatus] = useState('[LOADING]');

  useEffect(() => {
    void api
      .getMyAgent()
      .then((result) => {
        setAgent(result.agent);
        setStatus(result.agent ? '[READY] AGENT EXISTS' : '[READY] CREATE AGENT');
      })
      .catch((error: Error) => setStatus(`[ERROR] ${error.message}`));
  }, []);

  function onCreate(event: FormEvent) {
    event.preventDefault();
    void api
      .createAgent(localPart)
      .then((result) => {
        setAgent(result.agent);
        setStatus('[CREATED] AGENT ADDRESS IS LIVE');
      })
      .catch((error: Error) => setStatus(`[ERROR] ${error.message}`));
  }

  return (
    <section className="panel">
      <header className="panel-head">
        <p className="kicker">AGENT</p>
        <h2 className="headline">ONE USER. ONE AGENT.</h2>
        <p className="panel-copy">STRICT OWNER EMAIL ACCESS IS ENFORCED INBOUND.</p>
      </header>

      <div className="metric-block">
        <p className="label">ACTIVE ADDRESS</p>
        <p className="metric">{agent?.fullAddress ?? 'NONE'}</p>
      </div>

      {!agent ? (
        <form onSubmit={onCreate} className="stack-md">
          <label className="label" htmlFor="local-part-input">
            AGENT LOCAL PART
          </label>
          <Input
            id="local-part-input"
            value={localPart}
            onChange={(event) => setLocalPart(event.target.value.toLowerCase())}
            placeholder="alice"
          />
          <Button type="submit">CREATE AGENT</Button>
        </form>
      ) : null}

      <p className="status">{status}</p>
    </section>
  );
}

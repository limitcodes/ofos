import { useEffect, useState } from 'react';

import { api } from '../lib/api';

export function MemoryPage() {
  const [memory, setMemory] = useState<{ content: string; updatedAt: string } | null>(null);
  const [status, setStatus] = useState('[LOADING MEMORY]');

  useEffect(() => {
    void api
      .memory()
      .then((result) => {
        setMemory(result.memory);
        setStatus(result.memory ? '[READY]' : '[EMPTY] NO MEMORY STORED YET');
      })
      .catch((error: Error) => setStatus(`[ERROR] ${error.message}`));
  }, []);

  return (
    <section className="panel">
      <header className="panel-head">
        <p className="kicker">MEMORY</p>
        <h2 className="headline">LONG-TERM CONTEXT</h2>
      </header>

      <p className="status">{status}</p>
      <div className="list-shell">
        <p className="label">LAST UPDATED</p>
        <p className="list-value">{memory ? new Date(memory.updatedAt).toLocaleString() : 'N/A'}</p>
        <p className="label">CONTENT</p>
        <pre className="memory-block">{memory?.content ?? 'No memory has been written yet.'}</pre>
      </div>
    </section>
  );
}

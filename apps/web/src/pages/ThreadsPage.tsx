import { useEffect, useState } from 'react';

import { api, type Message, type Thread } from '../lib/api';

export function ThreadsPage() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string>('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState('[LOADING THREADS]');

  useEffect(() => {
    void api
      .listThreads()
      .then((result) => {
        setThreads(result.threads);
        if (result.threads[0]) {
          setSelectedThreadId(result.threads[0].id);
        }
        setStatus('[READY]');
      })
      .catch((error: Error) => setStatus(`[ERROR] ${error.message}`));
  }, []);

  useEffect(() => {
    if (!selectedThreadId) {
      setMessages([]);
      return;
    }

    void api
      .listMessages(selectedThreadId)
      .then((result) => setMessages(result.messages))
      .catch((error: Error) => setStatus(`[ERROR] ${error.message}`));
  }, [selectedThreadId]);

  return (
    <section className="panel">
      <header className="panel-head">
        <p className="kicker">THREADS</p>
        <h2 className="headline">EMAIL THREAD HISTORY</h2>
      </header>

      <p className="status">{status}</p>

      <div className="split-grid">
        <div className="list-shell">
          {threads.map((thread) => (
            <button
              key={thread.id}
              type="button"
              className={`list-row ${selectedThreadId === thread.id ? 'active' : ''}`}
              onClick={() => setSelectedThreadId(thread.id)}
            >
              <span className="label">{new Date(thread.updatedAt).toLocaleString()}</span>
              <span className="list-value">{thread.subject}</span>
            </button>
          ))}
          {threads.length === 0 ? <p className="label">[NO THREADS YET]</p> : null}
        </div>

        <div className="list-shell">
          {messages.map((message) => (
            <article key={message.id} className="message-row">
              <p className="label">
                {message.direction.toUpperCase()} · {new Date(message.createdAt).toLocaleString()}
              </p>
              <p className="list-value">{message.textBody.slice(0, 320)}</p>
            </article>
          ))}
          {messages.length === 0 ? <p className="label">[SELECT A THREAD]</p> : null}
        </div>
      </div>
    </section>
  );
}

import { FormEvent, useEffect, useState } from 'react';

import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { api, type Schedule } from '../lib/api';

export function SchedulesPage() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [status, setStatus] = useState('[LOADING SCHEDULES]');
  const [runAt, setRunAt] = useState('');
  const [prompt, setPrompt] = useState('Send me a reminder.');

  function reload() {
    return api
      .listSchedules()
      .then((result) => {
        setSchedules(result.schedules);
        setStatus('[READY]');
      })
      .catch((error: Error) => setStatus(`[ERROR] ${error.message}`));
  }

  useEffect(() => {
    void reload();
  }, []);

  function onCreate(event: FormEvent) {
    event.preventDefault();

    const when = runAt ? new Date(runAt).toISOString() : new Date(Date.now() + 5 * 60 * 1000).toISOString();
    void api
      .createSchedule({
        type: 'reminder',
        scheduleKind: 'once',
        runAt: when,
        payload: {
          subject: 'Ofos Reminder',
          prompt,
        },
      })
      .then(() => {
        setStatus('[CREATED] SCHEDULE ADDED');
        return reload();
      })
      .catch((error: Error) => setStatus(`[ERROR] ${error.message}`));
  }

  return (
    <section className="panel">
      <header className="panel-head">
        <p className="kicker">SCHEDULES</p>
        <h2 className="headline">AUTOMATED RUNS</h2>
      </header>

      <p className="status">{status}</p>

      <form className="split-grid compact" onSubmit={onCreate}>
        <div className="stack-md">
          <label className="label" htmlFor="schedule-time">
            RUN AT
          </label>
          <Input
            id="schedule-time"
            type="datetime-local"
            value={runAt}
            onChange={(event) => setRunAt(event.target.value)}
          />
        </div>
        <div className="stack-md">
          <label className="label" htmlFor="schedule-prompt">
            PROMPT
          </label>
          <Input
            id="schedule-prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="What should the reminder say?"
          />
        </div>
        <Button type="submit">CREATE ONCE</Button>
      </form>

      <div className="list-shell">
        {schedules.map((schedule) => (
          <article key={schedule.id} className="list-row static">
            <span className="label">{schedule.status.toUpperCase()}</span>
            <span className="list-value">
              {schedule.type} · {schedule.scheduleKind} ·{' '}
              {schedule.nextRunAt ? new Date(schedule.nextRunAt).toLocaleString() : 'NO NEXT RUN'}
            </span>
          </article>
        ))}
        {schedules.length === 0 ? <p className="label">[NO SCHEDULES YET]</p> : null}
      </div>
    </section>
  );
}

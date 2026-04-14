import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';

const sampleThreads = [
  'New email creates a new chat thread',
  'Replies stay in the same thread',
  'Only the signed-in owner email can talk to the agent',
];

export function App() {
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-50">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 px-6 py-10">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium tracking-[0.2em] text-zinc-400 uppercase">Ofos</p>
            <h1 className="text-4xl font-semibold tracking-tight">Email-native AI agents on Cloudflare</h1>
          </div>
          <Button>Sign in</Button>
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <Card>
            <CardHeader>
              <CardTitle>Your agent inbox</CardTitle>
              <CardDescription>
                Start with one agent per user. The owner email is the only allowed sender.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <Input defaultValue="lefos" aria-label="Agent name" />
                <Input defaultValue="lefos@ofos.limit.codes" aria-label="Agent email" />
              </div>
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
                <p className="text-sm text-zinc-300">
                  This is a starter UI with a few shadcn-style primitives already wired in.
                </p>
              </div>
              <div className="flex gap-3">
                <Button>Create agent</Button>
                <Button variant="secondary">Open dashboard</Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>v1 rules</CardTitle>
              <CardDescription>Good defaults for the coding agent to build from.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-sm text-zinc-300">
                {sampleThreads.map((item) => (
                  <li key={item} className="rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3">
                    {item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}

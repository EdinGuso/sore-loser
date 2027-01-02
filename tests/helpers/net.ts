import { EventEmitter } from 'node:events';
import { registerHooks } from 'node:module';

/** One end of a connection, as PeerJS would give it to the game. Tests play the browser on the other side. */
export class FakeConnection extends EventEmitter {
  open = false;
  /** What the game has sent. */
  sent: unknown[] = [];
  serialization: string;
  constructor(serialization = 'raw') { super(); this.serialization = serialization; }
  send(m: unknown): void { this.sent.push(m); }
  close(): void { if (this.open) { this.open = false; this.emit('close'); } }
  opens(): void { this.open = true; this.emit('open'); }
  says(m: object): void { this.emit('data', JSON.stringify(m)); }
  /** The reason the game gave when it ended the connection. */
  get bye(): unknown { return this.sent.map((m) => JSON.parse(m as string) as { t: string; why?: string }).find((m) => m.t === 'bye')?.why; }
}

/** What the game registers with the connection service. fail: the kind of error with which the service answers. silent: it answers none of them by itself. */
export class FakePeer extends EventEmitter {
  static all: FakePeer[] = [];
  static fail = '';
  static silent = false;
  destroyed = false;
  reconnects = 0;
  out: FakeConnection[] = [];
  constructor() {
    super();
    FakePeer.all.push(this);
    const { fail, silent } = FakePeer;
    if (silent) return;
    // Like PeerJS: after an error it is disconnected, but not destroyed.
    setImmediate(() => { if (!fail) this.emit('open'); else { this.emit('error', { type: fail }); if (!this.destroyed) this.emit('disconnected'); } });
  }
  connect(): FakeConnection { const c = new FakeConnection(); this.out.push(c); return c; }
  reconnect(): void { this.reconnects++; }
  destroy(): void { this.destroyed = true; }
}

// The file is made for the page. In Node it gets the fake service, and the part that Vite fills in.
Object.assign(globalThis, { window: globalThis, fakePeer: FakePeer });
registerHooks({
  resolve: (name, context, next) => (name === 'peerjs' ? { url: 'data:text/javascript,export const Peer = globalThis.fakePeer', shortCircuit: true } : next(name, context)),
  load: (url, context, next) => {
    const file = next(url, context);
    return url.endsWith('/src/app/net.ts') ? { ...file, source: String(file.source).replaceAll('import.meta.env.DEV', 'false') } : file;
  },
});
export const { joinRoom, openRoom } = await import(new URL('../../src/app/net.ts', import.meta.url).href) as {
  openRoom(on: { code: (code: string) => void; failed: (reason: string) => void; message: (m: { t: string }, link: { close(why?: string): void }) => void; left: () => void }): { close(): void };
  joinRoom(code: string, on: { open: () => void; message: () => void; closed: (reason: string) => void }): { close(): void };
};

import type { DataConnection, Peer as PeerType } from 'peerjs';

/** Browser to browser connection for one host and one guest. PeerJS is only loaded when it is needed. */

const PREFIX = 'sore-loser-';
export const CODE = /^[a-z0-9]{12}$/;
const CONNECT_TIMEOUT = 20000;
const SILENCE_TIMEOUT = 12000;

export interface LinkEvents {
  open: () => void;
  message: (m: { t: string } & Record<string, unknown>) => void;
  /** Called once, when the connection is over or could not be made. The text is meant for the player. */
  closed: (reason: string) => void;
}

export const newCode = (): string =>
  [...crypto.getRandomValues(new Uint8Array(12))].map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

// Development only: "?lag=80" adds that much delay to the round trip, "?late=5" makes 5% of messages late.
const dev = import.meta.env.DEV ? new URLSearchParams(location.search) : new URLSearchParams();
const LAG = Number(dev.get('lag') ?? 0), LATE = Number(dev.get('late') ?? 0) / 100;
// "?peer=9199" uses a local connection server on that port and no public service. The build removes it.
const PEER = import.meta.env.DEV && Number(dev.get('peer'));

export class Link {
  /** Round trip time in milliseconds. */
  ping = 0;
  private peer: PeerType | null = null;
  private conn: DataConnection | null = null;
  private on: LinkEvents;
  private done = false;
  private heard = 0;
  private timer = 0;
  private limit = 0;

  constructor(on: LinkEvents) { this.on = on; }

  /** Seconds since the last message from the other side. */
  get silence(): number { return this.heard ? (performance.now() - this.heard) / 1000 : 0; }

  /** Waits for one guest under the given code. Resolves when the invitation can be shared. */
  async host(code: string): Promise<void> {
    const peer = await this.create(PREFIX + code);
    peer?.on('connection', (c) => {
      if (this.conn) { c.on('open', () => { void c.send(JSON.stringify({ t: 'full' })); setTimeout(() => c.close(), 500); }); return; }
      this.use(c);
    });
  }

  async join(code: string): Promise<void> {
    this.limit = window.setTimeout(() => this.fail('No connection to your friend was possible. One of your networks may block it: try another network, for example a phone hotspot.'), CONNECT_TIMEOUT);
    const peer = await this.create();
    if (peer) this.use(peer.connect(PREFIX + code, { reliable: false, serialization: 'raw' }));
  }

  send(m: object): void {
    if (this.done || !this.conn?.open) return;
    const data = JSON.stringify(m), conn = this.conn;
    if (!LAG && !LATE) { void conn.send(data); return; }
    const wait = LAG / 2 + Math.random() * 10 + (Math.random() < LATE ? LAG + 50 : 0);
    setTimeout(() => { if (conn.open) void conn.send(data); }, wait);
  }

  /** True when messages pile up, so sending more would only add delay. */
  get busy(): boolean { return (this.conn?.dataChannel?.bufferedAmount ?? 0) > 60000; }

  close(): void {
    if (this.done) return;
    if (this.conn?.open) void this.conn.send(JSON.stringify({ t: 'bye' }));
    this.end();
  }

  private fail(reason: string): void {
    if (this.done) return;
    this.end();
    this.on.closed(reason);
  }

  private end(): void {
    this.done = true;
    clearInterval(this.timer);
    clearTimeout(this.limit);
    const p = this.peer;
    setTimeout(() => p?.destroy(), 150); // lets a last "bye" get out
  }

  private async create(id?: string): Promise<PeerType | null> {
    let lib: typeof import('peerjs');
    try { lib = await import('peerjs'); } catch { this.fail('The connection code could not be loaded. Check your internet connection.'); return null; }
    if (this.done) return null;
    // These servers only tell a browser its own public address. There is no relay, so some strict networks cannot connect.
    const options = PEER ? { host: '127.0.0.1', port: PEER, path: '/', config: { iceServers: [] } }
      : { config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } };
    const peer = id ? new lib.Peer(id, options) : new lib.Peer(options);
    this.peer = peer;
    return new Promise((ok) => {
      peer.on('open', () => ok(peer));
      peer.on('error', (e) => {
        const type = String(e.type);
        if (type === 'peer-unavailable') this.fail('This invitation is no longer open. Ask your friend for a new link.');
        else if (!this.conn?.open) this.fail(type === 'browser-incompatible' ? 'This browser does not support direct connections.' : 'The connection service could not be reached. Try again in a moment.');
        // Once connected, trouble with the connection service no longer matters.
        ok(null);
      });
    });
  }

  private use(c: DataConnection): void {
    this.conn = c;
    c.on('open', () => {
      clearTimeout(this.limit);
      this.heard = performance.now();
      this.timer = window.setInterval(() => {
        this.send({ t: 'ping', at: performance.now() });
        if (performance.now() - this.heard > SILENCE_TIMEOUT) this.fail('The connection to your friend was lost.');
      }, 1000);
      this.on.open();
    });
    c.on('data', (raw) => {
      if (this.done || typeof raw !== 'string') return;
      this.heard = performance.now();
      let m: { t: string } & Record<string, unknown>;
      try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m.t !== 'string') return;
      if (m.t === 'ping') this.send({ t: 'pong', at: m.at });
      else if (m.t === 'pong') { if (typeof m.at === 'number') this.ping = Math.round(this.ping ? this.ping * 0.7 + (performance.now() - m.at) * 0.3 : performance.now() - m.at); }
      else if (m.t === 'bye') this.fail('Your friend left the game.');
      else if (m.t === 'full') this.fail('Someone else has already joined this game.');
      else this.on.message(m);
    });
    c.on('close', () => this.fail('The connection to your friend was lost.'));
    c.on('error', () => { if (!c.open) this.fail('No connection to your friend was possible.'); });
  }
}

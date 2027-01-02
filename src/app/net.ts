import type { DataConnection, Peer, PeerError } from 'peerjs';
import { Limit } from '../sim/online/limit.ts';
import { MOST_PEOPLE } from '../sim/online/lobby.ts';
import type { LobbyLink, Why } from '../sim/online/lobby.ts';
import type { Message } from '../sim/online/sync.ts';
import { decode, encode } from '../sim/online/wire.ts';
import type { Plain } from '../words/words.ts';

/** Direct connections between the browser of the host and those of the guests. PeerJS is only loaded when it is needed. */

/** The only reason that the code itself can be mended for. */
export const NO_GAME: Plain = 'There is no open game with this code. Check it, or ask for a new link.';
const PREFIX = 'sore-loser-';
const LETTERS = 'bcdfghjkmnpqrstvwxyz23456789'; // no vowels, so no words, and nothing that looks alike
const CODE_LENGTH = 6;
const CONNECT_TIMEOUT = 20000, TRY_AGAIN = 5000;
const SILENCE_TIMEOUT = 12000;
/** Messages per second, a reserve for hiccups, and letters per message. Far more than is needed: a guest sends 60 commands per second, a host 30 states. */
const FROM_GUEST = { rate: 150, burst: 600, letters: 4000 }, FROM_HOST = { rate: 300, burst: 2000, letters: 20000 };
const WANTS_RATE = 5, WANTS_BURST = 30; // wishes in the lobby, because the host answers each one to everybody

const newCode = (): string => [...crypto.getRandomValues(new Uint8Array(CODE_LENGTH))].map((b) => LETTERS[b % LETTERS.length]).join('');

/** The code in what somebody typed or pasted: the code with or without spaces, or the whole link. Null when there is none. */
export function codeIn(text: string): string | null {
  const code = text.slice(0, 500).replace(/^.*#join=/s, '').toLowerCase().replace(/[\s-]/g, '');
  return code.length === CODE_LENGTH && [...code].every((c) => LETTERS.includes(c)) ? code : null;
}

// Development only: "?lag=80" adds that much delay to the round trip, "?late=5" makes 5% of messages late.
const dev = import.meta.env.DEV ? new URLSearchParams(location.search) : new URLSearchParams();
const LAG = Number(dev.get('lag') ?? 0), LATE = Number(dev.get('late') ?? 0) / 100;
// "?peer=9199" uses a local connection server on that port and no public service. The build removes it.
const PEER = import.meta.env.DEV && Number(dev.get('peer'));

/** Texts for the player when a connection is over. */
const REASONS: Record<Why, Plain> = {
  left: 'The host has left the game.',
  full: 'This game is full. It has room for 8 people.',
  removed: 'The host has removed you from the game.',
  version: 'You and the host have different versions of the game open. Both reload the page, then try again.',
  flood: 'The connection was closed, because it sent too much.',
  lost: 'The connection to the host was lost. Join again to get your place back.',
  elsewhere: 'You have opened this game in another tab.',
};

export interface LinkEvents { open: () => void; message: (m: Message) => void; closed: (reason: Plain) => void }

/** One open or opening connection. */
export class Link implements LobbyLink {
  ping = 0;
  private conn: DataConnection;
  /** Whether this side has ended it, or has noticed the end. */
  done = false;
  private heard = 0;
  private timer = 0;

  /** guest: whether the other side is a guest, who may send only little. */
  constructor(conn: DataConnection, guest: boolean, on: LinkEvents) {
    this.conn = conn;
    const end = (reason: Plain, why?: Why): void => { if (!this.done) { this.close(why); on.closed(reason); } };
    const most = guest ? FROM_GUEST : FROM_HOST, all = new Limit(most.rate, most.burst), wants = new Limit(WANTS_RATE, WANTS_BURST);
    conn.on('open', () => {
      if (this.done) return; // given up while it was still opening
      this.heard = performance.now();
      this.timer = window.setInterval(() => {
        this.send({ t: 'ping', at: performance.now() });
        if (performance.now() - this.heard > SILENCE_TIMEOUT) end(REASONS.lost, 'lost');
      }, 1000);
      on.open();
    });
    conn.on('data', (raw) => {
      if (this.done) return;
      const now = performance.now();
      // Only the host sends packed messages, and their parts are limited where they are read.
      if ((typeof raw === 'string' ? raw.length > most.letters : guest) || !all.allows(now / 1000)) { end(REASONS.flood, 'flood'); return; }
      const m = decode(raw);
      if (!m) return;
      this.heard = now;
      if (m.t === 'ping') this.send({ t: 'pong', at: m.at });
      else if (m.t === 'pong') { if (typeof m.at === 'number') this.ping = Math.min(9999, Math.max(0, Math.round(this.ping ? this.ping * 0.7 + (now - m.at) * 0.3 : now - m.at))); }
      else if (m.t === 'bye') end(REASONS[Object.keys(REASONS).includes(String(m.why)) ? m.why as Why : 'left']);
      else if (guest && !['in', 'pick'].includes(m.t) && !wants.allows(now / 1000)) end(REASONS.flood, 'flood');
      else on.message(m);
    });
    conn.on('close', () => end(REASONS.lost));
    conn.on('error', () => { if (!conn.open) end(REASONS.lost); });
  }

  get silence(): number { return this.heard ? (performance.now() - this.heard) / 1000 : 0; }
  get busy(): boolean { return (this.conn.dataChannel?.bufferedAmount ?? 0) > 60000; }

  send(m: object): void {
    if (this.done || !this.conn.open) return;
    const data = encode(m), { conn } = this;
    if (!LAG && !LATE) { void conn.send(data); return; }
    const wait = LAG / 2 + Math.random() * 10 + (Math.random() < LATE ? LAG + 50 : 0);
    setTimeout(() => { if (conn.open) void conn.send(data); }, wait);
  }

  close(why: Why = 'left'): void {
    if (this.done) return;
    const { conn } = this;
    if (conn.open) void conn.send(JSON.stringify({ t: 'bye', why }));
    this.done = true;
    clearInterval(this.timer);
    setTimeout(() => conn.close(), 150); // lets the last message get out
  }
}

/** Something that can be closed at any time, also while it still opens. */
export interface Line { close(): void }

/** Loads PeerJS and registers with the connection service, under the given name or any. */
async function register(name?: string): Promise<Peer> {
  const lib = await import('peerjs');
  // These servers only tell a browser its own public address. There is no relay, so some strict networks cannot connect.
  const options = PEER ? { host: '127.0.0.1', port: PEER, path: '/', config: { iceServers: [] } }
    : { config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } };
  const peer = name ? new lib.Peer(name, options) : new lib.Peer(options);
  return new Promise((ok, fail) => {
    let open = false;
    peer.on('open', () => { open = true; ok(peer); });
    // Later errors change nothing any more: open connections do not need the service.
    peer.on('error', (e) => { if (!open) { peer.destroy(); fail(e); } });
    // The service is needed again for the next guest.
    peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 3000));
  });
}
const problem = (e: unknown): Plain => {
  const type = String((e as PeerError<string> | null)?.type);
  if (type === 'browser-incompatible') return 'This browser does not support direct connections.';
  return type === 'undefined' ? 'The connection code could not be loaded. Check your internet connection.' : 'The connection service could not be reached. Try again in a moment.';
};

/** Opens a game for guests. The code works until it is closed. */
export function openRoom(on: { code: (code: string) => void; failed: (reason: Plain) => void; message: (m: Message, link: Link) => void; left: (link: Link) => void }): Line {
  const links = new Set<Link>();
  let peer: Peer | null = null, closed = false;
  const accept = (c: DataConnection): void => {
    for (const l of links) if (l.done) links.delete(l); // the lobby ends connections too
    // Room for as many again as can play, because whoever has a place in the match gets in beside those who wait, and a few more, so that
    // the lobby can say that it is full. Other kinds of connections than ours put messages together before their size can be checked.
    if (closed || links.size >= 2 * MOST_PEOPLE + 4 || c.serialization !== 'raw') { c.close(); return; }
    let greeted = false;
    const link = new Link(c, true, {
      open: () => {}, closed: () => { links.delete(link); on.left(link); },
      message: (m) => { greeted ||= m.t === 'hello'; on.message(m, link); },
    });
    links.add(link);
    setTimeout(() => { if (!greeted) { links.delete(link); link.close(); } }, CONNECT_TIMEOUT);
  };
  void (async () => {
    for (let tries = 5; !closed; tries--) {
      const code = newCode();
      try {
        const p = await register(PREFIX + code);
        if (closed) { p.destroy(); return; }
        peer = p;
        p.on('connection', accept);
        on.code(code);
        return;
      } catch (e) {
        const taken = (e as PeerError<string> | null)?.type === 'unavailable-id';
        if (closed || (taken && tries > 0)) continue;
        on.failed(problem(e));
        return;
      }
    }
  })();
  return {
    close: () => {
      closed = true;
      for (const l of links) l.close();
      setTimeout(() => peer?.destroy(), 300);
    },
  };
}

/** Connects to a game. closed is called once, when that did not work or when the connection is over. again: whether another try can help. */
export function joinRoom(code: string, on: { open: (link: Link) => void; message: (m: Message) => void; closed: (reason: Plain, again: boolean) => void }): Line {
  let peer: Peer | null = null, link: Link | null = null, over = false, again = 0;
  const tries: Link[] = []; // the first one that opens becomes the link
  const end = (reason?: Plain, retry = false): void => {
    if (over) return;
    over = true;
    clearTimeout(limit);
    clearInterval(again);
    for (const l of tries) l.close();
    setTimeout(() => peer?.destroy(), 300);
    if (reason) on.closed(reason, retry);
  };
  const limit = setTimeout(() => end('No connection to the host was possible. One of your networks may block it: try another network, for example a phone hotspot.', true), CONNECT_TIMEOUT);
  void (async () => {
    try {
      const p = await register();
      peer = p;
      if (over) { p.destroy(); return; }
      p.on('error', (e) => { if (e.type === 'peer-unavailable') end(NO_GAME); });
      const connect = (): void => {
        const l: Link = new Link(p.connect(PREFIX + code, { reliable: false, serialization: 'raw' }), false, {
          open: () => {
            link = l;
            clearTimeout(limit);
            clearInterval(again);
            for (const other of tries) if (other !== l) other.close();
            on.open(l);
          },
          message: (m) => { if (!over) on.message(m); }, closed: (reason) => { if (l === link) end(reason, reason === REASONS.lost); },
        });
        tries.push(l);
      };
      connect();
      // Now and then a connection never opens although nothing blocks it. A slow one goes on beside the new one.
      again = window.setInterval(connect, TRY_AGAIN);
    } catch (e) { end(problem(e), (e as PeerError<string> | null)?.type !== 'browser-incompatible'); }
  })();
  return { close: () => end() };
}

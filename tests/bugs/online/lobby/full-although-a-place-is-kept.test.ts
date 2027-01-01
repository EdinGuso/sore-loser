// Bug (2026-12-30): when somebody new came while a bot kept a place, the game was full, and whoever had dropped out could not come back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VERSION } from '../../../../src/sim/online/lobby.ts';
import { HostLobby } from '../../../../src/sim/online/lobby-host.ts';
import type { LobbyLink } from '../../../../src/sim/online/lobby.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';

const none = (): void => {};
/** One connection, and the last list that came through it. */
interface Tab extends LobbyLink { silence: number; closed: string; sent: string; list: { me: number; back: number | null; joins: number | null } }
function lobby(size: number) {
  const l = new HostLobby('Kim', {}, [size, size], true, () => 1, { changed: none, start: none, stopped: none, left: none, back: none, rows: none });
  const join = (name: string, token: string, browser: string): Tab => {
    const to: Tab = {
      busy: false, silence: 0, ping: 0, closed: '', sent: '', list: { me: -1, back: null, joins: null }, close: (why = 'left') => { to.closed = why; },
      send: (m) => { to.sent += JSON.stringify(m); if ((m as { t: string }).t === 'lobby') to.list = m as Tab['list']; },
    };
    l.receive({ t: 'hello', v: VERSION, name, token, browser }, to);
    return to;
  };
  return { l, join };
}

test('whoever has a place in the match gets in although 8 people are there, and the last one has no place after it', () => {
  const { l, join } = lobby(4), all = Array.from({ length: 7 }, (_, i) => join(`P${i}`, `tab ${i}`, `pc ${i}`));
  l.start();
  l.left(all[2]);
  const zoe = join('Zoe', 'tab of Zoe', 'pc of Zoe');
  assert.deepEqual([zoe.closed, join('Ann', 'tab of Ann', 'pc of Ann').closed], ['', 'full']);
  const back = join('P2', 'a new tab', 'pc 2');
  assert.deepEqual([back.closed, back.list.back !== null, zoe.list.joins], ['', true, null]);
  l.play!.step(idleCmd);
  assert.deepEqual([l.people.length, l.names.includes('P2'), zoe.closed], [7, true, '']);
  l.stop();
  assert.deepEqual([zoe.closed, back.closed, l.sizes, l.people.length], ['full', '', [4, 4], 7]);
});

test('the last one who came has no place, also when the match ends before the next fight', () => {
  const { l, join } = lobby(4), all = Array.from({ length: 7 }, (_, i) => join(`P${i}`, `tab ${i}`, ''));
  l.start();
  l.left(all[2]);
  const zoe = join('Zoe', 'tab of Zoe', ''), back = join('P2', 'tab 2', '');
  l.stop();
  assert.deepEqual([zoe.closed, back.closed, l.sizes, l.people.length], ['full', '', [4, 4], 7]);
});

test('whoever has a place goes before somebody who was only in the lobby', () => {
  const { l, join } = lobby(4), yan = join('Yan', 'tab of Yan', '');
  l.left(yan);
  const all = Array.from({ length: 7 }, (_, i) => join(`P${i}`, `tab ${i}`, ''));
  l.start();
  l.left(all[2]);
  const early = join('Yan', 'tab of Yan', ''), back = join('P2', 'tab 2', '');
  l.stop();
  assert.deepEqual([early.closed, back.closed], ['full', '']);
});

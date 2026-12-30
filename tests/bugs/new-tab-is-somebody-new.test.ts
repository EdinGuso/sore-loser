// Bug (2026-12-30): whoever closed the tab and opened the link in a new one counted as somebody new. The place in the match was
// kept for the old tab, and in the lobby the team could be another one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HostLobby, VERSION } from '../../src/sim/lobby.ts';
import type { LobbyLink } from '../../src/sim/lobby.ts';
import { idleCmd } from '../../src/sim/sync.ts';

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
  const seat = (tab: Tab): string => { const s = l.state.seats[tab.list.me]; return s && `${s.name}${s.team}`; };
  /** The match begins with the introduction of a fight, so people take over from bots in the next step. */
  const step = (): void => { l.play!.step(idleCmd); };
  return { l, join, seat, step };
}

test('a new tab gets the place in the match that the closed one had, and the others do not learn the number', () => {
  const { l, join, seat, step } = lobby(2), mia = join('Mia', 'tab 1', 'pc of Mia'), tom = join('Tom', 'tab 2', 'pc of Tom');
  l.start();
  step();
  l.left(mia);
  const other = join('Mia', 'tab 3', 'another pc'), empty = join('Mia', 'tab 4', ''), back = join('Someone', 'tab 5', 'pc of Mia');
  assert.deepEqual([other, empty, back].map((x) => x.list.back), [null, null, 1]);
  step();
  assert.deepEqual([seat(back), l.names[1], back.closed], ['Mia1', 'Mia', '']);
  l.left(back);
  assert.equal(join('Mia', 'tab 5', 'pc of Mia').list.back, 1, 'the new tab has the place now');
  assert.ok(tom.sent.includes('"back"') && !/pc of|tab \d/.test(tom.sent), 'the others learn the numbers');
});

test('a second tab beside an open one is another player, but not when the first one has crashed', () => {
  const { l, join, step } = lobby(2), mia = join('Mia', 'tab 1', 'pc');
  l.start();
  step();
  mia.silence = 2;
  const second = join('Mia', 'tab 2', 'pc');
  assert.deepEqual([mia.closed, second.list.back, second.list.joins], ['', null, 1]);
  mia.silence = 4;
  const third = join('Mia', 'tab 3', 'pc');
  assert.deepEqual([mia.closed, second.closed, second.list.back, third.list.back], ['elsewhere', '', 1, null], 'the second tab waits longer');
});

test('whoever opens the new tab before the old one is gone gets the place when it is', () => {
  const { l, join, seat, step } = lobby(2), mia = join('Mia', 'tab 1', 'pc');
  l.start();
  step();
  const second = join('Mia', 'tab 2', 'pc'), other = join('Mia', 'tab 3', 'another pc');
  // The first tab is loaded again without a goodbye: it keeps its place.
  const again = join('Mia', 'tab 1', 'pc');
  assert.deepEqual([mia.closed, again.list.back, second.list.back], ['elsewhere', 1, null]);
  step(); // the others take over bots
  l.stop();
  for (const x of [second, other]) l.left(x);
  l.start();
  step();
  const late = join('Mia', 'tab 4', 'pc');
  l.left(again);
  assert.deepEqual([late.list.back, late.list.joins], [1, null]);
  step();
  assert.equal(seat(late), 'Mia1', 'the name from before');
});

test('two tabs of one browser that both drop out both get a place back', () => {
  const { l, join, seat, step } = lobby(2), tabs = [join('A', 'tab 1', 'pc'), join('B', 'tab 2', 'pc')];
  l.start();
  step();
  for (const x of tabs) l.left(x);
  const fresh = join('B', 'tab 3', 'pc'), own = join('A', 'tab 1', 'pc'), more = join('C', 'tab 4', 'pc');
  assert.deepEqual([fresh, own, more].map((x) => x.list.back !== null), [true, true, false]);
  step();
  assert.deepEqual([seat(fresh).slice(0, 1), seat(own).slice(0, 1)], ['B', 'A']);
});

test('a new tab in the lobby is in the same team', () => {
  const { l, join, seat } = lobby(2), mia = join('Mia', 'tab 1', 'pc');
  l.receive({ t: 'set', k: 1, other: true }, mia);
  assert.equal(seat(mia), 'Mia0');
  l.left(mia);
  const back = join('Mia', 'tab 2', 'pc');
  assert.equal(seat(back), 'Mia0');
  // Whoever is removed can come back in a new tab, but as somebody new.
  l.remove(back.list.me);
  assert.equal(join('Mia', 'tab 2', 'pc').closed, 'removed');
  assert.equal(seat(join('Mia', 'tab 3', 'pc')), 'Mia1');
});

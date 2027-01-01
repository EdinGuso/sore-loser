// Bug (2026-12-30): whoever closed the tab and opened the link in a new one counted as somebody new. The place in the match was
// kept for the old tab, and in the lobby the team could be another one.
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
  const seat = (tab: Tab): string => { const s = l.state.seats[tab.list.me]; return s && `${s.name}${s.team}`; };
  /** The match begins with the introduction of a fight, so people take over from bots in the next step. */
  const step = (): void => { l.play!.step(() => ({ ...idleCmd(), reload: true })); }; // the host does something, or the match waits after a draw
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
  l.changed();
  assert.deepEqual([mia.closed, second.closed, second.list.back, third.list.back], ['elsewhere', '', 1, null], 'the second tab waits longer');
});

test('whoever opens the new tab before the old one is gone gets the place, but the same tab goes first', () => {
  for (const reload of [false, true]) {
    const { l, join, seat, step } = lobby(1), mia = join('Mia', 'tab 1', 'pc');
    l.start();
    step();
    const second = join('Mia', 'tab 2', 'pc');
    assert.deepEqual([second.list.back, second.list.joins], [null, null]);
    l.left(mia); // the page says goodbye, also when it is only loaded again
    assert.equal(second.list.back, 1);
    step();
    assert.equal(second.list.me, -1, 'the first tab had no time to come back');
    const again = reload ? join('Mia', 'tab 1', 'pc') : null;
    if (reload) assert.deepEqual([again!.list.back, second.list.back, second.list.joins], [1, null, null]);
    const { match } = l.play!, { fight } = match;
    for (let i = 0; match.fight === fight || match.phaseT < 0.1; i++) { assert.ok(i < 60 * 300, 'no next fight'); if (match.phase === 'pick') l.play!.pick(0); step(); }
    assert.deepEqual([seat(again ?? second), l.names[1]], ['Mia1', 'Mia'], 'the name from before');
    if (reload) assert.equal(second.list.me, -1);
  }
});

test('another tab that waits has the name and the team from before when the match ends', () => {
  const { l, join, seat } = lobby(2), mia = join('Mia', 'tab 1', 'pc');
  l.switchTeam(mia.list.me);
  l.start();
  const second = join('Mia', 'tab 2', 'pc');
  l.left(mia);
  l.stop();
  assert.equal(seat(second), 'Mia0');
});

test('without a number of the browser nobody is the same person, and wrong numbers do no harm', () => {
  const { l, join } = lobby(4), all = [join('A', 'tab 1', ''), join('B', 'tab 2', '')];
  all[0].silence = 5;
  assert.deepEqual([join('C', 'tab 3', '').closed, all[0].closed], ['', ''], 'thrown out by somebody else');
  for (const x of [5, null, {}, [], undefined]) {
    const odd = join('Odd', x as string, x as string);
    odd.silence = 5;
    assert.deepEqual([join('Other', x as string, x as string).closed, odd.closed, odd.list.me > 0], ['', '', true]);
    for (const s of l.state.seats.filter((q) => /Odd|Other/.test(q.name)).reverse()) l.remove(l.state.seats.findIndex((q) => q.name === s.name));
  }
  // Too long ones are cut, and still tell who it is.
  const long = join('Long', 'x'.repeat(999), 'y'.repeat(999)), again = join('Long', 'x'.repeat(50), '');
  assert.deepEqual([long.closed, again.closed], ['elsewhere', '']);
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

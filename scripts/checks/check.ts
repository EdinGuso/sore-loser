// Runs every check that needs no browser, as many at a time as there are processors: npm run check.
// Only those with a word in their path: npm run check -- net-check tests/arenas. Half of them, for one of two machines: npm run check -- --part=1/2
import { spawn, spawnSync } from 'node:child_process';
import { globSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';

const FAIR = 'scripts/checks/fair-check.ts', ARENAS = 'scripts/checks/arena-check.ts', LIMIT = 15; // minutes for one job. check:net took 8 on a busy laptop
/** Seconds that the long ones take at GitHub. They start first, and the machines get what lets both end at about the same time. Every other file counts as 1.5. */
const LONG: Record<string, number> = {
  [FAIR]: 49, 'scripts/checks/net-check.ts': 92, [ARENAS]: 67, 'tests/match/options.test.ts': 61, 'scripts/checks/balance.ts': 50,
  'tests/arenas/arenas.test.ts': 17, 'scripts/checks/rules-check.ts': 13, 'tests/bots/paths.test.ts': 16, 'scripts/checks/fingerprint-check.ts': 10,
};
const files = globSync(['scripts/checks/**/*-check.ts', 'tests/**/*.test.ts']).map((f) => f.replaceAll('\\', '/')).sort();
const types: string[] = JSON.parse(readFileSync('package.json', 'utf8')).scripts.typecheck.split(' && ');
const all = [
  ...types.map((x) => x.replace('tsc', 'node_modules/typescript/bin/tsc').split(' ')),
  ['scripts/checks/balance.ts', '--check', '--threads=1'],
  // In two parts, or everything else waits for it. Not in more: each process has to warm up again, six need 25% more work.
  ...files.flatMap((f) => (f === ARENAS ? [[f, '--part=1/2'], [f, '--part=2/2']] : [[f]])),
];
for (const f of Object.keys(LONG)) if (!all.some(([file]) => file === f)) throw new Error(`${f} is gone. Correct LONG in scripts/checks/check.ts`);

const args = process.argv.slice(2), words = args.filter((x) => !x.startsWith('--part='));
const [part, parts] = (args.find((x) => x.startsWith('--part='))?.slice(7) ?? '1/1').split('/').map(Number);
const seconds = ([file]: string[]): number => LONG[file] ?? 1.5;
/** How long a machine at GitHub, with 4 processors, needs for these. check:fair uses all of them by itself, so it comes after the others. */
const took = (jobs: string[][]): number => {
  const others = jobs.filter(([file]) => file !== FAIR).map(seconds);
  return (others.length < jobs.length ? LONG[FAIR] : 0) + Math.max(0, ...others, others.reduce((a, b) => a + b, 0) / 4);
};
if (!(part >= 1 && part <= parts)) throw new Error('--part has to be like 1/2 or 2/2');
// Each goes where it makes the least difference, check:fair first, because it decides the most.
const order = (job: string[]): number => (job[0] === FAIR ? Infinity : seconds(job)), machines = Array.from({ length: parts }, (): string[][] => []);
for (const job of all.filter((x) => !words.length || words.some((w) => x.join(' ').includes(w))).sort((a, b) => order(b) - order(a))) {
  const times = machines.map((x) => took([...x, job]));
  machines[times.indexOf(Math.min(...times))].push(job);
}
const jobs = machines[part - 1];
if (!jobs?.length) throw new Error(`nothing to check for: ${args.join(' ')}`);

// A small test needs most of its time to read the files of the game. Node keeps them ready for the next one.
const cache = mkdtempSync(join(tmpdir(), 'checks-')), env = { ...process.env, NODE_COMPILE_CACHE: cache };
const start = performance.now(), since = (t: number): string => `${((performance.now() - t) / 1000).toFixed(1).padStart(6)} s`;
const failed: string[] = [], many = jobs.length;
const work = async (todo: string[][]): Promise<void> => {
  for (let job; (job = todo.shift()); ) {
    const t = performance.now(), name = job.join(' ').replace('node_modules/typescript/bin/', '');
    const [end, text] = await new Promise<[number | string | null, string]>((done) => {
      // With --test, because without it a forgotten test.only hides the other tests of a file, and an error in `after` passes.
      const p = spawn(process.execPath, job[0].startsWith('tests/') ? ['--test', ...job] : job, { env, stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '', late = false;
      const limit = setTimeout(() => {
        late = true;
        // --test runs the file in a process of its own, which would go on for ever.
        if (process.platform === 'win32') spawnSync('taskkill', ['/PID', `${p.pid}`, '/T', '/F']); else spawnSync('pkill', ['-KILL', '-P', `${p.pid}`]);
        p.kill('SIGKILL');
      }, LIMIT * 60_000);
      for (const s of [p.stdout, p.stderr]) s.setEncoding('utf8').on('data', (d: string) => { out += d; });
      const ended = (how: number | string | null): void => { clearTimeout(limit); done([late ? `no end after ${LIMIT} minutes` : how, out]); };
      p.on('error', (e) => ended(String(e)));
      p.on('close', (code, signal) => ended(code ?? signal));
    });
    if (end !== 0) failed.push(name);
    // What a script has measured is always shown. A test that passes has nothing to say.
    console.log(`${end === 0 ? 'ok    ' : 'FAILED'} ${since(t)}  ${name}${end === 0 ? '' : `, ended with: ${end}`}${end !== 0 || name.startsWith('scripts') ? `\n${text.trimEnd()}` : ''}`);
  }
};
const fair = jobs.filter(([file]) => file === FAIR), others = jobs.filter(([file]) => file !== FAIR);
await Promise.all(Array.from({ length: availableParallelism() }, () => work(others)));
await work(fair); // uses all processors by itself
rmSync(cache, { recursive: true, force: true });
console.log(`${many - failed.length} of ${many} passed in${since(start)}${failed.length ? `. FAILED: ${failed.join(', ')}` : ''}`);
if (failed.length) process.exitCode = 1;

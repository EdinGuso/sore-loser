import { JOBS, Workshop } from './bank.ts';

/** Works out all sounds away from the page, so that no picture is late. */
const page = globalThis as unknown as { postMessage: (m: unknown, give: ArrayBuffer[]) => void; close: () => void };
const shop = new Workshop();
for (const id of JOBS) {
  const { rate, sides } = shop.make(id), copies = sides.map((d) => d.slice());
  page.postMessage({ id, rate, sides: copies }, copies.map((d) => d.buffer));
}
page.close();

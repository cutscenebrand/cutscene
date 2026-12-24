/** Long work that nobody has to wait for, such as painting textures: done in short slices, so the page keeps answering the finger. A job is a generator that yields every few milliseconds' worth of work. */
const SLICE = 10, jobs: Generator[] = [];
let running: Promise<void> | null = null;
const breath = new MessageChannel(), rest = () => new Promise<void>((go) => { breath.port1.onmessage = () => go(); breath.port2.postMessage(0); });

async function run() {
  await rest();
  while (jobs.length) {
    const until = performance.now() + SLICE;
    while (jobs.length && performance.now() < until) { let over = true; try { over = Boolean(jobs[0].next().done); } catch (error) { console.error("A texture was not painted:", error); } if (over) jobs.shift(); }
    await rest();
  }
  running = null;
}
export const later = (job: Generator) => { jobs.push(job); running ??= run(); };
/** Resolves once everything asked for so far is done. */
export const settled = () => running ?? Promise.resolve();

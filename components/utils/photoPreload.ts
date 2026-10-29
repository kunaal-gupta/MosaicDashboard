// A shared low-priority queue warms browser caches without flooding connections.
type Job = { url: string; owners: Set<symbol> };
const jobs = new Map<string, Job>();
const pending: Job[] = [];
const complete = new Set<string>();
let active = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
function pump() {
  timer = undefined;
  while (active < 2 && pending.length) {
    const job = pending.shift()!;
    if (!job.owners.size) {
      jobs.delete(job.url);
      continue;
    }
    active++;
    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = "low";
    const finish = (success: boolean) => {
      image.onload = null;
      image.onerror = null;
      active--;
      jobs.delete(job.url);
      if (success) {
        complete.add(job.url);
        if (complete.size > 512)
          complete.delete(complete.values().next().value!);
      }
      pump();
    };
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    image.src = job.url;
  }
}
export function preloadPhotos(urls: string[]): () => void {
  const owner = Symbol("gallery");
  const owned: Job[] = [];
  for (const url of new Set(urls)) {
    if (complete.has(url)) continue;
    let job = jobs.get(url);
    if (!job) {
      job = { url, owners: new Set() };
      jobs.set(url, job);
      pending.push(job);
    }
    job.owners.add(owner);
    owned.push(job);
  }
  if (!timer) timer = setTimeout(pump, 150);
  return () => {
    for (const job of owned) job.owners.delete(owner);
  };
}

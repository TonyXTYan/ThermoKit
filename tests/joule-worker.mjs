// A Worker as a browser has it, on a thread of Node.js: labs/joule-box/worker.js runs in it as it is. For tests/joule-thread.test.mjs.
import { Worker as Thread, isMainThread, parentPort, workerData } from "node:worker_threads";

if (!isMainThread && workerData?.page) {
  Object.assign(globalThis, { postMessage: (it, buffers) => parentPort.postMessage(it, buffers), close: () => process.exit(0), addEventListener: (type, does) => parentPort.on(type, (data) => does({ data })) });
  await import(workerData.page);
}
export class Worker {
  constructor(url) { this.thread = new Thread(new URL(import.meta.url), { workerData: { page: String(url) } }); }
  addEventListener(type, does) { this.thread.on(type, (data) => does({ data })); }
  postMessage(it, buffers) { this.thread.postMessage(it, buffers); }
  terminate() { return this.thread.terminate(); }
}

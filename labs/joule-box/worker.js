// The thread that works out the Joule Box. works.js has all of it.
import { cardFor } from "../../js/joule-card.js";
import { Works } from "./works.js";

const { port1, port2 } = new MessageChannel(), waiting = []; // a message to itself comes after those of the page that are here already, and without the rest that a timer takes
port1.onmessage = () => { const what = waiting.shift(); guard(what); };
const works = new Works((message, buffers) => postMessage(message, buffers), (what) => { waiting.push(what); port2.postMessage(0); }, () => performance.now(), () => (globalThis.OffscreenCanvas ? cardFor(new OffscreenCanvas(1, 1)) : null));
/** Whatever goes wrong here, the page hears of it and goes on by itself. */
function guard(what) { try { what(); } catch (e) { postMessage({ say: "broken" }); close(); throw e; } }
addEventListener("message", ({ data }) => guard(() => works.hear(data)));
postMessage({ say: "ready" });

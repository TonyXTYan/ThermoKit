// The page of the Joule Box in a folder of its own, for tests/joule-gpu.py: node tests/joule-page.mjs OUT
import { write } from "../tools/joule-box.mjs";

write(process.argv[2], { card: () => "", read: null, links: [] });

# Native site build

ThermoKit uses its native engine and offline bundle. The catalogue and
documentation are generated from the current checked-in source, not copied
from a review deployment. Keep the private repository and preview private.

From the repository root (Node 24, Python 3):

    node tools/build.mjs
    node tools/build.mjs --check
    node --test tests/*.test.mjs
    git fetch origin assets-only
    python3 site/media.py --check
    python3 site/media.py
    npm ci --prefix tools/site-docs --ignore-scripts --no-audit --no-fund
    node tools/build_site.mjs _site
    node tools/check_site.mjs _site

Use a fresh output directory. The approved standalone TeXCast film is the
immutable source from the interactive-intro branch; the checked embedding
delta adds the same-origin playback handshake, and the independent media lock
verifies the poster. Prior native hash URLs still open the requested lab.
The nineteen reviewed catalogue records are generated with native component
stills; four additional experiments retain their native routes (23 total).
Only one live thumbnail is mounted and it is released when View opens.
Nine guides are generated from authored Markdown using pinned Marked and
Temml, with MathML, source hashes, and a machine-readable agent index.
The core UI revision is pinned in labs-shared.lock; consumer-specific
navigation, metadata, styles and licence-preserving font assets stay local.
No scientific solver or model conventions changed.
Production promotion requires review and tests of the actual source changes,
including physical Safari/touch/GPU/WASM gates. This stage does not start CI
or deploy.

# AGENTS.md

For AI agents that work on ThermoKit.

Use the [documentation index](docs/README.md) and [guide maintenance notes](docs/maintaining.md) for sources, examples and local checks.

## Where it stands

ThermoKit is for thermodynamics and statistical mechanics, beside SRKit, GRKit and QMKit. The [repository map](README.md#build-and-check) separates the offline gallery, batch models and generated files. Use the [verification inventory](docs/verification.md) to find the checks for each collection. Keep the gallery self-contained and preserve the [credits](THIRD_PARTY_NOTICES.md) in the offline file.

## Rules

- Back every physics number with a derivation or a check: a closed form from the literature, or an independent high-precision computation. Mark a claim that was argued but not tested as inferred.
- State units, conventions and the limits of a model wherever they matter, the sign of work and the ensemble included.
- Wolfram may be an extra, never a requirement. Whatever comes from it needs an independent check.
- Keep big files off `main`: films, pictures and the results of long runs go on the branch [`assets-only`](https://github.com/TonyXTYan/ThermoKit/tree/assets-only), which has a root of its own. `assets-only.lock` names the commit of it that `tools/site.mjs` takes, so a new film is a commit there and then a new id in the lock. Put the results of a run in `<topic>/<run>/` there, with a report, checksums and how to reproduce them, and link to them from here. The code, the reference values that tests read and the two files in `dist/` stay on `main`. Only ever add commits to that branch: never merge or rewrite it.
- Add no GitHub Actions while the repository is private, unless Tony has said yes.
- What ThermoKit says about itself is in [`kit.json`](kit.json), and in no other place: its words, its numbers, and the title, area, level, tags and related labs of each lab. [Guide maintenance](docs/maintaining.md#source-and-publication) says how a new lab reaches the page of all kits.
- `main` is Tony's. After the setup, work on a branch, `claude/<topic>-<yyyy-mm-dd>`, and open a pull request. He says when it is merged.
- Keep edits small. Add or update tests with every change of behaviour.
- If an instruction is ambiguous and a wrong guess would be hard to undo, ask Tony first.
- Write docs, comments and other text in British English.

## Records

`.ai/` holds the agents' records. Lasting documentation goes in the README or `docs/`, not there.

- **Start** with `.ai/memory/MEMORY.md`, the index, and open only the files that the task needs.
- **Settled decisions** go in `.ai/memory/results/<yyyy-mm-dd>-<topic>.md`: front matter with `date` and `status: settled`, a one-line summary, then the decision and its reason. Record one only when Tony asks for it or accepts it, and add its line to the index.
- **Open ones**, built or not, go in `.ai/memory/project_<topic>.md` until he decides.
- **Superseded ones** move to `.ai/memory/deprecated/`, with `> DEPRECATED <yyyy-mm-dd>: superseded by results/<new-file>.md — <reason>` at the top. Never delete them.
- **Session notes** worth keeping go in `.ai/sessions/<yyyy-mm-dd>-<tool>-<topic>/`.
- **Write as if it were public**, because the other kits are. Name no private repository or project, no path on anyone's computer and no unpublished data, in notes and in commit messages.

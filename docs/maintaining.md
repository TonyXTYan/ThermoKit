# Maintaining the guides

## Where a change belongs

Start from the [documentation index](README.md). Its sections give the reading
order. Link each new guide there under the most useful topic. Keep existing
filenames and headings when adding material, since other projects may link
to a heading directly.

| If you change… | Update and check… |
|---|---|
| A lab's behaviour or units | Its explanation, the [experiment list](../README.md), the lab tests and the [verification inventory](verification.md#per-lab-inventory). |
| A batch model | The relevant [Q/R](quantum-gr-models.md) or [E/K/F/H](thermal-fields-models.md) reference, [named cases](../oracle/README.md) and [example](examples.md). |
| A formal claim | The exact statement, assumptions and source revision in the relevant verification guide. Test numerical errors separately from the proof of a formula. |
| An integration or benchmark | The command, dependencies, tested revision and limits of the result. Identify the adapter when reporting GPU measurements. |

Describe a calculation once. Link to its units and assumptions from the
example. Keep the model key, input list and output list on the same line in
each batch reference. The [first verifier](../tools/check_quantum_gr.py) and
[second verifier](../tools/check_thermal_fields.py) compare these lists with
the case files. The example reader uses those same files and the existing
numerical tolerances.

## Check a documentation change

Run from the repository root with Python 3.10 or newer, Git and Pandoc
(tested with 3.1.11.1). Stage new files first so Git can see them.
The [checker](../tools/check_docs.py) reads the working copies of tracked
sources. The first command works without Rust. The second also needs Cargo
and runs the native batch example for every row in the example tables.

```sh
python3 tools/check_docs.py
python3 tools/check_docs.py --run
```

The checker reads the root README and notices, Markdown under `docs/`, and
the reference data and Wolfram READMEs. It checks the index, titles, local
links and Markdown fragments, and asks Pandoc to render GitHub Flavoured
Markdown and MathML in memory. A rendering warning fails the check.
Use `$…$` for inline mathematics, `$$…$$` for display mathematics and
`\mathrm{…}` for upright labels.

Keep one example row per batch selector in order. Put the model key and
case name together in the first column, the output names in the second,
then explain the result and link to a related Lean example. The checker
reads the rendered rows as data. It never runs shell commands taken from a
guide. Run `python3 tests/test_docs.py` to exercise its [failure cases](../tests/test_docs.py).

Check external links, scientific interpretations and other snippets
separately. Use the [appropriate suite](verification.md#reproduce-the-checks)
for a model change. The [browser tests](../tests/browser.py) exercise lab
links and state. These are separate from documentation checks.

## Source and publication

The reading order follows the proposed
[shared documentation conventions](https://github.com/TonyXTYan/TonyXTYan.github.io/blob/35975385c1c12a4c01c2fc4638b1da0c60c6327b/DOCUMENTATION.md).
Keep explanations in repository Markdown and API details next to the code.
Link to generated Lean statements at the tested revision. Keep session notes
and plans outside the guide collection.

The local check writes no site files. The [Pages workflow](../.github/workflows/pages.yml)
publishes only the front page, the labs and the TeXCast components, from
[tools/site.mjs](../tools/site.mjs). The parts of those pages that every kit
shares are in `tools/pages/`, taken from the branch
[labs-shared](https://github.com/TonyXTYan/TonyXTYan.github.io/tree/labs-shared/pages).
Change them there, then run `node tools/pages/take.mjs CHECKOUT COMMIT`.

The words, the numbers and the labs on those pages come from
[kit.json](../kit.json). A new lab needs its title, area, level, tags and
related labs there. The
[page of all kits](https://tonyxtyan.github.io/PhysicsKits/)
is made from the same file on `main`, once a night,
or at once with **Run workflow** under Actions, Pages,
in [PhysicsKits](https://github.com/TonyXTYan/PhysicsKits).
The lab's pictures go in `thumbs/` on the branch `assets-only`:
`LAB-dark.webp` and `LAB-light.webp`, 8 by 5, and a clip of the same names in
`.mp4`. ThermoKit's own front page needs the clips too, and its build stops
without them. `thumbs/record.mjs` there records all of them from the lab's own
code. Record a lab again when its picture changes, then put the new commit in
[assets-only.lock](../assets-only.lock).

Inclusion in the index
does not grant permission to publish a source or its data.

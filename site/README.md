# ThermoKit introduction

Download [ThermoKit-Flow.html](intro/ThermoKit-Flow.html) and open the file locally. Pause the film to try the piston, turn the crank or stir the two gases. Seek to 22 seconds for the sorting game.

The [editable TeXCast deck](intro/intro/intro.tex) drives a single 30-second take. See the [build instructions, controls and model limits](intro/README.md) for details. The HTML runs offline, independently of the MP4 and poster.

## Optional film and poster

The root [assets-only.lock](../assets-only.lock) pins one exact commit in the independent `assets-only` history. From the repository root, fetch that history if needed, then check both files locally.

    git fetch origin assets-only
    python3 site/media.py --check

Run `python3 site/media.py` to copy the verified MP4 and JPEG to the ignored `site/media/` directory. The script reads the locked commit even if the branch has advanced. It refuses to overwrite different files. No step deploys the site.

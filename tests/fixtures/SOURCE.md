# Test fixtures

Every bundle here is written by **KinOpt** itself on its shipped **synthetic** example
(`kinopt.examples.write_example`: seeded random numbers, no real data), by `tests/fixtures/make_fixtures.py`:

| File | What |
|---|---|
| `synthetic.kinopt.zip` | the example as shipped: 4 starts, `prediction_transform = "none"` |
| `synthetic-clip.kinopt.zip` | the same inputs with `prediction_transform = "clip"` (run comparison) |
| `synthetic-softplus.kinopt.zip` | the same inputs with `prediction_transform = "softplus"` (a third run: overlays) |
| `variants/*.kinopt.zip` | loader-test variants derived from `synthetic` with pyarrow (see `VARIANTS` in the script) |

Producer: KinOpt 0.11.0 (`kinopt==0.11.0` from PyPI, tag `v0.11.0` = `899b737`), pinned in
`tests/requirements-fixtures.txt`. The committed bundles were written from `fee1b11` on the release branch; between
it and the tag only a clean-exit fix, release notes and the changelog changed, and the fixtures job regenerates them
with the released package and finds no difference.

Regenerate: `pip install -r tests/requirements-fixtures.txt && python tests/fixtures/make_fixtures.py`.
The CI job "Fixtures match pinned KinOpt" regenerates them and runs `compare_fixtures.py`, which fails on any
difference in content: discrete values exactly, floats to 1e-6 relative + 1e-10 absolute (KinOpt's optimiser differs
at about 3e-9 relative between CPUs), with the fields that record when and where a bundle was written excluded; the
script prints the list.

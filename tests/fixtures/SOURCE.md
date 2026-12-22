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
difference in content: discrete values exactly, floats to 1e-6 relative plus an absolute 1e-8 × the table's largest
value (KinOpt's optimiser differs at about 1e-9 between CPUs, and derived differences such as ΔAUC can cancel), with the fields that record when and where a bundle was written excluded; the
script prints the list.

## Bundle schema 1.1 (`1.1/`)

Written by KinOpt 0.12.0 (`kinopt==0.12.0` from PyPI, tag `v0.12.0` = `ca77189`) on its shipped example, whose accessions, genes and values are invented, by
`tests/fixtures/make_fixtures_11.py`:

| File | What |
|---|---|
| `1.1/example.kinopt.zip` | the example as shipped |
| `1.1/limits.kinopt.zip` | one more kinase without data (conditional α at one site) and invented licence limits: non-commercial, no redistribution |
| `1.1/newer-minor.kinopt.zip` | derived from `example`: schema 1.2 with an unknown table and column |

Regenerate, in an environment of its own:
`pip install -r tests/requirements-fixtures-1.1.txt && python tests/fixtures/make_fixtures_11.py`. The CI job "Bundle 1.1
fixtures match pinned KinOpt" compares them in the same way. `variants/newer-minor` is a 1.0 bundle that calls itself
1.1 without that schema's fields: it must be refused.

The what-if reference `tests/reference/scenarios-1.1.json` is computed from `1.1/limits` by KinOpt 0.12.

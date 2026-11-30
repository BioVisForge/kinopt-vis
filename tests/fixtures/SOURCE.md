# Test fixtures

Every bundle here is written by **KinOpt** itself on its shipped **synthetic** example
(`kinopt.examples.write_example`: seeded random numbers, no real data), by `tests/fixtures/make_fixtures.py`:

| File | What |
|---|---|
| `synthetic.kinopt.zip` | the example as shipped: 4 starts, `prediction_transform = "none"` |
| `synthetic-clip.kinopt.zip` | the same inputs with `prediction_transform = "clip"` (run comparison) |
| `variants/*.kinopt.zip` | loader-test variants derived from `synthetic` with pyarrow (see `VARIANTS` in the script) |

Producer: KinOpt 0.11.0 from `release/0.11.0-defaults` @ `fee1b11654a23f4bf99cd2090902e7b3387facc7`
(**provisional** until the `v0.11.0` tag; then `kinopt==0.11.0` from PyPI), pinned in `tests/requirements-fixtures.txt`.

Regenerate: `pip install -r tests/requirements-fixtures.txt && python tests/fixtures/make_fixtures.py`.
The CI job "Fixtures match pinned KinOpt" regenerates them and runs `compare_fixtures.py`, which fails on any
difference in content: discrete values exactly, floats to 1e-6 relative + 1e-10 absolute (KinOpt's optimiser differs
at about 3e-9 relative between CPUs), with the fields that record when and where a bundle was written excluded; the
script prints the list.

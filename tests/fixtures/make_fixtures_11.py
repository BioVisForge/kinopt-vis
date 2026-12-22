#!/usr/bin/env python3
"""Write the bundle 1.1 fixtures of kinopt-vis with KinOpt 0.12 itself.

Every bundle is written by KinOpt (`kinopt.api.run`) on its shipped *invented* example (`kinopt.examples`: accessions
that are not in UniProt, genes that do not exist, seeded random numbers):

- ``example``     the example as shipped;
- ``limits``      the same series and a network with one more kinase, QK, that has no series (its site gets conditional
                  α), and with invented licence limits (non-commercial, no redistribution);
- ``newer-minor`` derived from ``example`` with pyarrow: schema 1.2 with an extra table and an extra column.

Usage:  python tests/fixtures/make_fixtures_11.py [--out tests/fixtures/1.1]
Needs:  pip install -r tests/requirements-fixtures-1.1.txt
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
from pathlib import Path

import pyarrow as pa

sys.path.insert(0, str(Path(__file__).parent))
from make_fixtures import manifest, parquet_bytes, read_table, read_zip, relist, set_manifest, write_zip  # noqa: E402

# a fixed, real folder: KinOpt records resolved paths in the manifest's config
WORK = Path("/tmp/kinopt-example-1.1")
QK = "Z9ZZK7"  # invented, like the accessions of kinopt.examples


def limits(folder: Path) -> None:
    from kinopt import examples

    examples.ACCESSIONS["QK"] = QK
    network = folder / "data" / "network"
    shutil.rmtree(network)
    examples.write_network(network, [("SUB1", "S_10", "ZK,AK"), ("SUB2", "S_20", "MK"), ("SUB3", "T_30", "AK,MK,ZK,QK"),
                                     ("ZK", "S_1", "MK")], phosphatase_sites=[("SUB1", "S_10")])
    m = json.loads((network / "manifest.json").read_text())
    m["licences"] = {"licences": ["CC-BY-NC-SA-4.0"], "non_commercial": True, "no_redistribution": True,
                     "notes": ["Invented licence limits for a test."]}
    (network / "manifest.json").write_text(json.dumps(m, indent=1))


def run(name: str, change=None) -> Path:
    from kinopt import api
    from kinopt.examples import write_example

    folder = WORK / name
    config_file = write_example(folder, n_starts=4)
    if change:
        change(folder)
    # the config file is always named: without it KinOpt looks for one of its own
    config = api.load_config(config_file, plots=False, fit_analysis=False, report=False, n_jobs=1)
    return Path(api.run(config, quiet=True).bundle)


def newer_minor(files, m):
    m["bundle_schema"] = "1.2"
    path = "tables/future_table.parquet"
    files[path] = parquet_bytes(pa.table({"site": pa.array(["a", "b"]), "score": pa.array([1.0, None])}))
    m["files"].append({"path": path, "sha256": "", "bytes": 0, "kind": "table", "table": "future_table", "rows": 2,
                       "columns": [{"name": "site", "dtype": "string", "nullable": False},
                                   {"name": "score", "dtype": "float64", "nullable": True}]})
    relist(files, m, path)
    path = "tables/metrics.parquet"
    t = read_table(files, path)
    files[path] = parquet_bytes(t.append_column("future_column", pa.array(["x"] * t.num_rows)))
    next(f for f in m["files"] if f["path"] == path)["columns"].append(
        {"name": "future_column", "dtype": "string", "nullable": False})
    relist(files, m, path)
    set_manifest(files, m)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="tests/fixtures/1.1")
    out = Path(ap.parse_args().out)
    out.mkdir(parents=True, exist_ok=True)
    if WORK.is_symlink():
        raise SystemExit(f"{WORK} is a symlink: KinOpt would record the resolved (user) path")
    shutil.rmtree(WORK, ignore_errors=True)
    for name, change in (("example", None), ("limits", limits)):
        root, files = read_zip(run(name, change))
        write_zip(out / f"{name}.kinopt.zip", root, files)
        print("wrote", out / f"{name}.kinopt.zip")
    shutil.rmtree(WORK, ignore_errors=True)
    root, files = read_zip(out / "example.kinopt.zip")
    newer_minor(files, manifest(files))
    write_zip(out / "newer-minor.kinopt.zip", root, files)
    print("wrote", out / "newer-minor.kinopt.zip")


if __name__ == "__main__":
    main()
    sys.stdout.flush()
    os._exit(0)  # pyarrow's thread pool can hang the interpreter's shutdown

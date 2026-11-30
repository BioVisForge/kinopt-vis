#!/usr/bin/env python3
"""Compare regenerated fixtures with the committed ones; exit 1 on any difference.

Two KinOpt runs cannot produce byte-identical bundles (timestamps, bundle id, run times, workbook metadata), so the
comparison is on content (docs/design/MAPPING.md §5.1):

- the same zips, and in each the same file list;
- every table (tables/, resim/) and array decoded and compared cell by cell: strings, booleans, integers and nulls
  exactly; floats to RTOL relative (+ ATOL absolute), because the last bits differ between CPUs;
- manifest.json without VOLATILE_MANIFEST fields (when and where a bundle was written; file hashes and sizes, which
  differ whenever the Parquet bytes do, while the decoded content is compared above);
- run_config.json and resim/model.json without timestamps; the workbook and the logs by name only.

Usage: python tests/fixtures/compare_fixtures.py <committed dir> <regenerated dir>
"""
from __future__ import annotations

import io
import json
import math
import os
import sys
import zipfile
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq

RTOL, ATOL = 1e-9, 1e-12
VOLATILE_MANIFEST = {"created_utc", "run_created_utc", "bundle_id"}
VOLATILE_PRODUCER = {"git_commit", "git_branch", "git_dirty"}
VOLATILE_FILE = {"sha256", "bytes"}
VOLATILE_COLUMNS = {("convergence", "runtime_s")}
BY_NAME_ONLY = (".xlsx", ".log", ".csv")
VOLATILE_RUN_CONFIG = {"created_utc", "finished_utc", "started_utc", "runtime_s", "elapsed_s", "git", "kinopt_version_full", "host", "python"}


def read_zip(path: Path) -> dict[str, bytes]:
    with zipfile.ZipFile(path) as zf:
        names = [n for n in zf.namelist() if not n.endswith("/")]
        root = min((n for n in names if n.endswith("manifest.json")), key=len)[: -len("manifest.json")]
        return {n[len(root):]: zf.read(n) for n in names}


def close(a, b) -> bool:
    if a is None or b is None:
        return a is None and b is None
    if isinstance(a, float) or isinstance(b, float):
        if math.isnan(a) or math.isnan(b):
            return math.isnan(a) and math.isnan(b)
        return math.isclose(a, b, rel_tol=RTOL, abs_tol=ATOL)
    return a == b


def strip(d, volatile: set[str]):
    if isinstance(d, dict):
        return {k: strip(v, volatile) for k, v in d.items() if k not in volatile}
    if isinstance(d, list):
        return [strip(v, volatile) for v in d]
    return d


def compare_bundle(name: str, a: dict[str, bytes], b: dict[str, bytes]) -> list[str]:
    out: list[str] = []
    if set(a) != set(b):
        return [f"{name}: file lists differ: only committed {sorted(set(a) - set(b))}, only regenerated {sorted(set(b) - set(a))}"]
    for path in sorted(a):
        if path.endswith(".parquet"):
            ta, tb = pq.read_table(io.BytesIO(a[path])), pq.read_table(io.BytesIO(b[path]))
            if ta.schema != tb.schema:
                out.append(f"{name}/{path}: schema differs")
                continue
            if ta.num_rows != tb.num_rows:
                out.append(f"{name}/{path}: {ta.num_rows} vs {tb.num_rows} rows")
                continue
            table = Path(path).stem
            for col in ta.column_names:
                if (table, col) in VOLATILE_COLUMNS:
                    continue
                for i, (x, y) in enumerate(zip(ta[col].to_pylist(), tb[col].to_pylist())):
                    if not close(x, y):
                        out.append(f"{name}/{path}: {col}[{i}] {x!r} vs {y!r}")
                        break
        elif path.endswith(".npy"):
            xa, xb = np.load(io.BytesIO(a[path])), np.load(io.BytesIO(b[path]))
            if xa.shape != xb.shape or not np.allclose(xa, xb, rtol=RTOL, atol=ATOL, equal_nan=True):
                out.append(f"{name}/{path}: array differs")
        elif path == "manifest.json":
            ma, mb = json.loads(a[path]), json.loads(b[path])
            for m in (ma, mb):
                for k in VOLATILE_MANIFEST:
                    m.pop(k, None)
                for k in VOLATILE_PRODUCER:
                    m.get("producer", {}).pop(k, None)
                for f in m.get("files", []):
                    for k in VOLATILE_FILE:
                        f.pop(k, None)
            if ma != mb:
                keys = [k for k in set(ma) | set(mb) if ma.get(k) != mb.get(k)]
                out.append(f"{name}/manifest.json differs in {sorted(keys)}")
        elif path.endswith(".json"):
            ja, jb = strip(json.loads(a[path]), VOLATILE_RUN_CONFIG), strip(json.loads(b[path]), VOLATILE_RUN_CONFIG)
            if ja != jb:
                keys = sorted(k for k in set(ja) | set(jb) if ja.get(k) != jb.get(k)) if isinstance(ja, dict) else []
                out.append(f"{name}/{path} differs in {keys}")
        elif path.endswith(BY_NAME_ONLY) or path.startswith("provenance/"):
            continue
        elif a[path] != b[path]:
            out.append(f"{name}/{path}: bytes differ")
    return out


def main() -> int:
    committed, regenerated = Path(sys.argv[1]), Path(sys.argv[2])
    za = sorted(p.relative_to(committed) for p in committed.rglob("*.kinopt.zip"))
    zb = sorted(p.relative_to(regenerated) for p in regenerated.rglob("*.kinopt.zip"))
    print(f"excluded from the comparison: manifest {sorted(VOLATILE_MANIFEST)}, producer {sorted(VOLATILE_PRODUCER)}, "
          f"file {sorted(VOLATILE_FILE)}, columns {sorted(VOLATILE_COLUMNS)}, files by name only {BY_NAME_ONLY}; "
          f"floats rtol {RTOL} atol {ATOL}")
    problems: list[str] = []
    if za != zb:
        problems.append(f"bundle sets differ: {sorted(set(map(str, za)) ^ set(map(str, zb)))}")
    for rel in za:
        if rel in zb:
            problems += compare_bundle(str(rel), read_zip(committed / rel), read_zip(regenerated / rel))
    for p in problems:
        print("DIFF", p)
    print(f"{len(za)} bundles compared, {len(problems)} difference(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    code = main()
    sys.stdout.flush()
    # os._exit: pyarrow's thread pool can hang the interpreter's shutdown after the work is done
    os._exit(code)

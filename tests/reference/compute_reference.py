#!/usr/bin/env python3
"""Reference results for kinopt-vis's what-if engine, computed by KinOpt's own kinopt.analysis functions.

For each scenario (edits of α / β, kinase knockouts and inhibitions, another start's weights, another transform), the
edits are applied to the synthetic bundle's tables exactly as src/lib/resim/scenario.ts applies them, and KinOpt
computes the predictions, activities, knockouts, dominance, fragility, edge load and the control DAG of every protein.
Writes tests/reference/scenarios.json (edits and results). The parity test (tests/parity/engine.test.ts) applies the
same edits with the TypeScript engine and compares.

Usage: python tests/reference/compute_reference.py [--bundle tests/fixtures/synthetic.kinopt.zip]
       (bundle 1.1) … --bundle tests/fixtures/1.1/limits.kinopt.zip --out tests/reference/scenarios-1.1.json
Needs: kinopt==0.11.0 (tests/requirements-fixtures.txt), or 0.12.0 (tests/requirements-fixtures-1.1.txt) for bundle 1.1.
"""
from __future__ import annotations

import argparse
import io
import json
import math
import os
import sys
import zipfile
from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow.parquet as pq

EPS = 1e-12


def read_bundle(path: Path):
    with zipfile.ZipFile(path) as zf:
        names = [n for n in zf.namelist() if not n.endswith("/")]
        root = min((n for n in names if n.endswith("manifest.json")), key=len)[: -len("manifest.json")]
        tbl = lambda p: pq.read_table(io.BytesIO(zf.read(root + p))).to_pandas()
        manifest = json.loads(zf.read(root + "manifest.json"))
        model = json.loads(zf.read(root + "resim/model.json"))
        return {"alpha": tbl("tables/edge_weights.parquet"), "beta": tbl("tables/regulator_weights.parquet"),
                "series": tbl("resim/kinase_series.parquet"), "msp": tbl("tables/multistart_parameters.parquet"),
                "manifest": manifest, "model": model}


def norm(x):
    return "" if x is None or (isinstance(x, float) and math.isnan(x)) else str(x)


def set_in_group(df, in_group, is_target, col, value, renormalize):
    df = df.copy()
    g = in_group(df)
    t = g & is_target(df)
    others = df.loc[g & ~t, col].sum()
    if renormalize and others > 0:
        df.loc[g & ~t, col] = df.loc[g & ~t, col] * ((1 - value) / others)
    df.loc[t, col] = value
    return df


def apply_edits(alpha, beta, edits):
    a = alpha.copy()
    b = beta.copy()
    a["_ps"] = a["psite"].map(norm)
    b["_c"] = b["component"].map(norm)
    for e in edits:
        if e["op"] == "alpha":
            a = set_in_group(a, lambda d: (d["protein"] == e["protein"]) & (d["_ps"] == e["psite"]),
                             lambda d: d["kinase"] == e["kinase"], "alpha", e["value"], e["renormalize"])
        elif e["op"] == "beta":
            b = set_in_group(b, lambda d: d["kinase"] == e["kinase"], lambda d: d["_c"] == e["component"], "beta",
                             e["value"], e["renormalize"])
        elif e["op"] == "knockout_kinase":
            for (p, s), grp in a[a["kinase"] == e["kinase"]].groupby(["protein", "_ps"]):
                m = (a["protein"] == p) & (a["_ps"] == s)
                a.loc[m & (a["kinase"] == e["kinase"]), "alpha"] = 0.0
                tot = a.loc[m, "alpha"].fillna(0).sum()
                if tot > EPS:
                    a.loc[m, "alpha"] = a.loc[m, "alpha"] / tot
        elif e["op"] == "inhibit":
            b.loc[b["kinase"] == e["kinase"], "beta"] = b.loc[b["kinase"] == e["kinase"], "beta"] * e["factor"]
        elif e["op"] == "start":
            am = {(x["protein"], x["psite"], x["kinase"]): x["value"] for x in e["alpha"]}
            bm = {(x["kinase"], x["component"]): x["value"] for x in e["beta"]}
            a["alpha"] = [am.get((p, s, k), np.nan) for p, s, k in zip(a["protein"], a["_ps"], a["kinase"])]
            b["beta"] = [bm.get((k, c), np.nan) for k, c in zip(b["kinase"], b["_c"])]
    return a.drop(columns="_ps"), b.drop(columns="_c")


def kinopt_frames(alpha, beta, series, time):
    """The DataFrames kinopt.analysis expects: Alpha / Beta sheets and an input1-like series table (x1 … xT)."""
    al = pd.DataFrame({"Gene": alpha["protein"], "Psite": alpha["psite"], "Kinase": alpha["kinase"], "Alpha": alpha["alpha"]})
    be = pd.DataFrame({"Kinase": beta["kinase"], "Psite": beta["component"], "Beta": beta["beta"]})
    cols = [f"x{i + 1}" for i in range(len(time))]
    ti = {t: i for i, t in enumerate(time)}
    rows = {}
    for k, c, t, v in zip(series["kinase"], series["component"], series["time"], series["value"]):
        rows.setdefault((k, norm(c)), [np.nan] * len(time))[ti[t]] = v
    se = pd.DataFrame([{"GeneID": k, "Psite": (c or np.nan), **dict(zip(cols, v))} for (k, c), v in rows.items()])
    return al, be, se, cols


def records(df):
    out = []
    for r in df.to_dict("records"):
        out.append({k: (None if isinstance(v, float) and math.isnan(v) else (v.item() if hasattr(v, "item") else v)) for k, v in r.items()})
    return out


def scenarios(d):
    a, b, msp = d["alpha"], d["beta"], d["msp"]
    kinases = sorted(set(b["kinase"]))
    first_site = a.iloc[-1]
    multi = a.groupby(["protein", "psite"], dropna=False).filter(lambda g: len(g) > 1).iloc[0]
    out = [{"id": "baseline", "edits": []}]
    out.append({"id": "alpha-renorm", "edits": [{"op": "alpha", "protein": multi["protein"], "psite": norm(multi["psite"]), "kinase": multi["kinase"], "value": 0.9, "renormalize": True}]})
    out.append({"id": "alpha-raw", "edits": [{"op": "alpha", "protein": multi["protein"], "psite": norm(multi["psite"]), "kinase": multi["kinase"], "value": 0.9, "renormalize": False}]})
    bk = b.groupby("kinase").filter(lambda g: len(g) > 1).iloc[-1]
    out.append({"id": "beta-renorm", "edits": [{"op": "beta", "kinase": bk["kinase"], "component": norm(bk["component"]), "value": 0.25, "renormalize": True}]})
    out.append({"id": "beta-raw", "edits": [{"op": "beta", "kinase": bk["kinase"], "component": norm(bk["component"]), "value": 0.25, "renormalize": False}]})
    for k in kinases:
        out.append({"id": f"knockout-{k}", "edits": [{"op": "knockout_kinase", "kinase": k}]})
    out.append({"id": f"inhibit-{kinases[0]}", "edits": [{"op": "inhibit", "kinase": kinases[0], "factor": 0.3}]})
    for s in sorted(set(msp["start"])):
        sub = msp[msp["start"] == s]
        al = [{"protein": r["protein"], "psite": norm(r["psite"]), "kinase": r["kinase"], "value": float(r["value"])} for _, r in sub[sub["parameter"] == "alpha"].iterrows()]
        be = [{"kinase": r["kinase"], "component": norm(r["component"]), "value": float(r["value"])} for _, r in sub[sub["parameter"] == "beta"].iterrows()]
        out.append({"id": f"start-{s}", "edits": [{"op": "start", "alpha": al, "beta": be}]})
    for t in ("none", "clip", "softplus"):
        out.append({"id": f"transform-{t}", "edits": [], "transform": t})
    out.append({"id": "combined", "edits": [out[1]["edits"][0], {"op": "knockout_kinase", "kinase": kinases[-1]}], "transform": "clip"})
    del first_site
    return out


def main() -> None:
    from kinopt import __version__
    from kinopt import analysis as an

    ap = argparse.ArgumentParser()
    ap.add_argument("--bundle", default="tests/fixtures/synthetic.kinopt.zip")
    ap.add_argument("--out", default="tests/reference/scenarios.json")
    args = ap.parse_args()
    d = read_bundle(Path(args.bundle))
    time = sorted(set(d["series"]["time"]))
    run_transform = d["model"]["transform"]
    results = []
    for sc in scenarios(d):
        a, b = apply_edits(d["alpha"], d["beta"], sc["edits"])
        al, be, se, cols = kinopt_frames(a, b, d["series"], time)
        t = sc.get("transform", run_transform)
        ko = an.knockouts(al, be, se, time, renormalize=True, transform="none", time_cols=cols)
        proteins = sorted(set(a["protein"]))
        results.append({
            "id": sc["id"], "edits": sc["edits"], "transform": t,
            "prediction": records(an.reconstruction(al, be, se, time, transform=t, time_cols=cols)),
            "activity": records(an.kinase_activity(be, se, time, time_cols=cols)),
            "contributions": records(an.contributions(al, be, se, time, time_cols=cols)),
            "knockouts": records(ko),
            "dominance": records(an.target_dominance(al, be, se, time, time_cols=cols)),
            "fragility": records(an.target_fragility(al, be, se, time, transform="none", time_cols=cols)),
            "edge_load": records(an.edge_load(al, be, se, time, time_cols=cols)),
            "control_dag": {p: records(an.control_dag(ko, p)) for p in proteins},
        })
    out = {"kinopt_version": __version__, "bundle": Path(args.bundle).name, "time": time, "run_transform": run_transform,
           "scenarios": results}
    Path(args.out).write_text(json.dumps(out, indent=1, allow_nan=False) + "\n")
    print(f"wrote {args.out}: {len(results)} scenarios (kinopt {__version__})")


if __name__ == "__main__":
    main()
    sys.stdout.flush()
    os._exit(0)  # pyarrow's thread pool can hang the interpreter's shutdown

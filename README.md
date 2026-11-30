# kinopt-vis

> [!IMPORTANT]
> **Pre-alpha: under active development.** Nothing is released yet; the bundle contract may still change.

**kinopt-vis** is an offline, single-file viewer for **KinOpt** run bundles: kinase–substrate network optimisation (kinase activities, α/β weights, contributions, knockouts).
It is built the same way as [phoskintime-vis](https://github.com/BioVisForge/phoskintime-vis): same framework, structure,
UI and layout, so the three viewers feel like one family.

## How it fits together

```
KinOpt run  ──▶  run bundle (<run>.kinopt/ or <run>.kinopt.zip)  ──▶  kinopt-vis (in the browser, offline)
                       manifest.json + tables/*.parquet + arrays/*.npy + provenance/ + resim/
```

- **Producer:** [KinOpt](https://github.com/bibymaths/KinOpt) writes the run bundle.
- **Contract:** the bundle is validated against `contracts/kinopt/<version>/`
  (`manifest.schema.json`, `tables.json`), published by KinOpt. Null means missing, never 0.
- **Planned stack** (as phoskintime-vis): Svelte 5, SveltePlot, Vite; built into one offline HTML file;
  ajv (schema validation), fflate (zip), hyparquet (Parquet).

## Status

Repository scaffold only. See the issues and the roadmap for planned views.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md).
Questions: [SUPPORT.md](SUPPORT.md).

## Citation

See [CITATION.cff](CITATION.cff).

## License

BSD-3-Clause, see [LICENSE](LICENSE).

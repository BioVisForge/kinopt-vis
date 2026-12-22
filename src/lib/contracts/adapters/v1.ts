import type { BundleMeta, FileEntry, LicenceInfo } from '../../model/types'
import type { VersionAdapter } from './types'

const s = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const n = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

const list = (v: unknown): any[] => (Array.isArray(v) ? v : [])
const licence = (l: any): LicenceInfo => ({ licences: list(l?.licences), nonCommercial: l?.non_commercial === true, noRedistribution: l?.no_redistribution === true, notes: list(l?.notes).map(String) })
const siteOf = (x: any): string => (typeof x === 'string' ? x : (s(x?.site_id) ?? JSON.stringify(x)))

/** KinOpt bundle_schema 1.x. */
export const adapterV1: VersionAdapter = {
  id: 'v1',
  major: 1,
  contracts: [
    { minor: 0, contract: '1.0', provisional: false },
    { minor: 1, contract: '1.1', provisional: false },
  ],
  toMeta(m): BundleMeta {
    const files: FileEntry[] = (m.files ?? []).map((f: any) => ({
      path: f.path,
      sha256: f.sha256,
      bytes: f.bytes,
      kind: f.kind,
      table: s(f.table) ?? undefined,
      rows: n(f.rows) ?? undefined,
      columns: Array.isArray(f.columns) ? f.columns.map((c: any) => ({ name: c.name, dtype: c.dtype, unit: s(c.unit), nullable: c.nullable ?? true })) : undefined,
      array: f.array ? { name: s(f.array.name) ?? f.path.replace(/^.*\//, '').replace(/\.npy$/, ''), dtype: s(f.array.dtype) ?? undefined, shape: f.array.shape, axes: f.array.axes } : undefined,
    }))
    const p = m.producer ?? {}
    const kd = m.kinase_data, np = m.network_provenance
    return {
      schemaVersion: m.bundle_schema,
      adapter: this.id,
      bundleId: m.bundle_id,
      createdUtc: m.created_utc,
      runCreatedUtc: s(m.run_created_utc),
      kinoptVersion: p.kinopt_version,
      gitCommit: s(p.git_commit),
      gitBranch: s(p.git_branch),
      gitDirty: typeof p.git_dirty === 'boolean' ? p.git_dirty : null,
      repository: s(p.repository),
      doi: s(p.doi),
      writerVersion: s(p.bundle_writer_version),
      workflows: m.workflows,
      modelId: String(m.model.model_id),
      modelVariant: s(m.model.variant),
      modelDescription: s(m.model.description),
      config: m.config ?? {},
      configSha256: m.config_sha256,
      parameterOrderSha256: m.parameter_order_sha256,
      seeds: { startSeed: m.seeds.start_seed, baseSeed: m.seeds.base_seed, starts: m.seeds.starts ?? [] },
      selectedStart: n(m.selected_start),
      inputs: (m.inputs ?? []).map((i: any) => ({ name: i.name, sha256: i.sha256, bytes: n(i.bytes), copied: !!i.copied, path: s(i.path), description: s(i.description) })),
      files,
      missing: (m.missing ?? []).map((x: any) => ({ item: x.item, reason: x.reason })),
      skipped: (m.skipped ?? []).map((x: any) => ({ item: x.item, reason: x.reason })),
      warnings: (m.warnings ?? []).map((w: any) => ({ code: s(w.code), message: w.message })),
      loss: m.loss ? { type: s(m.loss.type), version: m.loss.version, formula: s(m.loss.formula), declared: true } : { type: s(m.config?.loss_type), version: 1, formula: null, declared: false },
      licences: m.licences ? licence(m.licences) : null,
      kinaseData: kd
        ? {
            fallback: kd.fallback,
            withData: list(kd.kinases_with_data).map((k) => ({ kinase: k.kinase, gene: s(k.gene) })),
            without: list(kd.kinases_without_data).map((k) => ({ kinase: k.kinase, gene: s(k.gene), lostSites: list(k.lost_sites) })),
            conditionalSites: list(kd.conditional_sites).map((x) => ({ site: siteOf(x), lost: list(x.lost_kinases) })),
            sitesNotFitted: [...new Set([...list(kd.sites_without_kinase), ...list(kd.sites_dropped)].map(siteOf))],
            conditionalNote: String(kd.conditional_weights),
          }
        : null,
      network: np
        ? {
            licences: licence(np.licences),
            sources: Object.entries(np.sources ?? {}).map(([name, x]: [string, any]) => ({ name, version: s(x?.version), licence: s(x?.licence), scoreKind: s(x?.score_kind) })),
            edgesUsed: np.edges_used,
            edgesLeftOut: Object.entries(np.edges_left_out ?? {}).map(([reason, c]) => ({ reason, count: Number(c) })),
            inputSha256: np.input_sha256,
            edgesSha256: np.edges_sha256,
            storage: np.storage,
          }
        : null,
      values: m.values ? { valueType: m.values.value_type, baseline: n(m.values.baseline), withoutBaseline: list(m.values.series_without_baseline) } : null,
      time: m.time ? { unit: m.time.time_unit, count: list(m.time.times).length } : null,
      unresolved: list(m.identifiers?.unresolved).map((x) => ({ table: x.table, input: x.input, status: x.status, reason: s(x.reason) })),
      prior: m.alpha_prior ? { source: m.alpha_prior.source, strength: m.alpha_prior.strength, key: JSON.stringify(m.alpha_prior), licences: licence(m.alpha_prior.licences) } : null,
      betaSign: s(m.weight_signs?.beta),
    }
  },
}

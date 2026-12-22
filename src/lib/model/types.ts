/**
 * The app's internal data model. Panels see only these types, never the raw manifest of a
 * specific bundle_schema version: version adapters (src/lib/contracts/adapters) map each
 * supported schema version onto this model.
 *
 * Adapted from phoskintime-vis src/lib/model/types.ts (see NOTICE).
 */

export type ColumnValues = Float64Array | (string | null)[] | (boolean | null)[]

export type Dtype = 'float64' | 'int64' | 'string' | 'bool'

/** A decoded table, column-oriented. Numeric nulls are NaN in `values` and 0 in `valid`. */
export interface Column {
  name: string
  dtype: Dtype
  unit: string | null
  values: ColumnValues
  /** For numeric columns: valid[i] === 0 means the value is null (a gap, never zero). */
  valid?: Uint8Array
}

export interface Table {
  name: string
  path: string
  rows: number
  columns: Record<string, Column>
}

export interface NpyArray {
  dtype: string
  shape: number[]
  fortranOrder: boolean
  data: Float64Array | Float32Array | Int32Array | BigInt64Array | Uint8Array
}

export interface ColumnMeta {
  name: string
  dtype: Dtype
  unit: string | null
  nullable: boolean
}

export interface FileEntry {
  path: string
  sha256: string
  bytes: number
  kind: 'provenance' | 'table' | 'array' | 'resim'
  /** Tables (tables/ and resim/*.parquet): the table name. */
  table?: string
  rows?: number
  columns?: ColumnMeta[]
  array?: { name: string; dtype?: string; shape?: number[]; axes?: string[] }
}

export interface Reasoned {
  item: string
  reason: string
}

export interface InputMeta {
  name: string
  sha256: string
  bytes: number | null
  copied: boolean
  path: string | null
  description: string | null
}

export interface LicenceInfo {
  licences: string[]
  nonCommercial: boolean
  noRedistribution: boolean
  notes: string[]
}

/** The fitted loss. A bundle without the manifest field (schema 1.0) has version 1. */
export interface LossInfo {
  type: string | null
  version: number
  formula: string | null
  /** false: derived from the configuration of a bundle without the field. */
  declared: boolean
}

/** Kinases without data and what KinOpt did about them (schema 1.1). Sites are canonical ids. */
export interface KinaseData {
  fallback: string
  withData: { kinase: string; gene: string | null }[]
  without: { kinase: string; gene: string | null; lostSites: string[] }[]
  conditionalSites: { site: string; lost: string[] }[]
  sitesNotFitted: string[]
  /** What the flag means, in KinOpt's words. */
  conditionalNote: string
}

export interface NetworkInfo {
  licences: LicenceInfo
  sources: { name: string; version: string | null; licence: string | null; scoreKind: string | null }[]
  edgesUsed: number
  edgesLeftOut: { reason: string; count: number }[]
  inputSha256: string
  edgesSha256: string
  storage: string
}

export interface BundleMeta {
  schemaVersion: string
  adapter: string
  bundleId: string
  createdUtc: string
  runCreatedUtc: string | null
  kinoptVersion: string
  gitCommit: string | null
  gitBranch: string | null
  gitDirty: boolean | null
  repository: string | null
  doi: string | null
  writerVersion: string | null
  workflows: string[]
  modelId: string
  /** The prediction transform of the run (clip, none, softplus). */
  modelVariant: string | null
  modelDescription: string | null
  config: Record<string, unknown>
  configSha256: string
  parameterOrderSha256: string
  seeds: { startSeed: number; baseSeed: number; starts: number[] }
  selectedStart: number | null
  inputs: InputMeta[]
  files: FileEntry[]
  missing: Reasoned[]
  skipped: Reasoned[]
  warnings: { code: string | null; message: string }[]
  loss: LossInfo
  /** The rest is null or empty before schema 1.1. */
  licences: LicenceInfo | null
  kinaseData: KinaseData | null
  network: NetworkInfo | null
  values: { valueType: string; baseline: number | null; withoutBaseline: string[] } | null
  time: { unit: string; count: number } | null
  /** Input rows without a canonical id: listed, not fitted. */
  unresolved: { table: string; input: string; status: string; reason: string | null }[]
  prior: { source: string; strength: number; /** the whole manifest entry (with its hashes): equal for the same prior */ key: string; licences: LicenceInfo } | null
  /** What the sign of a β means, in KinOpt's words. */
  betaSign: string | null
}

/** verified: every check passed; unverified: opened on request despite integrity problems. */
export type VerifyState = 'verified' | 'unverified'

export interface FileCheck {
  path: string
  expected: string
  actual: string | null
  ok: boolean
  error?: string
}

/** An integrity problem: the bundle is refused unless the user opens it unverified. */
export interface Problem {
  kind: 'sha256' | 'size' | 'absent' | 'dtype' | 'nullability' | 'columns'
  path: string
  message: string
}

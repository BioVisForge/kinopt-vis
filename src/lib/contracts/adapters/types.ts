import type { BundleMeta } from '../../model/types'

export interface VendoredContract {
  minor: number
  /** Directory under contracts/kinopt/ with the schema and tables.json. */
  contract: string
  /** True while the copy is not from a KinOpt release tag (see its SOURCE.md); shown as a notice. */
  provisional: boolean
}

/**
 * A version adapter maps one upstream bundle_schema major version onto the internal model.
 * A new upstream major means a new adapter file, registered in adapters/index.ts; panels and
 * the model do not change. (Adapted from phoskintime-vis, see NOTICE.)
 */
export interface VersionAdapter {
  id: string
  major: number
  /** Vendored contracts of this major, by minor. A newer minor is checked against the last one, with a notice. */
  contracts: VendoredContract[]
  toMeta(manifest: Record<string, any>): BundleMeta
}

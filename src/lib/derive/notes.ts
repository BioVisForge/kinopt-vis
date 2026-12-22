/** What a reader must know before using a run's numbers: conditional α, the loss, licences and the prior (bundle 1.1). */
import type { LoadedBundle } from '../model/bundle'
import type { BundleMeta, LicenceInfo, LossInfo } from '../model/types'
import type { PanelDef } from '../panels/types'

/** Tables whose rows are α or are computed from the α of a site. */
const FROM_ALPHA = ['kinase_load', 'multistart_parameters', 'edge_load', 'contributions', 'network_edges', 'knockouts', 'knockout_matrix', 'target_dominance', 'target_fragility']
const OBJECTIVE_PANELS = ['ms-rank', 'ms-convergence']

export const lossText = (l: LossInfo) => `${l.type ?? 'unknown'}, version ${l.version}`

/** Objective values may be compared only between runs with the same loss type and version. */
export const sameLoss = (a: LossInfo, b: LossInfo) => a.type !== null && a.type === b.type && a.version === b.version

/** The objective includes the penalty of a prior on α, so runs with different priors have different objectives too. */
export const sameObjective = (a: BundleMeta, b: BundleMeta) => sameLoss(a.loss, b.loss) && (a.prior?.key ?? null) === (b.prior?.key ?? null)

/** KinOpt's known issue KO1: the weighted loss before version 2 can stop far from the best fit. */
export function lossIssue(b: LoadedBundle): string | null {
  const { type, version } = b.meta.loss
  if (type !== 'weighted' || version >= 2) return null
  return (
    'Check this fit: it used version 1 of the weighted loss, which can stop far from the best fit when all sites are (nearly) equal at a time point. ' +
    'An objective far smaller than the MSE is a sign of it. KinOpt 0.12.0 fixed this; see KO1 in KinOpt’s KNOWN_ISSUES.md.'
  )
}

export function licenceText(l: LicenceInfo): string {
  const limits = [l.nonCommercial ? 'non-commercial use only' : '', l.noRedistribution ? 'no redistribution' : ''].filter(Boolean)
  return `${l.licences.join(', ') || 'unknown'}${limits.length ? ` (${limits.join(', ')})` : ''}`
}

/** Licences of the network and of the prior, for the provenance of an export; null if the bundle gives none. */
export function bundleLicences(b: LoadedBundle): string | null {
  const parts = [b.meta.licences ? licenceText(b.meta.licences) : '', b.meta.prior ? `prior: ${licenceText(b.meta.prior.licences)}` : ''].filter(Boolean)
  return parts.join('; ') || null
}

const SHARE_NOTE = 'The licences of the network or prior do not allow redistribution: check them before you share this file.'

export const noRedistribution = (b: LoadedBundle) => !!(b.meta.licences?.noRedistribution || b.meta.prior?.licences.noRedistribution)

export function conditionalNote(b: LoadedBundle): string | null {
  const sites = b.meta.kinaseData?.conditionalSites ?? []
  if (!sites.length) return null
  const lost = [...new Set(sites.flatMap((s) => s.lost))].map((k) => b.names.protein(k))
  const some = (xs: string[]) => (xs.length > 8 ? `${xs.slice(0, 8).join(', ')} and ${xs.length - 8} more` : xs.join(', '))
  return `†: conditional α. KinOpt dropped kinases without data (${some(lost)}) from ${sites.length} site(s): ${some(sites.map((s) => b.names.canonical(s.site)))}. The α of the remaining kinases sum to 1 without them, so the shares and what is computed from them hold only under that drop.`
}

export const priorNote = (b: LoadedBundle): string | null =>
  b.meta.prior ? `α were fitted with a prior from ${b.meta.prior.source} (strength ${b.meta.prior.strength}): they are not determined by the time series alone.` : null

/** Notes under a panel, on screen and in every export of it. */
export function panelNotes(b: LoadedBundle, def: Pick<PanelDef, 'id' | 'requires'>): string[] {
  const alpha = def.requires.some((r) => FROM_ALPHA.includes(r.table) || (r.table === 'edge_weights' && r.columns?.includes('alpha')))
  const objective = OBJECTIVE_PANELS.includes(def.id)
  return [
    alpha ? conditionalNote(b) : null,
    alpha || objective ? priorNote(b) : null,
    objective ? `Loss: ${lossText(b.meta.loss)}. Objectives are comparable only between runs with the same loss type and version${b.meta.prior ? ' and the same prior, whose penalty they include' : ''}.` : null,
    objective ? lossIssue(b) : null,
  ].filter((x): x is string => x !== null)
}

/** Header lines of a data file that is not made by the panel export (licences and notes; nothing for a run without them). */
export const downloadHeader = (b: LoadedBundle): string =>
  [bundleLicences(b) ? `network_licence: ${bundleLicences(b)}` : null, ...[conditionalNote(b), priorNote(b), noRedistribution(b) ? SHARE_NOTE : null].map((n) => n && `note: ${n}`)].filter(Boolean).map((l) => `# ${l}\n`).join('')

/** Added to exports only; on screen the Overview says it once. */
export const exportNotes = (b: LoadedBundle, def: Pick<PanelDef, 'id' | 'requires'>): string[] => [
  ...panelNotes(b, def),
  ...(noRedistribution(b) ? [SHARE_NOTE] : []),
]

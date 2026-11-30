/** Facts for the Overview tiles, from the KinOpt tables (pure; unit-tested on the synthetic bundle). */
import type { LoadedBundle } from '../model/bundle'
import { bool, num, str } from '../transforms/table'
import { checkParameterOrder } from './starts'

export interface OverviewFacts {
  objective: number | null
  objectiveLabel: string | null
  sse: number | null
  rmse: number | null
  r2: number | null
  starts: number
  startsConverged: number
  startsAccepted: number
  /** The selected start (written to the workbook) is not accepted: KinOpt fell back to the best feasible start. */
  selectedNotAccepted: boolean
  /** The workbook's Summary sheet. */
  metrics: { metric: string; value: number | null; text: string | null }[]
  hasKkt: boolean
  constraints: { passed: number; total: number } | null
  kkt: { passed: number; total: number; source: string | null } | null
  negative: { flagged: number; total: number } | null
  reconstruction: { passed: number; total: number } | null
  sites: number
  kinases: number
  edges: number
  betas: number
  timePoints: number
  knockouts: number | null
  /** manifest.parameter_order_sha256 matches the α / β tables (KinOpt's parameter labels). */
  parameterOrderOk: boolean
}

const passCount = (b: (boolean | null)[]) => ({ passed: b.filter((x) => x === true).length, total: b.length })

export async function overviewFacts(b: LoadedBundle): Promise<OverviewFacts> {
  const [metrics, ms, ew, rw, est] = await Promise.all(['metrics', 'multistart', 'edge_weights', 'regulator_weights', 'estimated'].map((t) => b.table(t)))
  const M = str(metrics, 'metric'), V = num(metrics, 'value')
  const metric = (re: RegExp) => {
    const i = M.findIndex((x) => !!x && re.test(x))
    return i >= 0 && Number.isFinite(V[i]) ? { v: V[i], label: M[i] } : null
  }
  const obj = metric(/^objective/i)
  const opt = async (name: string) => (b.hasTable(name) ? b.table(name) : null)
  const [cc, kkt, pc, rec] = await Promise.all([opt('constraint_checks'), opt('kkt_conditions'), opt('prediction_check'), opt('reconstruction')])
  const P = str(ew, 'protein'), S = str(ew, 'psite')
  return {
    objective: obj?.v ?? null,
    objectiveLabel: obj?.label ?? null,
    sse: metric(/^sse$/i)?.v ?? null,
    rmse: metric(/^rmse$/i)?.v ?? null,
    r2: metric(/^r-?squared|^r²|^r2$/i)?.v ?? null,
    starts: ms.rows,
    startsConverged: bool(ms, 'success').filter((x) => x === true).length,
    startsAccepted: bool(ms, 'accepted').filter((x) => x === true).length,
    selectedNotAccepted: (() => {
      const S = bool(ms, 'selected'), A = bool(ms, 'accepted')
      return S.some((s, i) => s === true && A[i] !== true)
    })(),
    metrics: (() => {
      const T = str(metrics, 'text')
      return M.map((m, i) => ({ metric: m ?? '', value: Number.isFinite(V[i]) ? V[i] : null, text: T[i] }))
    })(),
    hasKkt: 'kkt_passed' in ms.columns,
    constraints: cc ? passCount(bool(cc, 'passed')) : null,
    kkt: kkt ? { ...passCount(bool(kkt, 'passed')), source: [...new Set(str(kkt, 'source').filter(Boolean))].join(', ') || null } : null,
    negative: pc ? { flagged: bool(pc, 'negative').filter((x) => x === true).length, total: pc.rows } : null,
    reconstruction: rec ? passCount(bool(rec, 'reproduced')) : null,
    sites: new Set(P.map((p, i) => `${p}:${S[i] ?? ''}`)).size,
    kinases: new Set([...str(rw, 'kinase'), ...str(ew, 'kinase')]).size,
    edges: ew.rows,
    betas: rw.rows,
    timePoints: new Set(num(est, 'time')).size,
    knockouts: b.tableEntry('knockouts')?.rows ?? null,
    parameterOrderOk: (await checkParameterOrder(b)).ok,
  }
}

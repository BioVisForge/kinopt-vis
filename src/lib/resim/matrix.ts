/**
 * kinopt.analysis.knockout_matrix (v0.11.0) ported: the kinase × target grid behind the former app's knockout heatmap.
 * Drop null effects and |effect| < min_abs; keep the top_pos largest and top_neg smallest (duplicates dropped); keep the
 * max_kinases kinases and max_targets targets with the largest Σ|effect|; order kinases by Σ|effect|, targets by their
 * protein's Σ|effect| then residue number; duplicates averaged; empty cells null.
 */
export interface KoRow {
  protein: string
  psite: string | null
  kinase: string
  effect: number
}
export interface MatrixCell {
  kinase: string
  protein: string
  psite: string
  kinase_order: number
  target_order: number
  effect: number | null
  selected: boolean
}

/** app/kinopt.py::_psite_sort_key: (first number in the string, string); no digits → (1e18, string). */
export function psiteSortKey(s: string): [number, string] {
  const m = /(\d+)/.exec(s)
  return [m ? Number(m[1]) : 1e18, s]
}
const cmpKey = (a: [number, string], b: [number, string]) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0)

/** pandas groupby(sorted keys) then sort_values(descending) keeps the key order on ties. */
function orderByAbsSum<T>(rows: T[], key: (r: T) => string, eff: (r: T) => number): string[] {
  const m = new Map<string, number>()
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + Math.abs(eff(r)))
  return [...m.keys()].sort().map((k, i) => ({ k, v: m.get(k)!, i })).sort((a, b) => b.v - a.v || a.i - b.i).map((x) => x.k)
}

export function knockoutMatrix(ko: KoRow[], opts: { topPos?: number; topNeg?: number; minAbs?: number; maxKinases?: number; maxTargets?: number } = {}): MatrixCell[] {
  const { topPos = 80, topNeg = 80, minAbs = 0, maxKinases = 60, maxTargets = 120 } = opts
  // pandas astype(str): a null psite becomes "nan"
  let d = ko.map((r) => ({ protein: r.protein, psite: r.psite ?? 'nan', kinase: r.kinase, effect: r.effect })).filter((r) => !Number.isNaN(r.effect) && (minAbs <= 0 || Math.abs(r.effect) >= minAbs))
  if (!d.length) return []
  const idx = d.map((r, i) => ({ r, i }))
  const pos = [...idx].sort((a, b) => b.r.effect - a.r.effect || a.i - b.i).slice(0, topPos)
  const neg = [...idx].sort((a, b) => a.r.effect - b.r.effect || a.i - b.i).slice(0, topNeg)
  const seen = new Set<string>()
  d = [...pos, ...neg].map((x) => x.r).filter((r) => {
    const k = `${r.protein}\u0000${r.psite}\u0000${r.kinase}`
    return seen.has(k) ? false : (seen.add(k), true)
  })
  const tkey = (r: { protein: string; psite: string }) => `${r.protein}\u0000${r.psite}`
  const kinasesTop = new Set(orderByAbsSum(d, (r) => r.kinase, (r) => r.effect).slice(0, maxKinases))
  const targetsTop = new Set(orderByAbsSum(d, tkey, (r) => r.effect).slice(0, maxTargets))
  d = d.filter((r) => kinasesTop.has(r.kinase) && targetsTop.has(tkey(r)))
  if (!d.length) return []
  const kinases = orderByAbsSum(d, (r) => r.kinase, (r) => r.effect)
  const genes = orderByAbsSum(d, (r) => r.protein, (r) => r.effect)
  const ordered = genes.flatMap((g) => [...new Set(d.filter((r) => r.protein === g).map((r) => r.psite))].sort((a, b) => cmpKey(psiteSortKey(a), psiteSortKey(b))).map((p) => [g, p] as const))
  const agg = new Map<string, number[]>()
  for (const r of d) {
    const k = `${r.kinase}\u0000${r.protein}\u0000${r.psite}`
    ;(agg.get(k) ?? agg.set(k, []).get(k)!).push(r.effect)
  }
  const out: MatrixCell[] = []
  kinases.forEach((k, i) =>
    ordered.forEach(([g, p], j) => {
      const v = agg.get(`${k}\u0000${g}\u0000${p}`)
      const effect = v ? v.reduce((s, x) => s + x, 0) / v.length : null
      out.push({ kinase: k, protein: g, psite: p, kinase_order: i, target_order: j, effect, selected: effect !== null })
    }),
  )
  return out
}

/**
 * Deterministic layouts for the network panels (no graph library): a two-column bipartite layout ordered by
 * barycentres, and a three-layer layout for the control DAG. Same input → same positions (unit-tested).
 */
import { psiteSortKey } from '../resim/matrix'

export interface Placed {
  id: string
  x: number
  y: number
}

const byName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** Mean position of the neighbours; nodes without neighbours keep their rank. */
function barycentre(ids: string[], nbrs: Map<string, string[]>, pos: Map<string, number>): string[] {
  const score = (id: string, i: number) => {
    const n = (nbrs.get(id) ?? []).filter((x) => pos.has(x))
    return n.length ? n.reduce((s, x) => s + pos.get(x)!, 0) / n.length : i
  }
  return ids.map((id, i) => ({ id, s: score(id, i) })).sort((a, b) => a.s - b.s || byName(a.id, b.id)).map((x) => x.id)
}

/** Left column `left` (e.g. kinases), right column the other end of each edge (targets). y in [0, 1]. */
export function bipartite(edges: { from: string; to: string }[]): { left: Placed[]; right: Placed[] } {
  const nb = new Map<string, string[]>()
  for (const e of edges) {
    ;(nb.get(e.from) ?? nb.set(e.from, []).get(e.from)!).push(e.to)
    ;(nb.get(e.to) ?? nb.set(e.to, []).get(e.to)!).push(e.from)
  }
  let left = [...new Set(edges.map((e) => e.from))].sort((a, b) => (nb.get(b)!.length - nb.get(a)!.length) || byName(a, b))
  let right = [...new Set(edges.map((e) => e.to))].sort(byName)
  const ix = (ids: string[]) => new Map(ids.map((id, i) => [id, ids.length > 1 ? i / (ids.length - 1) : 0.5]))
  for (let pass = 0; pass < 4; pass++) {
    right = barycentre(right, nb, ix(left))
    left = barycentre(left, nb, ix(right))
  }
  const L = ix(left), R = ix(right)
  return { left: left.map((id) => ({ id, x: 0, y: L.get(id)! })), right: right.map((id) => ({ id, x: 1, y: R.get(id)! })) }
}

/** Three layers: root (x 0), sites (x 1, residue order), kinases (x 2, barycentre of their sites). */
export function layered(root: string, sites: string[], siteKinase: { site: string; kinase: string }[]): Placed[] {
  const s = [...new Set(sites)].sort((a, b) => psiteSortKey(a)[0] - psiteSortKey(b)[0] || byName(a, b))
  const sp = new Map(s.map((id, i) => [id, s.length > 1 ? i / (s.length - 1) : 0.5]))
  const nb = new Map<string, string[]>()
  for (const e of siteKinase) (nb.get(e.kinase) ?? nb.set(e.kinase, []).get(e.kinase)!).push(e.site)
  const k = barycentre([...nb.keys()].sort(byName), nb, sp)
  const kp = new Map(k.map((id, i) => [id, k.length > 1 ? i / (k.length - 1) : 0.5]))
  return [{ id: root, x: 0, y: 0.5 }, ...s.map((id) => ({ id, x: 1, y: sp.get(id)! })), ...k.map((id) => ({ id, x: 2, y: kp.get(id)! }))]
}

/** Edge width classes (px) for 1 + 6·w/max(w), the former app's width rule, drawn as 4 classes so exports stay vector. */
export function widthClass(w: number, max: number): number {
  const px = 1 + (6 * (Number.isFinite(w) ? Math.abs(w) : 0)) / (max || 1)
  return [1, 2.5, 4.5, 7].reduce((best, c) => (Math.abs(c - px) < Math.abs(best - px) ? c : best), 1)
}

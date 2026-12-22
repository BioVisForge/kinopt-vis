<script lang="ts">
  import type { LoadedBundle } from '../model/bundle'
  import type { PanelDef, PanelReport } from './types'
  import { availability } from './availability'
  import RawRows from '../ui/RawRows.svelte'
  import { enqueueRender } from '../ui/renderQueue'
  import { setPanelId } from '../ui/panelState'
  import { app, hashFor } from '../ui/state.svelte'
  import { panelNotes } from '../derive/notes'
  import { openExport, quickExport } from '../export/actions'
  import type { Format } from '../export/formats'

  let { def, bundle }: { def: PanelDef; bundle: LoadedBundle } = $props()
  // svelte-ignore state_referenced_locally
  setPanelId(def.id)
  const avail = $derived(availability(def, bundle))
  let report: PanelReport = $state({ rows: [], notes: [] })
  let showData = $state(false)
  let showAbout = $state(false)
  let menuOpen = $state(false)
  let figure: HTMLElement | undefined = $state()
  let error = $state<string | null>(null)
  const sources = $derived([...def.requires.map((r) => bundle.tableEntry(r.table)?.path ?? r.table), ...(def.arrays ?? []).map((a) => bundle.arrayEntry(a)?.path ?? a)])
  const titleId = $derived(`title-${def.id}`)

  // render lazily: only once the card scrolls near the viewport (keeps first paint fast)
  let host: HTMLElement | undefined = $state()
  let visible = $state(typeof IntersectionObserver === 'undefined')
  $effect(() => {
    if (!host || visible) return
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          io.disconnect()
          enqueueRender(() => (visible = true))
        }
      },
      { rootMargin: '150px' },
    )
    io.observe(host)
    return () => io.disconnect()
  })
  const loading = $derived(visible && avail.ok && report.rows.length === 0 && !error)

  function onerror(e: unknown) {
    error = (e as Error)?.message ?? String(e)
  }
  async function copyLink() {
    const url = location.href.split('#')[0] + hashFor(def.topic, def.id, app.ctx)
    try {
      await navigator.clipboard.writeText(url)
      app.toast = 'Deep link copied'
    } catch {
      app.toast = url
    }
    menuOpen = false
  }
  function quick(fmt: Format) {
    menuOpen = false
    quickExport(def, bundle, fmt)
  }
  function onKeyMenu(e: KeyboardEvent) {
    if (e.key === 'Escape') menuOpen = false
  }
</script>

<article bind:this={host} class="card" data-panel={def.id} data-rendered={visible} data-available={avail.ok} id={`panel-${def.id}`} aria-labelledby={titleId} onfocusin={() => (app.focusPanel = def.id)} onpointerenter={() => (app.focusPanel = def.id)}>
  <header>
    <div class="title-row">
      <h3 id={titleId}>{def.title}</h3>
      {#if !avail.ok}<span class="status status-na">Not available</span>{/if}
      {#if !bundle.verified}<span class="status status-unverified" title="This bundle failed its integrity checks and was opened unverified">unverified</span>{/if}
      <div class="actions" role="presentation" onkeydown={onKeyMenu}>
        <button class="ghost icon" aria-haspopup="menu" aria-expanded={menuOpen} aria-label={`Actions for ${def.title}`} onclick={() => (menuOpen = !menuOpen)} data-testid="panel-menu" disabled={!avail.ok}>⋯</button>
        {#if menuOpen}
          <div class="menu" role="menu" aria-label="Panel actions">
            {#each ['png', 'pdf', 'svg', 'csv', 'tikz'] as const as f}
              <button role="menuitem" onclick={() => quick(f)} data-testid={`export-${f}`}>Export {f === 'tikz' ? 'TikZ / PGFPlots' : f.toUpperCase()}</button>
            {/each}
            <button role="menuitem" onclick={() => { menuOpen = false; openExport([def.id]) }} data-testid="export-dialog">Export options…</button>
            <hr />
            <button role="menuitem" onclick={() => { showData = !showData; menuOpen = false }}>{showData ? 'Hide' : 'View'} data ({report.rows.length})</button>
            <button role="menuitem" onclick={copyLink}>Copy deep link</button>
            <button role="menuitem" onclick={() => { showAbout = !showAbout; menuOpen = false }}>About this plot</button>
          </div>
        {/if}
      </div>
    </div>
    <p class="definition">{def.description}</p>
    <div class="chips">{#each sources as s}<span class="src">{s.replace(/^tables\/|^arrays\/|^resim\//, '')}</span>{/each}</div>
  </header>
  {#if !avail.ok}
    <div class="na" data-testid="not-available"><strong>Not available.</strong> {avail.reason}</div>
  {:else}
    <figure class="figure" bind:this={figure} aria-label={`${def.title}. ${def.description} The plotted data is available as a table from the panel menu (View data).`}>
      <svelte:boundary {onerror}>
        {#if visible}<def.component {bundle} {report} />{:else}<div class="skeleton" aria-hidden="true"></div>{/if}
        {#snippet failed(e)}
          <div class="na err">Panel failed: {(e as Error)?.message ?? String(e)}</div>
        {/snippet}
      </svelte:boundary>
      {#if loading}<span class="visually-hidden" role="status">Loading {def.title}</span>{/if}
    </figure>
    {#if error}<div class="na err">{error}</div>{/if}
    {#each [...report.notes, ...panelNotes(bundle, def)] as n}<p class="note">{n}</p>{/each}
    {#if showAbout}
      <div class="about">
        {#if def.source.fn}<p>Data as computed by KinOpt's <code>{def.source.fn}</code>.</p>{/if}
        {#if def.source.audit.length}<p>Plotting audit: {def.source.audit.join(', ')} (docs/design/PLOT_AUDIT.md).</p>{/if}
        <p>Tables: {def.requires.map((r) => r.table).join(', ') || '—'}. Minimum bundle schema {def.minSchema}.</p>
      </div>
    {/if}
    {#if showData}<RawRows rows={bundle.names.withIds(report.rows)} caption={`Data plotted in “${def.title}”`} />{/if}
  {/if}
</article>

<style>
  .card { background: var(--kov-surface); border: 1px solid var(--kov-border); border-radius: var(--kov-radius); padding: var(--kov-space-3) var(--kov-space-4); margin: 0 0 var(--kov-space-4); }
  .card:focus-within { border-color: var(--kov-border-strong); }
  .title-row { display: flex; gap: var(--kov-space-2); align-items: center; }
  h3 { margin: 0; font-size: var(--kov-text-lg); font-weight: 650; letter-spacing: -0.005em; }
  .status { font-size: var(--kov-text-xs); padding: 1px 8px; border-radius: 999px; border: 1px solid var(--kov-border); color: var(--kov-ink-2); white-space: nowrap; }
  .status-unverified { background: var(--kov-bad-bg); color: var(--kov-bad-ink); border-color: transparent; }
  .status-na { background: var(--kov-surface-2); }
  .actions { margin-left: auto; position: relative; }
  .icon { font-size: 1.1rem; line-height: 1; padding: 2px 8px; }
  .menu { position: absolute; right: 0; top: 100%; z-index: 30; background: var(--kov-surface); border: 1px solid var(--kov-border-strong); border-radius: var(--kov-radius); box-shadow: var(--kov-shadow-pop); padding: 4px; display: flex; flex-direction: column; min-width: 210px; }
  .menu button { text-align: left; border: none; background: transparent; padding: 6px 10px; border-radius: 4px; }
  .menu button:hover, .menu button:focus-visible { background: var(--kov-surface-2); }
  .menu hr { border: none; border-top: 1px solid var(--kov-border); margin: 4px 0; }
  .definition { margin: 4px 0 6px; color: var(--kov-ink-2); font-size: var(--kov-text-sm); max-width: 110ch; }
  .chips { display: flex; gap: 4px; flex-wrap: wrap; margin-bottom: var(--kov-space-2); }
  .src { font-family: ui-monospace, Menlo, monospace; font-size: 0.7rem; color: var(--kov-ink-2); background: var(--kov-surface-2); border-radius: 4px; padding: 1px 6px; }
  .na { background: var(--kov-surface-2); border: 1px dashed var(--kov-border-strong); padding: var(--kov-space-3); border-radius: var(--kov-radius-sm); font-size: var(--kov-text-sm); }
  .err { border-color: var(--kov-bad-ink); color: var(--kov-bad-ink); }
  .note { background: var(--kov-warn-bg); border-left: 3px solid var(--kov-warn-border); color: var(--kov-warn-ink); margin: 6px 0; padding: 4px 8px; font-size: var(--kov-text-sm); border-radius: 0 4px 4px 0; }
  .figure { margin: 0; min-width: 0; }
  .figure :global(h2) { font-size: 0.82rem; font-weight: 600; margin: 2px 0; }
  .figure :global(label) { font-size: var(--kov-text-sm); color: var(--kov-ink-2); margin-right: 8px; }
  .skeleton { height: 260px; border-radius: var(--kov-radius-sm); background: linear-gradient(90deg, var(--kov-surface-2) 0%, var(--kov-border) 50%, var(--kov-surface-2) 100%); background-size: 200% 100%; animation: shimmer 1.4s ease-in-out infinite; }
  @keyframes shimmer { from { background-position: 100% 0; } to { background-position: -100% 0; } }
  @media (prefers-reduced-motion: reduce) { .skeleton { animation: none; } }
  .about { font-size: var(--kov-text-sm); color: var(--kov-ink-2); border-top: 1px solid var(--kov-border); margin-top: 8px; padding-top: 4px; }
</style>

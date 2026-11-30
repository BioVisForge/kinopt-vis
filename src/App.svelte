<script lang="ts">
  import { setPlotDefaults } from 'svelteplot'
  import { app } from './lib/ui/state.svelte'
  import Opener from './lib/ui/Opener.svelte'
  import TopBar from './lib/ui/TopBar.svelte'
  import Sidebar from './lib/ui/Sidebar.svelte'
  import Inspector from './lib/ui/Inspector.svelte'
  import ContextBar from './lib/ui/ContextBar.svelte'
  import CommandPalette from './lib/ui/CommandPalette.svelte'
  import Overview from './lib/ui/Overview.svelte'
  import SectionView from './lib/ui/SectionView.svelte'
  import Help from './lib/ui/Help.svelte'
  import ExportDialog from './lib/export/ExportDialog.svelte'
  import { okabeIto } from './lib/ui/palette'
  import { contextOptions, type SiteOption } from './lib/panels/common'

  // App shell adapted from phoskintime-vis src/App.svelte (see NOTICE).
  setPlotDefaults({ categoricalColorScheme: okabeIto, colorScheme: 'viridis' })
  let opener: ReturnType<typeof Opener> | undefined = $state()
  let helpOpen = $state(false)

  $effect(() => {
    document.documentElement.dataset.theme = app.theme
    document.documentElement.dataset.density = app.density
  })
  // global context options from the active bundle's weights
  let ctxOpts = $state.raw<{ sites: SiteOption[]; kinases: string[]; proteins: string[] }>({ sites: [], kinases: [], proteins: [] })
  $effect(() => {
    const b = app.active
    if (!b) {
      ctxOpts = { sites: [], kinases: [], proteins: [] }
      return
    }
    contextOptions(b).then((o) => {
      ctxOpts = o
      // one default for the context bar and every panel: the first site and the first kinase (sorted)
      if (!o.sites.some((s) => s.key === app.ctx.site) && o.sites[0]) app.setCtx('site', o.sites[0].key)
      if (!o.kinases.includes(app.ctx.kinase ?? '') && o.kinases[0]) app.setCtx('kinase', o.kinases[0])
    })
  })
  function onkeydown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      // toggle by what is on screen: the flag can lag a just-closed dialog by a frame
      app.paletteOpen = !document.querySelector('dialog[data-testid=palette]')?.hasAttribute('open')
    } else if (e.key === '?' && !(e.target as HTMLElement)?.closest('input, textarea, select')) helpOpen = true
  }
  $effect(() => {
    if (!app.toast) return
    const t = setTimeout(() => (app.toast = null), 4000)
    return () => clearTimeout(t)
  })
  const section = $derived(app.route.section)
  const noContext = $derived(section === 'overview' || section === 'compare' || section === 'whatif')
</script>

<svelte:window {onkeydown} />
<div
  class="shell"
  class:no-side={!app.sidebarOpen}
  class:no-insp={!app.inspectorOpen || !app.bundles.length}
  role="presentation"
  ondragover={(e) => e.preventDefault()}
  ondrop={(e) => opener?.drop(e)}>
  <TopBar onopen={(k) => opener?.pick(k)} onhelp={() => (helpOpen = true)} />
  {#if app.bundles.length}<Sidebar />{/if}
  <main id="main" tabindex="-1">
    {#if app.active && !app.active.verified}
      <div class="unverified" role="alert" data-testid="unverified-banner">
        <strong>Unverified bundle.</strong> “{app.active.label}” failed {app.active.problems.length} integrity check(s) and was opened on request. Its data may not be what KinOpt wrote; every export is marked UNVERIFIED. Details in the inspector.
      </div>
    {/if}
    <Opener bind:this={opener} showZone={!app.bundles.length} />
    {#if app.active}
      {#if !noContext}<ContextBar sites={ctxOpts.sites} kinases={ctxOpts.kinases} />{/if}
      {#if section === 'overview'}
        <Overview bundle={app.active} />
      {:else if section === 'compare' || section === 'whatif'}
        <p class="todo" data-testid="section-pending">{section === 'compare' ? 'Run comparison' : 'What-if'} is not built yet: it arrives in a later pull request of Phase 1 (docs/design/MAPPING.md §6).</p>
      {:else}
        {#key app.active.meta.bundleId}<SectionView bundle={app.active} />{/key}
      {/if}
    {/if}
  </main>
  {#if app.bundles.length}<Inspector />{/if}
</div>
<CommandPalette sites={ctxOpts.sites} kinases={ctxOpts.kinases} onopen={(k) => opener?.pick(k)} />
<ExportDialog />
<Help bind:open={helpOpen} />
{#if app.toast}<div class="toast" role="status" aria-live="polite">{app.toast}</div>{/if}

<style>
  .shell { display: grid; grid-template-columns: auto 1fr auto; grid-template-rows: auto 1fr; grid-template-areas: 'top top top' 'side main insp'; height: 100vh; }
  main { grid-area: main; overflow-y: auto; padding: var(--kov-space-4) var(--kov-space-5) 60px; min-width: 0; }
  .unverified { position: sticky; top: calc(-1 * var(--kov-space-4)); z-index: 20; background: var(--kov-bad-bg); color: var(--kov-bad-ink); border: 2px solid var(--kov-bad-ink); border-radius: 8px; padding: 8px 12px; margin-bottom: var(--kov-space-3); font-size: var(--kov-text-sm); }
  .todo { color: var(--kov-ink-2); }
  .toast { position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); background: var(--kov-ink); color: var(--kov-surface); padding: 8px 16px; border-radius: 8px; font-size: var(--kov-text-sm); box-shadow: var(--kov-shadow-pop); z-index: 60; max-width: 80vw; }
</style>

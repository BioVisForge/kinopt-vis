<script lang="ts">
  import { app } from './state.svelte'
  import type { KinaseOption, SiteOption } from '../panels/common'

  /**
   * Global site / kinase selector: drives every dependent panel and the URL hash.
   * Adapted from phoskintime-vis src/lib/ui/ContextBar.svelte (protein / psite / layer → site / kinase; see NOTICE).
   */
  let { sites, kinases }: { sites: SiteOption[]; kinases: KinaseOption[] } = $props()
  let query = $state('')
  let open = $state(false)
  let active = $state(0)
  const matches = $derived((query ? sites.filter((s) => `${s.label} ${s.protein}`.toLowerCase().includes(query.toLowerCase())) : sites).slice(0, 80))
  const current = $derived(sites.find((s) => s.key === app.ctx.site) ?? sites[0])
  function choose(s: SiteOption) {
    app.setCtx('site', s.key)
    query = ''
    open = false
  }
  function onkey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      open = true
      active = Math.min(matches.length - 1, active + 1)
      e.preventDefault()
    } else if (e.key === 'ArrowUp') {
      active = Math.max(0, active - 1)
      e.preventDefault()
    } else if (e.key === 'Enter' && matches[active]) {
      choose(matches[active])
      e.preventDefault()
    } else if (e.key === 'Escape') open = false
  }
  const optId = (s: SiteOption) => `ctx-opt-${s.key.replace(/[^A-Za-z0-9_-]/g, '_')}`
</script>

<div class="ctx" role="group" aria-label="Global context">
  <div class="combo">
    <label for="ctx-site">Site</label>
    <input id="ctx-site" type="search" role="combobox" aria-expanded={open} aria-controls="ctx-site-list" aria-autocomplete="list" autocomplete="off" disabled={!sites.length} placeholder={current?.label ?? ''} bind:value={query} onfocus={() => (open = true)} onblur={() => setTimeout(() => (open = false), 150)} oninput={() => { open = true; active = 0 }} onkeydown={onkey} data-testid="ctx-site" aria-activedescendant={open && matches[active] ? optId(matches[active]) : undefined} />
    {#if open && matches.length}
      <ul id="ctx-site-list" role="listbox" aria-label="Sites">
        {#each matches as s, i}
          <li id={optId(s)} role="option" aria-selected={i === active} class:sel={i === active} title={s.protein} onmousedown={() => choose(s)} onkeydown={() => {}}>{s.label}</li>
        {/each}
      </ul>
    {/if}
    <span class="current" data-testid="ctx-current">{current?.label ?? ''}</span>
  </div>
  <label>Kinase <select value={app.ctx.kinase ?? kinases[0]?.id ?? ''} onchange={(e) => app.setCtx('kinase', e.currentTarget.value || null)} data-testid="ctx-kinase" disabled={!kinases.length}>{#each kinases as k (k.id)}<option value={k.id} title={k.id}>{k.label}</option>{/each}</select></label>
</div>

<style>
  .ctx { display: flex; gap: var(--kov-space-4); align-items: center; flex-wrap: wrap; padding: var(--kov-space-2) 0 var(--kov-space-3); font-size: var(--kov-text-sm); }
  .ctx label { color: var(--kov-ink-2); display: inline-flex; gap: 6px; align-items: center; }
  .combo { position: relative; display: inline-flex; gap: 6px; align-items: center; }
  .combo input { width: 14em; }
  .current { font-weight: 600; }
  ul { position: absolute; top: 100%; left: 2.5em; z-index: 35; list-style: none; margin: 2px 0 0; padding: 4px; max-height: 300px; overflow: auto; background: var(--kov-surface); border: 1px solid var(--kov-border-strong); border-radius: 8px; box-shadow: var(--kov-shadow-pop); min-width: 14em; }
  li { padding: 4px 8px; border-radius: 4px; cursor: pointer; }
  li.sel, li:hover { background: var(--kov-accent-soft); }
</style>

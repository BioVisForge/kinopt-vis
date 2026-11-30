<script lang="ts">
  /** α = 0 / interior / α = 1 pattern (vertex solutions; audit B6). */
  import type { PanelProps } from '../types'
  import AlphaMatrix from './AlphaMatrix.svelte'
  let { bundle, report }: PanelProps = $props()
</script>

<AlphaMatrix {bundle} {report} mode="vertex" />

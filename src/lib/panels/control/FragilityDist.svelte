<script lang="ts">
  import type { PanelProps } from '../types'
  import Fragility from './Fragility.svelte'
  let { bundle, report }: PanelProps = $props()
</script>
<Fragility {bundle} {report} view="dist" />

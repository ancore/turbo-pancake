<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import Avatar from './Avatar.svelte'
  import { store } from './store.svelte'

  /** Picture and name side by side, with the name prominent. */
  let { id, size = 30 }: { id: string; size?: number } = $props()
</script>

<span class="person">
  <Avatar {id} {size} />
  <span class="pname">{store.memberName(id)}</span>
</span>

<style>
  .person {
    display: inline-flex;
    align-items: center;
    gap: 0.55rem;
    min-width: 0;
  }
  .pname {
    font-weight: 700;
    font-size: 1.02rem;
    overflow-wrap: anywhere;
  }
</style>

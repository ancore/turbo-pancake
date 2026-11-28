<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { fly } from 'svelte/transition'
  import EmptyState from './EmptyState.svelte'
  import ExpensesOf from './ExpensesOf.svelte'
  import GroupSwitcher from './GroupSwitcher.svelte'
  import { t } from './i18n.svelte'
  import { store } from './store.svelte'
  import { incoming } from './incoming.svelte'
  import { adjacent } from './swipe'

  const group = $derived(store.activeGroup)

  /** Shared text has nowhere to go without an open group: say so, and forget it. */
  $effect(() => {
    if (incoming.text === null || (group && !group.closed)) return
    incoming.text = null
    incoming.refused = true
    setTimeout(() => (incoming.refused = false), 7000)
  })

  /** Which way the last swipe went, so the new group slides in from that side. */
  let slide = $state(0)

  /** The groups that can be swiped through, in the same order as the dropdown. */
  function swipe(dir: 1 | -1) {
    const next = adjacent(
      store.groups.filter((g) => !g.archivedAt),
      group?.id,
      dir,
    )
    if (!next) return
    slide = dir
    store.setActiveGroup(next.id)
  }
</script>

{#if incoming.refused}
  <p class="error refused" role="alert">{t('sharedNoGroup')}</p>
{/if}

{#if !group}
  <div class="page">
    <EmptyState message={t('createGroupFirst')} />
  </div>
{:else}
  {#key group.id}
    <div in:fly={{ x: slide * 36, duration: 180 }}>
      <ExpensesOf {group} onswipe={store.swipeGroups ? swipe : undefined}>
        {#snippet before()}<GroupSwitcher />{/snippet}
      </ExpensesOf>
    </div>
  {/key}
{/if}

<style>
  .refused {
    margin: 0.8rem 1rem 0;
  }
</style>

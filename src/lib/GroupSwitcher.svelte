<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { t } from './i18n.svelte'
  import Person from './Person.svelte'
  import { store } from './store.svelte'

  /** The group dropdown, with the group's members listed below it, one per line. */
  let showMembers = $state(true)
  const group = $derived(store.activeGroup)
  /** Archived groups are read-only for good, so they cannot be chosen here. */
  const usable = $derived(store.groups.filter((g) => !g.archivedAt))
</script>

{#if usable.length > 0}
  <section>
    {#if group}
      <!-- The group you are in, big, because swiping can change it and an expense in the wrong group is a mistake. -->
      <h2 class="groupname">
        {group.name}
        {#if group.closed}<span class="tag">{t('closedTag')}</span>{/if}
      </h2>
      {#if store.swipeGroups && usable.length > 1}
        <!-- one dot per group, so it is clear where you are when swiping; tap a dot to jump -->
        <div class="dots" role="group" aria-label={t('group')}>
          {#each usable as g (g.id)}
            <button
              type="button"
              class="dot"
              class:on={g.id === group?.id}
              aria-label={g.name}
              aria-current={g.id === group?.id}
              onclick={() => store.setActiveGroup(g.id)}
            ></button>
          {/each}
        </div>
      {/if}
    {/if}

    <label for="gs">{t('group')}</label>
    <select
      id="gs"
      value={group?.id}
      onchange={(e) => store.setActiveGroup(e.currentTarget.value)}
    >
      {#each usable as g (g.id)}
        <option value={g.id}>{g.name}{g.closed ? ` (${t('closedTag')})` : ''}</option>
      {/each}
    </select>

    {#if group}
      <button
        type="button"
        class="fold"
        aria-expanded={showMembers}
        onclick={() => (showMembers = !showMembers)}
      >
        <span>{t('members')} · {group.memberIds.length}</span>
        <span aria-hidden="true">{showMembers ? '▴' : '▾'}</span>
      </button>
      {#if showMembers}
        <ul class="cards members">
          {#each store.orderedMembers(group) as id (id)}
            <li><Person {id} size={36} /></li>
          {/each}
        </ul>
      {/if}
    {/if}
  </section>
{/if}

<style>
  .groupname {
    margin: 0.2rem 0 0;
    font-size: 1.8rem;
    font-weight: 800;
    line-height: 1.15;
    text-align: center;
    color: var(--accent);
    overflow-wrap: anywhere;
  }
  .tag {
    margin-left: 0.4rem;
    padding: 0.1rem 0.55rem;
    font-size: 0.75rem;
    font-weight: 600;
    border-radius: 999px;
    background: var(--primary);
    color: var(--on-primary);
    vertical-align: middle;
  }
  .dots {
    margin-bottom: 0.4rem;
  }
  .dots {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    margin-top: 0.2rem;
  }
  .dot {
    /* a small dot with a larger touch area around it */
    box-sizing: content-box;
    width: 0.55rem;
    height: 0.55rem;
    padding: 0.35rem;
    background: var(--text);
    background-clip: content-box;
    border-radius: 50%;
    box-shadow: none;
    opacity: 0.25;
  }
  .dot.on {
    background: var(--primary);
    opacity: 1;
  }
  .fold {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    margin-top: 0.5rem;
    padding: 0.3rem 0.3rem;
    background: transparent;
    color: var(--accent);
    box-shadow: none;
    border-radius: 8px;
    font-size: 0.85rem;
  }
  .members {
    margin-top: 0.2rem;
  }
  .members li {
    flex-wrap: nowrap;
    justify-content: flex-start;
    padding: 0.35rem 0.8rem;
  }
</style>

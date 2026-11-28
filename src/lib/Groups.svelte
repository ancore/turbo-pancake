<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { balances, settlements } from './balances'
  import EmptyState from './EmptyState.svelte'
  import GroupDetail from './GroupDetail.svelte'
  import GroupForm from './GroupForm.svelte'
  import Icon from './Icon.svelte'
  import { locale, t } from './i18n.svelte'
  import { formatMoney } from './money'
  import { pushBack } from './nav'
  import { debtSentence } from './sentences'
  import { store, type GroupFilter, type GroupSort } from './store.svelte'

  /** Tapping a card opens its detail view; the pencil in the corner edits the group. */
  let selectedId = $state<string | null>(null)
  /** null = no form, 'new' = create form, otherwise the id of the group being edited */
  let editing = $state<string | null>(null)

  /** Opening a group's detail view also makes it the preferred group, so the Expenses tab shows it next. */
  function open(id: string) {
    // an archived group is read-only for good, so it never becomes the preferred one
    if (!store.groups.find((g) => g.id === id)?.archivedAt) store.setActiveGroup(id)
    selectedId = id
  }

  const selected = $derived(store.groups.find((g) => g.id === selectedId))
  const edited = $derived(store.groups.find((g) => g.id === editing))

  $effect(() => {
    if (editing === null) return
    return pushBack(() => {
      editing = null
      return true
    })
  })

  const payments = (groupId: string) => settlements(balances(store.expensesOf(groupId)))
  const money = (cents: number, currency: string) => formatMoney(cents, currency, locale.lang)
</script>

{#if editing === 'new' || edited}
  {#key editing}
    <GroupForm group={edited} ondone={() => (editing = null)} />
  {/key}
{:else if selected}
  {#key selected.id}
    <GroupDetail group={selected} onback={() => (selectedId = null)} />
  {/key}
{:else}
  <div class="page">
    <!-- the main action sits on the thumb's side: right for right-handed, left for left-handed -->
    <div class="addrow">
      <button
        type="button"
        class="tool primary add"
        aria-label={t('newGroup')}
        title={t('newGroup')}
        onclick={() => (editing = 'new')}
      >
        <Icon name="plus" size={28} />
      </button>
    </div>

    {#if store.groups.length === 0}
      <EmptyState message={t('noGroups')} />
    {:else}
      <div class="row filters">
        <select
          aria-label={t('group')}
          value={store.groupFilter}
          onchange={(e) => store.setGroupFilter(e.currentTarget.value as GroupFilter)}
        >
          <option value="all">{t('filterAll')}</option>
          <option value="open">{t('filterOpen')}</option>
          <option value="closed">{t('filterClosed')}</option>
          <option value="archived">{t('filterArchived')}</option>
        </select>
        <select
          aria-label={t('sortBy')}
          value={store.groupSort}
          onchange={(e) => store.setGroupSort(e.currentTarget.value as GroupSort)}
        >
          <option value="name">{t('sortBy')}: {t('sortName')}</option>
          <option value="newest">{t('sortBy')}: {t('sortNewest')}</option>
          <option value="activity">{t('sortBy')}: {t('sortActivity')}</option>
        </select>
      </div>

      <ul class="cards">
        {#each store.visibleGroups as g (g.id)}
          {@const pays = payments(g.id)}
          {@const first = pays[0]}
          <li class="gcard" class:closed={g.closed}>
            <button type="button" class="cardmain" onclick={() => open(g.id)}>
              <strong>
                {g.name}
                {#if g.archivedAt}<span class="tag">{t('archivedTag')}</span>
                {:else if g.closed}<span class="tag">{t('closedTag')}</span>{/if}
              </strong>
              <span class="hint">{store.memberNames(g)} · {g.currency}</span>
              <span class="sumline">
                {#if store.expensesOf(g.id).length === 0}
                  {t('balancesEmpty')}
                {:else if !first}
                  {t('allSettled')}
                {:else}
                  {debtSentence('owes', first.from, first.to, {
                    nameOf: (id) => store.memberName(id, g),
                    ownerIsYou: !store.ownerAlias,
                  })}
                  <strong>{money(first.cents, g.currency)}</strong>
                  {#if pays.length > 1}<span class="more">+{pays.length - 1}</span>{/if}
                {/if}
              </span>
            </button>
            {#if !g.closed}
              <button
                type="button"
                class="ghost pencil"
                aria-label="{t('edit')}: {g.name}"
                onclick={() => (editing = g.id)}
              >
                <Icon name="pencil" size={20} />
              </button>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </div>
{/if}

<style>
  .addrow {
    display: flex;
    justify-content: flex-end;
  }
  :global(:root[data-hand='left']) .addrow {
    justify-content: flex-start;
  }
  .add {
    width: 38%;
    min-width: 6rem;
  }
  .filters {
    margin-top: 1rem;
  }
  .filters select {
    flex: 1;
    min-width: 0;
  }
  li.gcard {
    position: relative;
    display: block;
    padding: 0;
  }
  li.closed .cardmain {
    opacity: 0.75;
  }
  .cardmain {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.15rem;
    width: 100%;
    text-align: left;
    background: transparent;
    color: var(--text);
    box-shadow: none;
    border-radius: 12px;
    padding: 0.7rem 3rem 0.7rem 0.9rem;
    font-weight: 400;
  }
  .cardmain strong {
    font-weight: 700;
  }
  .cardmain .hint {
    margin: 0;
  }
  .sumline {
    margin-top: 0.2rem;
    font-size: 0.9rem;
  }
  .more {
    margin-left: 0.3rem;
    padding: 0 0.4rem;
    border-radius: 999px;
    background: var(--primary);
    color: var(--on-primary);
    font-size: 0.75rem;
  }
  .pencil {
    position: absolute;
    top: 0.2rem;
    right: 0.2rem;
    padding: 0.5rem 0.6rem;
    line-height: 0;
  }
  .tag {
    margin-left: 0.4rem;
    padding: 0.1rem 0.5rem;
    font-size: 0.75rem;
    font-weight: 600;
    border-radius: 999px;
    background: var(--primary);
    color: var(--on-primary);
    vertical-align: middle;
  }
</style>

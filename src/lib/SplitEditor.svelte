<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { locale, t } from './i18n.svelte'
  import { amountToInput, formatMoney, parseAmountOrZero, splitEqual } from './money'
  import {
    bpToText,
    computeShares,
    equalPercents,
    parseBp,
    resolveDraft,
    type SplitDraft,
  } from './split'
  import Person from './Person.svelte'
  import SplitWeb from './SplitWeb.svelte'
  import { store } from './store.svelte'

  let {
    ids,
    draft = $bindable(),
    currency,
    amountCents = null,
    pickParticipants = true,
    showFixed = false,
    allowExact = false,
  }: {
    ids: string[]
    draft: SplitDraft
    currency: string
    amountCents?: number | null
    /** Equal mode: let the user untick people (expense form). Off for a group's default split. */
    pickParticipants?: boolean
    /** Offer fixed "extra" amounts per person (expense form only). */
    showFixed?: boolean
    /** Offer a typed amount per person (lunch form only: it makes no sense as a group default). */
    allowExact?: boolean
  } = $props()

  const resolved = $derived(resolveDraft(draft, ids, amountCents))
  const shares = $derived(
    amountCents && resolved.ok
      ? computeShares(amountCents, resolved.participantIds, resolved.split, resolved.fixed)
      : null,
  )
  const percentSum = $derived(
    ids.reduce((a, id) => a + (parseBp(draft.percentText[id] ?? '') ?? 0), 0),
  )
  const money = (c: number) => formatMoney(c, currency, locale.lang)

  const exactSum = $derived(
    ids.reduce((a, id) => a + (parseAmountOrZero(draft.fixedText[id] ?? '') ?? 0), 0),
  )
  const remaining = $derived(amountCents === null ? null : amountCents - exactSum)

  function setMode(mode: 'equal' | 'percent' | 'exact') {
    if (mode === 'percent' && percentSum === 0) distribute(draft.selected.length ? draft.selected : ids)
    if (mode === 'exact' && draft.mode !== 'exact' && shares) {
      // start from what the current rule gives, then adjust
      for (const id of ids) draft.fixedText[id] = shares[id] ? amountToInput(shares[id]) : ''
    }
    if (mode !== 'exact' && draft.mode === 'exact') {
      for (const id of ids) draft.fixedText[id] = '' // extras are a separate thing
    }
    draft.mode = mode
  }

  function fillEqually() {
    if (amountCents === null) return
    const eq = splitEqual(amountCents, ids)
    for (const id of ids) draft.fixedText[id] = amountToInput(eq[id] ?? 0)
  }

  /** Give the chosen people equal percentages (everyone else gets 0). */
  function distribute(among: string[]) {
    const eq = equalPercents(among)
    for (const id of ids) draft.percentText[id] = bpToText(eq[id] ?? 0)
  }

  function distributeEqually() {
    const active = ids.filter((id) => (parseBp(draft.percentText[id] ?? '') ?? 0) > 0)
    distribute(active.length ? active : ids)
  }

  function toggle(id: string) {
    draft.selected = draft.selected.includes(id)
      ? draft.selected.filter((x) => x !== id)
      : [...draft.selected, id]
  }
</script>

<section>
  <h2>{t('splitHow')}</h2>
  <div class="seg" role="group" aria-label={t('splitHow')}>
    <button type="button" class:active={draft.mode === 'equal'} onclick={() => setMode('equal')}>
      {t('splitEqual')}
    </button>
    <button type="button" class:active={draft.mode === 'percent'} onclick={() => setMode('percent')}>
      {t('splitPercent')}
    </button>
    {#if allowExact}
      <button type="button" class:active={draft.mode === 'exact'} onclick={() => setMode('exact')}>
        {t('splitExact')}
      </button>
    {/if}
  </div>

  {#if draft.mode === 'equal' && pickParticipants}
    <ul class="cards">
      {#each ids as id (id)}
        <li>
          <label class="check">
            <input
              type="checkbox"
              checked={draft.selected.includes(id)}
              onchange={() => toggle(id)}
            />
            <Person {id} />
          </label>
          {#if shares && id in shares}<span class="share">{money(shares[id])}</span>{/if}
        </li>
      {/each}
    </ul>
  {:else if draft.mode === 'percent'}
    <SplitWeb {ids} bind:draft />
    <ul class="cards">
      {#each ids as id (id)}
        <li>
          <span class="nm"><Person {id} /></span>
          <span class="pctv">{draft.percentText[id] || '0'} %</span>
          {#if shares && id in shares}<span class="share">{money(shares[id])}</span>{/if}
        </li>
      {/each}
    </ul>
    <div class="row total">
      <span class:bad={percentSum !== 10000}>{t('percentTotal')}: {bpToText(percentSum) || '0'} %</span>
      <button type="button" class="ghost" onclick={distributeEqually}>{t('distributeEqually')}</button>
    </div>
    <details>
      <summary>{t('exactNumbers')}</summary>
      <ul class="cards">
        {#each ids as id (id)}
          <li>
            <span class="nm"><Person {id} /></span>
            <span class="pct">
              <input
                type="text"
                inputmode="decimal"
                class="narrow"
                placeholder="0"
                aria-label={store.memberName(id)}
                bind:value={draft.percentText[id]}
              />
              %
            </span>
          </li>
        {/each}
      </ul>
    </details>
  {:else if draft.mode === 'exact'}
    <ul class="cards">
      {#each ids as id (id)}
        <li>
          <span class="nm"><Person {id} /></span>
          <input
            type="text"
            inputmode="decimal"
            class="narrow wide"
            placeholder="0.00"
            aria-label={store.memberName(id)}
            bind:value={draft.fixedText[id]}
          />
        </li>
      {/each}
    </ul>
    <div class="row total">
      <span class:bad={remaining !== 0}>
        {t('remaining')}: {remaining === null ? '–' : money(remaining)}
      </span>
      <button type="button" class="ghost" onclick={fillEqually} disabled={amountCents === null}>
        {t('fillEqually')}
      </button>
    </div>
  {/if}
</section>

{#if showFixed && draft.mode !== 'exact'}
  <section>
    <h2>{t('extras')}</h2>
    <p class="hint">{t('extrasHint')}</p>
    <ul class="cards">
      {#each ids as id (id)}
        <li>
          <span class="nm"><Person {id} /></span>
          <input
            type="text"
            inputmode="decimal"
            class="narrow wide"
            placeholder="0.00"
            aria-label="{t('extras')}: {store.memberName(id)}"
            bind:value={draft.fixedText[id]}
          />
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  .seg {
    display: flex;
    gap: 0.25rem;
    padding: 0.25rem;
    background: var(--surface);
    border-radius: 999px;
  }
  .seg button {
    flex: 1;
    background: transparent;
    box-shadow: none;
    color: var(--text);
    padding: 0.5rem 0.5rem;
  }
  .seg button.active {
    background: var(--primary);
    color: var(--on-primary);
  }
  .check {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin: 0;
    flex: 1;
    padding: 0.2rem 0;
    font-weight: 600;
  }
  .check input {
    width: 1.2rem;
    height: 1.2rem;
    accent-color: var(--primary);
  }
  .nm {
    flex: 1;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .pct {
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }
  :global(input.narrow) {
    width: 5rem;
    text-align: right;
  }
  :global(input.narrow.wide) {
    width: 6.5rem;
  }
  .share {
    padding-right: 0.5rem;
    min-width: 5rem;
    text-align: right;
    opacity: 0.75;
    font-variant-numeric: tabular-nums;
  }
  .total {
    justify-content: space-between;
    align-items: center;
    margin-top: 0.5rem;
    font-weight: 600;
  }
  .pctv {
    font-variant-numeric: tabular-nums;
    opacity: 0.85;
  }
  details {
    margin-top: 0.5rem;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
    color: var(--accent);
    padding: 0.4rem 0;
  }
  .bad {
    color: var(--danger);
  }
</style>

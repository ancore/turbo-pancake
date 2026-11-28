<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { tick, type Snippet } from 'svelte'
  import Avatar from './Avatar.svelte'
  import EmptyState from './EmptyState.svelte'
  import ExpenseForm from './ExpenseForm.svelte'
  import Icon from './Icon.svelte'
  import { dateLocale, locale, t } from './i18n.svelte'
  import { formatMoney } from './money'
  import { pushBack } from './nav'
  import { paidSentence } from './sentences'
  import { incoming } from './incoming.svelte'
  import PasteReceiptDialog from './PasteReceiptDialog.svelte'
  import { prefillFromText, type Prefill } from './prefill'
  import { scanAvailable, scanForExpense, type ScanKind } from './scan'
  import { swipeDirection } from './swipe'
  import { store, type Group } from './store.svelte'

  /** One group's expenses: the list, the "new expense" button and the add/edit form. */
  let {
    group,
    before,
    after,
    canReopen = true,
    onswipe,
  }: {
    group: Group
    /** Shown above the list (not while the form is open). */
    before?: Snippet
    /** Shown below the list (not while the form is open). */
    after?: Snippet
    /** Offer a "reopen" button in the closed-group banner. */
    canReopen?: boolean
    /** Called with 1 (next) or -1 (previous) when the user swipes sideways on the list. Leave out for no swiping. */
    onswipe?: (dir: 1 | -1) => void
  } = $props()

  let swipeStart: { x: number; y: number } | null = null
  let swipedAt = 0

  function swipeDown(e: PointerEvent) {
    swipeStart = onswipe && e.pointerType === 'touch' ? { x: e.clientX, y: e.clientY } : null
  }

  function swipeUp(e: PointerEvent) {
    if (!swipeStart || !onswipe) return
    const dir = swipeDirection({
      dx: e.clientX - swipeStart.x,
      dy: e.clientY - swipeStart.y,
      startX: swipeStart.x,
      viewport: window.innerWidth,
    })
    swipeStart = null
    if (dir) {
      swipedAt = Date.now()
      onswipe(dir)
    }
  }

  /** A swipe that starts on a row must not also count as a tap on it. */
  function swallowClickAfterSwipe(e: MouseEvent) {
    if (Date.now() - swipedAt < 400) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  /** null = list, 'new' = create form, otherwise the id of the expense being edited */
  let editing = $state<string | null>(null)
  const expenses = $derived(store.expensesOf(group.id))
  const edited = $derived(expenses.find((e) => e.id === editing))

  /** Values from a scan that started a new expense; the form opens with them filled in. */
  let prefill = $state<Prefill | null>(null)
  const canPhoto = scanAvailable()
  let scanning = $state(false)
  let pasting = $state(false)

  function startNew() {
    prefill = null
    editing = 'new'
  }

  /** Read a QR-bill from a picture first, then open the new-expense form with whatever was found. */
  async function startScan(kind: ScanKind) {
    scanning = true
    const result = await scanForExpense(kind, group.currency)
    scanning = false
    if (!result) return // cancelled
    prefill = result
    editing = 'new'
  }

  /** Text shared from another app: open the new-expense form with what it says (closed groups take none). */
  $effect(() => {
    const text = incoming.text
    if (text === null || group.closed) return
    incoming.text = null
    void openShared(text)
  })

  async function openShared(text: string) {
    pasting = false
    editing = null // a form that is open starts over, with the new values
    await tick()
    prefill = prefillFromText(text, group.currency)
    editing = 'new'
  }

  /** The receipt text was pasted: open the new-expense form with what it says. */
  function pasted(text: string) {
    pasting = false
    prefill = prefillFromText(text, group.currency)
    editing = 'new'
  }

  $effect(() => {
    if (editing === null) return
    return pushBack(() => {
      editing = null
      return true
    })
  })

  const dateFmt = $derived(new Intl.DateTimeFormat(dateLocale(locale.lang), { dateStyle: 'medium' }))
  const timeFmt = $derived(
    new Intl.DateTimeFormat(dateLocale(locale.lang), { hour: '2-digit', minute: '2-digit', hour12: false }),
  )
  const showDate = (iso: string, time?: string) =>
    dateFmt.format(new Date(`${iso}T12:00:00`)) +
    (time ? ` ${timeFmt.format(new Date(`1970-01-01T${time}:00`))}` : '')

  /** "27.11." for the compact list, in the chosen format. */
  const shortFmt = $derived(
    new Intl.DateTimeFormat(dateLocale(locale.lang), { day: '2-digit', month: '2-digit' }),
  )
  const shortDate = (iso: string) => shortFmt.format(new Date(`${iso}T12:00:00`))
  const compact = $derived(store.compactExpenses)
  const who = $derived({ nameOf: (id: string) => store.memberName(id, group), ownerIsYou: !store.ownerAlias })

  function remove(id: string) {
    if (confirm(t('confirmDeleteExpense'))) store.removeExpense(id)
  }
</script>

{#if editing === 'new' || edited}
  {#key editing}
    <ExpenseForm {group} expense={edited} {prefill} ondone={() => (editing = null)} />
  {/key}
{:else}
  <!-- svelte-ignore a11y_no_static_element_interactions -- a touch gesture layer; swiping does nothing the dropdown and the dots cannot do -->
  <div
    class="page"
    class:swipable={!!onswipe}
    onpointerdown={swipeDown}
    onpointerup={swipeUp}
    onpointercancel={() => (swipeStart = null)}
    onclickcapture={swallowClickAfterSwipe}
  >
    {@render before?.()}

    {#if group.closed}
      <div class="banner">
        <p>{group.archivedAt ? t('groupArchivedHint') : t('groupClosedHint')}</p>
        {#if canReopen && !group.archivedAt}
          <button
            type="button"
            class="ghost reopen"
            aria-label={t('reopenGroup')}
            title={t('reopenGroup')}
            onclick={() => store.setClosed(group.id, false)}
          >
            <Icon name="unlock" />
          </button>
        {/if}
      </div>
    {:else}
      <!-- icon toolbar: paste a receipt's text, read a , then new expense
           (large, on the thumb's side) -->
      <div class="toolbar" class:nophoto={!canPhoto} role="group" aria-label={t('newExpense')}>
        <button
          type="button"
          class="tool"
          aria-label={t('scanPaste')}
          title={t('scanPaste')}
          onclick={() => (pasting = true)}
        >
          <Icon name="clipboard" />
        </button>
        {#if canPhoto}
          <button
            type="button"
            class="tool"
            aria-label={t('scanCamera')}
            title={t('scanCamera')}
            disabled={scanning}
            onclick={() => startScan('camera')}
          >
            <Icon name="camera" />
          </button>
          <button
            type="button"
            class="tool"
            aria-label={t('scanGallery')}
            title={t('scanGallery')}
            disabled={scanning}
            onclick={() => startScan('gallery')}
          >
            <Icon name="image" />
          </button>
        {/if}
        <button
          type="button"
          class="tool primary"
          aria-label={t('newExpense')}
          title={t('newExpense')}
          onclick={startNew}
        >
          <Icon name="plus" size={28} />
        </button>
      </div>
      {#if scanning}<p class="hint reading">{t('scanReading')}</p>{/if}
    {/if}

    {#if expenses.length === 0}
      <EmptyState message={t('expensesEmpty')} />
    {:else}
      <!-- list density: one line per expense. Sits on the thumb's side and is remembered for the whole app. -->
      <div class="listbar">
        <button
          type="button"
          class="ghost densebtn"
          class:on={compact}
          aria-pressed={compact}
          aria-label={t('compactList')}
          title={t('compactList')}
          onclick={() => store.setCompactExpenses(!compact)}
        >
          <Icon name="compact" size={20} />
        </button>
      </div>

      <ul class="cards" class:dense={compact}>
        {#each expenses as l (l.id)}
          <li class="compactrow">
            <button
              type="button"
              class="rowbtn"
              disabled={group.closed}
              aria-label="{t('edit')}: {l.place || t('expense')}, {paidSentence(l.paidBy, who)}"
              onclick={() => (editing = l.id)}
            >
              {#if compact}<Avatar id={l.paidBy} size={22} {group} />{/if}
              <span class="info">
                <strong>{l.place || t('expense')}</strong>
                {#if !compact}
                  <span class="hint paid">
                    {showDate(l.date, l.time)} ·
                    <Avatar id={l.paidBy} size={18} {group} />
                    {paidSentence(l.paidBy, who)}
                  </span>
                {/if}
              </span>
              {#if compact}<span class="when">{shortDate(l.date)}</span>{/if}
              <span class="amount">{formatMoney(l.amountCents, group.currency, locale.lang)}</span>
            </button>
            {#if !group.closed}
              <button
                type="button"
                class="ghost danger trash"
                aria-label={t('remove')}
                onclick={() => remove(l.id)}
              >
                <Icon name="trash" size={20} />
              </button>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}

    {@render after?.()}
  </div>
{/if}

{#if pasting}
  <PasteReceiptDialog onread={pasted} oncancel={() => (pasting = false)} />
{/if}

<style>
  /* lets sideways touches reach the swipe handler while up and down still scroll; fills the screen so
     a swipe also works on the empty space below a short list */
  .swipable {
    touch-action: pan-y;
    min-height: calc(100svh - 8rem);
  }
  .banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    background: var(--surface);
    border-radius: 12px;
    padding: 0.6rem 0.6rem 0.6rem 0.9rem;
  }
  .banner p {
    margin: 0;
    flex: 1;
    min-width: 0;
  }
  .reopen {
    flex: none;
    padding: 0.5rem 0.55rem;
    line-height: 0;
  }
  .info {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
  }
  .info .hint {
    margin: 0;
  }
  .toolbar {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr 1.8fr;
    gap: 0.5rem;
    margin: 0.25rem 0 1rem;
  }
  /* left-handed: the main button moves to the left, where the thumb is */
  :global(:root[data-hand='left']) .toolbar {
    grid-template-columns: 1.8fr 1fr 1fr 1fr;
  }
  :global(:root[data-hand='left']) .tool.primary {
    order: -1;
  }
  .toolbar.nophoto {
    grid-template-columns: 1fr 1.8fr;
  }
  :global(:root[data-hand='left']) .toolbar.nophoto {
    grid-template-columns: 1.8fr 1fr;
  }
  .reading {
    margin: -0.5rem 0 0.8rem;
    text-align: center;
  }
  .paid {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  .listbar {
    display: flex;
    justify-content: flex-end;
    margin: 0 0 -0.4rem;
  }
  :global(:root[data-hand='left']) .listbar {
    justify-content: flex-start;
  }
  .densebtn {
    padding: 0.35rem 0.6rem;
    line-height: 0;
    border-radius: 12px;
  }
  .densebtn.on {
    background: var(--surface);
    outline: 2px solid var(--primary);
  }
  /* compact list: one line per expense */
  .dense {
    gap: 0.25rem;
  }
  .dense li.compactrow {
    border-radius: 10px;
  }
  .dense .rowbtn {
    gap: 0.5rem;
    padding: 0.3rem 0.4rem 0.3rem 0.6rem;
  }
  .dense .info strong {
    font-size: 0.95rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dense .trash {
    padding: 0.3rem 0.4rem;
  }
  .when {
    flex: none;
    font-size: 0.8rem;
    opacity: 0.7;
    font-variant-numeric: tabular-nums;
  }
  .amount {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  li.compactrow {
    flex-wrap: nowrap;
    padding: 0 0.25rem 0 0;
    gap: 0;
  }
  .rowbtn {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
    text-align: left;
    background: transparent;
    color: var(--text);
    box-shadow: none;
    border-radius: 12px;
    padding: 0.55rem 0.5rem 0.55rem 0.9rem;
  }
  .rowbtn:disabled {
    opacity: 1;
    cursor: default;
  }
  .trash {
    flex: none;
    padding: 0.5rem;
    line-height: 0;
  }
</style>

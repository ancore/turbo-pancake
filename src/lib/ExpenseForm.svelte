<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { tick } from 'svelte'
  import { locale, t, type MessageKey } from './i18n.svelte'
  import { amountToInput, formatMoney, parseAmount } from './money'
  import Avatar from './Avatar.svelte'
  import DateField from './DateField.svelte'
  import Icon from './Icon.svelte'
  import TimeField from './TimeField.svelte'
  import PasteReceiptDialog from './PasteReceiptDialog.svelte'
  import { prefillFromText, type Prefill } from './prefill'
  import { scanAvailable, scanForExpense, type ScanKind } from './scan'
  import SplitEditor from './SplitEditor.svelte'
  import { bpToText, draftFromSplit, parseBp, resolveDraft, sameAsDefault } from './split'
  import { store, type Expense, type Group } from './store.svelte'

  let {
    group,
    expense,
    prefill,
    ondone,
  }: { group: Group; expense?: Expense; prefill?: Prefill | null; ondone: () => void } = $props()

  const nowTime = () => {
    const d = new Date()
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }

  const today = () => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  // The form edits a copy of the expense, seeded once. A new expense starts from the group's default split.
  // svelte-ignore state_referenced_locally
  let place = $state(expense?.place ?? prefill?.place ?? '')
  // svelte-ignore state_referenced_locally
  let amountText = $state(
    expense ? amountToInput(expense.amountCents) : prefill?.amountCents ? amountToInput(prefill.amountCents) : '',
  )
  // svelte-ignore state_referenced_locally
  let date = $state(expense?.date ?? prefill?.date ?? today())
  // svelte-ignore state_referenced_locally
  let time = $state(expense ? (expense.time ?? '') : (prefill?.time ?? nowTime()))
  // svelte-ignore state_referenced_locally
  // Nobody is pre-selected for a new expense: the payer is chosen on purpose.
  let paidBy = $state(expense?.paidBy ?? '')
  // svelte-ignore state_referenced_locally
  let draft = $state(
    draftFromSplit(
      group.memberIds,
      expense?.split ?? group.defaultSplit,
      expense?.participantIds,
      expense?.fixed,
    ),
  )
  let error = $state<MessageKey | null>(null)

  // An error is shown directly under the field it is about, and the form scrolls to it.
  type Field = 'amount' | 'payer' | 'split' | 'form'
  const SPLIT_ERRORS: MessageKey[] = ['errParticipants', 'errPercent', 'errFixedTooHigh', 'errExactSum', 'errSplitAmount']
  const fieldOf = (e: MessageKey | null): Field | null =>
    !e ? null : e === 'errAmount' ? 'amount' : e === 'errPayer' ? 'payer' : SPLIT_ERRORS.includes(e) ? 'split' : 'form'
  const errorField = $derived(fieldOf(error))
  let amountField = $state<HTMLElement>()
  let payerField = $state<HTMLElement>()
  let splitRowEl = $state<HTMLElement>()

  async function fail(key: MessageKey) {
    error = key
    if (fieldOf(key) === 'split') open = true // show the part that needs fixing
    await tick()
    const target = { amount: amountField, payer: payerField, split: splitRowEl, form: undefined }[fieldOf(key)!]
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  /** The split editor stays folded away until the user taps the split row. */
  let open = $state(false)

  // Reading a receipt (pasted text) or a Swiss QR-bill (a photo) only prefills the form. The user always confirms.
  const canPhoto = scanAvailable()
  let scanning = $state(false)
  let pasting = $state(false)
  // svelte-ignore state_referenced_locally
  let scanNote = $state<Prefill['note'] | null>(prefill?.note ?? null)
  // svelte-ignore state_referenced_locally
  let candidates = $state<number[]>(prefill?.candidates ?? [])

  function apply(r: Prefill) {
    if (r.amountCents) amountText = amountToInput(r.amountCents)
    if (r.place && !place.trim()) place = r.place
    if (r.date) date = r.date
    if (r.time) time = r.time
    candidates = r.candidates
    scanNote = r.note ?? null
  }

  async function scan(kind: ScanKind) {
    scanning = true
    scanNote = null
    candidates = []
    const r = await scanForExpense(kind, group.currency)
    scanning = false
    if (r) apply(r)
  }

  function pasted(text: string) {
    pasting = false
    scanNote = null
    candidates = []
    apply(prefillFromText(text, group.currency))
  }

  function pickCandidate(cents: number) {
    amountText = amountToInput(cents)
    candidates = []
    scanNote = { key: 'scanCheck' }
  }

  const cents = $derived(parseAmount(amountText))
  const resolved = $derived(resolveDraft(draft, group.memberIds, cents))
  const isDefault = $derived(resolved.ok && sameAsDefault(resolved, group.defaultSplit, group.memberIds))

  const icon = $derived(draft.mode === 'equal' ? '＝' : draft.mode === 'percent' ? '％' : '✎')
  const summary = $derived.by(() => {
    const ids = group.memberIds
    let text: string
    if (draft.mode === 'percent') {
      const parts = ids
        .map((id) => parseBp(draft.percentText[id] ?? '') ?? 0)
        .filter((bp) => bp > 0)
        .map((bp) => bpToText(bp))
      text = `${t('splitPercent')} · ${parts.join(' / ')}`
    } else if (draft.mode === 'exact') {
      text = t('splitExact')
    } else {
      const n = ids.filter((id) => draft.selected.includes(id)).length
      text = n === ids.length ? t('splitSummaryEqualAll') : t('splitSummaryEqualSome', { n, m: ids.length })
    }
    const extras = draft.mode !== 'exact' && ids.some((id) => (draft.fixedText[id] ?? '').trim())
    return extras ? `${text} ${t('splitWithExtras')}` : text
  })

  function useGroupDefault() {
    draft = draftFromSplit(group.memberIds, group.defaultSplit)
    error = null
  }

  function submit(e: SubmitEvent) {
    e.preventDefault()
    if (cents === null) return void fail('errAmount')
    if (!paidBy) return void fail('errPayer')
    const r = resolveDraft(draft, group.memberIds, cents)
    if (!r.ok) return void fail(r.error)
    const failure = store.saveExpense({
      id: expense?.id,
      groupId: group.id,
      date: date || today(),
      time: time || undefined,
      place,
      amountCents: cents,
      paidBy,
      participantIds: r.participantIds,
      split: r.split,
      fixed: r.fixed,
    })
    if (failure) return void fail(failure)
    ondone()
  }
</script>

{#snippet fieldError(field: Field)}
  {#if error && errorField === field}<p class="error" role="alert">{t(error)}</p>{/if}
{/snippet}

<form class="page compact" onsubmit={submit} oninput={() => (error = null)}>
  <div class="scantools" class:two={!canPhoto} role="group" aria-label={t('scanPaste')}>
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
        onclick={() => scan('camera')}
      >
        <Icon name="camera" />
      </button>
      <button
        type="button"
        class="tool"
        aria-label={t('scanGallery')}
        title={t('scanGallery')}
        disabled={scanning}
        onclick={() => scan('gallery')}
      >
        <Icon name="image" />
      </button>
    {/if}
  </div>
  {#if scanning}<p class="hint">{t('scanReading')}</p>{/if}
  {#if scanNote}
    <p class={scanNote.error ? 'error' : 'hint'}>{t(scanNote.key, scanNote.params)}</p>
  {/if}
  {#if candidates.length}
    <div class="scanrow">
      {#each candidates as c (c)}
        <button type="button" class="chip" onclick={() => pickCandidate(c)}>
          {formatMoney(c, group.currency, locale.lang)}
        </button>
      {/each}
    </div>
  {/if}

  <div class="field" bind:this={amountField}>
    <label for="amount">{t('amount')} · {group.currency}</label>
    <input
      id="amount"
      class="big"
      class:invalid={errorField === 'amount'}
      aria-invalid={errorField === 'amount'}
      type="text"
      inputmode="decimal"
      placeholder="0.00"
      bind:value={amountText}
    />
    {@render fieldError('amount')}
  </div>

  <div class="datetime">
    <div class="field">
      <label for="date">{t('date')}</label>
      <DateField id="date" bind:value={date} />
    </div>
    <div class="field">
      <label for="time">{t('time')}</label>
      <TimeField id="time" bind:value={time} />
    </div>
  </div>

  <div class="field">
    <label for="place">{t('place')}</label>
    <input id="place" bind:value={place} maxlength="60" />
  </div>

  <div class="field" bind:this={payerField}>
    <span class="lbl" id="paidlbl">{t('paidBy')}</span>
    <div class="payers" class:invalid={errorField === 'payer'} role="radiogroup" aria-labelledby="paidlbl">
      {#each group.memberIds as id (id)}
        <button
          type="button"
          role="radio"
          aria-checked={paidBy === id}
          class="payer"
          class:on={paidBy === id}
          onclick={() => (paidBy = id)}
        >
          <Avatar {id} size={30} />
          <span>{store.memberName(id)}</span>
          {#if paidBy === id}<span class="tick" aria-hidden="true">✓</span>{/if}
        </button>
      {/each}
    </div>
    {@render fieldError('payer')}
  </div>

  <!-- One compact row for the split. The pin marks the group default; tap to change it. -->
  <button
    type="button"
    class="splitrow"
    class:invalid={errorField === 'split'}
    bind:this={splitRowEl}
    aria-expanded={open}
    aria-label={t('splitHow')}
    onclick={() => (open = !open)}
  >
    <span class="sym" aria-hidden="true">{icon}</span>
    <span class="sum">{summary}</span>
    <span class="pill" class:custom={!isDefault}>
      {isDefault ? `📌 ${t('splitGroupDefault')}` : `✎ ${t('splitCustom')}`}
    </span>
    <span class="chev" aria-hidden="true">{open ? '▴' : '▾'}</span>
  </button>

  {@render fieldError('split')}

  {#if open}
    <div class="panel">
      <SplitEditor
        ids={group.memberIds}
        bind:draft
        currency={group.currency}
        amountCents={cents}
        showFixed
        allowExact
      />
      {#if !isDefault}
        <button type="button" class="ghost" onclick={useGroupDefault}>{t('resetToDefault')}</button>
      {/if}
    </div>
  {/if}

  {@render fieldError('form')}
  <div class="row buttons">
    <button type="button" class="ghost" onclick={ondone}>{t('cancel')}</button>
    <button type="submit">{t('flipIt')}</button>
  </div>
</form>

{#if pasting}
  <PasteReceiptDialog onread={pasted} oncancel={() => (pasting = false)} />
{/if}

<style>
  .scantools {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
    margin-bottom: 0.8rem;
  }
  .scantools.two {
    grid-template-columns: 1fr;
  }
  .scantools .tool {
    height: 2.8rem;
  }
  .compact .field {
    margin-bottom: 0.65rem;
  }
  .compact label {
    font-size: 0.85rem;
    margin-bottom: 0.2rem;
  }
  .compact :global(section) {
    margin-bottom: 0.9rem;
  }
  .compact :global(section h2) {
    font-size: 1rem;
  }
  .big {
    font-size: 1.6rem;
    font-weight: 700;
    padding: 0.4rem 0.8rem;
    font-variant-numeric: tabular-nums;
  }
  .lbl {
    display: block;
    font-size: 0.85rem;
    font-weight: 600;
    margin-bottom: 0.3rem;
  }
  .payers.invalid {
    padding: 0.3rem;
    border-radius: 18px;
    outline: 2px solid var(--danger);
  }
  .splitrow.invalid {
    outline: 2px solid var(--danger);
  }
  .payers {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .payer {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.25rem 0.8rem 0.25rem 0.3rem;
    background: var(--surface);
    color: var(--text);
    box-shadow: none;
    border: 2px solid transparent;
    font-weight: 600;
    opacity: 0.75;
  }
  /* the selected payer: filled, outlined and ticked, so it is obvious in every theme */
  .payer.on {
    opacity: 1;
    font-weight: 700;
    border-color: var(--on-primary);
    background: var(--primary);
    color: var(--on-primary);
  }
  .tick {
    font-weight: 800;
  }
  .datetime {
    display: grid;
    grid-template-columns: 1.4fr 1fr;
    gap: 0.6rem;
  }
  .splitrow {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    width: 100%;
    margin: 0.2rem 0 0.6rem;
    padding: 0.55rem 0.8rem;
    text-align: left;
    background: var(--surface);
    color: var(--text);
    box-shadow: none;
    border-radius: 12px;
    font-weight: 600;
  }
  .sym {
    display: grid;
    place-items: center;
    flex: none;
    width: 1.8rem;
    height: 1.8rem;
    border-radius: 50%;
    background: var(--primary);
    color: var(--on-primary);
    font-size: 1rem;
  }
  .sum {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pill {
    flex: none;
    font-size: 0.72rem;
    padding: 0.1rem 0.5rem;
    border-radius: 999px;
    background: var(--bg);
    color: var(--accent);
  }
  .pill.custom {
    background: var(--primary);
    color: var(--on-primary);
  }
  .chev {
    flex: none;
    opacity: 0.6;
  }
  .panel {
    margin-bottom: 0.5rem;
  }
  .buttons {
    justify-content: flex-end;
    margin-top: 0.5rem;
  }
</style>

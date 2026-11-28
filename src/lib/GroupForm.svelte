<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { tick } from 'svelte'
  import { t, type MessageKey } from './i18n.svelte'
  import { CURRENCIES, DEFAULT_CURRENCY } from './money'
  import SplitEditor from './SplitEditor.svelte'
  import { draftFromSplit, EQUAL_SPLIT, resolveDraft } from './split'
  import Person from './Person.svelte'
  import { OWNER_ID, store, type Group } from './store.svelte'

  let { group, ondone }: { group?: Group; ondone: () => void } = $props()

  // svelte-ignore state_referenced_locally -- the form edits a copy, seeded once
  let name = $state(group?.name ?? '')
  // svelte-ignore state_referenced_locally
  let selected = $state<string[]>(group ? [...group.memberIds] : [OWNER_ID])
  // svelte-ignore state_referenced_locally
  let currency = $state(group?.currency ?? DEFAULT_CURRENCY)
  const allIds = $derived([OWNER_ID, ...store.friends.map((f) => f.id)])
  const memberIds = $derived(allIds.filter((id) => selected.includes(id)))
  // svelte-ignore state_referenced_locally
  let draft = $state(draftFromSplit(allIds, group?.defaultSplit ?? EQUAL_SPLIT))
  let newPerson = $state('')
  let error = $state<MessageKey | null>(null)
  let personError = $state<MessageKey | null>(null)

  // An error is shown directly under the field it is about, and the form scrolls to it.
  type Field = 'name' | 'members' | 'split' | 'form'
  const fieldOf = (e: MessageKey | null): Field | null =>
    !e
      ? null
      : e === 'errEmpty' || e === 'errDuplicate'
        ? 'name'
        : e === 'errNoMembers' || e === 'errMemberInUse'
          ? 'members'
          : e === 'errPercent' || e === 'errExactSum' || e === 'errSplitAmount'
            ? 'split'
            : 'form'
  const errorField = $derived(fieldOf(error))
  let nameField = $state<HTMLElement>()
  let membersField = $state<HTMLElement>()
  let splitField = $state<HTMLElement>()

  async function fail(key: MessageKey) {
    error = key
    await tick()
    const target = { name: nameField, members: membersField, split: splitField, form: undefined }[fieldOf(key)!]
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  function toggle(id: string) {
    selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]
    error = null
  }

  function addPerson() {
    if (!newPerson.trim()) return
    const r = store.addFriend(newPerson)
    if ('error' in r) personError = r.error
    else {
      personError = null
      selected = [...selected, r.id]
      newPerson = ''
      error = null
    }
  }

  function submit(e: SubmitEvent) {
    e.preventDefault()
    const r = resolveDraft(draft, memberIds, null)
    if (!r.ok) return void fail(r.error)
    const failure = store.saveGroup(group?.id ?? null, name, memberIds, currency, r.split)
    if (failure) return void fail(failure)
    ondone()
  }
</script>

{#snippet fieldError(field: Field)}
  {#if error && errorField === field}<p class="error" role="alert">{t(error)}</p>{/if}
{/snippet}

<form class="page" onsubmit={submit}>
  <section bind:this={nameField}>
    <label for="gname">{t('groupName')}</label>
    <input
      id="gname"
      class:invalid={errorField === 'name'}
      aria-invalid={errorField === 'name'}
      bind:value={name}
      maxlength="40"
      oninput={() => (error = null)}
    />
    {@render fieldError('name')}
  </section>

  <section>
    <label for="cur">{t('currency')}</label>
    <select id="cur" bind:value={currency}>
      {#each CURRENCIES as c (c)}
        <option value={c}>{c}</option>
      {/each}
    </select>
  </section>

  <section bind:this={membersField}>
    <h2>{t('members')}</h2>
    <ul class="cards">
      <li>
        <label class="check">
          <input
            type="checkbox"
            checked={selected.includes(OWNER_ID)}
            onchange={() => toggle(OWNER_ID)}
          />
          <Person id={OWNER_ID} />
        </label>
      </li>
      {#each store.friends as f (f.id)}
        <li>
          <label class="check">
            <input type="checkbox" checked={selected.includes(f.id)} onchange={() => toggle(f.id)} />
            <Person id={f.id} />
          </label>
        </li>
      {/each}
    </ul>
    {@render fieldError('members')}

    <label for="np" class="np-label">{t('newPerson')}</label>
    <div class="row">
      <input
        id="np"
        bind:value={newPerson}
        placeholder={t('friendName')}
        maxlength="30"
        oninput={() => (personError = null)}
        onkeydown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            addPerson()
          }
        }}
      />
      <button type="button" onclick={addPerson}>{t('add')}</button>
    </div>
    {#if personError}<p class="error">{t(personError)}</p>{/if}
  </section>

  <div bind:this={splitField}>
    <SplitEditor ids={memberIds} bind:draft {currency} pickParticipants={false} />
    {@render fieldError('split')}
    <p class="hint">{t('defaultSplit')}</p>
  </div>

  {@render fieldError('form')}
  <div class="row buttons">
    <button type="button" class="ghost" onclick={ondone}>{t('cancel')}</button>
    <button type="submit">{t('save')}</button>
  </div>
</form>

<style>
  .check {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin: 0;
    width: 100%;
    padding: 0.2rem 0;
    font-weight: 600;
  }
  .check input {
    width: 1.2rem;
    height: 1.2rem;
    accent-color: var(--primary);
  }
  .np-label {
    margin-top: 1rem;
  }
  .buttons {
    justify-content: flex-end;
  }
</style>

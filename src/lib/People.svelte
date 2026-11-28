<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import Avatar from './Avatar.svelte'
  import AvatarPicker from './AvatarPicker.svelte'
  import { t, type MessageKey } from './i18n.svelte'
  import { OWNER_ID, store } from './store.svelte'

  let alias = $state(store.ownerAlias)
  let aliasError = $state<MessageKey | null>(null)

  let newName = $state('')
  let addError = $state<MessageKey | null>(null)

  let editingId = $state<string | null>(null)
  let editName = $state('')
  let editError = $state<MessageKey | null>(null)
  /** Why a person could not be deleted, shown under that person. */
  let removeNote = $state<{ id: string; key: MessageKey; params?: Record<string, string> } | null>(null)

  /** Whose picture is being changed (the owner or a friend). */
  let pickingFor = $state<string | null>(null)
  const togglePicker = (id: string) => (pickingFor = pickingFor === id ? null : id)

  function saveAlias() {
    aliasError = store.setOwnerAlias(alias)
    if (!aliasError) alias = store.ownerAlias
  }

  function addFriend(e: SubmitEvent) {
    e.preventDefault()
    const r = store.addFriend(newName)
    if ('error' in r) addError = r.error
    else {
      addError = null
      newName = ''
    }
  }

  /** Say which groups still hold the person, so it is clear where to take them out. */
  function removeFriend(id: string) {
    const key = store.removeFriend(id)
    if (key === 'errFriendInGroups') {
      const groups = store.groupsOf(id).map((g) => g.name).join(', ')
      removeNote = { id, key, params: { groups } }
    } else {
      removeNote = key ? { id, key } : null
    }
  }

  function startEdit(id: string, name: string) {
    editingId = id
    editName = name
    editError = null
  }

  function saveEdit(e: SubmitEvent) {
    e.preventDefault()
    if (!editingId) return
    editError = store.renameFriend(editingId, editName)
    if (!editError) editingId = null
  }
</script>

<div class="page">
  <section>
    <label for="alias">{t('yourName')}</label>
    <div class="row who">
      <button
        type="button"
        class="avbtn"
        aria-label={t('avatar')}
        aria-expanded={pickingFor === OWNER_ID}
        onclick={() => togglePicker(OWNER_ID)}
      >
        <Avatar id={OWNER_ID} size={44} />
      </button>
      <input
        id="alias"
        bind:value={alias}
        placeholder={t('you')}
        maxlength="30"
        onchange={saveAlias}
        onblur={saveAlias}
      />
    </div>
    {#if pickingFor === OWNER_ID}<AvatarPicker id={OWNER_ID} />{/if}
    {#if aliasError}<p class="error" role="alert">{t(aliasError)}</p>{:else}
      <p class="hint">{t('yourNameHint', { you: t('you') })}</p>
    {/if}
  </section>

  <section>
    <h2>{t('friends')}</h2>
    <form class="row" onsubmit={addFriend}>
      <input
        bind:value={newName}
        placeholder={t('friendName')}
        aria-label={t('friendName')}
        maxlength="30"
        oninput={() => (addError = null)}
      />
      <button type="submit">{t('add')}</button>
    </form>
    {#if addError}<p class="error" role="alert">{t(addError)}</p>{/if}

    {#if store.friends.length === 0}
      <p class="hint">{t('noFriends')}</p>
    {:else}
      <ul class="cards">
        {#each store.friends as f (f.id)}
          <li>
            {#if editingId === f.id}
              <form class="row" onsubmit={saveEdit}>
                <input
                  bind:value={editName}
                  aria-label={t('rename')}
                  maxlength="30"
                  oninput={() => (editError = null)}
                />
                <button type="button" class="ghost" onclick={() => (editingId = null)}>
                  {t('cancel')}
                </button>
                <button type="submit">{t('save')}</button>
              </form>
              {#if editError}<p class="error" role="alert">{t(editError)}</p>{/if}
            {:else}
              <button
                type="button"
                class="avbtn"
                aria-label="{t('avatar')}: {f.name}"
                aria-expanded={pickingFor === f.id}
                onclick={() => togglePicker(f.id)}
              >
                <Avatar id={f.id} size={40} />
              </button>
              <span class="name">{f.name}</span>
              <span class="actions">
                <button type="button" class="ghost" onclick={() => startEdit(f.id, f.name)}>
                  {t('rename')}
                </button>
                <button type="button" class="ghost danger" onclick={() => removeFriend(f.id)}>
                  {t('remove')}
                </button>
              </span>
              {#if removeNote?.id === f.id}
                <p class="error rownote" role="alert">{t(removeNote.key, removeNote.params)}</p>
              {/if}
              {#if pickingFor === f.id}<AvatarPicker id={f.id} />{/if}
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </section>
</div>

<style>
  .who {
    align-items: center;
  }
  .avbtn {
    flex: none;
    padding: 0;
    line-height: 0;
    background: transparent;
    box-shadow: none;
    border-radius: 50%;
  }
  .name {
    flex: 1;
    font-weight: 700;
    font-size: 1.05rem;
    overflow-wrap: anywhere;
  }
  .actions {
    display: flex;
  }
  .rownote {
    flex: 1 1 100%;
    margin: 0 0 0.2rem;
  }
</style>

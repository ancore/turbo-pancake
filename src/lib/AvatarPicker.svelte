<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { t } from './i18n.svelte'
  import { pickAvatarPhoto, scanAvailable } from './scan'
  import { store } from './store.svelte'

  /** Choose a picture for a person: a predefined icon or a photo (camera or gallery). */
  let { id }: { id: string } = $props()

  const ICONS = [
    '🥞', '🤘', '🐰', '🦆', '🧇', '🍳', '🥐', '🍔', '🍕', '🍣', '🥗', '🍜',
    '🌮', '🍩', '🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐧', '🐶', '🐱', '🦉',
  ]
  /** Behind "… even more": lots of animals, a few more hands, Swiss things, food, nature and fun. */
  const MORE_ICONS = [
    '🐻', '🐨', '🐯', '🐮', '🐷', '🐵', '🐭', '🐹', '🦝', '🐺',
    '🐗', '🐴', '🦌', '🦓', '🦏', '🐘', '🦒', '🦘', '🐪', '🐑',
    '🐐', '🐄', '🐕', '🐈', '🐇', '🦔', '🐿️', '🦥', '🦦', '🐔',
    '🦃', '🐦', '🦢', '🦜', '🦩', '🦅', '🐢', '🐍', '🐊', '🐉',
    '🦖', '🦕', '🐠', '🐟', '🐡', '🐬', '🐳', '🦈', '🦑', '🦀',
    '🦞', '🐌', '🐞', '🐝', '🦋', '🦂', '🤟', '🤙', '✌️', '👍',
    '👋', '🖖', '💪', '🏔️', '⛰️', '🍫', '⛷️', '🚠', '🕰️', '🔔',
    '🌲', '🍎', '🍌', '🍓', '🍒', '🥑', '🌽', '🥕', '🍞', '🥨',
    '🧁', '🍰', '🍿', '🍪', '☕', '🍷', '🍺', '🌞', '🌈', '⭐',
    '🔥', '❄️', '⚡', '🌸', '🌻', '🌵', '🍀', '🚲', '⚽', '🎸',
    '🎲', '🎨', '🚀', '👑', '🤠', '🥳', '😇', '🤖', '👻', '🤓',
    '😎', '🧀',
  ]
  const current = $derived(store.avatarOf(id))
  // open from the start when the current icon is one of the extra ones, so it can be seen
  // svelte-ignore state_referenced_locally
  let showMore = $state(current?.kind === 'emoji' && MORE_ICONS.includes(current.value))
  let busy = $state(false)

  async function photo(source: 'camera' | 'gallery') {
    busy = true
    try {
      const data = await pickAvatarPhoto(source)
      if (data) store.setAvatar(id, { kind: 'photo', data })
    } catch {
      /* the user can try again or pick an icon */
    } finally {
      busy = false
    }
  }
</script>

<div class="picker">
  <div class="icons" role="group" aria-label={t('avatar')}>
    {#each ICONS as icon (icon)}
      <button
        type="button"
        class="icon"
        class:on={current?.kind === 'emoji' && current.value === icon}
        onclick={() => store.setAvatar(id, { kind: 'emoji', value: icon })}
      >
        {icon}
      </button>
    {/each}
  </div>
  {#if showMore}
    <div class="icons" role="group" aria-label={t('avatar')}>
      {#each MORE_ICONS as icon (icon)}
        <button
          type="button"
          class="icon"
          class:on={current?.kind === 'emoji' && current.value === icon}
          onclick={() => store.setAvatar(id, { kind: 'emoji', value: icon })}
        >
          {icon}
        </button>
      {/each}
    </div>
  {/if}
  <button type="button" class="more" aria-expanded={showMore} onclick={() => (showMore = !showMore)}>
    {showMore ? t('avatarFewer') : t('avatarMore')}
  </button>

  <div class="scanrow">
    {#if scanAvailable()}
      <button type="button" class="chip" disabled={busy} onclick={() => photo('camera')}>
        {t('avatarTake')}
      </button>
      <button type="button" class="chip" disabled={busy} onclick={() => photo('gallery')}>
        {t('avatarGallery')}
      </button>
    {/if}
    {#if current}
      <button type="button" class="chip" onclick={() => store.setAvatar(id, undefined)}>
        {t('avatarReset')}
      </button>
    {/if}
  </div>
</div>

<style>
  .picker {
    flex: 1 1 100%;
    padding: 0.4rem 0.2rem 0.2rem;
  }
  .icons {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(2.6rem, 1fr));
    gap: 0.3rem;
    margin-bottom: 0.5rem;
  }
  .icon {
    padding: 0.3rem 0;
    font-size: 1.4rem;
    line-height: 1.2;
    background: var(--bg);
    box-shadow: none;
    border-radius: 12px;
  }
  .more {
    display: block;
    margin: 0 auto 0.6rem;
    padding: 0.3rem 0.9rem;
    background: transparent;
    box-shadow: none;
    color: var(--accent);
    font-size: 0.9rem;
  }
  .icon.on {
    outline: 3px solid var(--primary);
  }
</style>

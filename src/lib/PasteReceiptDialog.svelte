<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { t } from './i18n.svelte'
  import { pushBack } from './nav'
  import { readClipboardText } from './scan'

  /**
   * Receipts are read from text: the phone's own text recognition copies the text out of a photo, the user
   * pastes it here, and the app finds the total, the place and the date. No picture is read by the app.
   */
  let { onread, oncancel }: { onread: (text: string) => void; oncancel: () => void } = $props()

  let text = $state('')
  let empty = $state(false)

  $effect(() =>
    pushBack(() => {
      oncancel()
      return true
    }),
  )

  async function paste() {
    const pasted = await readClipboardText()
    if (pasted) {
      text = pasted
      empty = false
    }
  }

  function read() {
    if (!text.trim()) {
      empty = true
      return
    }
    onread(text)
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && oncancel()} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="overlay" onclick={(e) => e.target === e.currentTarget && oncancel()}>
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="pastetitle">
    <h2 id="pastetitle">{t('scanPaste')}</h2>
    <p class="hint">{t('pasteHint')}</p>
    <textarea
      rows="7"
      aria-label={t('scanPaste')}
      class:invalid={empty}
      bind:value={text}
      oninput={() => (empty = false)}
    ></textarea>
    {#if empty}<p class="error" role="alert">{t('errPasteEmpty')}</p>{/if}
    <button type="button" class="ghost paste" onclick={paste}>{t('pasteButton')}</button>
    <div class="row buttons">
      <button type="button" class="ghost" onclick={oncancel}>{t('cancel')}</button>
      <button type="button" onclick={read}>{t('pasteRead')}</button>
    </div>
  </div>
</div>

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 30;
    display: grid;
    place-items: center;
    padding: 1rem;
    background: rgba(0, 0, 0, 0.55);
  }
  .dialog {
    width: min(28rem, 100%);
    max-height: 100%;
    overflow-y: auto;
    padding: 1.1rem 1.2rem 0.8rem;
    background: var(--bg);
    color: var(--text);
    border-radius: 20px;
    box-shadow: var(--shadow);
  }
  h2 {
    margin: 0 0 0.3rem;
    font-size: 1.2rem;
    color: var(--accent);
  }
  .hint {
    margin: 0 0 0.7rem;
  }
  textarea {
    display: block;
    width: 100%;
    font: inherit;
    color: var(--text);
    background: var(--surface);
    border: 2px solid transparent;
    border-radius: 12px;
    padding: 0.6rem 0.8rem;
    resize: vertical;
  }
  textarea:focus {
    outline: none;
    border-color: var(--primary);
  }
  textarea.invalid {
    border-color: var(--danger);
  }
  .paste {
    margin: 0.4rem 0 0;
    padding-left: 0;
  }
  .buttons {
    justify-content: flex-end;
    gap: 0.4rem;
    margin-top: 0.4rem;
  }
</style>

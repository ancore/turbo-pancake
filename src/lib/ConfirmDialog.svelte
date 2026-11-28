<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { t } from './i18n.svelte'
  import { pushBack } from './nav'

  /**
   * A warning dialog for things that cannot be undone. The confirm button stays disabled until the
   * user has ticked "I understand". The Android back button and the Cancel button both cancel.
   */
  let {
    title,
    lines,
    tip,
    understand,
    confirmLabel,
    onconfirm,
    oncancel,
  }: {
    title: string
    /** What will happen, one point per line. */
    lines: string[]
    tip?: string
    /** Label of the "I understand" checkbox; leave out for a plain confirmation. */
    understand?: string
    confirmLabel: string
    onconfirm: () => void
    oncancel: () => void
  } = $props()

  let agreed = $state(false)

  $effect(() =>
    pushBack(() => {
      oncancel()
      return true
    }),
  )
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && oncancel()} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="overlay" onclick={(e) => e.target === e.currentTarget && oncancel()}>
  <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlgtitle">
    <h2 id="dlgtitle">{title}</h2>
    <ul>
      {#each lines as line (line)}<li>{line}</li>{/each}
    </ul>
    {#if tip}<p class="tip">{tip}</p>{/if}
    {#if understand}
      <label class="agree">
        <input type="checkbox" bind:checked={agreed} />
        <span>{understand}</span>
      </label>
    {/if}
    <div class="row buttons">
      <button type="button" class="ghost" onclick={oncancel}>{t('cancel')}</button>
      <button type="button" class="confirm" disabled={!!understand && !agreed} onclick={onconfirm}>
        {confirmLabel}
      </button>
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
    width: min(26rem, 100%);
    max-height: 100%;
    overflow-y: auto;
    padding: 1.1rem 1.2rem 0.9rem;
    background: var(--bg);
    color: var(--text);
    border-radius: 20px;
    box-shadow: var(--shadow);
  }
  h2 {
    margin: 0 0 0.6rem;
    font-size: 1.2rem;
    color: var(--danger);
    overflow-wrap: anywhere;
  }
  ul {
    margin: 0 0 0.7rem;
    padding-left: 1.2rem;
    display: grid;
    gap: 0.4rem;
  }
  li:first-child {
    font-weight: 700;
  }
  .tip {
    margin: 0 0 0.8rem;
    font-size: 0.9rem;
    opacity: 0.8;
  }
  .agree {
    display: flex;
    align-items: flex-start;
    gap: 0.6rem;
    margin: 0 0 0.9rem;
    padding: 0.6rem 0.7rem;
    background: var(--surface);
    border-radius: 12px;
    font-weight: 600;
  }
  .agree input {
    flex: none;
    width: 1.3rem;
    height: 1.3rem;
    margin-top: 0.1rem;
    accent-color: var(--danger);
  }
  .buttons {
    justify-content: flex-end;
    gap: 0.4rem;
  }
  .confirm {
    background: var(--danger);
    color: var(--bg);
  }
  .confirm:disabled {
    opacity: 0.4;
  }
</style>

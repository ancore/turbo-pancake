<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { t } from './i18n.svelte'
  import { pushBack } from './nav'

  export type ShareKind = 'short' | 'text' | 'page'

  /** What to send about a group: a short summary, or the full report as text or as a page. */
  let {
    groupName,
    onpick,
    oncancel,
  }: { groupName: string; onpick: (kind: ShareKind) => void; oncancel: () => void } = $props()

  const options: { kind: ShareKind; label: 'shareShort' | 'shareReportText' | 'shareReportPage'; hint: 'shareShortHint' | 'shareReportTextHint' | 'shareReportPageHint' }[] = [
    { kind: 'short', label: 'shareShort', hint: 'shareShortHint' },
    { kind: 'text', label: 'shareReportText', hint: 'shareReportTextHint' },
    { kind: 'page', label: 'shareReportPage', hint: 'shareReportPageHint' },
  ]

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
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="sharetitle">
    <h2 id="sharetitle">{t('shareGroup', { name: groupName })}</h2>
    <p class="hint">{t('shareChoose')}</p>
    <div class="options">
      {#each options as o (o.kind)}
        <button type="button" class="option" onclick={() => onpick(o.kind)}>
          <strong>{t(o.label)}</strong>
          <span>{t(o.hint)}</span>
        </button>
      {/each}
    </div>
    <div class="row buttons">
      <button type="button" class="ghost" onclick={oncancel}>{t('cancel')}</button>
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
    overflow-wrap: anywhere;
  }
  .hint {
    margin: 0 0 0.8rem;
  }
  .options {
    display: grid;
    gap: 0.5rem;
  }
  .option {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.15rem;
    width: 100%;
    padding: 0.7rem 0.9rem;
    text-align: left;
    background: var(--surface);
    color: var(--text);
    box-shadow: none;
    border-radius: 14px;
    font-weight: 400;
  }
  .option strong {
    font-weight: 700;
    color: var(--accent);
  }
  .option span {
    font-size: 0.85rem;
    opacity: 0.8;
  }
  .buttons {
    justify-content: flex-end;
    margin-top: 0.6rem;
  }
</style>

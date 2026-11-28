<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import {
    dateLocale,
    LANGUAGES,
    locale,
    t,
    type FormatRegion,
    type Lang,
  } from './i18n.svelte'
  import { formatMoney } from './money'
  import { store } from './store.svelte'
  import { THEMES, type Hand } from './theme'

  /** A live example, e.g. "CHF 1'234.50 · 27.11.2026". */
  function example(formats: FormatRegion): string {
    const money = formatMoney(123450, 'CHF', locale.lang, formats)
    const date = new Intl.DateTimeFormat(dateLocale(locale.lang, formats), {
      dateStyle: 'medium',
    }).format(new Date(2026, 10, 27, 12))
    return `${money} · ${date}`
  }
</script>

<div class="page">
  <section>
    <label for="lang">{t('language')}</label>
    <select
      id="lang"
      value={locale.lang}
      onchange={(e) => store.setLanguage(e.currentTarget.value as Lang)}
    >
      {#each LANGUAGES as l (l.code)}
        <option value={l.code}>{l.label}</option>
      {/each}
    </select>
  </section>

  <section>
    <label for="formats">{t('formats')}</label>
    <select
      id="formats"
      value={locale.formats}
      onchange={(e) => store.setFormats(e.currentTarget.value as FormatRegion)}
    >
      <option value="swiss">{t('formatSwiss')}: {example('swiss')}</option>
      <option value="language">{t('formatLanguage')}: {example('language')}</option>
    </select>
  </section>

  <section>
    <span class="lbl" id="handlbl">{t('hand')}</span>
    <div class="seg" role="radiogroup" aria-labelledby="handlbl">
      {#each [['left', '🫲', 'handLeft'], ['right', '🫱', 'handRight']] as const as [id, icon, label] (id)}
        <button
          type="button"
          role="radio"
          aria-checked={store.hand === id}
          class:on={store.hand === id}
          onclick={() => store.setHand(id as Hand)}
        >
          <span aria-hidden="true">{icon}</span>
          {t(label)}
        </button>
      {/each}
    </div>
    <p class="hint">{t('handHint')}</p>
  </section>

  <section>
    <span class="lbl" id="themelbl">{t('theme')}</span>
    <div class="themes" role="radiogroup" aria-labelledby="themelbl">
      {#each THEMES as th (th.id)}
        <button
          type="button"
          role="radio"
          aria-checked={store.theme === th.id}
          class="theme"
          class:on={store.theme === th.id}
          onclick={() => store.setTheme(th.id)}
        >
          <span class="swatch" aria-hidden="true">
            {#each th.swatch as c (c)}<span style="background:{c}"></span>{/each}
          </span>
          <span class="tname">{th.name}</span>
        </button>
      {/each}
    </div>
  </section>

  <section>
    <label class="switch" for="swipe">
      <span class="lbl">{t('swipeGroups')}</span>
      <input
        id="swipe"
        type="checkbox"
        role="switch"
        checked={store.swipeGroups}
        onchange={(e) => store.setSwipeGroups(e.currentTarget.checked)}
      />
    </label>
    <p class="hint">{t('swipeHint')}</p>
  </section>
</div>

<style>
  .switch {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin: 0;
  }
  .switch .lbl {
    margin: 0;
  }
  /* an on/off switch drawn on a checkbox */
  .switch input {
    appearance: none;
    flex: none;
    position: relative;
    width: 3rem;
    height: 1.7rem;
    margin: 0;
    background: var(--surface);
    border: 2px solid var(--text);
    border-radius: 999px;
    cursor: pointer;
    transition: background 0.15s;
  }
  .switch input::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 0.2rem;
    width: 1.05rem;
    height: 1.05rem;
    margin-top: -0.525rem;
    background: var(--text);
    border-radius: 50%;
    transition: transform 0.15s;
  }
  .switch input:checked {
    background: var(--primary);
    border-color: var(--primary);
  }
  .switch input:checked::after {
    background: var(--on-primary);
    transform: translateX(1.3rem);
  }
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
    color: var(--text);
    box-shadow: none;
    padding: 0.55rem 0.5rem;
  }
  .seg button.on {
    background: var(--primary);
    color: var(--on-primary);
  }
  .lbl {
    display: block;
    font-weight: 600;
    margin-bottom: 0.35rem;
  }
  .themes {
    display: grid;
    gap: 0.4rem;
  }
  .theme {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    padding: 0.5rem 0.9rem 0.5rem 0.6rem;
    text-align: left;
    background: var(--surface);
    color: var(--text);
    box-shadow: none;
    border: 2px solid transparent;
    border-radius: 14px;
  }
  .theme.on {
    border-color: var(--primary);
  }
  .tname {
    flex: 1;
  }
  .swatch {
    display: flex;
    flex: none;
    width: 4.2rem;
    height: 1.7rem;
    overflow: hidden;
    border-radius: 999px;
    border: 1px solid rgba(0, 0, 0, 0.2);
  }
  .swatch span {
    flex: 1;
  }
</style>

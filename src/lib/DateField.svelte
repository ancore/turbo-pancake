<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { dateLocale, locale } from './i18n.svelte'

  /**
   * A date field that shows the date in the app's chosen format (for example 27.11.2026), not in the
   * phone's system format. The real date input sits invisibly on top, so tapping still opens the
   * native calendar picker. `value` is YYYY-MM-DD.
   */
  let { value = $bindable(), id }: { value: string; id?: string } = $props()

  const fmt = $derived(
    new Intl.DateTimeFormat(dateLocale(locale.lang), { day: '2-digit', month: '2-digit', year: 'numeric' }),
  )
  const shown = $derived(value ? fmt.format(new Date(`${value}T12:00:00`)) : '')
</script>

<div class="datefield">
  <span class="shown">{shown}</span>
  <span class="cal" aria-hidden="true">📅</span>
  <input {id} type="date" bind:value />
</div>

<style>
  .datefield {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    min-width: 0;
    padding: 0.6rem 0.8rem;
    background: var(--surface);
    border: 2px solid transparent;
    border-radius: 12px;
    font-variant-numeric: tabular-nums;
  }
  .datefield:focus-within {
    border-color: var(--primary);
  }
  .shown {
    min-width: 0;
    white-space: nowrap;
  }
  .cal {
    flex: none;
    font-size: 0.95rem;
    opacity: 0.8;
  }
  /* invisible, but it receives the tap and opens the system calendar */
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    opacity: 0;
    cursor: pointer;
  }
</style>

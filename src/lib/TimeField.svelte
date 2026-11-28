<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { dateLocale, locale } from './i18n.svelte'

  /**
   * A time field that shows the time in 24-hour format (for example 12:41), whatever the phone's
   * system setting is. The real time input sits invisibly on top, so tapping opens the native clock.
   * `value` is HH:MM, or empty when no time was set.
   */
  let { value = $bindable(), id }: { value: string; id?: string } = $props()

  const fmt = $derived(
    new Intl.DateTimeFormat(dateLocale(locale.lang), { hour: '2-digit', minute: '2-digit', hour12: false }),
  )
  const shown = $derived(value ? fmt.format(new Date(`1970-01-01T${value}:00`)) : '––:––')
</script>

<div class="timefield">
  <span class="shown" class:none={!value}>{shown}</span>
  <span class="clock" aria-hidden="true">🕐</span>
  <input {id} type="time" bind:value />
</div>

<style>
  .timefield {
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
  .timefield:focus-within {
    border-color: var(--primary);
  }
  .shown {
    white-space: nowrap;
  }
  .shown.none {
    opacity: 0.5;
  }
  .clock {
    flex: none;
    font-size: 0.95rem;
    opacity: 0.8;
  }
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

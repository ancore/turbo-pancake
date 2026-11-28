<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { store, type Group } from './store.svelte'

  /** A person's picture: their photo, their chosen icon, or a coloured initial. */
  let { id, size = 32, group }: { id: string; size?: number; group?: Group } = $props()

  // pairs of background and text colour, picked by a stable hash of the id
  const COLORS: [string, string][] = [
    ['#E8A33D', '#3B2314'],
    ['#D6455D', '#FFF6E5'],
    ['#9C4A1A', '#FFF6E5'],
    ['#5E8C61', '#FFF6E5'],
    ['#4A5BA8', '#FFF6E5'],
    ['#C97F22', '#3B2314'],
  ]
  const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)

  const avatar = $derived(store.avatarOf(id))
  const name = $derived(store.memberName(id, group))
  const initial = $derived((name.trim()[0] ?? '?').toUpperCase())
  const [bg, fg] = $derived(COLORS[hash(id) % COLORS.length])
</script>

<span class="av" style="--s:{size}px; --bg:{bg}; --fg:{fg}" aria-hidden="true">
  {#if avatar?.kind === 'photo'}
    <img src={avatar.data} alt="" />
  {:else if avatar?.kind === 'emoji'}
    <span class="emoji">{avatar.value}</span>
  {:else}
    {initial}
  {/if}
</span>

<style>
  .av {
    display: inline-grid;
    place-items: center;
    flex: none;
    width: var(--s);
    height: var(--s);
    border-radius: 50%;
    overflow: hidden;
    background: var(--bg);
    color: var(--fg);
    font-size: calc(var(--s) * 0.5);
    font-weight: 700;
    line-height: 1;
    vertical-align: middle;
  }
  .av img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .emoji {
    font-size: calc(var(--s) * 0.58);
    background: var(--surface);
    width: 100%;
    height: 100%;
    display: grid;
    place-items: center;
  }
</style>

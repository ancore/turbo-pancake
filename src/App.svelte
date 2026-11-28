<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { App as CapApp } from '@capacitor/app'
  import { onMount } from 'svelte'
  import About from './lib/About.svelte'
  import Backup from './lib/Backup.svelte'
  import { hideBoot } from './lib/boot'
  import { incoming, listenForShared } from './lib/incoming.svelte'
  import Groups from './lib/Groups.svelte'
  import { t, type MessageKey } from './lib/i18n.svelte'
  import Expenses from './lib/Expenses.svelte'
  import { handleBack } from './lib/nav'
  import PancakeIcon from './lib/PancakeIcon.svelte'
  import People from './lib/People.svelte'
  import Settings from './lib/Settings.svelte'
  import { store } from './lib/store.svelte'

  type View = 'expenses' | 'groups' | 'people' | 'settings' | 'backup' | 'about'

  let view = $state<View>('expenses')
  let menuOpen = $state(false)

  const tabs: { id: View; icon: string; label: MessageKey }[] = [
    { id: 'groups', icon: '👥', label: 'tabGroups' },
    { id: 'expenses', icon: '🧾', label: 'tabExpenses' },
  ]
  const menuItems: { id: View; icon: string; label: MessageKey }[] = [
    { id: 'people', icon: '🧑‍🤝‍🧑', label: 'people' },
    { id: 'settings', icon: '⚙️', label: 'settings' },
    { id: 'backup', icon: '💾', label: 'backup' },
    { id: 'about', icon: '🥞', label: 'about' },
  ]

  function go(v: View) {
    view = v
    menuOpen = false
  }

  onMount(() => {
    void store.load().then(hideBoot)
    // Android back button: close the menu, then go home, then exit.
    const handle = CapApp.addListener('backButton', () => {
      if (menuOpen) menuOpen = false
      else if (handleBack()) return
      else if (view !== 'expenses') view = 'expenses'
      else void CapApp.exitApp()
    })
    // Text shared from another app (a scanner, for example) opens a new expense on the Expenses tab.
    const stopListening = listenForShared((text) => {
      incoming.text = text
      view = 'expenses'
      menuOpen = false
    })
    return () => {
      void handle.then((h) => h.remove())
      stopListening()
    }
  })
</script>

{#if store.ready}
  <!-- The app's logo and name as a faint, softly blurred watermark behind every page. -->
  <div class="watermark" aria-hidden="true">
    <img src="/pancake.svg" alt="" />
    <span>{t('appName')}</span>
  </div>

  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions, a11y_no_static_element_interactions -- a convenience for touch: the pancake button does the same for keyboards and screen readers -->
  <header class="bar" onclick={(e) => menuOpen && e.target === e.currentTarget && (menuOpen = false)}>
    <button
      type="button"
      class="ghost menubtn"
      class:current={menuItems.some((item) => item.id === view)}
      aria-label={t('menu')}
      aria-expanded={menuOpen}
      onclick={() => (menuOpen = !menuOpen)}
    >
      <PancakeIcon />
      <span class="appname">{t('appName')}</span>
    </button>
  </header>

  <div class="content">
    {#if view === 'expenses'}<Expenses />
    {:else if view === 'groups'}<Groups />
    {:else if view === 'people'}<People />
    {:else if view === 'settings'}<Settings />
    {:else if view === 'about'}<About />
    {:else}<Backup />{/if}
  </div>

  <nav class="tabs">
    {#each tabs as tab (tab.id)}
      <button type="button" class:active={view === tab.id} onclick={() => go(tab.id)}>
        <span class="ti">{tab.icon}</span>
        <span>{t(tab.label)}</span>
      </button>
    {/each}
  </nav>

  <button
    type="button"
    class="backdrop"
    class:open={menuOpen}
    aria-label={t('back')}
    tabindex={menuOpen ? 0 : -1}
    onclick={() => (menuOpen = false)}
  ></button>
  <aside class="drawer" class:open={menuOpen} aria-hidden={!menuOpen} inert={!menuOpen}>
    <button type="button" class="brand" aria-label={t('menu')} onclick={() => (menuOpen = false)}>
      <img src="/pancake.svg" alt="" width="72" height="72" />
      <strong>{t('appName')}</strong>
      <span class="slogan">{t('tagline')}</span>
      <span class="hint who">{store.ownerName}</span>
    </button>
    {#each menuItems as item (item.id)}
      <button type="button" class:active={view === item.id} onclick={() => go(item.id)}>
        <span class="ti">{item.icon}</span>
        {t(item.label)}
      </button>
    {/each}
  </aside>
{/if}

<style>
  /* above the open menu (z-index 11), so the pancake button stays visible and toggles it */
  .bar {
    position: sticky;
    top: 0;
    z-index: 12;
    display: flex;
    align-items: center;
    min-height: 3rem;
    padding: 0.25rem 0.5rem;
    background: var(--bg);
  }
  /* The pancake and the app's name are one button, centred together on one line, so they can never be
     misaligned. It opens and closes the menu. */
  button.menubtn {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    height: 2.5rem;
    padding: 0 0.85rem 0 0.4rem;
    line-height: 1;
    border-radius: 999px;
  }
  .appname {
    font-size: 1.2rem;
    font-weight: 800;
    line-height: 1;
    color: var(--accent);
    white-space: nowrap;
  }
  button.menubtn.current {
    background: var(--surface);
    outline: 2px solid var(--primary);
  }
  .watermark {
    position: fixed;
    inset: 0;
    z-index: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    pointer-events: none;
    user-select: none;
    opacity: 0.14;
    filter: blur(1.5px);
  }
  .watermark img {
    width: min(68vw, 17rem);
    height: auto;
  }
  .watermark span {
    font-size: 2rem;
    font-weight: 800;
    letter-spacing: 0.02em;
    color: var(--accent);
  }
  .content {
    position: relative;
    z-index: 1;
    padding-bottom: calc(4.5rem + env(safe-area-inset-bottom));
  }

  .tabs {
    position: fixed;
    inset: auto 0 0 0;
    z-index: 5;
    display: flex;
    padding-bottom: env(safe-area-inset-bottom);
    background: var(--surface);
    box-shadow: 0 -4px 12px -6px rgba(59, 35, 20, 0.35);
  }
  /* left-handed: the tab order is mirrored, so Expenses (the most used) is on the left */
  :global(:root[data-hand='left']) .tabs {
    flex-direction: row-reverse;
  }
  .tabs button {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.1rem;
    margin: 0.3rem 0.25rem;
    padding: 0.4rem 0.25rem;
    font-size: 0.78rem;
    background: transparent;
    box-shadow: none;
    border-radius: 14px;
    color: var(--text);
    opacity: 0.65;
  }
  /* the whole active tab is filled, with the theme's button colours */
  .tabs button.active {
    opacity: 1;
    font-weight: 700;
    background: var(--primary);
    color: var(--on-primary);
  }
  .ti {
    font-size: 1.35rem;
    line-height: 1.2;
  }

  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 10;
    border-radius: 0;
    box-shadow: none;
    padding: 0;
    background: rgba(59, 35, 20, 0.45);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s;
  }
  .backdrop.open {
    opacity: 1;
    pointer-events: auto;
  }
  .drawer {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 11;
    width: min(18rem, 80vw);
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    /* start below the header, which stays on top of the menu */
    padding: calc(3.5rem + env(safe-area-inset-top)) 0.75rem 1rem;
    background: var(--bg);
    box-shadow: var(--shadow);
    transform: translateX(-105%);
    transition: transform 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.2);
  }
  .drawer.open {
    transform: none;
  }
  .brand {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.15rem;
    margin-bottom: 1rem;
  }
  .brand .hint {
    margin: 0;
  }
  .slogan {
    max-width: 15rem;
    font-size: 0.82rem;
    line-height: 1.3;
    text-align: center;
    color: var(--accent);
    opacity: 0.85;
  }
  .brand .who {
    margin-top: 0.4rem;
  }
  .drawer button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    justify-content: flex-start;
    width: 100%;
    background: transparent;
    box-shadow: none;
    border-radius: 12px;
    color: var(--text);
    padding: 0.75rem 0.9rem;
  }
  /* the top of the menu is a button too: tapping the pancake closes the menu */
  .drawer button.brand {
    flex-direction: column;
    justify-content: center;
    gap: 0.15rem;
    padding: 0;
    margin-bottom: 1rem;
    font-weight: 400;
  }
  .drawer button.active {
    background: var(--surface);
    color: var(--accent);
  }
</style>

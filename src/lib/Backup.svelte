<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { pickTextFile, saveBackupFile } from './backup'
  import { backupFileName, createBackup, parseBackup } from './data'
  import Icon from './Icon.svelte'
  import { dateLocale, locale, t, type MessageKey } from './i18n.svelte'
  import { store } from './store.svelte'

  /** Export all data to one file, or replace everything with a backup file. */
  let note = $state<{ key: MessageKey; error?: boolean } | null>(null)

  async function exportBackup() {
    note = null
    try {
      const file = JSON.stringify(createBackup(store.snapshot()))
      if (await saveBackupFile(backupFileName(), file)) note = { key: 'backupExported' }
    } catch {
      note = { key: 'errBackupFailed', error: true }
    }
  }

  /** Read a backup file, check it completely, and only then ask before replacing anything. */
  async function importBackup() {
    note = null
    const text = await pickTextFile()
    if (text === null) return
    const check = parseBackup(text)
    if (!check.ok) {
      note = { key: check.error, error: true }
      return
    }
    const date = check.exportedAt
      ? new Intl.DateTimeFormat(dateLocale(locale.lang), { dateStyle: 'medium' }).format(new Date(check.exportedAt))
      : '?'
    if (!confirm(t('backupConfirm', { date, ...check.counts }))) return
    store.restore(check.data)
    note = { key: 'backupRestored' }
  }
</script>

<div class="page">
  <section>
    <h2>{t('backup')}</h2>
    <p class="hint intro">{t('backupHint')}</p>

    <div class="actions" role="group" aria-label={t('backup')}>
      <button type="button" class="tool" onclick={exportBackup}>
        <Icon name="download" />
        <span>{t('backupExport')}</span>
      </button>
      <button type="button" class="tool" onclick={importBackup}>
        <Icon name="upload" />
        <span>{t('backupImport')}</span>
      </button>
    </div>

    {#if note}
      <p class={note.error ? 'error' : 'hint'} role={note.error ? 'alert' : undefined}>{t(note.key)}</p>
    {/if}
  </section>
</div>

<style>
  .intro {
    margin: 0 0 0.8rem;
  }
  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }
  .actions .tool {
    height: auto;
    min-height: 3.2rem;
    padding: 0.5rem 0.6rem;
    font-size: 0.85rem;
    text-align: left;
  }
</style>

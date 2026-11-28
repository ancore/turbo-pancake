<!--
  SPDX-License-Identifier: GPL-3.0-or-later
  Copyright (C) 2026 Andreas Cordsen
-->
<script lang="ts">
  import { balances, settlements } from './balances'
  import ConfirmDialog from './ConfirmDialog.svelte'
  import ExpensesOf from './ExpensesOf.svelte'
  import Icon from './Icon.svelte'
  import { locale, t } from './i18n.svelte'
  import { formatMoney } from './money'
  import { pushBack } from './nav'
  import { saveTextFile } from './backup'
  import { buildReport, reportFileName, reportHtml, reportText } from './report'
  import ShareDialog, { type ShareKind } from './ShareDialog.svelte'
  import { debtSentence } from './sentences'
  import { shareText } from './share'
  import { summaryText } from './summary'
  import { store, type Group } from './store.svelte'

  /** Everything about one group: who owes what to whom, all its expenses, and close/reopen/remove. */
  let { group, onback }: { group: Group; onback: () => void } = $props()

  $effect(() =>
    pushBack(() => {
      onback()
      return true
    }),
  )

  const expenses = $derived(store.expensesOf(group.id))
  const payments = $derived(settlements(balances(expenses)))
  const money = (cents: number) => formatMoney(cents, group.currency, locale.lang)
  const who = $derived({ nameOf: (id: string) => store.memberName(id, group), ownerIsYou: !store.ownerAlias })

  let shareNote = $state<'copied' | 'failed' | null>(null)

  let choosingShare = $state(false)

  /** Send the short summary, or the full report as text or as an HTML page. */
  async function share(kind: ShareKind) {
    choosingShare = false
    shareNote = null
    const nameOf = (id: string) => store.memberName(id, group)
    const title = `${t('appName')} · ${group.name}`
    if (kind === 'page') {
      try {
        await saveTextFile(reportFileName(group.name), reportHtml(buildReport(group, expenses, nameOf, new Date(), !store.ownerAlias)), 'text/html')
      } catch {
        shareNote = 'failed'
      }
      return
    }
    const text = kind === 'short' ? summaryText(group, expenses, nameOf, !store.ownerAlias) : reportText(buildReport(group, expenses, nameOf, new Date(), !store.ownerAlias))
    const outcome = await shareText(title, text)
    if (outcome === 'copied' || outcome === 'failed') shareNote = outcome
  }

  let confirmingArchive = $state(false)

  function archive() {
    store.archiveGroup(group.id)
    confirmingArchive = false
  }

  function close() {
    if (confirm(t('confirmClose'))) store.setClosed(group.id, true)
  }

  function remove() {
    const n = expenses.length
    if (n === 0 || confirm(t('confirmDeleteGroup', { n }))) {
      store.removeGroup(group.id)
      onback()
    }
  }
</script>

<ExpensesOf {group} canReopen={false}>
  {#snippet before()}
    <header class="dhead">
      <button type="button" class="ghost back" aria-label={t('back')} onclick={onback}>←</button>
      <div class="title">
        <h2>
          {group.name}
          {#if group.archivedAt}<span class="tag">{t('archivedTag')}</span>
          {:else if group.closed}<span class="tag">{t('closedTag')}</span>{/if}
        </h2>
        <p class="hint">{store.memberNames(group)} · {group.currency}</p>
      </div>
      <!-- icon-only actions: share the summary, close or reopen (then archive), and remove -->
      <div class="icons">
        <button
          type="button"
          class="ghost iconbtn"
          aria-label={t('shareSummary')}
          title={t('shareSummary')}
          onclick={() => (choosingShare = true)}
        >
          <Icon name="share" />
        </button>
        {#if group.archivedAt}
          <!-- archived for good: nothing to reopen or change -->
        {:else if group.closed}
          <button
            type="button"
            class="ghost iconbtn"
            aria-label={t('reopenGroup')}
            title={t('reopenGroup')}
            onclick={() => store.setClosed(group.id, false)}
          >
            <Icon name="unlock" />
          </button>
          <button
            type="button"
            class="ghost iconbtn"
            aria-label={t('archiveGroup')}
            title={t('archiveGroup')}
            onclick={() => (confirmingArchive = true)}
          >
            <Icon name="archive" />
          </button>
        {:else}
          <button
            type="button"
            class="ghost iconbtn"
            aria-label={t('closeGroup')}
            title={t('closeGroup')}
            onclick={close}
          >
            <Icon name="lock" />
          </button>
        {/if}
        <button
          type="button"
          class="ghost iconbtn"
          aria-label={t('remove')}
          title={t('remove')}
          onclick={remove}
        >
          <Icon name="trash" />
        </button>
      </div>
    </header>

    {#if shareNote}
      <p class={shareNote === 'failed' ? 'error' : 'hint'}>
        {shareNote === 'failed' ? t('errShare') : t('summaryCopied')}
      </p>
    {/if}

    <section class="summary">
      <h3>{group.closed ? t('summaryFinal') : t('summaryIntermediate')}</h3>
      {#if expenses.length === 0}
        <p class="hint">{t('balancesEmpty')}</p>
      {:else if payments.length === 0}
        <p class="hint">{t('allSettled')}</p>
      {:else}
        <ul>
          {#each payments as p (p.from + p.to)}
            <li>
              <span>{debtSentence('owes', p.from, p.to, who)}</span>
              <strong>{money(p.cents)}</strong>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {/snippet}

</ExpensesOf>

{#if choosingShare}
  <ShareDialog groupName={group.name} onpick={share} oncancel={() => (choosingShare = false)} />
{/if}

{#if confirmingArchive}
  <ConfirmDialog
    title={t('archiveTitle', { name: group.name })}
    lines={[t('archiveWarnFinal'), t('archiveWarnData'), t('archiveWarnPeople')]}
    tip={t('archiveTip')}
    understand={t('archiveUnderstand')}
    confirmLabel={t('archiveGroup')}
    onconfirm={archive}
    oncancel={() => (confirmingArchive = false)}
  />
{/if}

<style>
  .dhead {
    display: flex;
    align-items: flex-start;
    gap: 0.25rem;
    margin: -0.25rem 0 0.75rem -0.5rem;
  }
  .back {
    font-size: 1.3rem;
    padding: 0.3rem 0.6rem;
  }
  .title {
    flex: 1;
    min-width: 0;
  }
  .icons {
    display: flex;
    flex: none;
    margin-right: -0.4rem;
  }
  .iconbtn {
    padding: 0.5rem 0.55rem;
    line-height: 0;
  }
  .title h2 {
    margin: 0;
    font-size: 1.3rem;
    color: var(--accent);
    overflow-wrap: anywhere;
  }
  .title .hint {
    margin: 0;
  }
  .tag {
    margin-left: 0.4rem;
    padding: 0.1rem 0.5rem;
    font-size: 0.75rem;
    font-weight: 600;
    border-radius: 999px;
    background: var(--primary);
    color: var(--on-primary);
    vertical-align: middle;
  }
  .summary {
    background: var(--surface);
    border-radius: 12px;
    padding: 0.6rem 0.9rem;
    margin-bottom: 0.9rem;
  }
  .summary h3 {
    margin: 0 0 0.3rem;
    font-size: 0.9rem;
    color: var(--accent);
  }
  .summary .hint {
    margin: 0;
  }
  .summary ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.25rem;
  }
  .summary li {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
  }
</style>

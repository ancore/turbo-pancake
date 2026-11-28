// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { Preferences } from '@capacitor/preferences'
import { dateLocale, locale, t, type FormatRegion, type Lang, type MessageKey } from './i18n.svelte'
import { validateSplit, type Split } from './split'
import {
  normalizeData,
  OWNER_ID,
  type Avatar,
  type Expense,
  type Friend,
  type Group,
  type GroupFilter,
  type GroupSort,
  type Persisted,
} from './data'
import { applyHand, applyTheme, DEFAULT_THEME, type Hand, type ThemeId } from './theme'

export { OWNER_ID } from './data'
export type { Avatar, Expense, Friend, Group, GroupFilter, GroupSort } from './data'

const KEY = 'turbo-pancake.v1'

/** Collapse whitespace and trim; comparison is case-insensitive. */
const clean = (s: string) => s.trim().replace(/\s+/g, ' ')
const norm = (s: string) => clean(s).toLocaleLowerCase()

/** Everybody an expense involves: the payer, the participants and people with extra amounts. */
export const involved = (l: Expense): string[] => [
  l.paidBy,
  ...l.participantIds,
  ...Object.keys(l.fixed),
]

export class Store {
  ready = $state(false)
  theme = $state<ThemeId>(DEFAULT_THEME)
  hand = $state<Hand>('right')
  /** The owner is always "you"; only the alias shown for them can change. Empty = default label. */
  ownerAlias = $state('')
  ownerAvatar = $state<Avatar | undefined>(undefined)
  friends = $state<Friend[]>([])
  groups = $state<Group[]>([])
  expenses = $state<Expense[]>([])
  activeGroupId = $state<string | null>(null)
  groupFilter = $state<GroupFilter>('all')
  groupSort = $state<GroupSort>('name')
  /** One line per expense instead of two. One setting for the whole app, not per group. */
  compactExpenses = $state(false)
  /** Swiping between groups on the Expenses page. It may disturb on some phones, so it can be turned off. */
  swipeGroups = $state(true)

  get ownerName(): string {
    return this.ownerAlias || t('you')
  }

  /** The preferred group. An archived group is never the preferred one: it can no longer be used. */
  get activeGroup(): Group | undefined {
    return (
      this.groups.find((g) => g.id === this.activeGroupId && !g.archivedAt) ??
      this.groups.find((g) => !g.archivedAt)
    )
  }

  /** Groups for the list, with the chosen filter and sort applied. */
  get visibleGroups(): Group[] {
    const state = (g: Group) => (g.archivedAt ? 'archived' : g.closed ? 'closed' : 'open')
    const list = this.groups.filter((g) => this.groupFilter === 'all' || state(g) === this.groupFilter)
    const collator = new Intl.Collator(dateLocale(locale.lang))
    const lastActivity = (g: Group) => this.expensesOf(g.id)[0]?.date ?? g.createdAt.slice(0, 10)
    if (this.groupSort === 'name') list.sort((a, b) => collator.compare(a.name, b.name))
    else if (this.groupSort === 'newest') list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    else list.sort((a, b) => lastActivity(b).localeCompare(lastActivity(a)))
    return list
  }

  avatarOf(id: string): Avatar | undefined {
    return id === OWNER_ID ? this.ownerAvatar : this.friends.find((f) => f.id === id)?.avatar
  }

  setAvatar(id: string, avatar: Avatar | undefined) {
    if (id === OWNER_ID) this.ownerAvatar = avatar
    else {
      const f = this.friends.find((x) => x.id === id)
      if (f) f.avatar = avatar
    }
    void this.save()
  }

  /**
   * A person's name. For a group's own screens pass the group: an archived group shows the names
   * it kept, which still work after the person has been deleted from the list.
   */
  memberName(id: string, group?: Group): string {
    if (id === OWNER_ID) return this.ownerName
    const listed = this.friends.find((f) => f.id === id)?.name
    if (group?.archivedAt) return group.people?.[id] ?? listed ?? ''
    return listed ?? group?.people?.[id] ?? ''
  }

  expensesOf(groupId: string): Expense[] {
    return this.expenses
      .filter((l) => l.groupId === groupId)
      .sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? ''))
  }

  /** A group's member ids with the owner first. */
  orderedMembers(g: Group): string[] {
    return [...g.memberIds].sort((a, b) => Number(b === OWNER_ID) - Number(a === OWNER_ID))
  }

  /** "You, Sam, Alex" for display, with the owner first. */
  memberNames(g: Group): string {
    return this.orderedMembers(g).map((id) => this.memberName(id, g)).join(', ')
  }

  async load() {
    const { value } = await Preferences.get({ key: KEY })
    if (value) {
      try {
        const data = normalizeData(JSON.parse(value))
        if (data) this.apply(data)
      } catch {
        /* corrupt data: start fresh */
      }
    }
    this.ready = true
  }

  /** Put loaded or restored data into the app, including the settings it carries. */
  private apply(data: Persisted) {
    if (data.lang) locale.lang = data.lang
    if (data.formats) locale.formats = data.formats
    this.theme = data.theme ?? DEFAULT_THEME
    this.hand = data.hand ?? 'right'
    this.ownerAlias = data.ownerAlias ?? ''
    this.ownerAvatar = data.ownerAvatar
    this.friends = data.friends ?? []
    this.groups = data.groups ?? []
    this.expenses = data.expenses ?? []
    this.activeGroupId = data.activeGroupId ?? null
    this.groupFilter = data.groupFilter ?? 'all'
    this.groupSort = data.groupSort ?? 'name'
    this.compactExpenses = data.compactExpenses ?? false
    this.swipeGroups = data.swipeGroups ?? true
    applyTheme(this.theme)
    applyHand(this.hand)
  }

  /** Everything the app keeps, as plain data: what is saved and what a backup contains. */
  snapshot(): Persisted {
    return {
      lang: locale.lang,
      formats: locale.formats,
      theme: this.theme,
      hand: this.hand,
      ownerAlias: this.ownerAlias,
      ownerAvatar: $state.snapshot(this.ownerAvatar),
      friends: $state.snapshot(this.friends),
      groups: $state.snapshot(this.groups),
      expenses: $state.snapshot(this.expenses),
      activeGroupId: this.activeGroupId,
      groupFilter: this.groupFilter,
      groupSort: this.groupSort,
      compactExpenses: this.compactExpenses,
      swipeGroups: this.swipeGroups,
      ownerExplicit: true,
    }
  }

  /** Replace everything on this phone with restored (already checked) data. */
  restore(data: Persisted) {
    this.apply(data)
    void this.save()
  }

  private async save() {
    await Preferences.set({ key: KEY, value: JSON.stringify(this.snapshot()) })
  }

  private taken(name: string, exceptFriendId?: string, includeOwner = true): boolean {
    const n = norm(name)
    if (includeOwner && n === norm(this.ownerName)) return true
    return this.friends.some((f) => f.id !== exceptFriendId && norm(f.name) === n)
  }

  setLanguage(lang: Lang) {
    locale.lang = lang
    void this.save()
  }

  setHand(hand: Hand) {
    this.hand = hand
    applyHand(hand)
    void this.save()
  }

  setTheme(theme: ThemeId) {
    this.theme = theme
    applyTheme(theme)
    void this.save()
  }

  setFormats(formats: FormatRegion) {
    locale.formats = formats
    void this.save()
  }

  /** Returns an error message key, or null on success. */
  setOwnerAlias(alias: string): MessageKey | null {
    const name = clean(alias)
    if (name && this.taken(name, undefined, false)) return 'errDuplicate'
    this.ownerAlias = name
    void this.save()
    return null
  }

  addFriend(name: string): { id: string } | { error: MessageKey } {
    const n = clean(name)
    if (!n) return { error: 'errEmpty' }
    if (this.taken(n)) return { error: 'errDuplicate' }
    const id = crypto.randomUUID()
    this.friends.push({ id, name: n })
    void this.save()
    return { id }
  }

  renameFriend(id: string, name: string): MessageKey | null {
    const n = clean(name)
    if (!n) return 'errEmpty'
    if (this.taken(n, id)) return 'errDuplicate'
    const f = this.friends.find((x) => x.id === id)
    if (f) f.name = n
    void this.save()
    return null
  }

  /** The groups a person is still a member of. Archived groups only keep the name, so they do not count. */
  groupsOf(personId: string): Group[] {
    return this.groups.filter((g) => !g.archivedAt && g.memberIds.includes(personId))
  }

  /**
   * A person can only be deleted when nothing refers to them: no recorded expense and no group.
   * Someone in a group has to be taken out of it first (which in turn needs the group to be open
   * and the person to be absent from its expenses), or the group has to be archived, which keeps
   * only their name. Archived groups and their expenses therefore do not count here.
   */
  removeFriend(id: string): MessageKey | null {
    const live = new Set(this.groups.filter((g) => !g.archivedAt).map((g) => g.id))
    if (this.expenses.some((l) => live.has(l.groupId) && involved(l).includes(id))) return 'errFriendInUse'
    if (this.groupsOf(id).length > 0) return 'errFriendInGroups'
    this.friends = this.friends.filter((f) => f.id !== id)
    void this.save()
    return null
  }

  /** Create (id = null) or update a group. Returns an error key or null. */
  saveGroup(
    id: string | null,
    name: string,
    memberIds: string[],
    currency: string,
    defaultSplit: Split,
  ): MessageKey | null {
    const n = clean(name)
    if (!n) return 'errEmpty'
    if (this.groups.some((g) => g.id !== id && norm(g.name) === norm(n))) return 'errDuplicate'
    if (memberIds.length === 0) return 'errNoMembers'
    const existing = id ? this.groups.find((g) => g.id === id) : undefined
    if (existing?.archivedAt) return 'errGroupArchived'
    if (existing?.closed) return 'errGroupClosed'
    if (id) {
      // nobody who appears in this group's expenses may be dropped from it
      const used = new Set(this.expensesOf(id).flatMap(involved))
      if ([...used].some((m) => !memberIds.includes(m))) return 'errMemberInUse'
    }
    if (existing) {
      existing.name = n
      existing.memberIds = [...memberIds]
      existing.currency = currency
      existing.defaultSplit = defaultSplit
    } else {
      const g: Group = {
        id: crypto.randomUUID(),
        name: n,
        memberIds: [...memberIds],
        currency,
        defaultSplit,
        closed: false,
        createdAt: new Date().toISOString(),
      }
      this.groups.push(g)
      if (!this.activeGroupId) this.activeGroupId = g.id
    }
    void this.save()
    return null
  }

  removeGroup(id: string) {
    this.expenses = this.expenses.filter((l) => l.groupId !== id)
    this.groups = this.groups.filter((g) => g.id !== id)
    if (this.activeGroupId === id) this.activeGroupId = this.groups[0]?.id ?? null
    void this.save()
  }

  /** Closing makes a group read-only and shows its final summary. Reopening undoes that, unless it is archived. */
  setClosed(id: string, closed: boolean) {
    const g = this.groups.find((x) => x.id === id)
    if (!g || g.archivedAt) return
    g.closed = closed
    void this.save()
  }

  /**
   * Archive a closed group. This cannot be undone: the group stays readable but can never be reopened
   * or changed, and it keeps its people by name only, so they can be deleted from the list afterwards.
   */
  archiveGroup(id: string): MessageKey | null {
    const g = this.groups.find((x) => x.id === id)
    if (!g) return 'errEmpty'
    if (g.archivedAt) return 'errGroupArchived'
    if (!g.closed) return 'errCloseFirst'
    const ids = new Set([...g.memberIds, ...this.expensesOf(id).flatMap(involved)])
    ids.delete(OWNER_ID) // the owner always exists and keeps their current name
    const people: Record<string, string> = {}
    for (const personId of ids) people[personId] = this.memberName(personId)
    g.people = people
    g.archivedAt = new Date().toISOString()
    void this.save()
    return null
  }

  setActiveGroup(id: string) {
    this.activeGroupId = id
    void this.save()
  }

  setGroupFilter(f: GroupFilter) {
    this.groupFilter = f
    void this.save()
  }

  setSwipeGroups(on: boolean) {
    this.swipeGroups = on
    void this.save()
  }

  setCompactExpenses(compact: boolean) {
    this.compactExpenses = compact
    void this.save()
  }

  setGroupSort(s: GroupSort) {
    this.groupSort = s
    void this.save()
  }

  /** Create (no id) or update a expense. Returns an error key or null. */
  saveExpense(input: Omit<Expense, 'id'> & { id?: string }): MessageKey | null {
    const group = this.groups.find((g) => g.id === input.groupId)
    if (!group || group.closed) return 'errGroupClosed'
    if (!(input.amountCents > 0)) return 'errAmount'
    if (!group.memberIds.includes(input.paidBy)) return 'errPayer'
    const invalid = validateSplit(input.amountCents, input.participantIds, input.split, input.fixed)
    if (invalid) return invalid
    const data = {
      ...input,
      place: clean(input.place),
      participantIds: [...input.participantIds],
      split: $state.snapshot(input.split),
      fixed: { ...input.fixed },
    }
    const existing = input.id ? this.expenses.find((l) => l.id === input.id) : undefined
    if (existing) Object.assign(existing, data)
    else this.expenses.push({ ...data, id: crypto.randomUUID() })
    void this.save()
    return null
  }

  removeExpense(id: string): MessageKey | null {
    const expense = this.expenses.find((l) => l.id === id)
    if (expense && this.groups.find((g) => g.id === expense.groupId)?.closed) return 'errGroupClosed'
    this.expenses = this.expenses.filter((l) => l.id !== id)
    void this.save()
    return null
  }
}

export const store = new Store()

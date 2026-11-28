// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { LANGUAGES, type FormatRegion, type Lang, type MessageKey } from './i18n.svelte'
import { DEFAULT_CURRENCY } from './money'
import { equalSplit, type Split } from './split'
import { DEFAULT_THEME, THEMES, type Hand, type ThemeId } from './theme'

/** Member id of the owner ("you"). Friends use their own generated ids. */
export const OWNER_ID = 'me'

/** A person's picture: a predefined icon (emoji) or a small photo. Without one, a coloured initial is shown. */
export type Avatar = { kind: 'emoji'; value: string } | { kind: 'photo'; data: string }
export type Friend = { id: string; name: string; avatar?: Avatar }

/** memberIds may contain OWNER_ID: the owner is in new groups by default but can be left out. */
export type Group = {
  id: string
  name: string
  memberIds: string[]
  currency: string
  /** Split rule suggested for new expenses; each expense can override it. */
  defaultSplit: Split
  /** Closed groups are read-only until reopened. */
  closed: boolean
  createdAt: string
  /**
   * Set when the group was archived, which cannot be undone. An archived group is closed for good
   * and carries the names of its people, so those people can be deleted from the app later.
   */
  archivedAt?: string
  /** Names (not the owner) of everybody the group refers to, as they were when it was archived. */
  people?: Record<string, string>
}

/**
 * Amounts are whole cents (Rappen). `fixed` amounts are charged to their people first;
 * the rest is split between `participantIds` according to `split`.
 */
export type Expense = {
  id: string
  groupId: string
  date: string // YYYY-MM-DD
  /** HH:MM (24 h), optional: older expenses have none. */
  time?: string
  place: string
  amountCents: number
  paidBy: string
  participantIds: string[]
  split: Split
  fixed: Record<string, number>
}

export type GroupFilter = 'all' | 'open' | 'closed' | 'archived'
export type GroupSort = 'name' | 'newest' | 'activity'

/** Everything the app keeps on the phone (and puts into a backup). */
export type Persisted = {
  lang?: Lang
  formats?: FormatRegion
  theme?: ThemeId
  hand?: Hand
  ownerAlias?: string
  ownerAvatar?: Avatar
  friends?: Friend[]
  groups?: Group[]
  expenses?: Expense[]
  /** Old name of `expenses` (the app used to be called "lunches"). */
  lunches?: Expense[]
  activeGroupId?: string | null
  groupFilter?: GroupFilter
  groupSort?: GroupSort
  /** Show the expense list as one line per expense (the same in every group). */
  compactExpenses?: boolean
  /** Swipe left or right on the Expenses page to change the group. On unless the user turns it off. */
  swipeGroups?: boolean
  /** Set once groups store the owner explicitly (older data had them implicitly). */
  ownerExplicit?: boolean
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Bring stored or imported data to the current shape: fill in what older versions did not have
 * and rename what moved. Returns null when the input is not an object at all.
 */
export function normalizeData(raw: unknown): Persisted | null {
  if (!isObject(raw)) return null
  const data = raw as Persisted

  const groups = (Array.isArray(data.groups) ? data.groups : []).map((g) => ({
    ...g,
    memberIds: Array.isArray(g.memberIds) ? [...g.memberIds] : [],
    currency: g.currency ?? DEFAULT_CURRENCY,
    defaultSplit: g.defaultSplit ?? equalSplit(),
    closed: g.closed ?? false,
    createdAt: g.createdAt ?? '',
  }))
  if (!data.ownerExplicit) {
    // migrate: the owner used to be an implicit member of every group
    for (const g of groups) if (!g.memberIds.includes(OWNER_ID)) g.memberIds.unshift(OWNER_ID)
  }

  const expenses = (Array.isArray(data.expenses) ? data.expenses : (Array.isArray(data.lunches) ? data.lunches : [])).map(
    (e) => ({ ...e, split: e.split ?? equalSplit(), fixed: e.fixed ?? {} }),
  )

  const { lunches: _lunches, ...rest } = data
  void _lunches
  // an older version had an "automatic" theme that followed the phone; it is now the default theme
  const theme = (rest.theme as string | undefined) === 'auto' ? DEFAULT_THEME : rest.theme
  return {
    ...rest,
    theme,
    friends: Array.isArray(data.friends) ? data.friends : [],
    groups,
    expenses,
    ownerExplicit: true,
  }
}

// --- strict checks for imported data -----------------------------------------------------------

const isString = (v: unknown): v is string => typeof v === 'string'
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v)

function validAvatar(a: unknown): boolean {
  if (a === undefined) return true
  if (!isObject(a)) return false
  if (a.kind === 'emoji') return isString(a.value)
  if (a.kind === 'photo') return isString(a.data) && a.data.startsWith('data:image/')
  return false
}

function validSplit(s: unknown): boolean {
  if (!isObject(s)) return false
  if (s.mode !== 'equal' && s.mode !== 'percent' && s.mode !== 'exact') return false
  return isObject(s.percents) && Object.values(s.percents).every(isInt)
}

/** True when normalised data is complete and consistent: right types, and every reference resolves. */
export function isValidData(data: Persisted): boolean {
  const friends = data.friends ?? []
  const groups = data.groups ?? []
  const expenses = data.expenses ?? []

  if (data.lang !== undefined && !LANGUAGES.some((l) => l.code === data.lang)) return false
  if (data.formats !== undefined && data.formats !== 'swiss' && data.formats !== 'language') return false
  if (data.theme !== undefined && !THEMES.some((t) => t.id === data.theme)) return false
  if (data.hand !== undefined && data.hand !== 'left' && data.hand !== 'right') return false
  if (data.compactExpenses !== undefined && typeof data.compactExpenses !== 'boolean') return false
  if (data.swipeGroups !== undefined && typeof data.swipeGroups !== 'boolean') return false
  if (data.ownerAlias !== undefined && !isString(data.ownerAlias)) return false
  if (!validAvatar(data.ownerAvatar)) return false

  const people = new Set<string>([OWNER_ID])
  for (const f of friends) {
    if (!isObject(f) || !isString(f.id) || !f.id || !isString(f.name) || !f.name) return false
    if (people.has(f.id) || !validAvatar(f.avatar)) return false
    people.add(f.id)
  }

  // A group knows the people in the list, and an archived one also the names it carries itself.
  const knows = (g: Group, id: string) => people.has(id) || (g.people !== undefined && id in g.people)

  const groupIds = new Map<string, Group>()
  for (const g of groups) {
    if (!isObject(g) || !isString(g.id) || !g.id || !isString(g.name) || groupIds.has(g.id)) return false
    if (!isString(g.currency) || typeof g.closed !== 'boolean' || !isString(g.createdAt)) return false
    if (g.archivedAt !== undefined || g.people !== undefined) {
      const archive = isString(g.archivedAt) && g.closed && isObject(g.people)
      if (!archive || !Object.values(g.people as Record<string, unknown>).every(isString)) return false
    }
    if (!Array.isArray(g.memberIds) || !g.memberIds.every((m) => isString(m) && knows(g, m))) return false
    if (!validSplit(g.defaultSplit)) return false
    groupIds.set(g.id, g)
  }

  const expenseIds = new Set<string>()
  for (const e of expenses) {
    if (!isObject(e) || !isString(e.id) || !e.id || expenseIds.has(e.id)) return false
    expenseIds.add(e.id)
    const group = groupIds.get(e.groupId)
    if (!group || !isString(e.place) || !isInt(e.amountCents) || e.amountCents <= 0) return false
    if (!isString(e.date) || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return false
    if (e.time !== undefined && (!isString(e.time) || !/^\d{2}:\d{2}$/.test(e.time))) return false
    if (!isString(e.paidBy) || !knows(group, e.paidBy)) return false
    if (!Array.isArray(e.participantIds) || !e.participantIds.every((p) => isString(p) && knows(group, p))) return false
    if (!validSplit(e.split)) return false
    if (!isObject(e.fixed) || !Object.entries(e.fixed).every(([id, c]) => knows(group, id) && isInt(c) && c > 0)) return false
  }

  if (data.activeGroupId != null && !groupIds.has(data.activeGroupId)) return false
  return true
}

// --- backup file -------------------------------------------------------------------------------

export const BACKUP_APP = 'turbo-pancake'
export const BACKUP_FORMAT = 1

export type Backup = { app: typeof BACKUP_APP; format: number; exportedAt: string; data: Persisted }

export function createBackup(data: Persisted, now = new Date()): Backup {
  return { app: BACKUP_APP, format: BACKUP_FORMAT, exportedAt: now.toISOString(), data }
}

/** "turbo-pancake-backup-2026-11-27.json" */
export function backupFileName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `turbo-pancake-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
}

export type BackupCheck =
  | { ok: true; data: Persisted; exportedAt: string; counts: { groups: number; expenses: number; people: number } }
  | { ok: false; error: MessageKey }

/** Read a backup file's text. Nothing is changed here; the caller decides whether to restore. */
export function parseBackup(text: string): BackupCheck {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'errBackupInvalid' }
  }
  if (!isObject(raw) || raw.app !== BACKUP_APP || raw.format !== BACKUP_FORMAT) {
    return { ok: false, error: 'errBackupInvalid' }
  }
  const data = normalizeData(raw.data)
  if (!data || !isValidData(data)) return { ok: false, error: 'errBackupInvalid' }
  return {
    ok: true,
    data,
    exportedAt: isString(raw.exportedAt) ? raw.exportedAt : '',
    counts: {
      groups: data.groups?.length ?? 0,
      expenses: data.expenses?.length ?? 0,
      people: (data.friends?.length ?? 0) + 1,
    },
  }
}

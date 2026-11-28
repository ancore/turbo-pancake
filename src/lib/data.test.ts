// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { describe, expect, it } from 'vitest'
import {
  backupFileName,
  createBackup,
  isValidData,
  normalizeData,
  OWNER_ID,
  parseBackup,
  type Persisted,
} from './data'
import { equalSplit } from './split'

/** A small but complete data set: you and two friends, one open and one closed group. */
const sample = (): Persisted => ({
  lang: 'de',
  formats: 'swiss',
  theme: 'blueberry',
  hand: 'left',
  ownerAlias: 'Andi',
  ownerAvatar: { kind: 'emoji', value: '🥞' },
  friends: [
    { id: 'f1', name: 'Sam', avatar: { kind: 'photo', data: 'data:image/jpeg;base64,AAAA' } },
    { id: 'f2', name: 'Alex' },
  ],
  groups: [
    { id: 'g1', name: 'Friday lunch', memberIds: [OWNER_ID, 'f1', 'f2'], currency: 'CHF', defaultSplit: equalSplit(), closed: false, createdAt: '2026-11-01T10:00:00.000Z' },
    { id: 'g2', name: 'Trip', memberIds: [OWNER_ID, 'f1'], currency: 'EUR', defaultSplit: { mode: 'percent', percents: { me: 6000, f1: 4000 } }, closed: true, createdAt: '2026-10-01T10:00:00.000Z' },
  ],
  expenses: [
    { id: 'e1', groupId: 'g1', date: '2026-11-27', time: '12:41', place: 'Sonne', amountCents: 4470, paidBy: OWNER_ID, participantIds: [OWNER_ID, 'f1', 'f2'], split: equalSplit(), fixed: {} },
    { id: 'e2', groupId: 'g2', date: '2026-10-05', place: '', amountCents: 8000, paidBy: 'f1', participantIds: [], split: { mode: 'exact', percents: {} }, fixed: { me: 3000, f1: 5000 } },
  ],
  activeGroupId: 'g1',
  groupFilter: 'all',
  groupSort: 'name',
  ownerExplicit: true,
})

describe('normalizeData', () => {
  it('rejects anything that is not an object', () => {
    for (const bad of [null, undefined, 'x', 3, [], true]) expect(normalizeData(bad)).toBeNull()
  })

  it('fills in what older versions did not have', () => {
    const old = {
      friends: [{ id: 'f1', name: 'Sam' }],
      groups: [{ id: 'g1', name: 'Old', memberIds: ['f1'] }],
      expenses: [{ id: 'e1', groupId: 'g1', date: '2026-01-01', place: '', amountCents: 100, paidBy: 'f1', participantIds: ['f1'] }],
    }
    const data = normalizeData(old)!
    expect(data.groups![0]).toMatchObject({ currency: 'CHF', closed: false, createdAt: '', defaultSplit: equalSplit() })
    expect(data.expenses![0]).toMatchObject({ split: equalSplit(), fixed: {} })
  })

  it('reads the old "lunches" name', () => {
    const data = normalizeData({
      groups: [{ id: 'g1', name: 'G', memberIds: [OWNER_ID], ownerExplicit: true }],
      lunches: [{ id: 'e1', groupId: 'g1', date: '2026-01-01', place: '', amountCents: 100, paidBy: OWNER_ID, participantIds: [OWNER_ID] }],
    })!
    expect(data.expenses).toHaveLength(1)
    expect('lunches' in data).toBe(false)
  })

  it('adds the owner to groups saved before the owner was explicit, and only then', () => {
    const groups = [{ id: 'g1', name: 'G', memberIds: ['f1'] }]
    expect(normalizeData({ groups })!.groups![0].memberIds).toEqual([OWNER_ID, 'f1'])
    expect(normalizeData({ groups, ownerExplicit: true })!.groups![0].memberIds).toEqual(['f1'])
  })

  it('gives every group and expense its own split object', () => {
    const data = normalizeData({
      groups: [
        { id: 'g1', name: 'A', memberIds: [OWNER_ID] },
        { id: 'g2', name: 'B', memberIds: [OWNER_ID] },
      ],
      ownerExplicit: true,
    })!
    expect(data.groups![0].defaultSplit).not.toBe(data.groups![1].defaultSplit)
  })

  it('turns the old "automatic" theme into the default one', () => {
    expect(normalizeData({ theme: 'auto' })!.theme).toBe('syrup')
    expect(normalizeData({ theme: 'night' })!.theme).toBe('night')
    expect(normalizeData({})!.theme).toBeUndefined()
  })

  it('does not change its input', () => {
    const input = { groups: [{ id: 'g1', name: 'G', memberIds: ['f1'] }] }
    const copy = JSON.parse(JSON.stringify(input))
    normalizeData(input)
    expect(input).toEqual(copy)
  })

  it('leaves current data as it is', () => {
    expect(normalizeData(sample())).toEqual(sample())
  })
})

describe('isValidData', () => {
  it('accepts a complete data set', () => expect(isValidData(sample())).toBe(true))
  it('accepts no data at all', () => expect(isValidData(normalizeData({})!)).toBe(true))

  const breaks: [string, (d: Persisted) => void][] = [
    ['an unknown language', (d) => ((d as { lang: string }).lang = 'xx')],
    ['an unknown theme', (d) => ((d as { theme: string }).theme = 'neon')],
    ['a list density that is not true or false', (d) => ((d as { compactExpenses: unknown }).compactExpenses = 'yes')],
    ['a swipe setting that is not true or false', (d) => ((d as { swipeGroups: unknown }).swipeGroups = 1)],
    ['an unknown hand', (d) => ((d as { hand: string }).hand = 'both')],
    ['a duplicate person id', (d) => (d.friends![1].id = 'f1')],
    ['a person called "me"', (d) => (d.friends![0].id = OWNER_ID)],
    ['a nameless person', (d) => (d.friends![0].name = '')],
    ['a photo that is not an image', (d) => (d.friends![0].avatar = { kind: 'photo', data: 'javascript:alert(1)' })],
    ['a group member nobody knows', (d) => d.groups![0].memberIds.push('ghost')],
    ['a duplicate group id', (d) => (d.groups![1].id = 'g1')],
    ['a group without a currency', (d) => ((d.groups![0] as { currency: unknown }).currency = undefined)],
    ['an expense in an unknown group', (d) => (d.expenses![0].groupId = 'nope')],
    ['an expense paid by an unknown person', (d) => (d.expenses![0].paidBy = 'ghost')],
    ['a participant nobody knows', (d) => d.expenses![0].participantIds.push('ghost')],
    ['an amount of zero', (d) => (d.expenses![0].amountCents = 0)],
    ['a negative amount', (d) => (d.expenses![0].amountCents = -5)],
    ['a fractional amount', (d) => (d.expenses![0].amountCents = 10.5)],
    ['a bad date', (d) => (d.expenses![0].date = '27.11.2026')],
    ['a bad time', (d) => (d.expenses![0].time = '12:41:07')],
    ['an unknown split mode', (d) => ((d.expenses![0].split as { mode: string }).mode = 'magic')],
    ['an extra for an unknown person', (d) => (d.expenses![1].fixed.ghost = 100)],
    ['an extra of zero', (d) => (d.expenses![1].fixed.me = 0)],
    ['a duplicate expense id', (d) => (d.expenses![1].id = 'e1')],
    ['an active group that does not exist', (d) => (d.activeGroupId = 'nope')],
  ]
  it.each(breaks)('rejects %s', (_name, mutate) => {
    const data = sample()
    mutate(data)
    expect(isValidData(data)).toBe(false)
  })
})

describe('archived groups in the data', () => {
  /** The closed group g2 archived, with Sam deleted from the list but kept by name. */
  const archived = (): Persisted => {
    const d = sample()
    d.groups![1].archivedAt = '2026-11-28T09:00:00.000Z'
    d.groups![1].people = { f1: 'Sam' }
    d.friends = d.friends!.filter((f) => f.id !== 'f1')
    d.groups![0].memberIds = [OWNER_ID, 'f2']
    d.expenses![0].participantIds = [OWNER_ID, 'f2']
    return d
  }

  it('accepts a person who exists only as a kept name', () => {
    expect(isValidData(archived())).toBe(true)
  })

  it('survives a backup round trip', () => {
    const check = parseBackup(JSON.stringify(createBackup(archived())))
    expect(check.ok).toBe(true)
    if (check.ok) expect(check.data.groups![1].people).toEqual({ f1: 'Sam' })
  })

  it('does not accept the same missing person in a group that is not archived', () => {
    const d = archived()
    d.groups![0].memberIds.push('f1')
    expect(isValidData(d)).toBe(false)
  })

  it('rejects an archived group that is not closed', () => {
    const d = archived()
    d.groups![1].closed = false
    expect(isValidData(d)).toBe(false)
  })

  it('rejects kept names that are not text, or a date without names', () => {
    const d = archived()
    ;(d.groups![1].people as Record<string, unknown>).f1 = 7
    expect(isValidData(d)).toBe(false)
    const e = archived()
    delete e.groups![1].people
    expect(isValidData(e)).toBe(false)
  })
})

describe('backup file', () => {
  it('names the file after the date', () => {
    expect(backupFileName(new Date(2026, 10, 7))).toBe('turbo-pancake-backup-2026-11-07.json')
  })

  it('survives a round trip unchanged', () => {
    const backup = createBackup(sample(), new Date('2026-11-27T12:00:00Z'))
    const check = parseBackup(JSON.stringify(backup))
    expect(check.ok).toBe(true)
    if (!check.ok) return
    expect(check.data).toEqual(sample())
    expect(check.exportedAt).toBe('2026-11-27T12:00:00.000Z')
    expect(check.counts).toEqual({ groups: 2, expenses: 2, people: 3 })
  })

  it('rejects text that is not JSON', () => {
    expect(parseBackup('hello')).toEqual({ ok: false, error: 'errBackupInvalid' })
    expect(parseBackup('')).toEqual({ ok: false, error: 'errBackupInvalid' })
  })

  it('rejects other JSON files', () => {
    expect(parseBackup('{"hello":1}').ok).toBe(false)
    expect(parseBackup('[]').ok).toBe(false)
    expect(parseBackup(JSON.stringify({ app: 'other', format: 1, data: sample() })).ok).toBe(false)
  })

  it('accepts a backup made while there was still an automatic theme', () => {
    const data = sample()
    ;(data as { theme: string }).theme = 'auto'
    const check = parseBackup(JSON.stringify(createBackup(data)))
    expect(check.ok && check.data.theme).toBe('syrup')
  })

  it('rejects a backup from a newer format', () => {
    expect(parseBackup(JSON.stringify({ app: 'turbo-pancake', format: 2, data: sample() })).ok).toBe(false)
  })

  it('rejects a backup with broken data inside', () => {
    const data = sample()
    data.expenses![0].paidBy = 'ghost'
    expect(parseBackup(JSON.stringify(createBackup(data))).ok).toBe(false)
  })
})

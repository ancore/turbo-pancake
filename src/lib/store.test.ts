// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

import { beforeEach, describe, expect, it, vi } from 'vitest'

// The store saves to the phone's storage; in the tests that is a harmless stub.
vi.mock('@capacitor/preferences', () => ({
  Preferences: { get: vi.fn(async () => ({ value: null })), set: vi.fn(async () => {}) },
}))

import { OWNER_ID } from './data'
import { locale } from './i18n.svelte'
import { equalSplit } from './split'
import { Store } from './store.svelte'

let store: Store

/** Add a friend and return the id. */
const friend = (name: string): string => {
  const r = store.addFriend(name)
  if ('error' in r) throw new Error(`could not add ${name}: ${r.error}`)
  return r.id
}

const newGroup = (name: string, members: string[], currency = 'CHF') => {
  const error = store.saveGroup(null, name, members, currency, equalSplit())
  if (error) throw new Error(`could not create ${name}: ${error}`)
  return store.groups.find((g) => g.name === name)!
}

const input = (groupId: string, paidBy: string, participantIds: string[], amountCents = 3000) => ({
  groupId,
  date: '2026-11-27',
  place: 'Sonne',
  amountCents,
  paidBy,
  participantIds,
  split: equalSplit(),
  fixed: {},
})

beforeEach(() => {
  locale.lang = 'en'
  store = new Store()
})

describe('people', () => {
  it('trims names and collapses spaces', () => {
    friend('  Sam   Muster ')
    expect(store.friends[0].name).toBe('Sam Muster')
  })

  it('wants a name', () => {
    expect(store.addFriend('   ')).toEqual({ error: 'errEmpty' })
  })

  it('keeps names unique, ignoring case and spaces', () => {
    friend('Sam')
    expect(store.addFriend(' sam ')).toEqual({ error: 'errDuplicate' })
    expect(store.addFriend('SAM')).toEqual({ error: 'errDuplicate' })
  })

  it("does not allow a friend with the owner's name", () => {
    expect(store.addFriend('You')).toEqual({ error: 'errDuplicate' })
    store.setOwnerAlias('Andi')
    expect(store.addFriend('andi')).toEqual({ error: 'errDuplicate' })
    expect(store.addFriend('You').hasOwnProperty('id')).toBe(true)
  })

  it('does not let the owner take a friend\'s name', () => {
    friend('Sam')
    expect(store.setOwnerAlias('sam')).toBe('errDuplicate')
    expect(store.setOwnerAlias('Andi')).toBeNull()
    expect(store.ownerName).toBe('Andi')
    expect(store.setOwnerAlias('')).toBeNull()
    expect(store.ownerName).toBe('You')
  })

  it('renames, but not to a name that is taken', () => {
    const sam = friend('Sam')
    friend('Alex')
    expect(store.renameFriend(sam, 'alex')).toBe('errDuplicate')
    expect(store.renameFriend(sam, 'SAM')).toBeNull() // its own name, different case
    expect(store.renameFriend(sam, '')).toBe('errEmpty')
    expect(store.renameFriend(sam, 'Samuel')).toBeNull()
    expect(store.memberName(sam)).toBe('Samuel')
  })
})

describe('deleting a person', () => {
  it('works when nothing refers to them', () => {
    const sam = friend('Sam')
    expect(store.removeFriend(sam)).toBeNull()
    expect(store.friends).toHaveLength(0)
  })

  it('is refused while they are in a group, and says which', () => {
    const sam = friend('Sam')
    newGroup('Friday', [OWNER_ID, sam])
    newGroup('Trip', [sam])
    expect(store.removeFriend(sam)).toBe('errFriendInGroups')
    expect(store.friends).toHaveLength(1)
    expect(store.groupsOf(sam).map((g) => g.name)).toEqual(['Friday', 'Trip'])
  })

  it('never leaves a group with nobody in it', () => {
    const sam = friend('Sam')
    const g = newGroup('Only Sam', [sam])
    store.removeFriend(sam)
    expect(store.groups[0].memberIds).toEqual([sam])
    expect(g.memberIds.length).toBeGreaterThan(0)
  })

  it('is refused while they are in a recorded expense, even after leaving the group', () => {
    const sam = friend('Sam')
    const g = newGroup('Friday', [OWNER_ID, sam])
    expect(store.saveExpense(input(g.id, OWNER_ID, [OWNER_ID, sam]))).toBeNull()
    expect(store.removeFriend(sam)).toBe('errFriendInUse')
    // and they cannot be taken out of the group either
    expect(store.saveGroup(g.id, 'Friday', [OWNER_ID], 'CHF', equalSplit())).toBe('errMemberInUse')
  })

  it('is possible once they have been taken out of their groups', () => {
    const sam = friend('Sam')
    const g = newGroup('Friday', [OWNER_ID, sam])
    expect(store.saveGroup(g.id, 'Friday', [OWNER_ID], 'CHF', equalSplit())).toBeNull()
    expect(store.removeFriend(sam)).toBeNull()
  })

  it('is refused while they are in a closed group', () => {
    const sam = friend('Sam')
    const g = newGroup('Friday', [OWNER_ID, sam])
    store.setClosed(g.id, true)
    expect(store.removeFriend(sam)).toBe('errFriendInGroups')
    expect(store.saveGroup(g.id, 'Friday', [OWNER_ID], 'CHF', equalSplit())).toBe('errGroupClosed')
  })
})

describe('groups', () => {
  it('needs a name, a unique one, and at least one member', () => {
    expect(store.saveGroup(null, ' ', [OWNER_ID], 'CHF', equalSplit())).toBe('errEmpty')
    expect(store.saveGroup(null, 'Friday', [], 'CHF', equalSplit())).toBe('errNoMembers')
    newGroup('Friday', [OWNER_ID])
    expect(store.saveGroup(null, 'friday', [OWNER_ID], 'CHF', equalSplit())).toBe('errDuplicate')
  })

  it('lets the owner stay out of a group', () => {
    const sam = friend('Sam')
    const g = newGroup('Without me', [sam])
    expect(g.memberIds).toEqual([sam])
    expect(store.memberNames(g)).toBe('Sam')
  })

  it('shows the owner first', () => {
    const sam = friend('Sam')
    const g = newGroup('Friday', [sam, OWNER_ID])
    expect(store.memberNames(g)).toBe('You, Sam')
  })

  it('makes the first group the preferred one, and keeps a chosen one', () => {
    const a = newGroup('A', [OWNER_ID])
    const b = newGroup('B', [OWNER_ID])
    expect(store.activeGroup?.id).toBe(a.id)
    store.setActiveGroup(b.id)
    expect(store.activeGroup?.id).toBe(b.id)
  })

  it('removes its expenses with it and picks another preferred group', () => {
    const a = newGroup('A', [OWNER_ID])
    const b = newGroup('B', [OWNER_ID])
    store.saveExpense(input(a.id, OWNER_ID, [OWNER_ID]))
    store.saveExpense(input(b.id, OWNER_ID, [OWNER_ID]))
    store.setActiveGroup(a.id)
    store.removeGroup(a.id)
    expect(store.expenses).toHaveLength(1)
    expect(store.expenses[0].groupId).toBe(b.id)
    expect(store.activeGroup?.id).toBe(b.id)
  })

  it('filters and sorts the list', () => {
    const a = newGroup('Banana', [OWNER_ID])
    newGroup('apple', [OWNER_ID])
    store.setClosed(a.id, true)
    store.setGroupSort('name')
    expect(store.visibleGroups.map((g) => g.name)).toEqual(['apple', 'Banana'])
    store.setGroupFilter('closed')
    expect(store.visibleGroups.map((g) => g.name)).toEqual(['Banana'])
    store.setGroupFilter('open')
    expect(store.visibleGroups.map((g) => g.name)).toEqual(['apple'])
  })
})

describe('closing a group', () => {
  it('makes it read-only until it is reopened', () => {
    const g = newGroup('Friday', [OWNER_ID])
    expect(store.saveExpense(input(g.id, OWNER_ID, [OWNER_ID]))).toBeNull()
    const id = store.expenses[0].id
    store.setClosed(g.id, true)
    expect(store.saveExpense(input(g.id, OWNER_ID, [OWNER_ID]))).toBe('errGroupClosed')
    expect(store.saveExpense({ ...input(g.id, OWNER_ID, [OWNER_ID], 100), id })).toBe('errGroupClosed')
    expect(store.removeExpense(id)).toBe('errGroupClosed')
    expect(store.expenses).toHaveLength(1)
    store.setClosed(g.id, false)
    expect(store.removeExpense(id)).toBeNull()
  })
})

describe('expenses', () => {
  it('needs a positive amount and a payer from the group', () => {
    const sam = friend('Sam')
    const g = newGroup('Friday', [OWNER_ID])
    expect(store.saveExpense(input(g.id, OWNER_ID, [OWNER_ID], 0))).toBe('errAmount')
    expect(store.saveExpense(input(g.id, sam, [OWNER_ID]))).toBe('errPayer') // not in the group
    expect(store.saveExpense(input(g.id, '', [OWNER_ID]))).toBe('errPayer')
    expect(store.expenses).toHaveLength(0)
  })

  it('checks the split', () => {
    const g = newGroup('Friday', [OWNER_ID])
    expect(store.saveExpense(input(g.id, OWNER_ID, []))).toBe('errParticipants')
    expect(store.saveExpense({ ...input(g.id, OWNER_ID, [OWNER_ID]), fixed: { [OWNER_ID]: 99999 } })).toBe('errFixedTooHigh')
  })

  it('edits in place and keeps the time', () => {
    const g = newGroup('Friday', [OWNER_ID])
    store.saveExpense({ ...input(g.id, OWNER_ID, [OWNER_ID]), time: '12:41' })
    const id = store.expenses[0].id
    store.saveExpense({ ...input(g.id, OWNER_ID, [OWNER_ID], 5000), id, time: '13:05' })
    expect(store.expenses).toHaveLength(1)
    expect(store.expenses[0]).toMatchObject({ amountCents: 5000, time: '13:05' })
  })

  it('lists the newest first, by date and then time', () => {
    const g = newGroup('Friday', [OWNER_ID])
    store.saveExpense({ ...input(g.id, OWNER_ID, [OWNER_ID]), date: '2026-11-26', place: 'old' })
    store.saveExpense({ ...input(g.id, OWNER_ID, [OWNER_ID]), date: '2026-11-27', time: '09:00', place: 'morning' })
    store.saveExpense({ ...input(g.id, OWNER_ID, [OWNER_ID]), date: '2026-11-27', time: '18:30', place: 'evening' })
    expect(store.expensesOf(g.id).map((e) => e.place)).toEqual(['evening', 'morning', 'old'])
  })

  it('stores its own copy of the split', () => {
    const g = newGroup('Friday', [OWNER_ID])
    const split = equalSplit()
    store.saveExpense({ ...input(g.id, OWNER_ID, [OWNER_ID]), split })
    split.mode = 'percent'
    expect(store.expenses[0].split.mode).toBe('equal')
  })
})

describe('theme', () => {
  it('starts with Syrup & Butter', () => {
    expect(store.theme).toBe('syrup')
    expect(store.snapshot().theme).toBe('syrup')
  })
})

describe('list density', () => {
  it('is off by default and is one setting for the whole app', () => {
    expect(store.compactExpenses).toBe(false)
    store.setCompactExpenses(true)
    expect(store.compactExpenses).toBe(true)
    expect(store.snapshot().compactExpenses).toBe(true)
    newGroup('A', [OWNER_ID])
    newGroup('B', [OWNER_ID])
    expect(store.snapshot().compactExpenses).toBe(true) // not tied to a group
  })
})

describe('swiping between groups', () => {
  it('is on by default and can be turned off, for the whole app', () => {
    expect(store.swipeGroups).toBe(true)
    store.setSwipeGroups(false)
    expect(store.snapshot().swipeGroups).toBe(false)
    store.setSwipeGroups(true)
    expect(store.snapshot().swipeGroups).toBe(true)
  })
})

describe('snapshot and restore of the data', () => {
  it('gives the same data back', () => {
    const sam = friend('Sam')
    const g = newGroup('Friday', [OWNER_ID, sam])
    store.saveExpense(input(g.id, sam, [OWNER_ID, sam]))
    store.setAvatar(sam, { kind: 'emoji', value: '🥞' })
    const snap = store.snapshot()
    expect(snap.friends?.[0].avatar).toEqual({ kind: 'emoji', value: '🥞' })
    expect(snap.groups).toHaveLength(1)
    expect(snap.expenses).toHaveLength(1)
    expect(JSON.parse(JSON.stringify(snap))).toEqual(snap)
  })
})

describe('archiving a group', () => {
  /** A closed group with Sam and Alex, and an expense paid by Sam. */
  const closedGroup = () => {
    const sam = friend('Sam')
    const alex = friend('Alex')
    const g = newGroup('Trip', [OWNER_ID, sam, alex])
    store.saveExpense(input(g.id, sam, [OWNER_ID, sam, alex]))
    store.setClosed(g.id, true)
    return { g, sam, alex }
  }

  it('only works on a closed group', () => {
    const g = newGroup('Open', [OWNER_ID])
    expect(store.archiveGroup(g.id)).toBe('errCloseFirst')
    expect(g.archivedAt).toBeUndefined()
  })

  it('keeps the names of everybody the group refers to, but not the owner', () => {
    const { g, sam, alex } = closedGroup()
    expect(store.archiveGroup(g.id)).toBeNull()
    expect(g.archivedAt).toBeTruthy()
    expect(g.people).toEqual({ [sam]: 'Sam', [alex]: 'Alex' })
    expect(g.closed).toBe(true)
  })

  it('cannot be undone: no reopening, no editing, no new expenses', () => {
    const { g, sam } = closedGroup()
    store.archiveGroup(g.id)
    store.setClosed(g.id, false)
    expect(g.closed).toBe(true)
    expect(store.archiveGroup(g.id)).toBe('errGroupArchived')
    expect(store.saveGroup(g.id, 'Renamed', [OWNER_ID, sam], 'CHF', equalSplit())).toBe('errGroupArchived')
    expect(store.saveExpense(input(g.id, sam, [OWNER_ID, sam]))).toBe('errGroupClosed')
    expect(store.removeExpense(store.expenses[0].id)).toBe('errGroupClosed')
  })

  it('lets the people be deleted afterwards, and still shows their names', () => {
    const { g, sam, alex } = closedGroup()
    expect(store.removeFriend(sam)).toBe('errFriendInUse') // Sam paid the trip's expense
    store.archiveGroup(g.id)
    expect(store.removeFriend(sam)).toBeNull()
    expect(store.removeFriend(alex)).toBeNull()
    expect(store.friends).toHaveLength(0)
    expect(store.memberName(sam, g)).toBe('Sam')
    expect(store.memberNames(g)).toBe('You, Sam, Alex')
    expect(store.expensesOf(g.id)).toHaveLength(1) // the expense and its payer id are untouched
  })

  it('does not free a person who is also in another, live group', () => {
    const { g, sam } = closedGroup()
    newGroup('Friday', [OWNER_ID, sam])
    store.archiveGroup(g.id)
    expect(store.removeFriend(sam)).toBe('errFriendInGroups')
  })

  it('uses the kept name even if a new person later gets the old name', () => {
    const { g, sam } = closedGroup()
    store.archiveGroup(g.id)
    store.removeFriend(sam)
    const other = friend('Sam') // a different person with the same name
    expect(other).not.toBe(sam)
    expect(store.memberName(sam, g)).toBe('Sam')
  })

  it('is never the preferred group', () => {
    const { g } = closedGroup()
    const other = newGroup('Other', [OWNER_ID])
    store.setActiveGroup(g.id)
    expect(store.activeGroup?.id).toBe(g.id)
    store.archiveGroup(g.id)
    expect(store.activeGroup?.id).toBe(other.id)
  })

  it('has its own filter, and closed no longer includes it', () => {
    const { g } = closedGroup()
    newGroup('Open one', [OWNER_ID])
    const b = newGroup('Closed one', [OWNER_ID])
    store.setClosed(b.id, true)
    store.archiveGroup(g.id)
    store.setGroupFilter('archived')
    expect(store.visibleGroups.map((x) => x.name)).toEqual(['Trip'])
    store.setGroupFilter('closed')
    expect(store.visibleGroups.map((x) => x.name)).toEqual(['Closed one'])
    store.setGroupFilter('all')
    expect(store.visibleGroups).toHaveLength(3)
  })

  it('can still be deleted, with its expenses', () => {
    const { g } = closedGroup()
    store.archiveGroup(g.id)
    store.removeGroup(g.id)
    expect(store.groups).toHaveLength(0)
    expect(store.expenses).toHaveLength(0)
  })
})

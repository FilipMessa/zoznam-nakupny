import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { Timestamp } from 'firebase/firestore'
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core'
import { renderHook, act } from '@testing-library/react'
import { useAllListsScreen } from '@/features/allLists/useAllListsScreen'
import { useAuth } from '@/features/auth/useAuth'
import * as itemApi from '@/features/items/itemApi'
import { notify, notifyUndo } from '@/lib/toaster'
import type {
  ClearedDoneItems,
  PurchaseMemoryEntry,
  ShoppingItem,
} from '@/features/items/types'
import type { ShoppingList } from '@/features/lists/types'
import { ITEM_QUANTITY_ENABLED } from '@/constants/featureFlags'

vi.mock('@/features/auth/useAuth', () => ({ useAuth: vi.fn() }))
vi.mock('@/features/items/itemApi', () => ({
  subscribeItems: vi.fn(),
  subscribePurchaseMemory: vi.fn(),
  readdPurchasedItem: vi.fn(),
  reorderItem: vi.fn(),
  moveItemToList: vi.fn(),
  moveItemToListOffline: vi.fn(),
  addItem: vi.fn(),
  uncheckItem: vi.fn(),
  deleteItem: vi.fn(),
  clearDoneItems: vi.fn(),
  restoreDeletedItems: vi.fn(),
}))
vi.mock('@/lib/toaster', () => ({ notify: vi.fn(), notifyUndo: vi.fn() }))

const mockedUseAuth = vi.mocked(useAuth)
const mockedSubscribeItems = vi.mocked(itemApi.subscribeItems)
const mockedReorderItem = vi.mocked(itemApi.reorderItem)
const mockedMoveItemToList = vi.mocked(itemApi.moveItemToList)
const mockedAddItem = vi.mocked(itemApi.addItem)
const mockedUncheckItem = vi.mocked(itemApi.uncheckItem)
const mockedDeleteItem = vi.mocked(itemApi.deleteItem)
const mockedClearDoneItems = vi.mocked(itemApi.clearDoneItems)
const mockedNotify = vi.mocked(notify)
const mockedNotifyUndo = vi.mocked(notifyUndo)
const mockedSubscribePurchaseMemory = vi.mocked(itemApi.subscribePurchaseMemory)
const mockedReaddPurchasedItem = vi.mocked(itemApi.readdPurchasedItem)

// What the Purchase Memory subscription delivers in a test (empty unless
// a test sets it before rendering).
let purchaseMemory: PurchaseMemoryEntry[] = []

function makeEntry(
  text: string,
  overrides: Partial<PurchaseMemoryEntry> = {},
): PurchaseMemoryEntry {
  return {
    id: text,
    text,
    purchaseCount: 1,
    lastPurchasedAt: fakeTimestamp(0),
    countByList: {},
    ...overrides,
  }
}

function fakeTimestamp(millis: number): Timestamp {
  return { toMillis: () => millis } as unknown as Timestamp
}

function makeItem(overrides: Partial<ShoppingItem> = {}): ShoppingItem {
  return {
    id: 'item-1',
    text: 'mlieko',
    status: 'active',
    activeOrder: 1,
    completedAt: null,
    completedBy: null,
    createdAt: fakeTimestamp(0),
    createdBy: 'uid-1',
    updatedAt: fakeTimestamp(0),
    ...overrides,
  }
}

// What clearDoneItems resolves with when `count` done items were deleted.
function cleared(listId: string, count: number): ClearedDoneItems {
  return {
    listId,
    items: Array.from({ length: count }, (_, i) => ({
      id: `${listId}-done-${i}`,
      data: { text: `vec ${i}`, status: 'done' },
    })),
    committed: Promise.resolve(),
  }
}

function makeList(overrides: Partial<ShoppingList> = {}): ShoppingList {
  return {
    id: 'list-1',
    name: 'Zoznam',
    createdAt: fakeTimestamp(0),
    createdBy: 'uid-1',
    ...overrides,
  }
}

// Covers every listId this suite's fixtures reference ('list-1'/'list-2'/
// 'list-3') -- useAllListsScreen now needs `lists` for the combined Done
// section's merge and the global clear-all.
const TEST_LISTS: ShoppingList[] = [
  makeList({ id: 'list-1', name: 'Zoznam 1' }),
  makeList({ id: 'list-2', name: 'Zoznam 2' }),
  makeList({ id: 'list-3', name: 'Zoznam 3' }),
]

// Builds a minimal DragEndEvent -- only the fields useAllListsScreen's
// onDragEnd actually reads (active.id, active.data.current.listId,
// over.id, over.data.current.listId).
function makeDragEndEvent(
  activeId: string,
  activeListId: string,
  overId: string | null,
  overListId?: string,
): DragEndEvent {
  return {
    active: { id: activeId, data: { current: { listId: activeListId } } },
    over: overId
      ? {
          id: overId,
          data: { current: overListId ? { listId: overListId } : {} },
        }
      : null,
  } as unknown as DragEndEvent
}

// Builds a minimal DragStartEvent -- only the fields useAllListsScreen's
// onDragStart actually reads (active.id, active.data.current.listId).
function makeDragStartEvent(
  activeId: string,
  activeListId: string,
): DragStartEvent {
  return {
    active: { id: activeId, data: { current: { listId: activeListId } } },
  } as unknown as DragStartEvent
}

// The realtime item subscriptions the screen opened, by listId -- `emit`
// plays the part of Firestore delivering a snapshot of that list.
const listeners = new Map<string, (items: ShoppingItem[]) => void>()

function emit(listId: string, items: ShoppingItem[]) {
  const onNext = listeners.get(listId)
  if (!onNext) {
    throw new Error(`no subscription for ${listId}`)
  }
  act(() => onNext(items))
}

function renderScreen(lists: ShoppingList[] = TEST_LISTS) {
  return renderHook(({ lists }) => useAllListsScreen(lists), {
    initialProps: { lists },
  })
}

// Mounts `rowIds` as rows inside the screen's scroll container, so a
// scroll-into-view of one of them is observable.
function mountRows(
  mainScrollRef: { current: HTMLElement | null },
  rowIds: string[],
) {
  const main = document.createElement('main')
  for (const id of rowIds) {
    const row = document.createElement('li')
    row.setAttribute('data-swipe-row', id)
    main.appendChild(row)
  }
  mainScrollRef.current = main
  return main
}

describe('useAllListsScreen', () => {
  let scrollIntoView: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')
    mockedSubscribeItems.mockImplementation((listId, onNext) => {
      listeners.set(listId, (items) => onNext(items, false))
      return () => listeners.delete(listId)
    })
    mockedSubscribePurchaseMemory.mockImplementation((onNext) => {
      onNext(purchaseMemory)
      return () => {}
    })
    mockedReaddPurchasedItem.mockResolvedValue(undefined)
    mockedUseAuth.mockReturnValue({
      user: { uid: 'uid-1', displayName: 'Jana' } as never,
      authLoading: false,
    })
    mockedReorderItem.mockResolvedValue(undefined)
    mockedMoveItemToList.mockResolvedValue({ ok: true })
    mockedAddItem.mockResolvedValue('item-new')
    mockedUncheckItem.mockResolvedValue(undefined)
    mockedDeleteItem.mockResolvedValue(undefined)
    mockedClearDoneItems.mockImplementation(async (listId) =>
      cleared(listId, 0),
    )
    mockedNotifyUndo.mockReturnValue(() => {})
  })

  afterEach(() => {
    scrollIntoView.mockRestore()
    listeners.clear()
    purchaseMemory = []
    vi.clearAllMocks()
  })

  describe('item subscriptions', () => {
    it('subscribes to every list once', () => {
      renderScreen()

      expect(mockedSubscribeItems).toHaveBeenCalledTimes(TEST_LISTS.length)
      expect([...listeners.keys()]).toEqual(['list-1', 'list-2', 'list-3'])
    })

    it("gives each section only its list's active items, sorted, and no done items", () => {
      const { result } = renderScreen()
      const second = makeItem({ id: 'b', activeOrder: 2 })
      const first = makeItem({ id: 'a', activeOrder: 1 })
      const done = makeItem({ id: 'd', status: 'done', activeOrder: null })

      emit('list-1', [second, done, first])

      expect(result.current.activeItemsOf('list-1')).toEqual([first, second])
      expect(result.current.activeItemsOf('list-2')).toEqual([])
      expect(result.current.doneItems).toEqual([
        { item: done, listId: 'list-1' },
      ])
    })

    it("keeps other lists' active arrays referentially stable when one list changes", () => {
      const { result } = renderScreen()
      emit('list-1', [makeItem({ id: 'a' })])
      emit('list-2', [makeItem({ id: 'x' })])
      const list2Before = result.current.activeItemsOf('list-2')

      emit('list-1', [
        makeItem({ id: 'a' }),
        makeItem({ id: 'b', activeOrder: 2 }),
      ])

      expect(result.current.activeItemsOf('list-2')).toBe(list2Before)
    })

    it("drops a removed list's items and its subscription", () => {
      const { result, rerender } = renderScreen()
      emit('list-3', [
        makeItem({ id: 'd', status: 'done', completedAt: fakeTimestamp(1) }),
      ])
      expect(result.current.doneItems).toHaveLength(1)

      rerender({ lists: TEST_LISTS.slice(0, 2) })

      expect(result.current.doneItems).toEqual([])
      expect(listeners.has('list-3')).toBe(false)
    })
  })

  describe('expand/collapse', () => {
    it('starts every list expanded', () => {
      const { result } = renderScreen()

      expect(result.current.isExpanded('list-1')).toBe(true)
      expect(result.current.isExpanded('list-2')).toBe(true)
    })

    it('toggleSection collapses then re-expands a list independently of others', () => {
      const { result } = renderScreen()

      act(() => result.current.toggleSection('list-1'))
      expect(result.current.isExpanded('list-1')).toBe(false)
      expect(result.current.isExpanded('list-2')).toBe(true)

      act(() => result.current.toggleSection('list-1'))
      expect(result.current.isExpanded('list-1')).toBe(true)
    })
  })

  describe('draggedItem (for DragOverlay)', () => {
    it('is null before any drag starts', () => {
      const { result } = renderScreen()

      expect(result.current.drag.draggedItem).toBeNull()
    })

    it('is set to the dragged item on drag start', () => {
      const { result } = renderScreen()
      const item = makeItem({ id: 'a', text: 'mlieko' })
      emit('list-1', [item])

      act(() =>
        result.current.drag.handleDragStart(makeDragStartEvent('a', 'list-1')),
      )

      expect(result.current.drag.draggedItem).toBe(item)
    })

    it('is cleared on drag end', () => {
      const { result } = renderScreen()
      const item = makeItem({ id: 'a', text: 'mlieko' })
      emit('list-1', [item])
      act(() =>
        result.current.drag.handleDragStart(makeDragStartEvent('a', 'list-1')),
      )
      expect(result.current.drag.draggedItem).toBe(item)

      act(() =>
        result.current.drag.handleDragEnd(
          makeDragEndEvent('a', 'list-1', null),
        ),
      )

      expect(result.current.drag.draggedItem).toBeNull()
    })

    it('is cleared on drag cancel', () => {
      const { result } = renderScreen()
      const item = makeItem({ id: 'a', text: 'mlieko' })
      emit('list-1', [item])
      act(() =>
        result.current.drag.handleDragStart(makeDragStartEvent('a', 'list-1')),
      )
      expect(result.current.drag.draggedItem).toBe(item)

      act(() => result.current.drag.handleDragCancel())

      expect(result.current.drag.draggedItem).toBeNull()
    })

    it('stays null when the dragged item is not found in the registered list', () => {
      const { result } = renderScreen()
      emit('list-1', [makeItem({ id: 'b' })])

      act(() =>
        result.current.drag.handleDragStart(makeDragStartEvent('a', 'list-1')),
      )

      expect(result.current.drag.draggedItem).toBeNull()
    })
  })

  describe('handleDragEnd — same-list reorder', () => {
    it('calls reorderItem with the fractional order computed for the drop position', () => {
      const { result } = renderScreen()
      const items = [
        makeItem({ id: 'a', activeOrder: 1 }),
        makeItem({ id: 'b', activeOrder: 2 }),
        makeItem({ id: 'c', activeOrder: 3 }),
      ]
      emit('list-1', items)

      act(() =>
        result.current.drag.handleDragEnd(
          makeDragEndEvent('c', 'list-1', 'a', 'list-1'),
        ),
      )

      expect(mockedReorderItem).toHaveBeenCalledTimes(1)
      const [listId, itemId, order] = mockedReorderItem.mock.calls[0]
      expect(listId).toBe('list-1')
      expect(itemId).toBe('c')
      expect(order).toBeLessThan(1)
      expect(mockedMoveItemToList).not.toHaveBeenCalled()
    })

    it('does nothing when dropped on itself', () => {
      const { result } = renderScreen()
      emit('list-1', [makeItem({ id: 'a' })])

      act(() =>
        result.current.drag.handleDragEnd(
          makeDragEndEvent('a', 'list-1', 'a', 'list-1'),
        ),
      )

      expect(mockedReorderItem).not.toHaveBeenCalled()
      expect(mockedMoveItemToList).not.toHaveBeenCalled()
    })

    it('does nothing when the dragged item is no longer in the registered list', () => {
      const { result } = renderScreen()
      emit('list-1', [makeItem({ id: 'b' })])

      // 'a' was checked off or deleted mid-drag -- no longer registered.
      act(() =>
        result.current.drag.handleDragEnd(
          makeDragEndEvent('a', 'list-1', 'b', 'list-1'),
        ),
      )

      expect(mockedReorderItem).not.toHaveBeenCalled()
      expect(mockedMoveItemToList).not.toHaveBeenCalled()
    })
  })

  describe('handleDragEnd — cross-list move', () => {
    it('calls moveItemToList with the dragged item and the order computed from the destination index', () => {
      const { result } = renderScreen()
      const draggedItem = makeItem({ id: 'a', activeOrder: 1 })
      emit('list-1', [draggedItem])
      emit('list-2', [
        makeItem({ id: 'x', activeOrder: 1 }),
        makeItem({ id: 'y', activeOrder: 3 }),
      ])

      act(() =>
        result.current.drag.handleDragEnd(
          makeDragEndEvent('a', 'list-1', 'y', 'list-2'),
        ),
      )

      expect(mockedMoveItemToList).toHaveBeenCalledTimes(1)
      const [sourceListId, destListId, item, order] =
        mockedMoveItemToList.mock.calls[0]
      expect(sourceListId).toBe('list-1')
      expect(destListId).toBe('list-2')
      expect(item).toBe(draggedItem)
      expect(order).toBe(2) // midpoint between x(1) and y(3)
      expect(mockedReorderItem).not.toHaveBeenCalled()
    })

    it('appends to the end when dropped on a collapsed list header', () => {
      const { result } = renderScreen()
      emit('list-1', [makeItem({ id: 'a' })])
      emit('list-2', [
        makeItem({ id: 'x', activeOrder: 1 }),
        makeItem({ id: 'y', activeOrder: 5 }),
      ])

      act(() =>
        result.current.drag.handleDragEnd(
          makeDragEndEvent('a', 'list-1', 'list-header-list-2'),
        ),
      )

      expect(mockedMoveItemToList).toHaveBeenCalledTimes(1)
      const [, destListId, , order] = mockedMoveItemToList.mock.calls[0]
      expect(destListId).toBe('list-2')
      expect(order).toBe(6) // max(1, 5) + 1
    })

    it('inserts at order 1 when dropped on an empty list body', () => {
      const { result } = renderScreen()
      emit('list-1', [makeItem({ id: 'a' })])
      emit('list-3', [])

      act(() =>
        result.current.drag.handleDragEnd(
          makeDragEndEvent('a', 'list-1', 'list-body-list-3'),
        ),
      )

      expect(mockedMoveItemToList).toHaveBeenCalledTimes(1)
      const [, destListId, , order] = mockedMoveItemToList.mock.calls[0]
      expect(destListId).toBe('list-3')
      expect(order).toBe(1)
    })

    it('shows a toast when moveItemToList reports an expected conflict', async () => {
      mockedMoveItemToList.mockResolvedValue({
        ok: false,
        reason: 'source-missing',
      })
      const { result } = renderScreen()
      emit('list-1', [makeItem({ id: 'a' })])
      emit('list-2', [])

      await act(async () => {
        result.current.drag.handleDragEnd(
          makeDragEndEvent('a', 'list-1', 'list-body-list-2'),
        )
        await Promise.resolve()
      })

      expect(mockedNotify).toHaveBeenCalledWith(
        'Položku medzičasom presunul niekto iný.',
        'error',
      )
    })

    it('moves through the cached batch while offline and reports a refused write', async () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {})
      const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      vi.mocked(itemApi.moveItemToListOffline).mockResolvedValue({
        ok: true,
        committed: Promise.reject(new Error('denied')),
      })
      const { result } = renderScreen()
      const draggedItem = makeItem({ id: 'a' })
      emit('list-1', [draggedItem])
      emit('list-2', [])

      await act(async () => {
        result.current.drag.handleDragEnd(
          makeDragEndEvent('a', 'list-1', 'list-body-list-2'),
        )
        await Promise.resolve()
        await Promise.resolve()
      })

      expect(mockedMoveItemToList).not.toHaveBeenCalled()
      expect(itemApi.moveItemToListOffline).toHaveBeenCalledWith(
        'list-1',
        'list-2',
        draggedItem,
        1,
      )
      expect(mockedNotify).toHaveBeenCalledWith(
        'Presun sa nepodarilo.',
        'error',
      )
      onLine.mockRestore()
      consoleErrorSpy.mockRestore()
    })

    it('shows a generic toast and logs when moveItemToList rejects', async () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {})
      mockedMoveItemToList.mockRejectedValue(new Error('boom'))
      const { result } = renderScreen()
      emit('list-1', [makeItem({ id: 'a' })])
      emit('list-2', [])

      await act(async () => {
        result.current.drag.handleDragEnd(
          makeDragEndEvent('a', 'list-1', 'list-body-list-2'),
        )
        await Promise.resolve()
      })

      expect(mockedNotify).toHaveBeenCalledWith(
        'Presun sa nepodarilo.',
        'error',
      )
      expect(consoleErrorSpy).toHaveBeenCalled()
      consoleErrorSpy.mockRestore()
    })
  })

  describe('add item', () => {
    it('starts with no add target selected', () => {
      const { result } = renderScreen()

      expect(result.current.addTarget.addTargetListId).toBeNull()
      expect(result.current.addTarget.isAddTarget('list-1')).toBe(false)
    })

    it('suggests from the Purchase Memory for the current add target', () => {
      purchaseMemory = [
        makeEntry('maslo', { countByList: { 'list-1': 5 } }),
        makeEntry('mak', { countByList: { 'list-2': 5 } }),
      ]
      const { result } = renderScreen()
      const texts = () =>
        result.current.addTarget.suggest('ma').map((entry) => entry.text)

      expect(texts()).toEqual([])
      act(() => result.current.addTarget.selectAddTarget('list-1'))
      expect(texts()).toEqual(['maslo', 'mak'])
      act(() => result.current.addTarget.selectAddTarget('list-2'))
      expect(texts()).toEqual(['mak', 'maslo'])
    })

    it('leaves out names already active in the add target, not in other lists', () => {
      purchaseMemory = [makeEntry('mlieko')]
      const { result } = renderScreen()
      emit('list-1', [makeItem({ id: 'a', text: 'Mlieko' })])
      const texts = () =>
        result.current.addTarget.suggest('ml').map((entry) => entry.text)

      act(() => result.current.addTarget.selectAddTarget('list-1'))
      expect(texts()).toEqual([])
      act(() => result.current.addTarget.selectAddTarget('list-2'))
      expect(texts()).toEqual(['mlieko'])
    })

    it("a picked suggestion brings back the add target's done item, else adds a new one", async () => {
      const { result } = renderScreen()
      emit('list-1', [
        makeItem({ id: 'done-1', status: 'done', activeOrder: null }),
      ])
      emit('list-2', [])
      const author = { uid: 'uid-1', displayName: 'Jana' }

      act(() => result.current.addTarget.selectAddTarget('list-1'))
      await act(() => result.current.addTarget.handleAdd(makeEntry('Mlieko')))
      expect(mockedReaddPurchasedItem).toHaveBeenCalledWith(
        'list-1',
        'done-1',
        author,
        [],
        ITEM_QUANTITY_ENABLED ? '' : undefined,
      )
      expect(mockedAddItem).not.toHaveBeenCalled()

      act(() => result.current.addTarget.selectAddTarget('list-2'))
      await act(() => result.current.addTarget.handleAdd(makeEntry('Mlieko')))
      expect(mockedAddItem).toHaveBeenCalledWith(
        'list-2',
        { text: 'Mlieko' },
        author,
        [],
      )
    })

    it('selectAddTarget sets the target and expands a collapsed section', () => {
      const { result } = renderScreen()
      act(() => result.current.toggleSection('list-1'))
      expect(result.current.isExpanded('list-1')).toBe(false)

      act(() => result.current.addTarget.selectAddTarget('list-1'))

      expect(result.current.addTarget.addTargetListId).toBe('list-1')
      expect(result.current.addTarget.isAddTarget('list-1')).toBe(true)
      expect(result.current.isExpanded('list-1')).toBe(true)
    })

    it('does not collapse an already-expanded section when selected as target', () => {
      const { result } = renderScreen()

      act(() => result.current.addTarget.selectAddTarget('list-1'))

      expect(result.current.isExpanded('list-1')).toBe(true)
    })

    it('keeps the add target selected after manually collapsing it via its chevron', () => {
      const { result } = renderScreen()
      act(() => result.current.addTarget.selectAddTarget('list-1'))

      act(() => result.current.toggleSection('list-1'))

      expect(result.current.isExpanded('list-1')).toBe(false)
      expect(result.current.addTarget.addTargetListId).toBe('list-1')
      expect(result.current.addTarget.isAddTarget('list-1')).toBe(true)
    })

    it("calls itemApi.addItem with the target list and that list's active items", async () => {
      const { result } = renderScreen()
      const items = [makeItem({ id: 'a' })]
      emit('list-1', items)
      act(() => result.current.addTarget.selectAddTarget('list-1'))

      await act(async () => {
        await result.current.addTarget.handleAdd('chlieb', '2 ks')
      })

      expect(mockedAddItem).toHaveBeenCalledWith(
        'list-1',
        { text: 'chlieb', quantity: '2 ks' },
        { uid: 'uid-1', displayName: 'Jana' },
        items,
      )
    })

    it('does nothing when no add target is selected', async () => {
      const { result } = renderScreen()

      await act(async () => {
        await result.current.addTarget.handleAdd('chlieb')
      })

      expect(mockedAddItem).not.toHaveBeenCalled()
    })

    it('scrolls the added item into view once it arrives in the target list', async () => {
      const { result } = renderScreen()
      emit('list-1', [])
      const main = mountRows(result.current.mainScrollRef, ['item-new'])
      act(() => result.current.addTarget.selectAddTarget('list-1'))

      await act(async () => {
        await result.current.addTarget.handleAdd('chlieb')
      })
      // The write has been requested but the new row hasn't arrived yet.
      expect(scrollIntoView).not.toHaveBeenCalled()

      emit('list-1', [makeItem({ id: 'item-new' })])

      expect(scrollIntoView).toHaveBeenCalledTimes(1)
      expect(scrollIntoView.mock.instances[0]).toBe(
        main.querySelector('[data-swipe-row="item-new"]'),
      )
    })

    it('does not scroll for a new item arriving without a preceding local add', () => {
      const { result } = renderScreen()
      emit('list-1', [])
      mountRows(result.current.mainScrollRef, ['remote'])

      emit('list-1', [makeItem({ id: 'remote' })])

      expect(scrollIntoView).not.toHaveBeenCalled()
    })

    it("does not scroll for another list's new item while the add is pending", async () => {
      const { result } = renderScreen()
      emit('list-1', [])
      emit('list-2', [])
      mountRows(result.current.mainScrollRef, ['remote', 'item-new'])
      act(() => result.current.addTarget.selectAddTarget('list-1'))
      await act(async () => {
        await result.current.addTarget.handleAdd('chlieb')
      })

      emit('list-2', [makeItem({ id: 'remote' })])
      expect(scrollIntoView).not.toHaveBeenCalled()

      emit('list-1', [makeItem({ id: 'item-new' })])
      expect(scrollIntoView).toHaveBeenCalledTimes(1)
    })

    it('re-expands the target on add if it had been manually collapsed since selection', async () => {
      const { result } = renderScreen()
      act(() => {
        result.current.addTarget.selectAddTarget('list-1')
        result.current.toggleSection('list-1')
      })
      expect(result.current.isExpanded('list-1')).toBe(false)

      await act(async () => {
        await result.current.addTarget.handleAdd('chlieb')
      })

      expect(result.current.isExpanded('list-1')).toBe(true)
    })
  })

  describe('done items', () => {
    it('starts with an empty merged done list', () => {
      const { result } = renderScreen()

      expect(result.current.doneItems).toEqual([])
    })

    it("merges every list's done items sorted newest-first", () => {
      const { result } = renderScreen()
      const older = makeItem({
        id: 'a',
        status: 'done',
        completedAt: fakeTimestamp(100),
      })
      const newer = makeItem({
        id: 'b',
        status: 'done',
        completedAt: fakeTimestamp(200),
      })

      emit('list-1', [older])
      emit('list-2', [newer])

      expect(result.current.doneItems.map((entry) => entry.item.id)).toEqual([
        'b',
        'a',
      ])
    })

    it("handleUncheckDone calls uncheckItem with the origin list and that list's active items", async () => {
      const { result } = renderScreen()
      const activeItems = [makeItem({ id: 'x' })]
      const done = makeItem({
        id: 'done-1',
        status: 'done',
        activeOrder: null,
        completedAt: fakeTimestamp(100),
      })
      emit('list-1', [...activeItems, done])

      await act(async () => {
        await result.current.doneActions.handleUncheckDone('done-1')
      })

      expect(mockedUncheckItem).toHaveBeenCalledWith(
        'list-1',
        'done-1',
        activeItems,
      )
    })

    it('handleUncheckDone re-expands the origin list if it is collapsed and scrolls the item into view once it is back', async () => {
      const { result } = renderScreen()
      const done = makeItem({
        id: 'done-1',
        status: 'done',
        activeOrder: null,
        completedAt: fakeTimestamp(100),
      })
      emit('list-1', [done])
      const main = mountRows(result.current.mainScrollRef, ['done-1'])
      act(() => result.current.toggleSection('list-1'))
      expect(result.current.isExpanded('list-1')).toBe(false)

      await act(async () => {
        await result.current.doneActions.handleUncheckDone('done-1')
      })

      expect(result.current.isExpanded('list-1')).toBe(true)
      expect(scrollIntoView).not.toHaveBeenCalled()

      emit('list-1', [{ ...done, status: 'active', activeOrder: 1 }])

      expect(scrollIntoView).toHaveBeenCalledTimes(1)
      expect(scrollIntoView.mock.instances[0]).toBe(
        main.querySelector('[data-swipe-row="done-1"]'),
      )
    })

    it('handleDeleteDone calls itemApi.deleteItem with the origin list and item id', async () => {
      const { result } = renderScreen()
      emit('list-2', [
        makeItem({
          id: 'done-1',
          status: 'done',
          activeOrder: null,
          completedAt: fakeTimestamp(100),
        }),
      ])

      await act(async () => {
        await result.current.doneActions.handleDeleteDone('done-1')
      })

      expect(mockedDeleteItem).toHaveBeenCalledWith('list-2', 'done-1')
    })

    it('handleClearAllDone calls clearDoneItems once per list', async () => {
      const { result } = renderScreen()

      await act(async () => {
        await result.current.doneActions.handleClearAllDone()
      })

      expect(mockedClearDoneItems).toHaveBeenCalledTimes(TEST_LISTS.length)
      for (const list of TEST_LISTS) {
        expect(mockedClearDoneItems).toHaveBeenCalledWith(list.id)
      }
    })

    it('shows no undo toast when nothing was deleted', async () => {
      const { result } = renderScreen()

      await act(async () => {
        await result.current.doneActions.handleClearAllDone()
      })

      expect(mockedNotifyUndo).not.toHaveBeenCalled()
      expect(mockedNotify).not.toHaveBeenCalled()
    })

    it('offers one undo toast counting the items deleted from all lists', async () => {
      mockedClearDoneItems
        .mockResolvedValueOnce(cleared('list-1', 2))
        .mockResolvedValueOnce(cleared('list-2', 0))
        .mockResolvedValueOnce(cleared('list-3', 3))
      const { result } = renderScreen()

      await act(async () => {
        await result.current.doneActions.handleClearAllDone()
      })

      expect(mockedNotifyUndo).toHaveBeenCalledTimes(1)
      expect(mockedNotifyUndo).toHaveBeenCalledWith('Vyčistené: 5 položiek', {
        label: 'Vrátiť',
        onClick: expect.any(Function),
      })
    })

    it('shows a toast and logs when clearing done items fails for some lists, still offering undo for the rest', async () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {})
      mockedClearDoneItems
        .mockResolvedValueOnce(cleared('list-1', 1))
        .mockRejectedValueOnce(new Error('boom'))
        .mockResolvedValueOnce(cleared('list-3', 0))
      const { result } = renderScreen()

      await act(async () => {
        await result.current.doneActions.handleClearAllDone()
      })

      expect(mockedNotify).toHaveBeenCalledWith(
        'Vyčistenie sa nepodarilo pre niektoré zoznamy.',
        'error',
      )
      expect(consoleErrorSpy).toHaveBeenCalled()
      expect(mockedNotifyUndo).toHaveBeenCalledWith(
        'Vyčistené: 1 položka',
        expect.anything(),
      )
      expect(mockedNotifyUndo).toHaveBeenCalledWith(
        'Vyčistené: 1 položka',
        expect.anything(),
      )
      consoleErrorSpy.mockRestore()
    })
  })
})

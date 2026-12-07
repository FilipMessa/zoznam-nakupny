import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { Timestamp } from 'firebase/firestore'
import { render, screen, fireEvent } from '@/test/render'
import userEvent from '@testing-library/user-event'
import { ShoppingListScreen } from '@/features/items/components/ShoppingListScreen'
import { useAuth } from '@/features/auth/useAuth'
import { useItems } from '@/features/items/useItems'
import * as itemApi from '@/features/items/itemApi'
import type { PurchaseMemoryEntry, ShoppingItem } from '@/features/items/types'
import { ITEM_QUANTITY_ENABLED } from '@/constants/featureFlags'

vi.mock('@/features/auth/useAuth', () => ({ useAuth: vi.fn() }))
vi.mock('@/features/items/useItems', () => ({ useItems: vi.fn() }))
// The screen imports the whole itemApi; mock every function it calls so no
// test touches real Firestore.
vi.mock('@/features/items/itemApi', () => ({
  subscribePurchaseMemory: vi.fn(),
  readdPurchasedItem: vi.fn(),
  addItem: vi.fn(),
  checkItem: vi.fn(),
  uncheckItem: vi.fn(),
  deleteItem: vi.fn(),
  editItem: vi.fn(),
  clearDoneItems: vi.fn(),
  reorderItem: vi.fn(),
}))

const mockedUseAuth = vi.mocked(useAuth)
const mockedUseItems = vi.mocked(useItems)
const mockedAddItem = vi.mocked(itemApi.addItem)
const mockedSubscribePurchaseMemory = vi.mocked(itemApi.subscribePurchaseMemory)

// Plays the part of Firestore delivering the Purchase Memory snapshot.
function givenPurchaseMemory(entries: PurchaseMemoryEntry[]) {
  mockedSubscribePurchaseMemory.mockImplementation((onNext) => {
    onNext(entries)
    return () => {}
  })
}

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

describe('ShoppingListScreen — scroll new item into view', () => {
  let scrollIntoView: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')
    mockedUseAuth.mockReturnValue({
      user: { uid: 'uid-1' } as never,
      authLoading: false,
    })
    mockedAddItem.mockResolvedValue('c')
    givenPurchaseMemory([])
  })

  afterEach(() => {
    scrollIntoView.mockRestore()
    vi.clearAllMocks()
  })

  it('scrolls the just-added item into view once it arrives in the snapshot', async () => {
    const initial = [
      makeItem({ id: 'a', activeOrder: 1 }),
      makeItem({ id: 'b', activeOrder: 2 }),
    ]
    mockedUseItems.mockReturnValue({ items: initial, itemsLoading: false })

    const { rerender } = render(<ShoppingListScreen listId="list-1" />)

    const user = userEvent.setup()
    await user.type(screen.getByRole('textbox', { name: /položka/i }), 'chlieb')
    await user.click(screen.getByRole('button', { name: /pridať/i }))

    // The write has been requested but the new row hasn't arrived yet.
    expect(scrollIntoView).not.toHaveBeenCalled()

    // The realtime snapshot now delivers the appended item.
    mockedUseItems.mockReturnValue({
      items: [
        ...initial,
        makeItem({ id: 'c', text: 'chlieb', activeOrder: 3 }),
      ],
      itemsLoading: false,
    })
    rerender(<ShoppingListScreen listId="list-1" />)

    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    const newRow = document.querySelector('[data-swipe-row="c"]')
    expect(scrollIntoView.mock.instances[0]).toBe(newRow)
  })

  it('does not scroll when a new item arrives without a preceding local add', () => {
    const initial = [makeItem({ id: 'a', activeOrder: 1 })]
    mockedUseItems.mockReturnValue({ items: initial, itemsLoading: false })

    const { rerender } = render(<ShoppingListScreen listId="list-1" />)

    // A remote family member's add arrives — items grow, but the local user
    // never submitted, so the scroll flag is off and the view stays put.
    mockedUseItems.mockReturnValue({
      items: [
        ...initial,
        makeItem({ id: 'z', text: 'remote', activeOrder: 2 }),
      ],
      itemsLoading: false,
    })
    rerender(<ShoppingListScreen listId="list-1" />)

    expect(scrollIntoView).not.toHaveBeenCalled()
  })
})

describe('ShoppingListScreen — purchase suggestions', () => {
  const author = { uid: 'uid-1', displayName: 'Jana' }

  beforeEach(() => {
    mockedUseAuth.mockReturnValue({
      user: author as never,
      authLoading: false,
    })
    mockedAddItem.mockResolvedValue('new')
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  function typeInto(text: string) {
    const user = userEvent.setup()
    const input = screen.getByRole('textbox', { name: /položka/i })
    return { user, input, typed: user.type(input, text) }
  }

  it('suggests from the Purchase Memory with Kúpené empty, and adds a new item', async () => {
    givenPurchaseMemory([makeEntry('Mlieko')])
    mockedUseItems.mockReturnValue({ items: [], itemsLoading: false })
    render(<ShoppingListScreen listId="list-1" />)

    const { user, input, typed } = typeInto('ml')
    await typed
    await user.click(screen.getByRole('button', { name: 'Mlieko' }))

    expect(mockedAddItem).toHaveBeenCalledWith(
      'list-1',
      { text: 'Mlieko' },
      author,
      [],
    )
    expect(itemApi.readdPurchasedItem).not.toHaveBeenCalled()
    expect(input).toHaveFocus()
    expect(input).toHaveValue('')
  })

  it('brings the done item back with the current member as author when it is still in Kúpené', async () => {
    givenPurchaseMemory([makeEntry('Mlieko')])
    mockedUseItems.mockReturnValue({
      items: [
        makeItem({ id: 'a', text: 'chlieb', activeOrder: 1 }),
        makeItem({
          id: 'b',
          status: 'done',
          activeOrder: null,
          text: 'mlieko',
          createdBy: 'someone-else',
        }),
      ],
      itemsLoading: false,
    })
    render(<ShoppingListScreen listId="list-1" />)

    const { user, typed } = typeInto('mli')
    await typed
    await user.click(screen.getByRole('button', { name: 'Mlieko' }))

    expect(itemApi.readdPurchasedItem).toHaveBeenCalledWith(
      'list-1',
      'b',
      author,
      [expect.objectContaining({ id: 'a' })],
      ITEM_QUANTITY_ENABLED ? '' : undefined,
    )
    expect(mockedAddItem).not.toHaveBeenCalled()
  })

  it('brings the done item back when its name is typed and submitted, ignoring case and diacritics', async () => {
    mockedUseItems.mockReturnValue({
      items: [
        makeItem({ id: 'a', text: 'chlieb', activeOrder: 1 }),
        makeItem({
          id: 'b',
          status: 'done',
          activeOrder: null,
          text: 'Šunka',
        }),
      ],
      itemsLoading: false,
    })
    render(<ShoppingListScreen listId="list-1" />)

    await typeInto('  sunka{Enter}').typed

    expect(itemApi.readdPurchasedItem).toHaveBeenCalledWith(
      'list-1',
      'b',
      author,
      [expect.objectContaining({ id: 'a' })],
      ITEM_QUANTITY_ENABLED ? '' : undefined,
    )
    expect(mockedAddItem).not.toHaveBeenCalled()
  })

  it('adds a new item when the typed name only resembles a done one', async () => {
    mockedUseItems.mockReturnValue({
      items: [
        makeItem({
          id: 'b',
          status: 'done',
          activeOrder: null,
          text: 'Mlieko',
        }),
      ],
      itemsLoading: false,
    })
    render(<ShoppingListScreen listId="list-1" />)

    await typeInto('Mlieko plnotučné{Enter}').typed

    expect(mockedAddItem).toHaveBeenCalledWith(
      'list-1',
      { text: 'Mlieko plnotučné' },
      author,
      [],
    )
    expect(itemApi.readdPurchasedItem).not.toHaveBeenCalled()
  })

  it('does not suggest a name that is already on the list to buy', async () => {
    givenPurchaseMemory([makeEntry('Mlieko'), makeEntry('Mlieko 2x')])
    mockedUseItems.mockReturnValue({
      items: [makeItem({ id: 'a', text: 'mlieko' })],
      itemsLoading: false,
    })
    render(<ShoppingListScreen listId="list-1" />)

    const { typed } = typeInto('ml')
    await typed

    const group = screen.getByRole('group', { name: /kúpených/i })
    expect(
      Array.from(group.querySelectorAll('button')).map((b) => b.textContent),
    ).toEqual(['Mlieko 2x'])
  })

  it("ranks the list's own purchases first", async () => {
    givenPurchaseMemory([
      makeEntry('maslo', { purchaseCount: 30, countByList: { 'list-2': 30 } }),
      makeEntry('mak', { purchaseCount: 2, countByList: { 'list-1': 2 } }),
    ])
    mockedUseItems.mockReturnValue({ items: [], itemsLoading: false })
    render(<ShoppingListScreen listId="list-1" />)

    const { typed } = typeInto('ma')
    await typed

    const group = screen.getByRole('group', { name: /kúpených/i })
    expect(
      Array.from(group.querySelectorAll('button')).map((b) => b.textContent),
    ).toEqual(['mak', 'maslo'])
  })

  it('submits typed text as is, not the suggestion', async () => {
    givenPurchaseMemory([makeEntry('Mlieko')])
    mockedUseItems.mockReturnValue({ items: [], itemsLoading: false })
    render(<ShoppingListScreen listId="list-1" />)

    const { typed } = typeInto('ml{Enter}')
    await typed

    expect(mockedAddItem).toHaveBeenCalledWith(
      'list-1',
      { text: 'ml' },
      author,
      [],
    )
  })

  it('checks an item off under its text so the purchase is remembered', async () => {
    givenPurchaseMemory([])
    mockedUseItems.mockReturnValue({
      items: [makeItem({ id: 'a', text: 'mlieko' })],
      itemsLoading: false,
    })
    render(<ShoppingListScreen listId="list-1" />)

    await userEvent
      .setup()
      .click(screen.getByRole('checkbox', { name: 'mlieko' }))

    expect(itemApi.checkItem).toHaveBeenCalledWith(
      'list-1',
      'a',
      'mlieko',
      'uid-1',
    )
  })

  it('names the clear button "Vyčistiť kúpené"', () => {
    givenPurchaseMemory([])
    mockedUseItems.mockReturnValue({
      items: [makeItem({ id: 'b', status: 'done', activeOrder: null })],
      itemsLoading: false,
    })
    render(<ShoppingListScreen listId="list-1" />)

    expect(
      screen.getByRole('button', { name: 'Vyčistiť kúpené' }),
    ).toBeInTheDocument()
  })
})

// Swipes a row's foreground left past the open threshold with touch input.
function swipeOpen(itemId: string) {
  const content = screen.getByTestId(`active-item-content-${itemId}`)
  content.setPointerCapture = vi.fn()
  fireEvent.pointerDown(content, {
    pointerType: 'touch',
    clientX: 200,
    clientY: 100,
  })
  fireEvent.pointerMove(content, {
    pointerType: 'touch',
    clientX: 150,
    clientY: 102,
  })
  fireEvent.pointerMove(content, {
    pointerType: 'touch',
    clientX: 50,
    clientY: 103,
  })
  fireEvent.pointerUp(content, {
    pointerType: 'touch',
    clientX: 50,
    clientY: 103,
  })
}

function deleteActionOf(itemId: string) {
  return screen
    .getByTestId(`active-item-${itemId}`)
    .querySelector('button[aria-label="Vymazať položku"]')
}

describe('ShoppingListScreen — swipe actions', () => {
  beforeEach(() => {
    givenPurchaseMemory([])
    mockedUseAuth.mockReturnValue({
      user: { uid: 'uid-1' } as never,
      authLoading: false,
    })
    mockedUseItems.mockReturnValue({
      items: [
        makeItem({ id: 'a', text: 'mlieko', activeOrder: 1 }),
        makeItem({ id: 'b', text: 'chlieb', activeOrder: 2 }),
      ],
      itemsLoading: false,
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it("opening one row's swipe closes the row that was open", () => {
    render(<ShoppingListScreen listId="list-1" />)

    swipeOpen('a')
    expect(deleteActionOf('a')).toHaveAttribute('aria-hidden', 'false')

    swipeOpen('b')
    expect(deleteActionOf('b')).toHaveAttribute('aria-hidden', 'false')
    expect(deleteActionOf('a')).toHaveAttribute('aria-hidden', 'true')
  })

  it('closes the swipe before deleting from the revealed delete action', async () => {
    const user = userEvent.setup()
    render(<ShoppingListScreen listId="list-1" />)
    swipeOpen('a')

    await user.click(deleteActionOf('a')!)

    expect(itemApi.deleteItem).toHaveBeenCalledWith('list-1', 'a')
    expect(deleteActionOf('a')).toHaveAttribute('aria-hidden', 'true')
  })
})

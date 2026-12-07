import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useClearDone } from '@/features/items/useClearDone'
import { clearDoneItems, restoreDeletedItems } from '@/features/items/itemApi'
import { notify, notifyUndo } from '@/lib/toaster'
import type { ClearedDoneItems } from '@/features/items/types'

vi.mock('@/features/items/itemApi', () => ({
  clearDoneItems: vi.fn(),
  restoreDeletedItems: vi.fn(),
}))
vi.mock('@/lib/toaster', () => ({ notify: vi.fn(), notifyUndo: vi.fn() }))

const mockedClear = vi.mocked(clearDoneItems)
const mockedRestore = vi.mocked(restoreDeletedItems)
const mockedNotify = vi.mocked(notify)
const mockedNotifyUndo = vi.mocked(notifyUndo)

const FAILED = 'Vyčistenie sa nepodarilo.'

function cleared(
  listId: string,
  count: number,
  committed: Promise<void> = Promise.resolve(),
): ClearedDoneItems {
  return {
    listId,
    items: Array.from({ length: count }, (_, i) => ({
      id: `${listId}-${i}`,
      data: { text: `vec ${i}`, status: 'done' },
    })),
    committed,
  }
}

function setup() {
  return renderHook(() => useClearDone()).result.current
}

// The undo action of the toast the hook showed (the last notifyUndo call).
function undoAction() {
  return mockedNotifyUndo.mock.lastCall![1].onClick
}

// Lets the promise chains the hook does not return settle.
async function flush() {
  await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('useClearDone', () => {
  const dismiss = vi.fn()

  beforeEach(() => {
    mockedNotifyUndo.mockReturnValue(dismiss)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  describe('clearing', () => {
    it('shows the undo toast with the number actually deleted', async () => {
      mockedClear.mockResolvedValue(cleared('list-1', 3))

      await setup()(['list-1'], FAILED)

      expect(mockedClear).toHaveBeenCalledWith('list-1')
      expect(mockedNotifyUndo).toHaveBeenCalledWith('Vyčistené: 3 položky', {
        label: 'Vrátiť',
        onClick: expect.any(Function),
      })
    })

    it('shows no toast when nothing was deleted', async () => {
      mockedClear.mockResolvedValue(cleared('list-1', 0))

      await setup()(['list-1'], FAILED)

      expect(mockedNotifyUndo).not.toHaveBeenCalled()
      expect(mockedNotify).not.toHaveBeenCalled()
    })

    it('does not wait for the deletion to be acknowledged (offline)', async () => {
      mockedClear.mockResolvedValue(cleared('list-1', 1, new Promise(() => {})))

      await setup()(['list-1'], FAILED)

      expect(mockedNotifyUndo).toHaveBeenCalledTimes(1)
      expect(mockedNotify).not.toHaveBeenCalled()
    })

    it('reports a failed clear and still offers undo for the lists that were cleared', async () => {
      mockedClear
        .mockRejectedValueOnce(new Error('boom'))
        .mockResolvedValueOnce(cleared('list-2', 1))

      await setup()(['list-1', 'list-2'], FAILED)

      expect(mockedNotify).toHaveBeenCalledWith(FAILED, 'error')
      expect(mockedNotifyUndo).toHaveBeenCalledWith(
        'Vyčistené: 1 položka',
        expect.anything(),
      )
    })

    it('reports a failed clear and shows no undo when nothing was cleared', async () => {
      mockedClear.mockRejectedValue(new Error('boom'))

      await setup()(['list-1'], FAILED)

      expect(mockedNotify).toHaveBeenCalledWith(FAILED, 'error')
      expect(mockedNotifyUndo).not.toHaveBeenCalled()
    })

    it('reports a deletion the server rejects and drops the undo toast when none went through', async () => {
      mockedClear.mockResolvedValue(
        cleared('list-1', 2, Promise.reject(new Error('denied'))),
      )

      await setup()(['list-1'], FAILED)
      await flush()

      expect(mockedNotify).toHaveBeenCalledWith(FAILED, 'error')
      expect(dismiss).toHaveBeenCalledTimes(1)
    })

    it('keeps the undo toast when only some deletions are rejected', async () => {
      mockedClear
        .mockResolvedValueOnce(cleared('list-1', 1))
        .mockResolvedValueOnce(
          cleared('list-2', 1, Promise.reject(new Error('denied'))),
        )

      await setup()(['list-1', 'list-2'], FAILED)
      await flush()

      expect(mockedNotify).toHaveBeenCalledWith(FAILED, 'error')
      expect(dismiss).not.toHaveBeenCalled()
    })
  })

  describe('undo', () => {
    async function clearTwoLists() {
      const first = cleared('list-1', 2)
      const second = cleared('list-2', 1)
      mockedClear.mockResolvedValueOnce(first).mockResolvedValueOnce(second)
      await setup()(['list-1', 'list-2'], FAILED)
      return { first, second }
    }

    it('writes every list back from the copies it kept', async () => {
      const { first, second } = await clearTwoLists()
      mockedRestore.mockResolvedValue({
        ok: true,
        committed: Promise.resolve(),
      })

      undoAction()()
      await flush()

      expect(mockedRestore).toHaveBeenCalledTimes(2)
      expect(mockedRestore).toHaveBeenCalledWith('list-1', first.items)
      expect(mockedRestore).toHaveBeenCalledWith('list-2', second.items)
      expect(mockedNotify).not.toHaveBeenCalled()
    })

    it('does not wait for its own write (offline)', async () => {
      await clearTwoLists()
      mockedRestore.mockResolvedValue({
        ok: true,
        committed: new Promise(() => {}),
      })

      await undoAction()()

      expect(mockedRestore).toHaveBeenCalledTimes(2)
      expect(mockedNotify).not.toHaveBeenCalled()
    })

    it('tells the user when a list no longer exists, restoring the others', async () => {
      await clearTwoLists()
      mockedRestore
        .mockResolvedValueOnce({ ok: false, reason: 'list-missing' })
        .mockResolvedValueOnce({ ok: true, committed: Promise.resolve() })

      undoAction()()
      await flush()

      expect(mockedRestore).toHaveBeenCalledTimes(2)
      expect(mockedNotify).toHaveBeenCalledTimes(1)
      expect(mockedNotify).toHaveBeenCalledWith('Zoznam už neexistuje', 'error')
    })

    it('reports a restore that cannot be started', async () => {
      await clearTwoLists()
      mockedRestore.mockRejectedValue(new Error('offline'))

      undoAction()()
      await flush()

      expect(mockedNotify).toHaveBeenCalledTimes(1)
      expect(mockedNotify).toHaveBeenCalledWith(
        'Vrátenie sa nepodarilo',
        'error',
      )
    })

    it('reports a restore write the server rejects, once', async () => {
      await clearTwoLists()
      mockedRestore.mockResolvedValue({
        ok: true,
        committed: Promise.reject(new Error('denied')),
      })

      undoAction()()
      await flush()

      expect(mockedNotify).toHaveBeenCalledTimes(1)
      expect(mockedNotify).toHaveBeenCalledWith(
        'Vrátenie sa nepodarilo',
        'error',
      )
    })
  })
})

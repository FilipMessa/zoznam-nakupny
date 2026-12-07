import { describe, it, expect, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useItemActions } from '@/features/items/useItemActions'
import { useClearDone } from '@/features/items/useClearDone'

vi.mock('@/features/items/itemApi', () => ({
  checkItem: vi.fn(),
  uncheckItem: vi.fn(),
  deleteItem: vi.fn(),
  reorderItem: vi.fn(),
}))
vi.mock('@/features/items/useClearDone', () => ({ useClearDone: vi.fn() }))

describe('useItemActions', () => {
  it('handleClearDone clears the done items of its own list only', async () => {
    const clearDone = vi.fn().mockResolvedValue(undefined)
    vi.mocked(useClearDone).mockReturnValue(clearDone)
    const { result } = renderHook(() =>
      useItemActions({ listId: 'list-7', uid: 'uid-1', activeItems: [] }),
    )

    await result.current.handleClearDone()

    expect(clearDone).toHaveBeenCalledTimes(1)
    expect(clearDone).toHaveBeenCalledWith(
      ['list-7'],
      'Vyčistenie sa nepodarilo.',
    )
  })
})

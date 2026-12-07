import { useCallback, useState } from 'react'
import { editItem } from './itemApi'
import type { ItemDetails } from './types'

export interface UseItemEditingResult {
  editingItemId: string | null
  handleStartEdit: (itemId: string) => void
  handleSubmitEdit: (
    itemId: string,
    details: Partial<ItemDetails>,
  ) => Promise<void>
  handleCancelEdit: () => void
}

export function useItemEditing(listId: string): UseItemEditingResult {
  const [editingItemId, setEditingItemId] = useState<string | null>(null)

  const handleStartEdit = useCallback((itemId: string) => {
    setEditingItemId(itemId)
  }, [])

  const handleSubmitEdit = useCallback(
    async (itemId: string, details: Partial<ItemDetails>) => {
      setEditingItemId(null)
      await editItem(listId, itemId, details)
    },
    [listId],
  )

  const handleCancelEdit = useCallback(() => {
    setEditingItemId(null)
  }, [])

  return { editingItemId, handleStartEdit, handleSubmitEdit, handleCancelEdit }
}

import { useState } from 'react'
import { useOnlineStatus } from '@/lib/useOnlineStatus'
import { updateList } from './listApi'
import type { ListDetails, ListDetailsFormError, ShoppingList } from './types'

export function useEditListForm(lists: ShoppingList[]) {
  const [editingListId, setEditingListId] = useState<string>()
  const [editPending, setEditPending] = useState(false)
  const [editError, setEditError] = useState<ListDetailsFormError | null>(null)
  const isOnline = useOnlineStatus()
  const editingList = lists.find(({ id }) => id === editingListId)

  const closeEditForm = () => {
    setEditingListId(undefined)
    setEditError(null)
  }

  const openEditForm = (listId: string) => {
    setEditError(null)
    setEditingListId(listId)
  }

  const handleEdit = async (details: Partial<ListDetails>) => {
    if (!editingList || editPending) {
      return
    }
    setEditError(null)
    const write = updateList(editingList.id, details)

    if (!isOnline) {
      closeEditForm()
      write.catch((error: unknown) => {
        console.error('Failed to update list', error)
      })
      return
    }

    setEditPending(true)
    try {
      await write
      closeEditForm()
    } catch {
      setEditError('unknown')
    } finally {
      setEditPending(false)
    }
  }

  return {
    editingList,
    openEditForm,
    closeEditForm,
    handleEdit,
    editPending,
    editError,
  }
}

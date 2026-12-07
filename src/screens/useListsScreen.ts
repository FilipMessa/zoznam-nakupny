import { useState } from 'react'
import { signOutUser } from '@/features/auth/authApi'
import { useSignedInUid } from '@/features/auth/useSignedInUid'
import { useLists } from '@/features/lists/useLists'
import { useSelectedListId } from '@/features/lists/useSelectedListId'
import { useCreateListForm } from '@/features/lists/useCreateListForm'
import { useEditListForm } from '@/features/lists/useEditListForm'
import { useDeleteListFlow } from '@/features/lists/useDeleteListFlow'
import { useItemsByList } from '@/features/items/useItemsByList'
import { useOnlineStatus } from '@/lib/useOnlineStatus'

export function useListsScreen() {
  const uid = useSignedInUid()
  const { lists, listsLoading } = useLists()
  const { selectedListId, selectList } = useSelectedListId(lists)

  const selectedList = lists.find((list) => list.id === selectedListId) ?? null

  const createForm = useCreateListForm({ uid, onCreated: selectList })
  const editForm = useEditListForm(lists)
  const deleteFlow = useDeleteListFlow(selectedList)

  // Keep the request to show the switcher while an edit from a card is open.
  const [switcherRequested, setSwitcherRequested] = useState(false)
  const [focusEditListId, setFocusEditListId] = useState<string>()

  const openSwitcher = () => {
    setFocusEditListId(undefined)
    setSwitcherRequested(true)
  }

  const closeSwitcher = () => {
    setSwitcherRequested(false)
  }

  const handleCreateFromSwitcher = () => {
    closeSwitcher()
    createForm.openCreateForm()
  }

  const handleEditFromSwitcher = (listId: string) => {
    setFocusEditListId(listId)
    editForm.openEditForm(listId)
  }

  const handleEditSelectedList = () => {
    if (selectedList) {
      editForm.openEditForm(selectedList.id)
    }
  }

  const onSignOut = () => {
    void signOutUser()
  }

  const [allListsOpen, setAllListsOpen] = useState(false)
  // Tracks whether `lists` was empty as of the last render, so the block
  // below can detect the empty -> non-empty transition without an effect.
  const [wasListsEmpty, setWasListsEmpty] = useState(lists.length === 0)

  const openAllLists = () => {
    setAllListsOpen(true)
  }

  const closeAllLists = () => {
    setAllListsOpen(false)
  }

  // Closes the switcher too, so it isn't still open on the way back.
  const handleAllListsFromSwitcher = () => {
    closeSwitcher()
    openAllLists()
  }

  // If every list disappears while the All Lists screen is open (the last
  // list was deleted, possibly by another Member), ListsScreen falls back
  // to the empty-lists state -- but without this, allListsOpen would stay
  // stale-true, so creating a new list from that empty state would
  // silently re-enter the All Lists screen instead of the normal
  // single-list flow a first-time-again user expects. Adjusted during
  // render (React's documented pattern for resetting state when a derived
  // condition changes) rather than in an effect, which would cost an extra
  // render pass for no benefit here.
  const listsAreEmptyNow = lists.length === 0
  if (listsAreEmptyNow !== wasListsEmpty) {
    setWasListsEmpty(listsAreEmptyNow)
    if (listsAreEmptyNow) {
      setAllListsOpen(false)
      setSwitcherRequested(false)
    }
  }

  const switcherOpen =
    switcherRequested &&
    !listsLoading &&
    !listsAreEmptyNow &&
    !allListsOpen &&
    !editForm.editingList
  const switcherItems = useItemsByList(
    switcherOpen ? lists.map(({ id }) => id) : [],
  )
  const isOnline = useOnlineStatus()
  const switcherItemCounts = new Map<string, number>()
  for (const [id, snapshot] of switcherItems) {
    // Online, wait for the server so a stale cache doesn't flash a wrong
    // count; offline the cache is all there is, so show what it holds.
    if (snapshot.hasCompleteSnapshot || (!isOnline && snapshot.loaded)) {
      switcherItemCounts.set(id, snapshot.active.length)
    }
  }

  return {
    lists,
    listsLoading,
    selectedListId,
    selectList,
    selectedList,
    createForm,
    editForm,
    handleEditSelectedList,
    deleteFlow,
    switcherOpen,
    focusEditListId,
    switcherItemCounts,
    openSwitcher,
    closeSwitcher,
    handleCreateFromSwitcher,
    handleEditFromSwitcher,
    handleAllListsFromSwitcher,
    allListsOpen,
    openAllLists,
    closeAllLists,
    onSignOut,
  }
}

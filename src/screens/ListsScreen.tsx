import { Box, Flex } from '@chakra-ui/react'
import { LoadingScreen } from '@/features/auth/components/LoadingScreen'
import { useListsScreen } from './useListsScreen'
import { EmptyListsState } from '@/features/lists/components/EmptyListsState'
import { ListDetailsForm } from '@/features/lists/components/ListDetailsForm'
import { DeleteListConfirmDialog } from '@/features/lists/components/DeleteListConfirmDialog'
import { ListSwitcherOverlay } from '@/features/lists/components/ListSwitcherOverlay'
import { ListHeader } from '@/features/lists/components/ListHeader'
import { AllListsScreen } from '@/features/allLists/components/AllListsScreen'
import { ShoppingListScreen } from '@/features/items/components/ShoppingListScreen'

export function ListsScreen() {
  const {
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
  } = useListsScreen()

  if (listsLoading) {
    return <LoadingScreen />
  }

  if (lists.length === 0) {
    return (
      <Box h="full">
        <EmptyListsState onCreateClick={createForm.openCreateForm} />
        {createForm.showCreateForm && (
          <ListDetailsForm
            onSubmit={createForm.handleCreate}
            onCancel={createForm.handleCancelCreate}
            pending={createForm.createPending}
            error={createForm.createError}
          />
        )}
      </Box>
    )
  }

  if (allListsOpen) {
    return <AllListsScreen lists={lists} onClose={closeAllLists} />
  }

  return (
    <Box h="full">
      {selectedList && (
        <Flex direction="column" h="full" minH="0" bg="bg">
          <ListHeader
            listName={selectedList.name}
            listId={selectedList.id}
            listColor={selectedList.color}
            listIcon={selectedList.icon}
            pendingSync={selectedList.pendingSync}
            onOpenSwitcher={openSwitcher}
            onOpenAllLists={openAllLists}
            onRenameClick={handleEditSelectedList}
            onDeleteClick={deleteFlow.openDeleteConfirm}
            onSignOut={onSignOut}
          />
          <ShoppingListScreen listId={selectedList.id} />
        </Flex>
      )}

      {editForm.editingList && (
        <ListDetailsForm
          key={editForm.editingList.id}
          initialDetails={editForm.editingList}
          onSubmit={editForm.handleEdit}
          onCancel={editForm.closeEditForm}
          pending={editForm.editPending}
          error={editForm.editError}
        />
      )}

      {createForm.showCreateForm && (
        <ListDetailsForm
          onSubmit={createForm.handleCreate}
          onCancel={createForm.handleCancelCreate}
          pending={createForm.createPending}
          error={createForm.createError}
        />
      )}

      <DeleteListConfirmDialog
        open={deleteFlow.showDeleteConfirm}
        listName={selectedList?.name ?? ''}
        onConfirm={() => void deleteFlow.handleDelete()}
        onCancel={deleteFlow.closeDeleteConfirm}
      />

      <ListSwitcherOverlay
        open={switcherOpen}
        lists={lists}
        selectedListId={selectedListId}
        itemCounts={switcherItemCounts}
        focusEditListId={focusEditListId}
        onSelect={selectList}
        onClose={closeSwitcher}
        onCreate={handleCreateFromSwitcher}
        onEdit={handleEditFromSwitcher}
        onOpenAllLists={handleAllListsFromSwitcher}
      />
    </Box>
  )
}

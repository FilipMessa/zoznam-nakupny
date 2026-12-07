import { Box, Button, Drawer, Flex, Grid } from '@chakra-ui/react'
import { Plus, X } from 'lucide-react'
import { useRef } from 'react'
import type { ShoppingList } from '@/features/lists/types'
import { ListSwitcherItem } from './ListSwitcherItem'

export interface ListSwitcherOverlayProps {
  open: boolean
  lists: ShoppingList[]
  selectedListId: string | null
  itemCounts?: ReadonlyMap<string, number>
  focusEditListId?: string
  onSelect: (listId: string) => void
  onClose: () => void
  onCreate: () => void
  onEdit: (listId: string) => void
}

export function ListSwitcherOverlay({
  open,
  lists,
  selectedListId,
  itemCounts,
  focusEditListId,
  onSelect,
  onClose,
  onCreate,
  onEdit,
}: ListSwitcherOverlayProps) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const editButtonRef = useRef<HTMLButtonElement>(null)
  if (!open) {
    return null
  }

  return (
    <Drawer.Root
      open={open}
      placement="top"
      initialFocusEl={() => editButtonRef.current ?? titleRef.current}
      onOpenChange={(details) => {
        if (!details.open) {
          onClose()
        }
      }}
    >
      <Drawer.Backdrop
        data-testid="list-switcher-backdrop"
        onClick={onClose}
        pos="absolute"
        inset="0"
        w="full"
        zIndex="50"
        bg="rgba(28, 21, 16, 0.45)"
      />
      <Drawer.Positioner pos="absolute" inset="0" w="full" zIndex="50">
        <Drawer.Content
          w="full"
          h="100dvh"
          maxH="100dvh"
          display="flex"
          flexDirection="column"
          bg="bg"
          overflow="hidden"
        >
          <Flex
            flexDirection="column"
            alignItems="flex-start"
            gap="6px"
            padding="12px 16px 0"
          >
            <Flex w="full" alignItems="center" justifyContent="space-between">
              <Drawer.Title
                ref={titleRef}
                tabIndex={-1}
                outline="none"
                fontWeight="900"
                fontSize="19px"
              >
                Moje zoznamy
              </Drawer.Title>
              <Button
                type="button"
                onClick={onClose}
                aria-label="Zatvoriť"
                minW="44px"
                h="44px"
                p="0"
                variant="ghost"
                color="fg.secondary"
              >
                <X size={20} />
              </Button>
            </Flex>
            <Button
              type="button"
              onClick={onCreate}
              gap="6px"
              minH="44px"
              padding="0 12px"
              fontWeight="800"
              color="terracotta.emphasized"
              bg="terracotta.subtle"
              borderRadius="10px"
            >
              <Plus size={18} />
              Vytvoriť nový zoznam
            </Button>
          </Flex>
          <Box
            overflowY="auto"
            flex="1 1 auto"
            minH="0"
            padding="8px 16px 20px"
          >
            <Grid
              as="ul"
              templateColumns="repeat(2, minmax(0, 1fr))"
              gap="10px"
              listStyle="none"
              m="0"
              p="0"
            >
              {lists.map((list) => (
                <ListSwitcherItem
                  key={list.id}
                  list={list}
                  selected={list.id === selectedListId}
                  itemCount={itemCounts?.get(list.id)}
                  onEdit={onEdit}
                  editButtonRef={
                    list.id === focusEditListId ? editButtonRef : undefined
                  }
                  onSelect={(listId) => {
                    onSelect(listId)
                    onClose()
                  }}
                />
              ))}
            </Grid>
          </Box>
        </Drawer.Content>
      </Drawer.Positioner>
    </Drawer.Root>
  )
}

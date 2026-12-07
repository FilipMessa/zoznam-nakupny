import { Box, Button, Drawer, Flex, Grid } from '@chakra-ui/react'
import { LayoutList, Plus, X } from 'lucide-react'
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
  // Opens the All Lists screen; the button is only shown when provided.
  onOpenAllLists?: () => void
}

// Shared by the two actions above the grid of lists.
const actionButtonProps = {
  justifyContent: 'flex-start',
  gap: '6px',
  w: 'full',
  h: 'auto',
  minH: '44px',
  padding: '6px 12px',
  fontWeight: '800',
  lineHeight: '1.2',
  textAlign: 'left',
  whiteSpace: 'normal',
  borderRadius: '10px',
} as const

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
  onOpenAllLists,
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
                fontSize="1.1875rem"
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
            {/* Same two columns and gap as the cards below, so the actions
                line up with the grid; on the narrowest phones a label wraps
                instead of the row breaking in two. The visible "Nový zoznam"
                is contained in the button's accessible name. */}
            <Grid
              w="full"
              templateColumns={
                onOpenAllLists ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)'
              }
              gap="10px"
            >
              <Button
                type="button"
                onClick={onCreate}
                aria-label="Vytvoriť nový zoznam"
                {...actionButtonProps}
                color="terracotta.emphasized"
                bg="terracotta.subtle"
              >
                <Plus size={18} aria-hidden="true" />
                Nový zoznam
              </Button>
              {onOpenAllLists && (
                <Button
                  type="button"
                  onClick={onOpenAllLists}
                  {...actionButtonProps}
                  color="fg"
                  bg="bg.muted"
                >
                  <LayoutList size={18} aria-hidden="true" />
                  Všetky zoznamy
                </Button>
              )}
            </Grid>
          </Flex>
          <Box
            overflowY="auto"
            flex="1 1 auto"
            minH="0"
            padding="10px 16px 20px"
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

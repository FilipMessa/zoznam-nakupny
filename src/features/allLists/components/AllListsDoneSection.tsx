import { memo } from 'react'
import { Box, Text } from '@chakra-ui/react'
import { PurchasedSection } from '@/features/items/components/PurchasedSection'
import { DoneItemRow } from '@/features/items/components/DoneItemRow'
import { useSwipeRowRegistry } from '@/features/items/useSwipeRowRegistry'
import { resolveListColor } from '@/features/lists/listService'
import type { ShoppingList } from '@/features/lists/types'
import { type DoneItemWithOrigin } from '@/features/allLists/allListsService'

export interface AllListsDoneSectionProps {
  items: DoneItemWithOrigin[]
  lists: ShoppingList[]
  onUncheck: (itemId: string) => void
  onDelete: (itemId: string) => void
  onClearAll: () => void
}

function AllListsDoneSectionImpl({
  items,
  lists,
  onUncheck,
  onDelete,
  onClearAll,
}: AllListsDoneSectionProps) {
  const { openSwipeItemId, handleSwipeOpenChange } = useSwipeRowRegistry()
  const originColors = new Map(
    lists.map(({ id, color }) => [id, resolveListColor(color, id).solid]),
  )

  return (
    <PurchasedSection
      count={items.length}
      onClear={onClearAll}
      clearLabel="Vyčistiť kúpené zo všetkých zoznamov"
    >
      {items.length === 0 ? (
        <Text
          padding="0 16px 20px"
          fontSize="14px"
          color="fg.subtle"
          fontWeight="500"
        >
          Zatiaľ nič hotové.
        </Text>
      ) : (
        <Box as="ul" listStyle="none" m="0" p="0" css={{ userSelect: 'none' }}>
          {items.map(({ item, listId }) => (
            <DoneItemRow
              key={item.id}
              item={item}
              originColor={originColors.get(listId)}
              onUncheck={onUncheck}
              onDelete={onDelete}
              isSwipeOpen={openSwipeItemId === item.id}
              onSwipeOpenChange={handleSwipeOpenChange}
            />
          ))}
        </Box>
      )}
    </PurchasedSection>
  )
}

export const AllListsDoneSection = memo(AllListsDoneSectionImpl)

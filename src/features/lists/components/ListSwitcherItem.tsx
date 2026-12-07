import { Box, Flex, Text, chakra } from '@chakra-ui/react'
import { Check, Clock, Pencil } from 'lucide-react'
import type { Ref } from 'react'
import type { ShoppingList } from '@/features/lists/types'
import { resolveListColor } from '@/features/lists/listService'
import { ListIdentity } from './ListIdentity'

export interface ListSwitcherItemProps {
  list: ShoppingList
  selected: boolean
  itemCount?: number
  onSelect: (listId: string) => void
  onEdit: (listId: string) => void
  editButtonRef?: Ref<HTMLButtonElement>
}

export function ListSwitcherItem({
  list,
  selected,
  itemCount,
  onSelect,
  onEdit,
  editButtonRef,
}: ListSwitcherItemProps) {
  const tone = resolveListColor(list.color, list.id)

  return (
    <Box as="li" position="relative" minW="0">
      <chakra.button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={() => onSelect(list.id)}
        position="relative"
        display="grid"
        gridTemplateColumns="minmax(0, 1fr)"
        alignContent="end"
        justifyItems="start"
        gap="3px"
        w="full"
        h="full"
        minH="110px"
        padding="11px"
        bg={tone.subtle}
        border="2px solid"
        borderColor={selected ? tone.solid : 'transparent'}
        borderRadius="14px"
        textAlign="left"
        color="fg"
        cursor="pointer"
        _hover={{ borderColor: tone.solid }}
        _focusVisible={{
          outline: '2px solid',
          outlineColor: 'terracotta.emphasized',
          outlineOffset: '2px',
        }}
      >
        <Flex alignItems="center" h="36px">
          <ListIdentity tone={tone.solid} icon={list.icon} size={27} />
        </Flex>
        <Text
          as="span"
          fontWeight="800"
          fontSize="1rem"
          lineHeight="1.25"
          overflowWrap="anywhere"
        >
          {list.name}
        </Text>
        {/* Always rendered so the name doesn't jump up when the count
            arrives a moment after the switcher opens. */}
        <Text
          as="span"
          color="fg.secondary"
          fontSize="0.8125rem"
          lineHeight="1.4"
          visibility={itemCount === undefined ? 'hidden' : undefined}
          aria-hidden={itemCount === undefined ? true : undefined}
        >
          {itemCount === undefined ? '\u00a0' : `Položky · ${itemCount}`}
        </Text>
        <Flex
          position="absolute"
          top="14px"
          right="51px"
          gap="5px"
          alignItems="center"
          color="fg"
        >
          {list.pendingSync && (
            <Box
              as="span"
              title="Zoznam čaká na odoslanie"
              aria-label="Zoznam čaká na odoslanie"
            >
              <Clock size={15} />
            </Box>
          )}
          {selected && <Check size={18} aria-hidden="true" />}
        </Flex>
      </chakra.button>
      <chakra.button
        ref={editButtonRef}
        type="button"
        aria-label={`Upraviť zoznam ${list.name}`}
        title="Upraviť zoznam"
        aria-haspopup="dialog"
        onClick={() => onEdit(list.id)}
        position="absolute"
        top="4px"
        right="4px"
        display="grid"
        placeItems="center"
        w="44px"
        h="44px"
        borderRadius="10px"
        color="fg.secondary"
        cursor="pointer"
        _hover={{ bg: 'blackAlpha.100' }}
        _focusVisible={{
          outline: '2px solid',
          outlineColor: 'terracotta.emphasized',
        }}
      >
        <Pencil size={17} aria-hidden="true" />
      </chakra.button>
    </Box>
  )
}

import { Box, Text } from '@chakra-ui/react'
import { ITEM_QUANTITY_ENABLED } from '@/constants/featureFlags'
import type { ItemDetails } from '@/features/items/types'

interface ItemDetailsLabelProps {
  item: ItemDetails
  done?: boolean
  marginStart?: string
}

export function ItemDetailsLabel({
  item,
  done,
  marginStart,
}: ItemDetailsLabelProps) {
  const quantity = ITEM_QUANTITY_ENABLED ? item.quantity : undefined
  return (
    <Box
      flex="1 1 auto"
      minW="0"
      ms={marginStart}
      py={quantity ? '5px' : undefined}
    >
      <Text
        fontWeight={done ? '500' : '600'}
        fontSize="16px"
        color={done ? 'fg.subtle' : 'fg'}
        textDecoration={done ? 'line-through' : undefined}
        overflow="hidden"
        textOverflow="ellipsis"
        whiteSpace="nowrap"
      >
        {item.text}
      </Text>
      {quantity && (
        <Text
          fontSize="14px"
          lineHeight="1.25"
          color="fg"
          textDecoration={done ? 'line-through' : undefined}
          overflowWrap="anywhere"
        >
          {quantity}
        </Text>
      )}
    </Box>
  )
}

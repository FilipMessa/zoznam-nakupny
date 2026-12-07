import { Box } from '@chakra-ui/react'
import { listIcons } from '@/features/lists/listIcons'
import { DEFAULT_LIST_ICON } from '@/features/lists/listService'
import type { ListIconName } from '@/features/lists/types'

export function ListIdentity({
  tone,
  icon = DEFAULT_LIST_ICON,
  size = 20,
}: {
  tone: string
  icon?: ListIconName | null
  size?: number
}) {
  const Icon =
    icon && Object.hasOwn(listIcons, icon) ? listIcons[icon].Icon : null

  return (
    <Box
      as="span"
      display="inline-grid"
      placeItems="center"
      flexShrink="0"
      color={tone}
      aria-hidden="true"
    >
      {Icon ? (
        <Icon size={size} />
      ) : (
        <Box
          as="span"
          data-testid="list-color-dot"
          bg="currentColor"
          w="10px"
          h="10px"
          borderRadius="full"
        />
      )}
    </Box>
  )
}

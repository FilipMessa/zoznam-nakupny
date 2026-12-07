import { Box, Flex, IconButton, Menu, Portal } from '@chakra-ui/react'
import {
  ChevronDown,
  Clock,
  Ellipsis,
  LayoutList,
  LogOut,
  Pencil,
  Trash2,
} from 'lucide-react'
import { useOnlineStatus } from '@/lib/useOnlineStatus'
import { resolveListColor } from '@/features/lists/listService'
import type { ListColorName, ListIconName } from '@/features/lists/types'
import { ListIdentity } from './ListIdentity'

export interface ListHeaderProps {
  listName: string
  listId?: string
  listColor?: ListColorName | null
  listIcon?: ListIconName | null
  pendingSync?: boolean
  onOpenSwitcher: () => void
  onOpenAllLists: () => void
  onRenameClick: () => void
  onDeleteClick: () => void
  onSignOut: () => void
}

// Shared by every overflow-menu item. The highlighted bg replaces Chakra's
// default bg.emphasized/60, which this theme doesn't define.
const menuItemProps = {
  minH: 'touchTarget',
  gap: '10px',
  padding: '0 12px',
  borderRadius: '10px',
  color: 'fg',
  _highlighted: { bg: 'bg.muted' },
} as const

export function ListHeader({
  listName,
  listId,
  listColor,
  listIcon,
  pendingSync,
  onOpenSwitcher,
  onOpenAllLists,
  onRenameClick,
  onDeleteClick,
  onSignOut,
}: ListHeaderProps) {
  const isOnline = useOnlineStatus()
  const tone = resolveListColor(listColor, listId)

  return (
    <Flex
      as="header"
      flex="0 0 auto"
      alignItems="center"
      gap="4px"
      padding="14px 8px 12px 16px"
      borderBottom="1px solid"
      borderColor="border"
      bg={(listId || listColor) && listColor !== 'neutral' ? tone.subtle : 'bg'}
    >
      <IconButton
        type="button"
        className="icon-btn"
        aria-label="Prepnúť zoznam"
        onClick={onOpenSwitcher}
        variant="ghost"
        display="flex"
        alignItems="center"
        gap="6px"
        flex="1 1 auto"
        minW="0"
        justifyContent="flex-start"
        padding="4px 0"
        minH="touchTarget"
        _hover={{ bg: 'transparent', color: 'fg' }}
      >
        {(listId || listColor || listIcon) && (
          <ListIdentity tone={tone.solid} icon={listIcon} size={23} />
        )}
        <Box
          as="span"
          fontWeight="900"
          fontSize="20px"
          color="fg"
          letterSpacing="-0.5px"
          overflow="hidden"
          textOverflow="ellipsis"
          whiteSpace="nowrap"
        >
          {listName}
        </Box>
        {/* Always rendered, space always reserved -- see ActiveItemRow for
            why this can't be a conditional mount. */}
        <Box
          as="span"
          title={pendingSync ? 'Zoznam čaká na odoslanie' : undefined}
          aria-label={pendingSync ? 'Zoznam čaká na odoslanie' : undefined}
          aria-hidden={pendingSync ? undefined : true}
          visibility={pendingSync ? 'visible' : 'hidden'}
          color="fg.subtle"
          flexShrink="0"
          display="flex"
        >
          <Clock size={15} />
        </Box>
        <Box as="span" color="fg.subtle" flexShrink="0" display="flex">
          <ChevronDown size={18} />
        </Box>
      </IconButton>
      <Box
        as="span"
        title={isOnline ? 'Živé spojenie' : 'Offline'}
        aria-hidden="true"
        w="8px"
        h="8px"
        borderRadius="50%"
        bg={isOnline ? '#4ade80' : 'border'}
        flexShrink="0"
        m="0 4px"
        animation={isOnline ? 'livePulse 2s ease-in-out infinite' : 'none'}
      />
      <IconButton
        type="button"
        className="icon-btn"
        aria-label="Všetky zoznamy"
        onClick={onOpenAllLists}
        variant="ghost"
        minW="touchTarget"
        minH="touchTarget"
        color="fg.muted"
        _hover={{ bg: 'bg.muted', color: 'fg' }}
      >
        <LayoutList size={18} />
      </IconButton>
      <Menu.Root positioning={{ placement: 'bottom-end' }}>
        <Menu.Trigger asChild>
          <IconButton
            type="button"
            className="icon-btn"
            aria-label="Ďalšie možnosti"
            variant="ghost"
            minW="touchTarget"
            minH="touchTarget"
            color="fg.muted"
            _hover={{ bg: 'bg.muted', color: 'fg' }}
          >
            <Ellipsis size={18} />
          </IconButton>
        </Menu.Trigger>
        <Portal>
          <Menu.Positioner>
            <Menu.Content
              minW="200px"
              bg="bg.panel"
              color="fg"
              border="1px solid"
              borderColor="border"
              borderRadius="14px"
              boxShadow="md"
              padding="4px"
            >
              <Menu.Item
                value="rename"
                {...menuItemProps}
                onSelect={onRenameClick}
              >
                <Pencil size={18} />
                Upraviť zoznam
              </Menu.Item>
              <Menu.Item
                value="sign-out"
                {...menuItemProps}
                onSelect={onSignOut}
              >
                <LogOut size={18} />
                Odhlásiť sa
              </Menu.Item>
              <Menu.Separator bg="border" />
              <Menu.Item
                value="delete"
                {...menuItemProps}
                color="red.solid"
                _highlighted={{ bg: 'bg.muted', color: 'red.solid' }}
                onSelect={onDeleteClick}
              >
                <Trash2 size={18} />
                Zmazať zoznam
              </Menu.Item>
            </Menu.Content>
          </Menu.Positioner>
        </Portal>
      </Menu.Root>
    </Flex>
  )
}

import { Box, Button, Flex, chakra } from '@chakra-ui/react'
import { Check, Sparkles } from 'lucide-react'
import { DEFAULT_LIST_ICON, listColors } from '@/features/lists/listService'
import type { ListColorName, ListIconName } from '@/features/lists/types'
import { listIcons, noListIcon } from '@/features/lists/listIcons'

export function ListAppearanceFields({
  color = null,
  icon = DEFAULT_LIST_ICON,
  pending,
  selectColor,
  selectIcon,
}: {
  color?: ListColorName | null
  icon?: ListIconName | null
  pending: boolean
  selectColor: (color: ListColorName | null) => void
  selectIcon: (icon: ListIconName | null) => void
}) {
  return (
    <>
      <chakra.fieldset disabled={pending}>
        <chakra.legend fontWeight="800" mb="4px">
          Farba
        </chakra.legend>
        <Flex gap="3px" wrap="wrap">
          <Button
            type="button"
            title="Automatická farba"
            aria-label="Automatická farba"
            aria-pressed={color === null}
            variant="ghost"
            w="44px"
            minW="44px"
            h="44px"
            p="0"
            bg={color === null ? 'bg.muted' : 'transparent'}
            borderColor={
              color === null ? 'terracotta.emphasized' : 'transparent'
            }
            onClick={() => selectColor(null)}
          >
            <Sparkles size={20} aria-hidden="true" />
          </Button>
          {(Object.keys(listColors) as ListColorName[]).map((value) => (
            <Button
              key={value}
              type="button"
              aria-label={listColors[value].label}
              title={listColors[value].label}
              aria-pressed={color === value}
              variant="ghost"
              w="44px"
              minW="44px"
              h="44px"
              p="0"
              bg={color === value ? 'bg.muted' : 'transparent'}
              borderColor={
                color === value ? 'terracotta.emphasized' : 'transparent'
              }
              onClick={() => selectColor(value)}
            >
              <Box
                display="grid"
                placeItems="center"
                w="24px"
                h="24px"
                borderRadius="full"
                bg={listColors[value].solid}
                color="white"
              >
                {color === value && <Check size={16} aria-hidden="true" />}
              </Box>
            </Button>
          ))}
        </Flex>
      </chakra.fieldset>
      <chakra.fieldset disabled={pending}>
        <chakra.legend fontWeight="800" mb="4px">
          Ikona
        </chakra.legend>
        <Flex gap="4px" wrap="wrap">
          {[null, ...(Object.keys(listIcons) as ListIconName[])].map(
            (value) => {
              const { label, Icon } = value ? listIcons[value] : noListIcon
              return (
                <Button
                  key={value ?? 'none'}
                  type="button"
                  aria-label={label}
                  title={label}
                  aria-pressed={icon === value}
                  variant="ghost"
                  w="46px"
                  minW="46px"
                  h="46px"
                  p="0"
                  color={icon === value ? 'terracotta.emphasized' : 'fg'}
                  bg={icon === value ? 'terracotta.subtle' : 'transparent'}
                  borderColor={
                    icon === value ? 'terracotta.emphasized' : 'transparent'
                  }
                  onClick={() => selectIcon(value)}
                >
                  <Icon size={23} aria-hidden="true" />
                </Button>
              )
            },
          )}
        </Flex>
      </chakra.fieldset>
    </>
  )
}

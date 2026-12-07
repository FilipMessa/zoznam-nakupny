import { IconButton, Input, chakra } from '@chakra-ui/react'
import { Check } from 'lucide-react'
import { ITEM_QUANTITY_ENABLED } from '@/constants/featureFlags'
import type { ShoppingItem } from '@/features/items/types'
import {
  useItemEditForm,
  type EditItemHandler,
} from '@/features/items/useItemEditForm'

export interface ActiveItemEditFormProps {
  item: ShoppingItem
  onSubmitEdit: EditItemHandler
  onCancelEdit: () => void
}

// Inline edit form that replaces the row's foreground while editing.
export function ActiveItemEditForm({
  item,
  onSubmitEdit,
  onCancelEdit,
}: ActiveItemEditFormProps) {
  const {
    initial,
    inputRef,
    quantityRef,
    handleEditKeyDown,
    handleEditBlur,
    handleEditSubmit,
  } = useItemEditForm({ item, onSubmitEdit, onCancelEdit })

  return (
    <chakra.form
      onSubmit={handleEditSubmit}
      onKeyDown={handleEditKeyDown}
      onBlur={handleEditBlur}
      data-testid={`active-item-content-${item.id}`}
      display="flex"
      alignItems="center"
      gap="6px"
      w="full"
      minH="56px"
      padding="0 8px 0 16px"
      bg="bg"
      pos="relative"
      zIndex="1"
    >
      <Input
        ref={inputRef}
        aria-label="Názov položky"
        defaultValue={initial.text}
        autoFocus
        onFocus={(event) => event.currentTarget.select()}
        enterKeyHint="done"
        flex="1 1 auto"
        minW="0"
        h="44px"
        fontSize="16px"
        fontWeight="600"
        bg="bg.panel"
        borderRadius="10px"
        focusRingColor="terracotta.solid"
        color="fg"
      />
      {ITEM_QUANTITY_ENABLED && (
        <Input
          ref={quantityRef}
          aria-label="Množstvo (voliteľné)"
          defaultValue={initial.quantity}
          placeholder="Množstvo"
          onFocus={(event) => event.currentTarget.select()}
          enterKeyHint="done"
          w="110px"
          flexShrink="0"
          h="44px"
          fontSize="16px"
          bg="bg.panel"
          borderRadius="10px"
          focusRingColor="terracotta.solid"
        />
      )}
      <IconButton
        type="submit"
        variant="ghost"
        aria-label="Uložiť položku"
        color="terracotta.fg"
        minW="touchTarget"
        minH="touchTarget"
      >
        <Check size={20} />
      </IconButton>
    </chakra.form>
  )
}

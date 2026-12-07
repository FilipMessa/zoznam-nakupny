import {
  Box,
  Button,
  Flex,
  IconButton,
  Input,
  VisuallyHidden,
  chakra,
} from '@chakra-ui/react'
import { Hash, Plus, X } from 'lucide-react'
import { ITEM_QUANTITY_ENABLED } from '@/constants/featureFlags'
import {
  useAddItemForm,
  type AddItemHandler,
} from '@/features/items/useAddItemForm'
import type { AddItemError, PurchaseMemoryEntry } from '@/features/items/types'

export interface AddItemFormProps {
  /** Suggestions for the typed text (usePurchaseSuggestions). */
  suggest: (text: string) => PurchaseMemoryEntry[]
  onSubmit: AddItemHandler
  error: AddItemError | null
}

export function AddItemForm({ suggest, onSubmit, error }: AddItemFormProps) {
  const {
    text,
    quantity,
    showQuantity,
    suggestions,
    handleTextChange,
    handleQuantityChange,
    toggleQuantity,
    inputRef,
    handleSubmit,
    submitItem,
  } = useAddItemForm(onSubmit, suggest)
  const quantityLabel = showQuantity ? 'Odstrániť množstvo' : 'Množstvo'

  return (
    <chakra.form
      onSubmit={handleSubmit}
      position="relative"
      padding="10px 12px 14px"
    >
      {suggestions.length > 0 && (
        <Flex
          role="group"
          aria-label="Z kúpených položiek"
          gap="6px"
          overflowX="auto"
          pb="6px"
        >
          {suggestions.map((entry) => (
            <Button
              key={entry.id}
              type="button"
              variant="subtle"
              flexShrink="0"
              minH="touchTarget"
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => submitItem(entry)}
            >
              <Plus size={16} aria-hidden="true" />
              {entry.text}
            </Button>
          ))}
        </Flex>
      )}
      {ITEM_QUANTITY_ENABLED && showQuantity && (
        <Flex id="add-item-quantity" align="center" gap="10px" pb="8px">
          <chakra.label
            htmlFor="add-item-quantity-input"
            fontSize="14px"
            fontWeight="600"
          >
            Množstvo (voliteľné)
          </chakra.label>
          <Input
            id="add-item-quantity-input"
            type="text"
            autoFocus
            value={quantity}
            onChange={handleQuantityChange}
            placeholder="napr. 2 ks"
            enterKeyHint="send"
            h="44px"
            minW="0"
            fontSize="16px"
            borderRadius="10px"
            focusRingColor="terracotta.solid"
            flex="1"
          />
        </Flex>
      )}
      <Flex align="center" gap="8px">
        <VisuallyHidden asChild>
          <chakra.label htmlFor="add-item-text-input">Položka</chakra.label>
        </VisuallyHidden>
        <Input
          ref={inputRef}
          id="add-item-text-input"
          type="text"
          value={text}
          placeholder="Pridať položku…"
          enterKeyHint="send"
          onChange={handleTextChange}
          flex="1 1 auto"
          minW="0"
          h="50px"
          fontSize="16px"
          fontWeight="600"
          bg="bg.muted"
          border="2px solid transparent"
          borderRadius="12px"
          color="fg"
          _focus={{
            borderColor: 'terracotta.solid',
            bg: 'bg.panel',
            outline: 'none',
          }}
        />
        {ITEM_QUANTITY_ENABLED && (
          <IconButton
            type="button"
            variant="ghost"
            aria-expanded={showQuantity}
            aria-controls={showQuantity ? 'add-item-quantity' : undefined}
            aria-label={quantityLabel}
            title={quantityLabel}
            onPointerDown={(event) => event.preventDefault()}
            onClick={toggleQuantity}
            minW="touchTarget"
            minH="touchTarget"
            borderRadius="12px"
            bg={showQuantity ? 'terracotta.subtle' : 'bg.muted'}
            color="fg"
            flexShrink="0"
            _hover={{ bg: 'terracotta.subtle' }}
          >
            {showQuantity ? (
              <X aria-hidden="true" />
            ) : (
              <Hash aria-hidden="true" />
            )}
          </IconButton>
        )}
        <IconButton
          type="submit"
          className="icon-btn"
          aria-label="Pridať"
          onPointerDown={(event) => event.preventDefault()}
          w="50px"
          h="50px"
          minW="50px"
          borderRadius="12px"
          flexShrink="0"
          color="white"
          bg="terracotta.solid"
          boxShadow="accent"
          _hover={{ bg: 'terracotta.emphasized' }}
        >
          <Plus size={22} />
        </IconButton>
      </Flex>
      {error && (
        <Box
          as="p"
          role="alert"
          position="absolute"
          bottom="calc(100% + 8px)"
          left="12px"
          right="12px"
          padding="10px 14px"
          bg="red.subtle"
          border="1px solid rgba(184, 48, 48, 0.15)"
          borderRadius="10px"
          fontSize="14px"
          fontWeight="700"
          color="red.solid"
        >
          Niečo sa pokazilo. Skúste to znova.
        </Box>
      )}
    </chakra.form>
  )
}

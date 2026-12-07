import {
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react'
import type { ItemDetails, ShoppingItem } from './types'

export type EditItemHandler = (
  id: string,
  details: Partial<ItemDetails>,
) => void

export interface UseItemEditFormParams {
  item: ShoppingItem
  onSubmitEdit: EditItemHandler
  onCancelEdit: () => void
}

export interface UseItemEditFormResult {
  initial: ItemDetails
  inputRef: RefObject<HTMLInputElement | null>
  quantityRef: RefObject<HTMLInputElement | null>
  handleEditKeyDown: (event: KeyboardEvent<HTMLFormElement>) => void
  handleEditBlur: (event: FocusEvent<HTMLFormElement>) => void
  handleEditSubmit: (event: FormEvent<HTMLFormElement>) => void
}

// Inline edit form behavior for a row: submit a trimmed non-empty value,
// treat an emptied field as cancel, and let Escape cancel without the
// subsequent blur re-submitting the old value.
export function useItemEditForm({
  item,
  onSubmitEdit,
  onCancelEdit,
}: UseItemEditFormParams): UseItemEditFormResult {
  const inputRef = useRef<HTMLInputElement>(null)
  const quantityRef = useRef<HTMLInputElement>(null)
  const finishedRef = useRef(false)
  const [initial] = useState<ItemDetails>(() => ({
    text: item.text,
    quantity: item.quantity,
  }))

  const trySubmitEdit = () => {
    if (finishedRef.current) {
      return
    }
    finishedRef.current = true
    const text = inputRef.current?.value.trim() ?? ''
    if (!text) {
      onCancelEdit()
      return
    }
    const quantity = quantityRef.current?.value.trim()
    const textChanged = text !== initial.text
    const quantityChanged =
      quantity !== undefined && quantity !== (initial.quantity ?? '')
    if (!textChanged && !quantityChanged) {
      onCancelEdit()
      return
    }
    onSubmitEdit(item.id, {
      ...(textChanged && { text }),
      ...(quantityChanged && { quantity }),
    })
  }

  const handleEditKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Escape') {
      finishedRef.current = true
      onCancelEdit()
    }
  }

  const handleEditBlur = (event: FocusEvent<HTMLFormElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      trySubmitEdit()
    }
  }

  const handleEditSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    trySubmitEdit()
  }

  return {
    initial,
    inputRef,
    quantityRef,
    handleEditKeyDown,
    handleEditBlur,
    handleEditSubmit,
  }
}

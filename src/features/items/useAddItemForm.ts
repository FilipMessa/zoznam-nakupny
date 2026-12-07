import type { PurchaseMemoryEntry } from './types'
import {
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type RefObject,
} from 'react'

export type AddItemHandler = (
  item: string | PurchaseMemoryEntry,
  quantity?: string,
) => void

export interface UseAddItemFormResult {
  text: string
  quantity: string
  showQuantity: boolean
  suggestions: PurchaseMemoryEntry[]
  handleTextChange: (event: ChangeEvent<HTMLInputElement>) => void
  handleQuantityChange: (event: ChangeEvent<HTMLInputElement>) => void
  toggleQuantity: () => void
  inputRef: RefObject<HTMLInputElement | null>
  submitItem: (item: string | PurchaseMemoryEntry) => void
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void
}

// Rapid-entry submit gate: a non-empty trimmed value clears the field and
// submits; an empty submit just refocuses the input so the keyboard stays up.
// `suggest` (usePurchaseSuggestions) turns the typed text into suggestions.
export function useAddItemForm(
  onSubmit: AddItemHandler,
  suggest: (text: string) => PurchaseMemoryEntry[],
): UseAddItemFormResult {
  const [text, setText] = useState('')
  const [quantity, setQuantity] = useState('')
  const [showQuantity, setShowQuantity] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleTextChange = (event: ChangeEvent<HTMLInputElement>) => {
    setText(event.target.value)
  }

  const handleQuantityChange = (event: ChangeEvent<HTMLInputElement>) => {
    setQuantity(event.target.value)
  }

  const toggleQuantity = () => {
    setShowQuantity(!showQuantity)
    if (showQuantity) {
      setQuantity('')
      inputRef.current?.focus()
    }
  }

  const submitItem = (item: string | PurchaseMemoryEntry) => {
    const value = typeof item === 'string' ? item.trim() : item
    if (value === '') {
      inputRef.current?.focus()
      return
    }
    setText('')
    setQuantity('')
    setShowQuantity(false)
    inputRef.current?.focus()
    onSubmit(value, quantity.trim() || undefined)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    submitItem(text)
  }

  return {
    submitItem,
    text,
    quantity,
    showQuantity,
    suggestions: suggest(text),
    handleTextChange,
    handleQuantityChange,
    toggleQuantity,
    inputRef,
    handleSubmit,
  }
}

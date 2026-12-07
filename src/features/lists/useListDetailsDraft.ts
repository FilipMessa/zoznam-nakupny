import { useState, type ChangeEvent, type FormEvent } from 'react'
import { changedListDetails, validateListName } from './listService'
import type { ListColorName, ListDetails, ListIconName } from './types'

export type ListDetailsDraftParams = { pending: boolean } & (
  | {
      initialDetails?: undefined
      onSubmit: (details: ListDetails) => void
    }
  | {
      initialDetails: ListDetails
      onSubmit: (details: Partial<ListDetails>) => void
    }
)

export function useListDetailsDraft(form: ListDetailsDraftParams) {
  const [initial] = useState<ListDetails>(() => ({
    name: form.initialDetails?.name ?? '',
    color: form.initialDetails?.color,
    icon: form.initialDetails?.icon,
  }))
  const [draft, setDraft] = useState(initial)
  const name = validateListName(draft.name)
  const changes = changedListDetails(initial, draft)
  const submitDisabled =
    form.pending || !name.ok || Object.keys(changes).length === 0

  const handleNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    setDraft({ ...draft, name: event.target.value })
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitDisabled) {
      return
    }
    if (form.initialDetails) {
      form.onSubmit(changes)
    } else {
      form.onSubmit({ ...changes, name: name.name })
    }
  }

  const selectColor = (color: ListColorName | null) => {
    setDraft({ ...draft, color })
  }

  const selectIcon = (icon: ListIconName | null) => {
    setDraft({ ...draft, icon })
  }

  return {
    draft,
    selectColor,
    selectIcon,
    handleNameChange,
    submitDisabled,
    handleSubmit,
  }
}

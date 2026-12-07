import type { ListColorName, ListDetails } from './types'

export const DEFAULT_LIST_ICON = 'basket'

export type ValidateListNameResult = { ok: true; name: string } | { ok: false }

export function validateListName(name: string): ValidateListNameResult {
  const trimmed = name.trim()
  if (trimmed.length === 0) {
    return { ok: false }
  }
  return { ok: true, name: trimmed }
}

export function changedListDetails(
  initial: ListDetails,
  draft: ListDetails,
): Partial<ListDetails> {
  const name = draft.name.trim()
  const initialIcon =
    initial.icon === undefined ? DEFAULT_LIST_ICON : initial.icon
  const draftIcon = draft.icon === undefined ? DEFAULT_LIST_ICON : draft.icon
  return {
    ...(name !== initial.name.trim() && { name }),
    ...((draft.color ?? null) !== (initial.color ?? null) && {
      color: draft.color ?? null,
    }),
    ...(draftIcon !== initialIcon && { icon: draftIcon }),
  }
}

export const listColors = {
  neutral: { label: 'Neutrálna', solid: 'fg.muted', subtle: 'bg.muted' },
  sage: { label: 'Zelená', solid: 'sage.solid', subtle: 'sage.subtle' },
  blue: { label: 'Modrá', solid: 'blue.solid', subtle: 'blue.subtle' },
  plum: { label: 'Fialová', solid: 'plum.solid', subtle: 'plum.subtle' },
  teal: { label: 'Tyrkysová', solid: 'teal.solid', subtle: 'teal.subtle' },
  amber: { label: 'Okrová', solid: 'amber.solid', subtle: 'amber.subtle' },
  rose: { label: 'Ružová', solid: 'rose.solid', subtle: 'rose.subtle' },
} as const satisfies Record<
  ListColorName,
  { label: string; solid: string; subtle: string }
>

export const LIST_COLOR_PALETTE = [
  'blue',
  'plum',
  'teal',
  'amber',
  'rose',
  'sage',
  'sky',
  'mauve',
] as const

export interface ListColor {
  solid: string
  subtle: string
}

function hashString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

export function listColorFor(listId: string): ListColor {
  const hue = LIST_COLOR_PALETTE[hashString(listId) % LIST_COLOR_PALETTE.length]
  return { solid: `${hue}.solid`, subtle: `${hue}.subtle` }
}

export function resolveListColor(
  color: ListColorName | null | undefined,
  listId?: string,
): ListColor {
  if (color && Object.hasOwn(listColors, color)) {
    return listColors[color]
  }
  return listId ? listColorFor(listId) : listColors.neutral
}

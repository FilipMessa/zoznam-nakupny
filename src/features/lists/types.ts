import type { Timestamp } from 'firebase/firestore'

export type ListColorName =
  'neutral' | 'sage' | 'blue' | 'plum' | 'teal' | 'amber' | 'rose'
export type ListIconName =
  | 'basket'
  | 'spray'
  | 'home'
  | 'cooking'
  | 'paw'
  | 'list'
  | 'apple'
  | 'coffee'
  | 'baby'
  | 'wrench'
  | 'gift'
  | 'backpack'
  | 'carrot'
  | 'milk'
  | 'croissant'
  | 'soap'
  | 'bath'
  | 'pill'
  | 'medical-cross'
  | 'first-aid-kit'
  | 'christmas-tree'
  | 'snowflake'
  | 'candy-cane'

export interface ListDetails {
  name: string
  color?: ListColorName | null
  icon?: ListIconName | null
}

export interface ShoppingList extends ListDetails {
  id: string
  createdAt: Timestamp
  createdBy: string
  /** Client-only: true while this list's latest write hasn't reached the
   * server yet. Never persisted to Firestore. */
  pendingSync?: boolean
}

/** Why saving list details failed (shown by ListDetailsForm). */
export type ListDetailsFormError = 'invalid-name' | 'unknown'

import type { DocumentData, Timestamp } from 'firebase/firestore'

export type ShoppingItemStatus = 'active' | 'done'

/** Why adding an item failed (shown by AddItemForm). */
export type AddItemError = 'unknown'

/** `committed` is only there for an offline move: the write is already in
 * the local cache and this is what waits for the server. */
export type MoveItemResult =
  | { ok: true; committed?: Promise<void> }
  | { ok: false; reason: 'source-missing' | 'dest-list-missing' }

/** An Item deleted by clearing the Done section, kept whole (its raw
 * document data, timestamps included) so the undo can write it back exactly
 * as it was. */
export interface DeletedItem {
  id: string
  data: DocumentData
}

/** What clearDoneItems deleted from one List. `committed` settles when the
 * server has acknowledged the deletion -- offline only on reconnect, so
 * nothing the user sees should wait for it. */
export interface ClearedDoneItems {
  listId: string
  items: DeletedItem[]
  committed: Promise<void>
}

/** The outcome of writing deleted Items back (restoreDeletedItems). */
export type RestoreItemsResult =
  { ok: true; committed: Promise<void> } | { ok: false; reason: 'list-missing' }

export interface ItemDetails {
  text: string
  quantity?: string
}

export interface ShoppingItem extends ItemDetails {
  id: string
  status: ShoppingItemStatus
  activeOrder: number | null
  completedAt: Timestamp | null
  completedBy: string | null
  createdAt: Timestamp
  createdByName?: string
  createdBy: string
  updatedAt: Timestamp
  /** Client-only: true while this item's latest write hasn't reached the
   * server yet. Never persisted to Firestore. */
  pendingSync?: boolean
}

/** A ShoppingItem in the active section, which always has a position. */
export type ActiveItem = ShoppingItem & { activeOrder: number }

/** One entry of the Family's Purchase Memory (CONTEXT.md,
 * docs/adr/0004-purchase-memory-catalog.md): a normalized Item name someone
 * has bought, with how often and when. The doc id is
 * `purchaseMemoryEntryId(purchaseKey(text))`. */
export interface PurchaseMemoryEntry {
  id: string
  /** The most recently used spelling. */
  text: string
  purchaseCount: number
  /** null while a check-off's serverTimestamp() hasn't been resolved yet. */
  lastPurchasedAt: Timestamp | null
  /** Purchases per List id; a deleted List's count simply stays. */
  countByList: Record<string, number>
  /** Client-only, see ShoppingItem.pendingSync. */
  pendingSync?: boolean
}

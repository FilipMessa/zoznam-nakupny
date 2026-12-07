import {
  collection,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  setDoc,
  deleteDoc,
  deleteField,
  increment,
  where,
  writeBatch,
  type DocumentReference,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { createSnapshotMapper } from '@/lib/snapshotMapper'
import { chunk, MAX_BATCH_WRITES } from '@/lib/batchChunks'
import {
  itemsCollectionPath,
  LISTS_COLLECTION_PATH,
  PURCHASE_MEMORY_COLLECTION_PATH,
} from '@/lib/firestorePaths'
import {
  completeItemPatch,
  restoreItemPatch,
  nextActiveOrder,
  purchaseKey,
  purchaseMemoryEntryId,
  validateItemText,
} from './itemService'
import type {
  ClearedDoneItems,
  DeletedItem,
  ItemDetails,
  MoveItemResult,
  PurchaseMemoryEntry,
  RestoreItemsResult,
  ShoppingItem,
} from './types'

export interface ItemAuthor {
  uid: string
  displayName?: string | null
}

// Realtime subscription to a List's Items, oldest first. Calls `onNext` on
// every snapshot (including metadata-only ones, hence
// `includeMetadataChanges`) with the items and their cache status -- see
// createSnapshotMapper for the pendingSync stamp and reference stability.
export function subscribeItems(
  listId: string,
  onNext: (items: ShoppingItem[], fromCache: boolean) => void,
  firestore: Firestore = db,
): Unsubscribe {
  const itemsQuery = query(
    collection(firestore, itemsCollectionPath(listId)),
    orderBy('createdAt', 'asc'),
  )
  const mapSnapshot = createSnapshotMapper<ShoppingItem>()

  return onSnapshot(
    itemsQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      onNext(mapSnapshot(snapshot), snapshot.metadata.fromCache)
    },
  )
}

// Realtime subscription to the whole Purchase Memory (ADR 0004), in no
// particular order -- purchaseSuggestions ranks it. Same snapshot mapping as
// subscribeItems: a pending check-off shows up at once, with a null
// lastPurchasedAt until the server time is known.
export function subscribePurchaseMemory(
  onNext: (entries: PurchaseMemoryEntry[]) => void,
  firestore: Firestore = db,
): Unsubscribe {
  const mapSnapshot = createSnapshotMapper<PurchaseMemoryEntry>()

  return onSnapshot(
    collection(firestore, PURCHASE_MEMORY_COLLECTION_PATH),
    { includeMetadataChanges: true },
    (snapshot) => {
      onNext(mapSnapshot(snapshot))
    },
  )
}

export async function addItem(
  listId: string,
  details: ItemDetails,
  author: ItemAuthor,
  activeItems: ShoppingItem[],
  firestore: Firestore = db,
): Promise<string> {
  const result = validateItemText(details.text)
  if (!result.ok) {
    throw new Error('invalid-item-text')
  }

  const quantity = details.quantity?.trim()
  const itemRef = doc(collection(firestore, itemsCollectionPath(listId)))
  await setDoc(itemRef, {
    text: result.text,
    ...(quantity && { quantity }),
    status: 'active',
    activeOrder: nextActiveOrder(activeItems),
    completedAt: null,
    completedBy: null,
    createdBy: author.uid,
    ...(author.displayName?.trim() && {
      createdByName: author.displayName.trim(),
    }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })

  return itemRef.id
}

// Checks an Item off and counts the purchase in the Purchase Memory, in one
// batch so the two can't diverge, and offline the batch simply queues
// (ADR 0004). `text` is the Item's current text, which picks the entry and
// becomes its displayed spelling. The counts are increment()s, so two
// Members checking off the same name at once both count. Nothing ever
// decrements them: unchecking, deleting and clearing leave the entry alone.
export async function checkItem(
  listId: string,
  itemId: string,
  text: string,
  completedBy: string,
  firestore: Firestore = db,
): Promise<void> {
  const batch = writeBatch(firestore)
  batch.update(
    doc(firestore, itemsCollectionPath(listId), itemId),
    completeItemPatch(completedBy, serverTimestamp()),
  )
  const key = purchaseKey(text)
  // Only a hand-edited blank Item has no key; it isn't worth remembering.
  if (key !== '') {
    batch.set(
      doc(
        firestore,
        PURCHASE_MEMORY_COLLECTION_PATH,
        purchaseMemoryEntryId(key),
      ),
      {
        text: text.trim(),
        purchaseCount: increment(1),
        lastPurchasedAt: serverTimestamp(),
        countByList: { [listId]: increment(1) },
      },
      { merge: true },
    )
  }
  await batch.commit()
}

export async function uncheckItem(
  listId: string,
  itemId: string,
  activeItems: ShoppingItem[],
  firestore: Firestore = db,
): Promise<void> {
  const itemRef = doc(firestore, itemsCollectionPath(listId), itemId)
  await updateDoc(
    itemRef,
    restoreItemPatch(nextActiveOrder(activeItems), serverTimestamp()),
  )
}

// Brings a done Item back from the Done section because a Member picked its
// suggestion: like uncheckItem, plus the Member who added it now becomes its
// author. An omitted quantity preserves the saved value; an empty input
// clears it when the Member re-adds the Item with quantity entry enabled.
export async function readdPurchasedItem(
  listId: string,
  itemId: string,
  author: ItemAuthor,
  activeItems: ShoppingItem[],
  quantity: string | undefined,
  firestore: Firestore = db,
): Promise<void> {
  const itemRef = doc(firestore, itemsCollectionPath(listId), itemId)
  await updateDoc(itemRef, {
    ...restoreItemPatch(nextActiveOrder(activeItems), serverTimestamp()),
    createdBy: author.uid,
    createdByName: author.displayName?.trim() || deleteField(),
    ...(quantity !== undefined && {
      quantity: quantity.trim() || deleteField(),
    }),
  })
}

export async function editItem(
  listId: string,
  itemId: string,
  details: Partial<ItemDetails>,
  firestore: Firestore = db,
): Promise<void> {
  const result =
    details.text === undefined ? undefined : validateItemText(details.text)
  if (result && !result.ok) {
    throw new Error('invalid-item-text')
  }

  const itemRef = doc(firestore, itemsCollectionPath(listId), itemId)
  await updateDoc(itemRef, {
    ...(result && { text: result.text }),
    ...(details.quantity !== undefined && {
      quantity: details.quantity.trim() || deleteField(),
    }),
    updatedAt: serverTimestamp(),
  })
}

export async function reorderItem(
  listId: string,
  itemId: string,
  activeOrder: number,
  firestore: Firestore = db,
): Promise<void> {
  const itemRef = doc(firestore, itemsCollectionPath(listId), itemId)
  await updateDoc(itemRef, {
    activeOrder,
    updatedAt: serverTimestamp(),
  })
}

export async function deleteItem(
  listId: string,
  itemId: string,
  firestore: Firestore = db,
): Promise<void> {
  const itemRef = doc(firestore, itemsCollectionPath(listId), itemId)
  await deleteDoc(itemRef)
}

// Deletes a List's done Items and returns them whole, so the caller can offer
// to bring them back (restoreDeletedItems). The list is read with getDocs,
// which falls back to the local cache offline, so the returned promise
// settles without the server; `committed` is what waits for it. Every chunk
// is queued at once (offline, writes queue in order anyway) rather than
// awaited one by one, which offline would hold back all but the first.
export async function clearDoneItems(
  listId: string,
  firestore: Firestore = db,
): Promise<ClearedDoneItems> {
  const doneQuery = query(
    collection(firestore, itemsCollectionPath(listId)),
    where('status', '==', 'done'),
  )
  const snapshot = await getDocs(doneQuery)

  // Chunked like deleteList: months of an uncleared Done section can exceed one
  // batch's write limit.
  const commits = chunk(snapshot.docs, MAX_BATCH_WRITES).map((docs) => {
    const batch = writeBatch(firestore)
    for (const itemDoc of docs) {
      batch.delete(itemDoc.ref)
    }
    return batch.commit()
  })

  return {
    listId,
    // 'estimate' so an Item created a moment ago, offline, still has its
    // createdAt rather than a null that would be written back.
    items: snapshot.docs.map((itemDoc) => ({
      id: itemDoc.id,
      data: itemDoc.data({ serverTimestamps: 'estimate' }),
    })),
    committed: Promise.all(commits).then(() => undefined),
  }
}

// Writes Items deleted by clearDoneItems back under the same ids with the data
// they had. If the List is gone meanwhile (another Member deleted it) nothing
// is written, since ADR 0001's cascade delete would never clean up Items
// recreated under a deleted List. The List is read with getDoc (cache offline)
// and the write is a plain batch, not a transaction, because a transaction
// can't run offline; the sliver between the check and the write is accepted.
// Like clearDoneItems, resolves without waiting for the server.
export async function restoreDeletedItems(
  listId: string,
  items: DeletedItem[],
  firestore: Firestore = db,
): Promise<RestoreItemsResult> {
  const listSnap = await getDoc(doc(firestore, LISTS_COLLECTION_PATH, listId))
  if (!listSnap.exists()) {
    return { ok: false, reason: 'list-missing' }
  }

  const commits = chunk(items, MAX_BATCH_WRITES).map((part) => {
    const batch = writeBatch(firestore)
    for (const { id, data } of part) {
      batch.set(doc(firestore, itemsCollectionPath(listId), id), data)
    }
    return batch.commit()
  })

  return { ok: true, committed: Promise.all(commits).then(() => undefined) }
}

// Moves an Item to a different List, preserving its identity (same doc id,
// same createdBy/createdAt) -- this is a move, not a re-creation. There is
// no `listId` field on ShoppingItem (list membership is purely the
// subcollection path), so a cross-list move is unavoidably delete-in-source
// + create-in-dest.
//
// Deliberately a runTransaction, not writeBatch like every other multi-op
// write in this file (clearDoneItems above, listApi.ts's deleteList).
// A plain batch has two race windows this operation can actually hit:
//   1. Two members move the same item to two different lists at once --
//      deleteDoc is idempotent and the two set()s land on different
//      collection paths, so both batches would succeed independently,
//      silently duplicating the item across two lists.
//   2. A member moves an item into a list another member deletes at the
//      same moment -- ADR 0001's cascade delete only touches items that
//      existed at delete time, so a plain batch would resurrect an item
//      under a now-gone list path, invisible forever.
// Re-checking both the source item and the dest list still exist inside the
// transaction closes both races; on failure we return a typed result
// instead of throwing, since a concurrent move/delete elsewhere is an
// expected, recoverable outcome, not an application error.
export async function moveItemToList(
  sourceListId: string,
  destListId: string,
  item: ShoppingItem,
  destActiveOrder: number,
  firestore: Firestore = db,
): Promise<MoveItemResult> {
  const sourceItemRef = doc(
    firestore,
    itemsCollectionPath(sourceListId),
    item.id,
  )
  const destListRef = doc(firestore, LISTS_COLLECTION_PATH, destListId)
  const destItemRef = doc(firestore, itemsCollectionPath(destListId), item.id)

  return runTransaction(firestore, async (transaction) => {
    const sourceSnap = await transaction.get(sourceItemRef)
    if (!sourceSnap.exists()) {
      return { ok: false, reason: 'source-missing' }
    }

    const destListSnap = await transaction.get(destListRef)
    if (!destListSnap.exists()) {
      return { ok: false, reason: 'dest-list-missing' }
    }

    transaction.delete(sourceItemRef)
    transaction.set(
      destItemRef,
      movedItemData(sourceSnap.data() as ItemDetails, item, destActiveOrder),
    )

    return { ok: true }
  })
}

// The offline counterpart of moveItemToList: transactions need the server,
// so this checks the same two things against the local cache and queues a
// plain batch. It resolves without the server (`committed` waits for it),
// like every other offline write. The price is ADR 0003's race protection:
// a move queued offline is applied as-is on reconnect, whatever other
// Members did meanwhile.
export async function moveItemToListOffline(
  sourceListId: string,
  destListId: string,
  item: ShoppingItem,
  destActiveOrder: number,
  firestore: Firestore = db,
): Promise<MoveItemResult> {
  const sourceItemRef = doc(
    firestore,
    itemsCollectionPath(sourceListId),
    item.id,
  )
  const destListRef = doc(firestore, LISTS_COLLECTION_PATH, destListId)
  const destItemRef = doc(firestore, itemsCollectionPath(destListId), item.id)

  const sourceSnap = await getCachedDoc(sourceItemRef)
  if (!sourceSnap?.exists()) {
    return { ok: false, reason: 'source-missing' }
  }
  const destListSnap = await getCachedDoc(destListRef)
  if (!destListSnap?.exists()) {
    return { ok: false, reason: 'dest-list-missing' }
  }

  const batch = writeBatch(firestore)
  batch.delete(sourceItemRef)
  batch.set(
    destItemRef,
    movedItemData(sourceSnap.data() as ItemDetails, item, destActiveOrder),
  )
  return { ok: true, committed: batch.commit() }
}

// getDocFromCache rejects for a document the cache has never seen; for the
// move that is the same as "missing".
async function getCachedDoc(ref: DocumentReference) {
  try {
    return await getDocFromCache(ref)
  } catch {
    return null
  }
}

function movedItemData(
  { text, quantity }: ItemDetails,
  item: ShoppingItem,
  destActiveOrder: number,
) {
  return {
    text,
    ...(quantity && { quantity }),
    status: item.status,
    activeOrder: destActiveOrder,
    completedAt: item.completedAt,
    completedBy: item.completedBy,
    createdBy: item.createdBy,
    ...(item.createdByName && { createdByName: item.createdByName }),
    createdAt: item.createdAt,
    updatedAt: serverTimestamp(),
  }
}

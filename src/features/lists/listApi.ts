import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { createSnapshotMapper } from '@/lib/snapshotMapper'
import { chunk, MAX_BATCH_WRITES } from '@/lib/batchChunks'
import {
  itemsCollectionPath,
  LISTS_COLLECTION_PATH,
} from '@/lib/firestorePaths'
import { validateListName } from './listService'
import type { ListDetails, ShoppingList } from './types'

// Realtime subscription to the Family's Lists, oldest first. `onNext` fires on
// every snapshot with the full array, each List stamped with a client-only
// `pendingSync` flag, and unchanged Lists keep a stable object reference (so
// React.memo on AllListsSection isn't defeated whenever some *other* list
// changes).
export function subscribeLists(
  onNext: (lists: ShoppingList[]) => void,
  firestore: Firestore = db,
): Unsubscribe {
  const listsQuery = query(
    collection(firestore, LISTS_COLLECTION_PATH),
    orderBy('createdAt', 'asc'),
  )
  const mapSnapshot = createSnapshotMapper<ShoppingList>()

  return onSnapshot(
    listsQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      onNext(mapSnapshot(snapshot))
    },
  )
}

// Mints a list ID without writing anything -- a plain client-side ref id,
// no network round-trip. Lets useCreateListForm select and display the new
// list immediately, even offline when createList's write isn't acknowledged
// until reconnect, then pass the same id into createList.
export function generateListId(firestore: Firestore = db): string {
  return doc(collection(firestore, LISTS_COLLECTION_PATH)).id
}

export async function createList(
  { name, color, icon }: ListDetails,
  createdBy: string,
  listId: string,
  firestore: Firestore = db,
): Promise<void> {
  const result = validateListName(name)
  if (!result.ok) {
    throw new Error('invalid-list-name')
  }

  const listRef = doc(firestore, LISTS_COLLECTION_PATH, listId)
  await setDoc(listRef, {
    name: result.name,
    ...(color !== undefined && { color }),
    ...(icon !== undefined && { icon }),
    createdBy,
    createdAt: serverTimestamp(),
  })
}

export async function updateList(
  listId: string,
  { name, color, icon }: Partial<ListDetails>,
  firestore: Firestore = db,
): Promise<void> {
  const result = name === undefined ? undefined : validateListName(name)
  if (result && !result.ok) {
    throw new Error('invalid-list-name')
  }

  const changes = {
    ...(result && { name: result.name }),
    ...(color !== undefined && { color }),
    ...(icon !== undefined && { icon }),
  }
  if (Object.keys(changes).length === 0) {
    return
  }

  const listRef = doc(firestore, LISTS_COLLECTION_PATH, listId)
  await updateDoc(listRef, changes)
}

export async function deleteList(
  listId: string,
  firestore: Firestore = db,
): Promise<void> {
  const listRef = doc(firestore, LISTS_COLLECTION_PATH, listId)
  const itemsSnapshot = await getDocs(
    collection(firestore, itemsCollectionPath(listId)),
  )
  const itemRefs = itemsSnapshot.docs.map((itemDoc) => itemDoc.ref)

  const chunks = chunk(itemRefs, MAX_BATCH_WRITES)
  if (chunks.length === 0) {
    chunks.push([])
  }

  for (let i = 0; i < chunks.length; i += 1) {
    const batch = writeBatch(firestore)
    for (const itemRef of chunks[i]) {
      batch.delete(itemRef)
    }
    if (i === chunks.length - 1) {
      batch.delete(listRef)
    }
    await batch.commit()
  }
}

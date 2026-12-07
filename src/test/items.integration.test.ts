import { readFileSync } from 'node:fs'
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app'
import {
  connectAuthEmulator,
  getAuth,
  signInAnonymously,
  signOut,
  type Auth,
} from 'firebase/auth'
import {
  collection,
  connectFirestoreEmulator,
  doc,
  type DocumentData,
  type DocumentSnapshot,
  type Firestore,
  getDoc,
  getDocs,
  getFirestore,
  type QuerySnapshot,
  setDoc,
  Timestamp,
  writeBatch,
  disableNetwork,
  enableNetwork,
} from 'firebase/firestore'
import {
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  describe,
  it,
  expect,
} from 'vitest'
import { FAMILY_ID } from '@/constants/family'
import {
  addItem,
  checkItem,
  uncheckItem,
  deleteItem,
  editItem,
  clearDoneItems,
  restoreDeletedItems,
  moveItemToList,
  moveItemToListOffline,
  readdPurchasedItem,
} from '@/features/items/itemApi'
import { deleteList } from '@/features/lists/listApi'
import {
  purchaseKey,
  purchaseMemoryEntryId,
} from '@/features/items/itemService'
import type { ShoppingItem } from '@/features/items/types'

// Exercises itemApi's addItem/checkItem/uncheckItem/deleteItem/clearDoneItems
// against the real Auth + Firestore emulators using a genuine signed-in
// member client (not an admin bypass), mirroring lists.integration.test.ts
// exactly: this also doubles as proof that firestore.rules' isMember()
// access pattern supports the items subcollection operations. Fixture
// seeding uses withSecurityRulesDisabled, matching lists.integration.test.ts,
// firestore.rules.test.ts, and auth.integration.test.ts, since it writes to
// the same emulator.
let rulesTestEnv: RulesTestEnvironment
let app: FirebaseApp
let auth: Auth
let db: Firestore

beforeAll(async () => {
  rulesTestEnv = await initializeTestEnvironment({
    projectId: 'zoznam-nakupny-rules-test',
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  })

  app = initializeApp({
    apiKey: 'test-api-key',
    projectId: 'zoznam-nakupny-rules-test',
  })
  auth = getAuth(app)
  db = getFirestore(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
})

afterAll(async () => {
  await deleteApp(app)
  await rulesTestEnv.cleanup()
})

beforeEach(async () => {
  await rulesTestEnv.clearFirestore()
})

afterEach(async () => {
  await signOut(auth)
})

async function signInAsMember(): Promise<string> {
  const credential = await signInAnonymously(auth)
  const uid = credential.user.uid
  // Grant membership as admin, bypassing rules, exactly as
  // lists.integration.test.ts, firestore.rules.test.ts and
  // auth.integration.test.ts seed their fixtures.
  await rulesTestEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(
      doc(context.firestore(), `families/${FAMILY_ID}/members`, uid),
      { uid },
    )
  })
  return uid
}

async function seedListAsAdmin(
  listId: string,
  data: { name: string },
): Promise<void> {
  await rulesTestEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(
      doc(context.firestore(), `families/${FAMILY_ID}/lists`, listId),
      data,
    )
  })
}

async function seedItemAsAdmin(
  listId: string,
  itemId: string,
  data: Record<string, unknown>,
): Promise<void> {
  await rulesTestEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(
      doc(
        context.firestore(),
        `families/${FAMILY_ID}/lists/${listId}/items`,
        itemId,
      ),
      data,
    )
  })
}

async function getItemDocAsAdmin(listId: string, itemId: string) {
  let snapshot: DocumentSnapshot<DocumentData> | undefined
  await rulesTestEnv.withSecurityRulesDisabled(async (context) => {
    snapshot = await getDoc(
      doc(
        context.firestore(),
        `families/${FAMILY_ID}/lists/${listId}/items`,
        itemId,
      ),
    )
  })
  if (!snapshot) {
    throw new Error('expected withSecurityRulesDisabled to run its callback')
  }
  return snapshot
}

async function getItemDocsAsAdmin(listId: string) {
  let snapshots: QuerySnapshot<DocumentData> | undefined
  await rulesTestEnv.withSecurityRulesDisabled(async (context) => {
    snapshots = await getDocs(
      collection(
        context.firestore(),
        `families/${FAMILY_ID}/lists/${listId}/items`,
      ),
    )
  })
  if (!snapshots) {
    throw new Error('expected withSecurityRulesDisabled to run its callback')
  }
  return snapshots
}

async function getMemoryEntryAsAdmin(text: string) {
  let snapshot: DocumentSnapshot<DocumentData> | undefined
  await rulesTestEnv.withSecurityRulesDisabled(async (context) => {
    snapshot = await getDoc(
      doc(
        context.firestore(),
        `families/${FAMILY_ID}/purchaseMemory`,
        purchaseMemoryEntryId(purchaseKey(text)),
      ),
    )
  })
  if (!snapshot) {
    throw new Error('expected withSecurityRulesDisabled to run its callback')
  }
  return snapshot
}

async function getMemoryEntriesAsAdmin() {
  let snapshots: QuerySnapshot<DocumentData> | undefined
  await rulesTestEnv.withSecurityRulesDisabled(async (context) => {
    snapshots = await getDocs(
      collection(context.firestore(), `families/${FAMILY_ID}/purchaseMemory`),
    )
  })
  if (!snapshots) {
    throw new Error('expected withSecurityRulesDisabled to run its callback')
  }
  return snapshots
}

function activeItemData(text: string, uid: string, activeOrder = 1) {
  return {
    text,
    status: 'active',
    activeOrder,
    completedAt: null,
    completedBy: null,
    createdBy: uid,
  }
}

function doneItemData(text: string, uid: string) {
  return {
    text,
    status: 'done',
    activeOrder: null,
    completedAt: Timestamp.now(),
    completedBy: uid,
    createdBy: uid,
  }
}

// itemApi's checkItem/uncheckItem take the caller's currently-known
// active items (the same shape useItems() would hand them from its
// onSnapshot listener) so they can compute completeItemPatch/restoreItemPatch
// locally before writing. These convert admin-seeded raw docs into that shape.
function toActiveItem(id: string, data: Record<string, unknown>): ShoppingItem {
  return {
    id,
    text: data.text as string,
    status: 'active',
    activeOrder: Number(data.activeOrder),
    completedAt: null,
    completedBy: null,
    createdAt: data.createdAt as ShoppingItem['createdAt'],
    createdBy: data.createdBy as string,
    updatedAt: data.updatedAt as ShoppingItem['updatedAt'],
  }
}

// Builds a ShoppingItem from the caller's already-subscribed client state.
// It can differ from the current Firestore document during a move.
function makeShoppingItem(
  id: string,
  overrides: Partial<ShoppingItem> = {},
): ShoppingItem {
  const now = Timestamp.now()
  return {
    id,
    text: 'mlieko',
    status: 'active',
    activeOrder: 1,
    completedAt: null,
    completedBy: null,
    createdBy: 'uid-1',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

describe('itemApi (emulator)', () => {
  describe('addItem', () => {
    it('adds the first item to an empty list with activeOrder 1', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })

      await addItem('list-1', { text: 'mlieko' }, { uid }, [], db)

      const itemSnapshots = await getItemDocsAsAdmin('list-1')
      expect(itemSnapshots.size).toBe(1)
      const itemDoc = itemSnapshots.docs[0]
      expect(itemDoc.data().text).toBe('mlieko')
      expect(itemDoc.data()).not.toHaveProperty('quantity')
      expect(itemDoc.data().status).toBe('active')
      expect(itemDoc.data().activeOrder).toBe(1)
      expect(itemDoc.data().createdBy).toBe(uid)
      expect(itemDoc.data().createdAt).toBeTruthy()
      expect(itemDoc.data().completedAt).toBeNull()
      expect(itemDoc.data().completedBy).toBeNull()
    })

    it('computes activeOrder from the current active items', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', {
        text: 'chlieb',
        status: 'active',
        activeOrder: 1,
        completedAt: null,
        completedBy: null,
        createdBy: uid,
      })
      const existingActive = [
        toActiveItem('item-1', { text: 'chlieb', activeOrder: 1 }),
      ]

      await addItem(
        'list-1',
        { text: 'vajcia', quantity: '  6 ks  ' },
        { uid },
        existingActive,
        db,
      )

      const itemSnapshots = await getItemDocsAsAdmin('list-1')
      const added = itemSnapshots.docs.find((d) => d.data().text === 'vajcia')
      expect(added?.data().activeOrder).toBe(2)
      expect(added?.data().quantity).toBe('6 ks')
    })
  })

  describe('checkItem', () => {
    it('marks an active item done and stamps completedAt/completedBy', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', {
        text: 'mlieko',
        status: 'active',
        activeOrder: 1,
        completedAt: null,
        completedBy: null,
        createdBy: uid,
      })

      await checkItem('list-1', 'item-1', 'mlieko', uid, db)

      const itemDoc = await getItemDocAsAdmin('list-1', 'item-1')
      expect(itemDoc.data()?.status).toBe('done')
      expect(itemDoc.data()?.completedAt).toBeTruthy()
      expect(itemDoc.data()?.completedBy).toBe(uid)
    })
  })

  describe('uncheckItem', () => {
    it('restores a done item to active, ordered after the current active max, and clears completedAt/completedBy', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', {
        text: 'chlieb',
        status: 'active',
        activeOrder: 3,
        completedAt: null,
        completedBy: null,
        createdBy: uid,
      })
      await seedItemAsAdmin('list-1', 'item-2', {
        text: 'mlieko',
        status: 'done',
        activeOrder: null,
        completedAt: null,
        completedBy: uid,
        createdBy: uid,
      })
      const existingActive = [
        toActiveItem('item-1', { text: 'chlieb', activeOrder: 3 }),
      ]

      await uncheckItem('list-1', 'item-2', existingActive, db)

      const itemDoc = await getItemDocAsAdmin('list-1', 'item-2')
      expect(itemDoc.data()?.status).toBe('active')
      expect(itemDoc.data()?.activeOrder).toBeGreaterThan(3)
      expect(itemDoc.data()?.completedAt).toBeNull()
      expect(itemDoc.data()?.completedBy).toBeNull()
    })
  })

  describe('editItem', () => {
    it('trims and saves the new text, stamping updatedAt', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', {
        text: 'mlieko',
        status: 'active',
        activeOrder: 1,
        completedAt: null,
        completedBy: null,
        createdBy: uid,
      })

      await editItem(
        'list-1',
        'item-1',
        { text: '  plnotučné mlieko  ', quantity: '  2 l  ' },
        db,
      )

      const itemDoc = await getItemDocAsAdmin('list-1', 'item-1')
      expect(itemDoc.data()?.text).toBe('plnotučné mlieko')
      expect(itemDoc.data()?.quantity).toBe('2 l')

      await editItem('list-1', 'item-1', { quantity: '  ' }, db)
      const edited = await getItemDocAsAdmin('list-1', 'item-1')
      expect(edited.data()?.text).toBe('plnotučné mlieko')
      expect(edited.data()).not.toHaveProperty('quantity')
      expect(itemDoc.data()?.updatedAt).toBeTruthy()
    })

    it('rejects empty-after-trim text without writing', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', {
        text: 'mlieko',
        status: 'active',
        activeOrder: 1,
        completedAt: null,
        completedBy: null,
        createdBy: uid,
      })

      await expect(
        editItem('list-1', 'item-1', { text: '   ' }, db),
      ).rejects.toThrow('invalid-item-text')

      const itemDoc = await getItemDocAsAdmin('list-1', 'item-1')
      expect(itemDoc.data()?.text).toBe('mlieko')
    })
  })

  describe('deleteItem', () => {
    it('deletes a single done item without touching others', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', {
        text: 'mlieko',
        status: 'done',
        activeOrder: null,
        completedAt: null,
        completedBy: uid,
        createdBy: uid,
      })
      await seedItemAsAdmin('list-1', 'item-2', {
        text: 'chlieb',
        status: 'active',
        activeOrder: 1,
        completedAt: null,
        completedBy: null,
        createdBy: uid,
      })

      await deleteItem('list-1', 'item-1', db)

      const itemSnapshots = await getItemDocsAsAdmin('list-1')
      expect(itemSnapshots.size).toBe(1)
      expect(itemSnapshots.docs[0].id).toBe('item-2')
    })
  })

  describe('clearDoneItems', () => {
    it('removes every done item and leaves active items untouched', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', {
        text: 'mlieko',
        status: 'done',
        activeOrder: null,
        completedAt: null,
        completedBy: uid,
        createdBy: uid,
      })
      await seedItemAsAdmin('list-1', 'item-2', {
        text: 'vajcia',
        status: 'done',
        activeOrder: null,
        completedAt: null,
        completedBy: uid,
        createdBy: uid,
      })
      await seedItemAsAdmin('list-1', 'item-3', {
        text: 'chlieb',
        status: 'active',
        activeOrder: 1,
        completedAt: null,
        completedBy: null,
        createdBy: uid,
      })

      await (
        await clearDoneItems('list-1', db)
      ).committed

      const itemSnapshots = await getItemDocsAsAdmin('list-1')
      expect(itemSnapshots.size).toBe(1)
      expect(itemSnapshots.docs[0].id).toBe('item-3')
    })

    it('supports a list with no done items (no-op)', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', {
        text: 'chlieb',
        status: 'active',
        activeOrder: 1,
        completedAt: null,
        completedBy: null,
        createdBy: uid,
      })

      await (
        await clearDoneItems('list-1', db)
      ).committed

      const itemSnapshots = await getItemDocsAsAdmin('list-1')
      expect(itemSnapshots.size).toBe(1)
    })
    it('returns the deleted items whole, one per done item', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', doneItemData('mlieko', uid))
      await seedItemAsAdmin('list-1', 'item-2', activeItemData('chlieb', uid))

      const result = await clearDoneItems('list-1', db)
      await result.committed

      expect(result.listId).toBe('list-1')
      expect(result.items).toHaveLength(1)
      expect(result.items[0]).toMatchObject({
        id: 'item-1',
        data: { text: 'mlieko', status: 'done', completedBy: uid },
      })
    })

    it('returns nothing for a list with no done items', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', activeItemData('chlieb', uid))

      const result = await clearDoneItems('list-1', db)
      await result.committed

      expect(result.items).toEqual([])
    })
  })

  describe('restoreDeletedItems', () => {
    it('re-creates cleared items exactly as they were', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      const createdAt = Timestamp.fromMillis(1_700_000_000_000)
      const completedAt = Timestamp.fromMillis(1_700_000_500_000)
      const updatedAt = Timestamp.fromMillis(1_700_000_600_000)
      await seedItemAsAdmin('list-1', 'item-1', {
        text: 'mlieko',
        quantity: '2 l',
        status: 'done',
        activeOrder: null,
        completedAt,
        completedBy: 'someone-else',
        createdBy: uid,
        createdByName: 'Jana',
        createdAt,
        updatedAt,
      })
      await seedItemAsAdmin('list-1', 'item-2', doneItemData('vajcia', uid))
      await seedItemAsAdmin('list-1', 'item-3', activeItemData('chlieb', uid))
      const before = await getItemDocsAsAdmin('list-1')
      const originals = new Map(before.docs.map((d) => [d.id, d.data()]))

      const cleared = await clearDoneItems('list-1', db)
      await cleared.committed
      expect((await getItemDocsAsAdmin('list-1')).size).toBe(1)
      const restored = await restoreDeletedItems('list-1', cleared.items, db)
      expect(restored.ok).toBe(true)
      if (restored.ok) {
        await restored.committed
      }

      const after = await getItemDocsAsAdmin('list-1')
      expect(after.size).toBe(3)
      for (const d of after.docs) {
        expect(d.data()).toEqual(originals.get(d.id))
      }
      expect((await getItemDocAsAdmin('list-1', 'item-1')).data()).toEqual({
        text: 'mlieko',
        quantity: '2 l',
        status: 'done',
        activeOrder: null,
        completedAt,
        completedBy: 'someone-else',
        createdBy: uid,
        createdByName: 'Jana',
        createdAt,
        updatedAt,
      })
    })

    it('writes nothing when the list was deleted meanwhile', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', doneItemData('mlieko', uid))
      const cleared = await clearDoneItems('list-1', db)
      await cleared.committed
      await deleteList('list-1', db)

      const restored = await restoreDeletedItems('list-1', cleared.items, db)

      expect(restored).toEqual({ ok: false, reason: 'list-missing' })
      expect((await getItemDocsAsAdmin('list-1')).size).toBe(0)
    })

    it('leaves the Purchase Memory alone, like clearing does', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', activeItemData('mlieko', uid))
      await checkItem('list-1', 'item-1', 'mlieko', uid, db)
      const before = (await getMemoryEntryAsAdmin('mlieko')).data()

      const cleared = await clearDoneItems('list-1', db)
      await cleared.committed
      const restored = await restoreDeletedItems('list-1', cleared.items, db)
      if (restored.ok) {
        await restored.committed
      }

      expect((await getMemoryEntryAsAdmin('mlieko')).data()).toEqual(before)
    })

    it('restores more items than fit in one batch', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await rulesTestEnv.withSecurityRulesDisabled(async (context) => {
        const adminDb = context.firestore()
        for (let start = 0; start < 501; start += 250) {
          const batch = writeBatch(adminDb)
          for (let i = start; i < Math.min(start + 250, 501); i += 1) {
            batch.set(
              doc(adminDb, `families/${FAMILY_ID}/lists/list-1/items`, `d${i}`),
              doneItemData(`vec ${i}`, uid),
            )
          }
          await batch.commit()
        }
      })

      const cleared = await clearDoneItems('list-1', db)
      await cleared.committed
      expect((await getItemDocsAsAdmin('list-1')).size).toBe(0)
      const restored = await restoreDeletedItems('list-1', cleared.items, db)
      if (restored.ok) {
        await restored.committed
      }

      expect((await getItemDocsAsAdmin('list-1')).size).toBe(501)
    })
  })

  describe('moveItemToList', () => {
    it('moves the item to the destination list, preserving identity, and returns ok', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedListAsAdmin('list-2', { name: 'Household' })
      const createdAt = Timestamp.now()
      await seedItemAsAdmin('list-1', 'item-1', {
        text: 'mlieko',
        quantity: '0,5 l',
        status: 'active',
        activeOrder: 1,
        completedAt: null,
        completedBy: null,
        createdBy: uid,
        createdAt,
        updatedAt: createdAt,
      })
      const item = makeShoppingItem('item-1', {
        createdBy: uid,
        createdAt,
        updatedAt: createdAt,
      })

      const result = await moveItemToList('list-1', 'list-2', item, 1, db)

      expect(result).toEqual({ ok: true })
      const sourceDocs = await getItemDocsAsAdmin('list-1')
      expect(sourceDocs.size).toBe(0)
      const destDoc = await getItemDocAsAdmin('list-2', 'item-1')
      expect(destDoc.exists()).toBe(true)
      expect(destDoc.data()?.text).toBe('mlieko')
      expect(destDoc.data()?.quantity).toBe('0,5 l')
      expect(destDoc.data()?.createdBy).toBe(uid)
      expect(destDoc.data()?.activeOrder).toBe(1)
      expect(destDoc.data()?.updatedAt).toBeTruthy()
    })

    it('returns source-missing and writes nothing when the source item no longer exists', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedListAsAdmin('list-2', { name: 'Household' })
      // item-1 deliberately never seeded into list-1 -- simulates another
      // member having already moved/deleted it before this move commits.
      const item = makeShoppingItem('item-1', { createdBy: uid })

      const result = await moveItemToList('list-1', 'list-2', item, 1, db)

      expect(result).toEqual({ ok: false, reason: 'source-missing' })
      const destDocs = await getItemDocsAsAdmin('list-2')
      expect(destDocs.size).toBe(0)
    })

    it('returns dest-list-missing and leaves the source item untouched when the dest list no longer exists', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      // list-2 deliberately never seeded -- simulates it being deleted
      // (cascade-deleting its items, per ADR 0001) mid-drag.
      const createdAt = Timestamp.now()
      await seedItemAsAdmin('list-1', 'item-1', {
        text: 'mlieko',
        status: 'active',
        activeOrder: 1,
        completedAt: null,
        completedBy: null,
        createdBy: uid,
        createdAt,
        updatedAt: createdAt,
      })
      const item = makeShoppingItem('item-1', {
        createdBy: uid,
        createdAt,
        updatedAt: createdAt,
      })

      const result = await moveItemToList('list-1', 'list-2', item, 1, db)

      expect(result).toEqual({ ok: false, reason: 'dest-list-missing' })
      const sourceDoc = await getItemDocAsAdmin('list-1', 'item-1')
      expect(sourceDoc.exists()).toBe(true)
    })
  })

  describe('moveItemToListOffline', () => {
    async function seedMovableItem(uid: string) {
      const createdAt = Timestamp.now()
      await seedItemAsAdmin('list-1', 'item-1', {
        text: 'mlieko',
        quantity: '0,5 l',
        status: 'active',
        activeOrder: 1,
        completedAt: null,
        completedBy: null,
        createdBy: uid,
        createdAt,
        updatedAt: createdAt,
      })
      return makeShoppingItem('item-1', {
        createdBy: uid,
        createdAt,
        updatedAt: createdAt,
      })
    }

    // The app's listeners keep both documents in the cache; here a plain
    // read does the same before the network goes away.
    // The client (and its cache) is shared by the whole suite, so the
    // "missing" cases below use ids no other test reads.
    async function cacheThenGoOffline(paths: string[]) {
      for (const path of paths) {
        await getDoc(doc(db, path))
      }
      await disableNetwork(db)
    }

    afterEach(async () => {
      await enableNetwork(db)
    })

    it('moves the item from the cache without the server and syncs on reconnect', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedListAsAdmin('list-2', { name: 'Household' })
      const item = await seedMovableItem(uid)
      await cacheThenGoOffline([
        `families/${FAMILY_ID}/lists/list-1/items/item-1`,
        `families/${FAMILY_ID}/lists/list-2`,
      ])

      const result = await moveItemToListOffline(
        'list-1',
        'list-2',
        item,
        4,
        db,
      )

      expect(result.ok).toBe(true)
      // Still only local: the server has not seen the move yet.
      expect((await getItemDocAsAdmin('list-1', 'item-1')).exists()).toBe(true)

      await enableNetwork(db)
      await (result.ok ? result.committed : undefined)

      expect((await getItemDocsAsAdmin('list-1')).size).toBe(0)
      const destDoc = await getItemDocAsAdmin('list-2', 'item-1')
      expect(destDoc.data()).toMatchObject({
        text: 'mlieko',
        quantity: '0,5 l',
        createdBy: uid,
        activeOrder: 4,
      })
    })

    it('returns dest-list-missing when the cache does not hold the destination list', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      const item = await seedMovableItem(uid)
      await cacheThenGoOffline([
        `families/${FAMILY_ID}/lists/list-1/items/item-1`,
      ])

      const result = await moveItemToListOffline(
        'list-1',
        'list-never-cached',
        item,
        1,
        db,
      )

      expect(result).toEqual({ ok: false, reason: 'dest-list-missing' })
    })

    it('returns source-missing when the cache does not hold the item', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-2', { name: 'Household' })
      await cacheThenGoOffline([`families/${FAMILY_ID}/lists/list-2`])

      const result = await moveItemToListOffline(
        'list-1',
        'list-2',
        makeShoppingItem('item-never-cached', { createdBy: uid }),
        1,
        db,
      )

      expect(result).toEqual({ ok: false, reason: 'source-missing' })
    })
  })

  describe('Purchase Memory', () => {
    it('checking an item off creates its entry with counts, time and text', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', activeItemData('Mlieko', uid))

      await checkItem('list-1', 'item-1', 'Mlieko', uid, db)

      const entry = await getMemoryEntryAsAdmin('Mlieko')
      expect(entry.id).toBe('mlieko')
      expect(entry.data()).toMatchObject({
        text: 'Mlieko',
        purchaseCount: 1,
        countByList: { 'list-1': 1 },
      })
      expect(entry.data()?.lastPurchasedAt).toBeInstanceOf(Timestamp)
      const itemDoc = await getItemDocAsAdmin('list-1', 'item-1')
      expect(itemDoc.data()?.status).toBe('done')
    })

    it('two check-offs of the same name count twice, per list and in total', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedListAsAdmin('list-2', { name: 'Household' })
      await seedItemAsAdmin('list-1', 'item-1', activeItemData('mlieko', uid))
      await seedItemAsAdmin('list-1', 'item-2', activeItemData('mlieko', uid))
      await seedItemAsAdmin('list-2', 'item-3', activeItemData('mlieko', uid))

      await checkItem('list-1', 'item-1', 'mlieko', uid, db)
      await checkItem('list-1', 'item-2', 'mlieko', uid, db)
      await checkItem('list-2', 'item-3', 'mlieko', uid, db)

      const entry = await getMemoryEntryAsAdmin('mlieko')
      expect(entry.data()?.purchaseCount).toBe(3)
      expect(entry.data()?.countByList).toEqual({ 'list-1': 2, 'list-2': 1 })
    })

    it('different spellings of one key share an entry showing the latest spelling', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', activeItemData('salat', uid))
      await seedItemAsAdmin('list-1', 'item-2', activeItemData('Šalát', uid))

      await checkItem('list-1', 'item-1', 'salat', uid, db)
      await checkItem('list-1', 'item-2', 'Šalát', uid, db)

      const entries = await getMemoryEntriesAsAdmin()
      expect(entries.size).toBe(1)
      expect(entries.docs[0].data()).toMatchObject({
        text: 'Šalát',
        purchaseCount: 2,
      })
    })

    it('keeps "Mlieko 2x" apart from "mlieko"', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', activeItemData('mlieko', uid))
      await seedItemAsAdmin(
        'list-1',
        'item-2',
        activeItemData('Mlieko 2x', uid),
      )

      await checkItem('list-1', 'item-1', 'mlieko', uid, db)
      await checkItem('list-1', 'item-2', 'Mlieko 2x', uid, db)

      const entries = await getMemoryEntriesAsAdmin()
      expect(entries.docs.map((d) => d.data().text).sort()).toEqual([
        'Mlieko 2x',
        'mlieko',
      ])
    })

    it('stores a name with a slash under an escaped id', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin(
        'list-1',
        'item-1',
        activeItemData('1/2 chleba', uid),
      )

      await checkItem('list-1', 'item-1', '1/2 chleba', uid, db)

      const entry = await getMemoryEntryAsAdmin('1/2 chleba')
      expect(entry.data()?.text).toBe('1/2 chleba')
    })

    it('check-offs from two members at once add up', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin('list-1', 'item-1', activeItemData('chlieb', uid))
      await seedItemAsAdmin('list-1', 'item-2', activeItemData('chlieb', uid))

      const otherApp = initializeApp(
        { apiKey: 'test-api-key', projectId: 'zoznam-nakupny-rules-test' },
        'purchase-memory-other-member',
      )
      try {
        const otherAuth = getAuth(otherApp)
        const otherDb = getFirestore(otherApp)
        connectAuthEmulator(otherAuth, 'http://127.0.0.1:9099', {
          disableWarnings: true,
        })
        connectFirestoreEmulator(otherDb, '127.0.0.1', 8080)
        const otherUid = (await signInAnonymously(otherAuth)).user.uid
        await rulesTestEnv.withSecurityRulesDisabled(async (context) => {
          await setDoc(
            doc(context.firestore(), `families/${FAMILY_ID}/members`, otherUid),
            { uid: otherUid },
          )
        })

        await Promise.all([
          checkItem('list-1', 'item-1', 'chlieb', uid, db),
          checkItem('list-1', 'item-2', 'chlieb', otherUid, otherDb),
        ])
      } finally {
        await deleteApp(otherApp)
      }

      const entry = await getMemoryEntryAsAdmin('chlieb')
      expect(entry.data()?.purchaseCount).toBe(2)
      expect(entry.data()?.countByList).toEqual({ 'list-1': 2 })
    })

    it('unchecking, moving, deleting, clearing the Done section and deleting the list leave the entry alone', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedListAsAdmin('list-2', { name: 'Household' })
      await seedItemAsAdmin('list-1', 'item-1', activeItemData('mlieko', uid))
      await seedItemAsAdmin(
        'list-1',
        'item-2',
        activeItemData('mlieko', uid, 2),
      )
      await seedItemAsAdmin(
        'list-1',
        'item-3',
        activeItemData('mlieko', uid, 3),
      )
      await checkItem('list-1', 'item-1', 'mlieko', uid, db)
      await checkItem('list-1', 'item-2', 'mlieko', uid, db)
      await checkItem('list-1', 'item-3', 'mlieko', uid, db)
      const before = (await getMemoryEntryAsAdmin('mlieko')).data()

      await uncheckItem('list-1', 'item-1', [], db)
      const moved = await moveItemToList(
        'list-1',
        'list-2',
        makeShoppingItem('item-1', { createdBy: uid }),
        1,
        db,
      )
      expect(moved).toEqual({ ok: true })
      await deleteItem('list-1', 'item-2', db)
      await (
        await clearDoneItems('list-1', db)
      ).committed
      await deleteList('list-1', db)

      const after = await getMemoryEntryAsAdmin('mlieko')
      expect(after.data()).toEqual(before)
    })

    it('readdPurchasedItem brings a done item back at the end with the new author', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await seedItemAsAdmin(
        'list-1',
        'item-1',
        activeItemData('chlieb', uid, 4),
      )
      await seedItemAsAdmin('list-1', 'item-2', {
        ...doneItemData('mlieko', 'someone-else'),
        createdBy: 'someone-else',
        createdByName: 'Peter',
      })

      await readdPurchasedItem(
        'list-1',
        'item-2',
        { uid, displayName: 'Jana' },
        [toActiveItem('item-1', { text: 'chlieb', activeOrder: 4 })],
        '2 l',
        db,
      )

      const itemDoc = await getItemDocAsAdmin('list-1', 'item-2')
      expect(itemDoc.data()).toMatchObject({
        status: 'active',
        activeOrder: 5,
        completedAt: null,
        completedBy: null,
        createdBy: uid,
        createdByName: 'Jana',
        quantity: '2 l',
      })
    })

    it.each([
      { input: undefined, expected: '2 l', action: 'preserves' },
      { input: ' ', expected: undefined, action: 'clears' },
    ])(
      'readdPurchasedItem $action the previous quantity',
      async ({ input, expected }) => {
        const uid = await signInAsMember()
        await seedListAsAdmin('list-1', { name: 'Groceries' })
        await seedItemAsAdmin('list-1', 'item-1', {
          ...doneItemData('mlieko', 'someone-else'),
          createdBy: 'someone-else',
          createdByName: 'Peter',
          quantity: '2 l',
        })

        await readdPurchasedItem('list-1', 'item-1', { uid }, [], input, db)

        const itemDoc = await getItemDocAsAdmin('list-1', 'item-1')
        expect(itemDoc.data()?.createdBy).toBe(uid)
        expect(itemDoc.data()).not.toHaveProperty('createdByName')
        expect(itemDoc.data()?.quantity).toBe(expected)
      },
    )

    it('clearDoneItems clears more done items than fit in one batch', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })
      await rulesTestEnv.withSecurityRulesDisabled(async (context) => {
        const adminDb = context.firestore()
        for (let start = 0; start < 501; start += 250) {
          const batch = writeBatch(adminDb)
          for (let i = start; i < Math.min(start + 250, 501); i += 1) {
            batch.set(
              doc(adminDb, `families/${FAMILY_ID}/lists/list-1/items`, `d${i}`),
              doneItemData(`vec ${i}`, uid),
            )
          }
          await batch.commit()
        }
      })
      await seedItemAsAdmin('list-1', 'active', activeItemData('chlieb', uid))

      await (
        await clearDoneItems('list-1', db)
      ).committed

      const itemSnapshots = await getItemDocsAsAdmin('list-1')
      expect(itemSnapshots.docs.map((d) => d.id)).toEqual(['active'])
    })
  })

  describe('remote change visibility', () => {
    // Matches lists.integration.test.ts's style: it asserts on Firestore
    // reads rather than wiring up an onSnapshot listener with a Promise
    // (useItems' onSnapshot wiring is a thin React hook covered by manual/
    // e2e verification, not this repository-level contract test) --
    // proving a write from one member client is visible to a fresh read on
    // the same collection is sufficient evidence the query/path itself is
    // correct for realtime subscription.
    it('an item added by one client is visible via a fresh read (as onSnapshot would receive it)', async () => {
      const uid = await signInAsMember()
      await seedListAsAdmin('list-1', { name: 'Groceries' })

      await addItem('list-1', { text: 'mlieko' }, { uid }, [], db)

      const itemSnapshots = await getItemDocsAsAdmin('list-1')
      expect(itemSnapshots.docs.map((d) => d.data().text)).toContain('mlieko')
    })
  })
})

import { randomBytes } from 'node:crypto'
import { getApps, initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { FAMILY_ID } from '../src/constants/family'
import {
  FAMILY_DOC_PATH,
  INVITES_COLLECTION_PATH,
} from '../src/lib/firestorePaths'

// Creates the Family document and one invite code:
//
//   npm run seed                                                # Firestore emulator
//   GCLOUD_PROJECT=<project-id> npm run seed -- --production    # real project
//
// --production needs Admin SDK credentials (GOOGLE_APPLICATION_CREDENTIALS);
// scripts/setup.sh provides them from the Firebase CLI login. The project id
// has no default there on purpose, so a real project is never written to by
// accident.
const production = process.argv.includes('--production')

if (!production && !process.env.FIRESTORE_EMULATOR_HOST) {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
}
const projectId = process.env.GCLOUD_PROJECT ?? 'zoznam-nakupny-dev'
if (production && !process.env.GCLOUD_PROJECT) {
  throw new Error('--production needs GCLOUD_PROJECT=<project-id>')
}

if (getApps().length === 0) {
  initializeApp({ projectId })
}

const db = getFirestore()

async function seed() {
  const inviteCode = randomBytes(16).toString('hex')

  await db
    .doc(FAMILY_DOC_PATH)
    .set({ createdAt: FieldValue.serverTimestamp() }, { merge: true })

  await db.collection(INVITES_COLLECTION_PATH).doc(inviteCode).set({
    familyId: FAMILY_ID,
    createdAt: FieldValue.serverTimestamp(),
  })

  console.log('Seed complete.')
  console.log('Invite code:')
  console.log(inviteCode)
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Seed failed:', error)
    process.exit(1)
  })

// Writes Admin SDK credentials made from the Firebase CLI login to a file and
// prints its path, so scripts/setup.sh can run `npm run seed -- --production`
// without gcloud or a service account key:
//
//   GOOGLE_APPLICATION_CREDENTIALS=$(node scripts/firebase-cli-credentials.mjs <file>)
//
// The file holds the CLI's refresh token; the caller deletes it afterwards.
// This reads firebase-tools internals (it has no public API for its login),
// which is fine while firebase-tools is pinned in devDependencies -- recheck
// after a major upgrade.
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const auth = require('firebase-tools/lib/auth')
const api = require('firebase-tools/lib/api')

const outFile = process.argv[2]
if (!outFile) {
  console.error('usage: firebase-cli-credentials.mjs <output-file>')
  process.exit(1)
}

const refreshToken = auth.getGlobalDefaultAccount()?.tokens?.refresh_token
if (!refreshToken) {
  console.error('Not signed in to the Firebase CLI. Run: npx firebase login')
  process.exit(1)
}

writeFileSync(
  outFile,
  JSON.stringify({
    type: 'authorized_user',
    client_id: api.clientId(),
    client_secret: api.clientSecret(),
    refresh_token: refreshToken,
  }),
  { mode: 0o600 },
)
console.log(outFile)

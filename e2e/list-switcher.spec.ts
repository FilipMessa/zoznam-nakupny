import { expect, test } from '@playwright/test'
import { deleteApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { LISTS_COLLECTION_PATH } from '../src/lib/firestorePaths'
import {
  getAdminApp,
  seedSignedInMemberWithTwoLists,
  signInAsMember,
} from './fixtures'

test('keeps both card columns and the close button inside the app frame', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'desktop app frame')
  await page.setViewportSize({ width: 1100, height: 800 })
  const adminApp = getAdminApp('list-switcher-desktop')
  try {
    const { customToken, listAId, listAName, listBId, listBName } =
      await seedSignedInMemberWithTwoLists(adminApp)
    await signInAsMember(page, customToken, listAId)

    const openSwitcher = page.getByRole('button', { name: 'Prepnúť zoznam' })
    await openSwitcher.click()

    const picker = page.getByRole('dialog', { name: 'Moje zoznamy' })
    await expect(picker).toBeVisible()
    const frame = await page.locator('#root').boundingBox()
    const dialog = await picker.boundingBox()
    if (!frame) {
      throw new Error('App frame is missing')
    }
    expect(dialog?.width).toBe(frame.width)
    await expect(
      picker.getByRole('button', { name: new RegExp(`^${listAName}`) }),
    ).toContainText('Položky · 1')
    await expect(
      picker.getByRole('button', { name: new RegExp(`^${listBName}`) }),
    ).toContainText('Položky · 0')

    await picker.getByRole('button', { name: 'Zatvoriť' }).click()
    await expect(picker).toBeHidden()

    await openSwitcher.click()
    const editButton = picker.getByRole('button', {
      name: `Upraviť zoznam ${listBName}`,
    })
    await editButton.focus()
    await page.keyboard.press('Enter')
    const editor = page.getByRole('dialog', { name: 'Upraviť zoznam' })
    const nameInput = editor.getByRole('textbox', { name: 'Názov zoznamu' })
    await expect(nameInput).toHaveValue(listBName)
    await expect(
      editor.getByRole('heading', { name: 'Upraviť zoznam' }),
    ).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(editor).toBeHidden()
    await expect(picker).toBeVisible()
    await expect(editButton).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(editor).toBeVisible()
    await page.mouse.click(frame.x + 5, frame.y + frame.height / 2)
    await expect(editor).toBeHidden()
    await expect(editButton).toBeFocused()

    await page.keyboard.press('Enter')
    const editedName = `${listBName} na víkend`
    await editor.getByRole('button', { name: 'Mydlo' }).click()
    const saveButton = editor.getByRole('button', { name: 'Uložiť' })
    await saveButton.focus()
    await page.keyboard.press('Tab')
    await expect(editor.getByRole('button', { name: 'Zatvoriť' })).toBeFocused()

    await getFirestore(adminApp)
      .collection(LISTS_COLLECTION_PATH)
      .doc(listBId)
      .update({ name: editedName })
    await expect(nameInput).toHaveValue(listBName)
    await saveButton.click()

    const editedCard = picker.getByRole('button', {
      name: new RegExp(`^${editedName}`),
    })
    await expect(
      editedCard.locator('.lucide-soap-dispenser-droplet'),
    ).toBeVisible()
    await expect(
      picker.getByRole('button', { name: new RegExp(`^${listAName}`) }),
    ).toHaveAttribute('aria-current', 'true')

    await editedCard.click()
    await expect(openSwitcher.getByText(editedName)).toBeVisible()
  } finally {
    await deleteApp(adminApp)
  }
})

import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { mkdir } from 'node:fs/promises'
const password = 'StrongPass1!'
async function signUp(page: Page, name: string) {
  const email = `${name.toLowerCase()}-${randomUUID()}@gameover.test`
  await page.goto('/sign-up')
  await page.getByLabel('First name').fill(name)
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page
    .getByRole('button', { name: 'Create account', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: `Welcome back, ${name}.` })
  ).toBeVisible()
  return email
}
async function createLeague(page: Page, name: string, isPrivate = true) {
  await page.getByRole('link', { name: 'Create league', exact: true }).click()
  await page.getByLabel('League name').fill(name)
  if (!isPrivate)
    await page.getByRole('checkbox', { name: /Private league/ }).uncheck()
  await page.getByRole('button', { name: 'Create league', exact: true }).click()
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  const id = new URL(page.url()).pathname.split('/')[2]
  await page
    .getByRole('button', { name: /^Choose / })
    .first()
    .click()
  await expect(
    page.getByRole('heading', { name: 'Your roster is waiting.' })
  ).toBeVisible()
  return id
}
const screenshot = async (page: Page, name: string, fallback: string) => {
  const destination = process.env.GAMEOVER_E2E_OUTPUT
    ? path.join(process.env.GAMEOVER_E2E_OUTPUT, name)
    : fallback
  await mkdir(path.dirname(destination), { recursive: true })
  await page.screenshot({ path: destination, fullPage: true })
}

test('private league: signup, invite, choose teams, draft, persisted roster and session recovery', async ({
  browser,
  page,
}, info) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  const ownerEmail = await signUp(page, 'Owner')
  const leagueName = `Private ${randomUUID().slice(0, 8)}`
  const leagueId = await createLeague(page, leagueName)
  const mobile = await browser.newContext({
    baseURL: process.env.GAMEOVER_E2E_BASE_URL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const member = await mobile.newPage()
  member.on('pageerror', (error) => errors.push(error))
  try {
    const memberEmail = await signUp(member, 'Member')
    await page.goto(`/leagues/${leagueId}`)
    await page.getByLabel('Member email').fill('missing-account@gameover.test')
    await page.getByRole('button', { name: 'Send invitation' }).click()
    await expect(page.getByRole('alert')).toContainText('No account was found')
    await page.getByLabel('Member email').fill(memberEmail)
    await page.getByRole('button', { name: 'Send invitation' }).click()
    await expect(
      page.getByRole('status').filter({ hasText: 'Invitation sent to' })
    ).toBeVisible()
    await member.goto('/leagues')
    await member.getByRole('button', { name: 'Accept invitation' }).click()
    await expect(
      member.getByRole('heading', { name: leagueName, exact: true })
    ).toBeVisible()
    await member.getByRole('button', { name: /^Choose / }).click()
    await expect(
      member.getByRole('heading', { name: 'Your roster is waiting.' })
    ).toBeVisible()
    await page.getByRole('button', { name: 'Refresh league' }).click()
    await page.getByRole('button', { name: 'Start draft now' }).click()
    await page.getByRole('button', { name: 'Confirm automatic draft' }).click()
    await expect(page).toHaveURL(new RegExp(`/leagues/${leagueId}/roster$`))
    await expect(page.locator('tbody tr')).toHaveCount(12)
    await page.reload()
    await expect(page.locator('tbody tr')).toHaveCount(12)
    await screenshot(
      page,
      'GameOver-roster-desktop.png',
      info.outputPath('roster-desktop.png')
    )
    await member.reload()
    await expect(member.locator('tbody tr')).toHaveCount(12)
    expect(
      await member.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true)
    await screenshot(
      member,
      'GameOver-roster-mobile.png',
      info.outputPath('roster-mobile.png')
    )
    for (const width of [320, 768]) {
      await member.setViewportSize({ width, height: 900 })
      await expect(member.getByRole('table')).toBeVisible()
      expect(
        await member.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      ).toBe(true)
    }
    const rosterRecords = await (
      await member.request.get(`/api/v1/myleague/${leagueId}/roster`)
    ).json()
    const forbiddenPortrait = await member.request.patch(
      `/api/v1/myleague/${leagueId}/roster/player/${rosterRecords.data[0].leaguePlayerId}/portrait`,
      { data: { photoUrl: 'https://portraits.example.test/not-allowed.svg' } }
    )
    expect(forbiddenPortrait.status()).toBe(403)
    const forbiddenAppearance = await member.request.patch(
      `/api/v1/myleague/${leagueId}/roster/player/${rosterRecords.data[0].leaguePlayerId}/appearance`,
      { data: { appearance: { hair: 'buzz' } } }
    )
    expect(forbiddenAppearance.status()).toBe(403)
    expect(
      (
        await member.request.post(
          `/api/v1/myleague/${leagueId}/season/schedule`,
          { data: { legs: 2 } }
        )
      ).status()
    ).toBe(403)
    expect(
      (
        await member.request.post(
          `/api/v1/myleague/${leagueId}/season/games/${randomUUID()}/play`
        )
      ).status()
    ).toBe(403)

    expect(
      (
        await member.request.post(
          `/api/v1/myleague/${leagueId}/season/games/${randomUUID()}/finish`
        )
      ).status()
    ).toBe(403)
    await member.goto('/leagues')
    await expect(
      member.getByRole('link', { name: leagueName, exact: true })
    ).toBeVisible()
    expect(
      (await mobile.cookies()).find((cookie) => cookie.name === 'token')
        ?.httpOnly
    ).toBe(true)
    expect(
      await member.evaluate(() => ({
        local: localStorage.length,
        session: sessionStorage.length,
      }))
    ).toEqual({ local: 0, session: 0 })
    await member.getByRole('button', { name: 'Sign out', exact: true }).click()
    await expect(
      member.getByRole('heading', { name: 'Sign in', exact: true })
    ).toBeVisible()
    await member.goto(`/leagues/${leagueId}/roster`)
    await expect(member).toHaveURL(/\/sign-in$/)
    await member.getByLabel('Email address').fill(memberEmail)
    await member.getByLabel('Password', { exact: true }).fill(password)
    await member.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(member).toHaveURL(new RegExp(`/leagues/${leagueId}/roster$`))
    await expect(member.locator('tbody tr')).toHaveCount(12)
    await mobile.clearCookies()
    await member.getByRole('button', { name: 'Refresh roster' }).click()
    await expect(
      member.getByRole('heading', { name: 'Sign in', exact: true })
    ).toBeVisible()
    expect(errors).toEqual([])
    expect(ownerEmail).not.toBe(memberEmail)
  } finally {
    await mobile.close()
  }
})

test('public league: request approval is required before team selection', async ({
  browser,
  page,
}) => {
  await signUp(page, 'PublicOwner')
  const leagueName = `Public ${randomUUID().slice(0, 8)}`
  const leagueId = await createLeague(page, leagueName, false)
  const context = await browser.newContext({
    baseURL: process.env.GAMEOVER_E2E_BASE_URL,
  })
  const member = await context.newPage()
  try {
    await signUp(member, 'Requester')
    const card = member.locator('article').filter({
      has: member.getByRole('heading', { name: leagueName, exact: true }),
    })
    await card.getByRole('button', { name: 'Request to join' }).click()
    await expect(
      member
        .getByRole('status')
        .filter({ hasText: 'waiting for the league owner' })
    ).toBeVisible()
    const response = await member.request.get(
      `/api/v1/myleague/${leagueId}/team`
    )
    expect(response.status()).toBe(403)
    await page
      .getByRole('link', { name: 'League overview', exact: true })
      .click()
    const requests = page
      .locator('.go-list-row')
      .filter({ hasText: 'Requested to join' })
    await expect(requests).toContainText('Requester')
    await requests.getByRole('button', { name: 'Approve request' }).click()
    await expect(
      page.getByRole('status').filter({ hasText: 'No pending requests' })
    ).toBeVisible()
    await member.getByRole('button', { name: 'Refresh leagues' }).click()
    await member.getByRole('link', { name: leagueName, exact: true }).click()
    await member.getByRole('button', { name: /^Choose / }).click()
    await expect(
      member.getByRole('heading', { name: 'Your roster is waiting.' })
    ).toBeVisible()
  } finally {
    await context.close()
  }
})

test('shows a recoverable league-loading error and validates rejected registration', async ({
  page,
}) => {
  await page.goto('/sign-up')
  await page.getByLabel('First name').fill('Retry')
  await page
    .getByLabel('Email address')
    .fill(`retry-${randomUUID()}@gameover.test`)
  await page.getByLabel('Password', { exact: true }).fill('weakPass')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(
    page.getByRole('heading', { name: 'Welcome back, Retry.' })
  ).toBeVisible()
  await page.route('**/api/v1/myleague', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({
        success: false,
        message: 'League service temporarily unavailable',
      }),
    })
  )
  await page.getByRole('button', { name: 'Refresh leagues' }).click()
  await expect(page.getByRole('alert')).toContainText(
    'League service temporarily unavailable'
  )
  await page.unroute('**/api/v1/myleague')
  await page.getByRole('button', { name: 'Try again', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Your leagues', exact: true })
  ).toBeVisible()
})

test('keeps a failed session check recoverable instead of treating it as signed out', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/account', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({
        success: false,
        message: 'Account service temporarily unavailable',
      }),
    })
  )
  await page.goto('/dashboard')
  await expect(page.getByRole('alert')).toContainText(
    'Account service temporarily unavailable'
  )
  await expect(
    page.getByRole('heading', { name: 'Sign in', exact: true })
  ).toHaveCount(0)
  await page.unroute('**/api/v1/auth/account')
  await page.getByRole('button', { name: 'Try connection again' }).click()
  await expect(
    page.getByRole('heading', { name: 'Sign in', exact: true })
  ).toBeVisible()
})

test('explains a non-JSON proxy failure and recovers when the server returns', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/account', (route) =>
    route.fulfill({
      status: 502,
      contentType: 'text/plain',
      body: 'Bad gateway',
    })
  )
  await page.goto('/dashboard')
  await expect(page.getByRole('alert')).toContainText(
    'The app cannot reach its server right now.'
  )
  await page.unroute('**/api/v1/auth/account')
  await page.getByRole('button', { name: 'Try connection again' }).click()
  await expect(
    page.getByRole('heading', { name: 'Sign in', exact: true })
  ).toBeVisible()
})

test('solo CPU league uses custom rosters and supports keyboard-accessible player portraits', async ({
  page,
}, info) => {
  await signUp(page, 'Solo')
  await page.getByRole('link', { name: 'Create league', exact: true }).click()
  await page.getByLabel('League name').fill(`Solo ${randomUUID().slice(0, 8)}`)
  await page.getByRole('button', { name: 'Solo vs CPU', exact: true }).click()
  await page.getByLabel('Players per team').selectOption('5')
  await page.getByLabel('Your starting team').selectOption('SHK')
  await expect(page.getByRole('status')).toContainText(
    '1 human team · 1 CPU team · 5 players per team'
  )
  await page.getByRole('button', { name: 'Create league', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Choose / })).toHaveCount(0)
  await expect(
    page.getByText('Computer controlled', { exact: true })
  ).toBeVisible()
  await page
    .getByRole('link', { name: 'View your roster', exact: true })
    .click()
  await page.getByRole('link', { name: 'Prepare your draft' }).click()
  await page.getByRole('button', { name: 'Start draft now' }).click()
  await page.getByRole('button', { name: 'Confirm automatic draft' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(5)
  const gameId = new URL(page.url()).pathname.split('/')[2]
  const playerRecords = await (
    await page.request.get(`/api/v1/myleague/${gameId}/roster`)
  ).json()
  const invalidPortrait = await page.request.patch(
    `/api/v1/myleague/${gameId}/roster/player/${playerRecords.data[0].leaguePlayerId}/portrait`,
    { data: { photoUrl: 'javascript:alert(1)' } }
  )
  expect(invalidPortrait.status()).toBe(400)
  const trigger = page.locator('tbody .go-player-button').first()
  const recipe = await trigger
    .locator('svg[data-avatar-recipe]')
    .getAttribute('data-avatar-recipe')
  expect(recipe).toBeTruthy()
  await trigger.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('svg[data-avatar-recipe]')).toHaveAttribute(
    'data-avatar-recipe',
    recipe!
  )
  await expect(
    dialog.getByRole('heading', { name: 'Player ratings' })
  ).toBeVisible()
  await page.route('https://portraits.example.test/solo.svg', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="160"><rect width="120" height="160" fill="#2d2d2d"/><circle cx="60" cy="48" r="25" fill="#FFCF11"/><path d="M15 155v-30a45 45 0 0190 0v30" fill="#FFCF11"/></svg>',
    })
  )
  await dialog.getByText('Edit portrait', { exact: true }).click()
  await dialog
    .getByLabel('Portrait image URL')
    .fill('https://portraits.example.test/solo.svg')
  await dialog.getByRole('button', { name: 'Save portrait' }).click()
  await expect(dialog.locator('img')).toHaveAttribute(
    'src',
    'https://portraits.example.test/solo.svg'
  )
  await expect
    .poll(() =>
      dialog
        .locator('img')
        .evaluate((image: HTMLImageElement) => image.naturalWidth)
    )
    .toBeGreaterThan(0)
  await screenshot(
    page,
    'GameOver-player-profile.png',
    info.outputPath('player-profile.png')
  )
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await page.reload()
  await page.locator('tbody .go-player-button').first().click()
  await expect(page.getByRole('dialog').locator('img')).toHaveAttribute(
    'src',
    'https://portraits.example.test/solo.svg'
  )
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true)
  await screenshot(
    page,
    'GameOver-player-profile-mobile.png',
    info.outputPath('player-profile-mobile.png')
  )
  await page.getByRole('button', { name: 'Close player profile' }).click()
  await trigger.click()
  await page.route('https://portraits.example.test/broken.png', (route) =>
    route.fulfill({ status: 404, body: 'Not found' })
  )
  await page
    .getByRole('dialog')
    .getByText('Edit portrait', { exact: true })
    .click()
  await page
    .getByLabel('Portrait image URL')
    .fill('https://portraits.example.test/broken.png')
  await page.getByRole('button', { name: 'Save portrait', exact: true }).click()
  await expect(
    page.getByRole('dialog').locator('svg[data-avatar-recipe]')
  ).toHaveAttribute('data-avatar-recipe', recipe!)
  await page.getByLabel('Portrait image URL').fill('')
  await page.getByRole('button', { name: 'Save portrait', exact: true }).click()
  await expect(
    page.getByRole('dialog').locator('svg[data-avatar-recipe]')
  ).toHaveAttribute('data-avatar-recipe', recipe!)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('dialog').evaluate((element) => {
    element.scrollTop = 0
  })
  await screenshot(
    page,
    'GameOver-illustrated-player-desktop.png',
    info.outputPath('illustrated-player-desktop.png')
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('dialog').evaluate((element) => {
    element.scrollTop = 0
  })
  await screenshot(
    page,
    'GameOver-illustrated-player-mobile.png',
    info.outputPath('illustrated-player-mobile.png')
  )
  const appearancePath = `/api/v1/myleague/${gameId}/roster/player/${playerRecords.data[0].leaguePlayerId}/appearance`
  for (const appearance of [
    { hair: 'unknown' },
    { skin: 7 },
    { headband: 'true' },
    { injected: '<svg/>' },
  ]) {
    expect(
      (
        await page.request.patch(appearancePath, { data: { appearance } })
      ).status()
    ).toBe(400)
  }
  await page.getByText('Edit illustrated appearance', { exact: true }).click()
  await page.getByLabel('Hair style', { exact: true }).selectOption('locs')
  await page.getByLabel('Facial hair', { exact: true }).selectOption('full')
  await page.getByLabel('Skin shade', { exact: true }).selectOption('2')
  await page.getByLabel('Headband', { exact: true }).selectOption('false')
  const customRecipe = JSON.stringify({
    ...JSON.parse(recipe!),
    hair: 'locs',
    beard: 'full',
    skin: 2,
    headband: false,
  })
  await expect(page.locator('.go-appearance-preview svg')).toHaveAttribute(
    'data-avatar-recipe',
    customRecipe
  )
  await page
    .getByRole('button', { name: 'Save appearance', exact: true })
    .click()
  await expect(page.getByRole('status')).toContainText('Appearance saved')
  await expect(page.locator('.go-profile-header svg')).toHaveAttribute(
    'data-avatar-recipe',
    customRecipe
  )
  await expect(trigger.locator('svg')).toHaveAttribute(
    'data-avatar-recipe',
    customRecipe
  )
  await page
    .getByText('Edit illustrated appearance', { exact: true })
    .evaluate((element) => element.scrollIntoView({ block: 'start' }))
  await screenshot(
    page,
    'GameOver-appearance-editor-mobile.png',
    info.outputPath('appearance-editor-mobile.png')
  )
  await page.getByRole('button', { name: 'Close player profile' }).click()
  await page.reload()
  await expect(trigger.locator('svg')).toHaveAttribute(
    'data-avatar-recipe',
    customRecipe
  )
  await trigger.click()
  await expect(page.locator('.go-profile-header svg')).toHaveAttribute(
    'data-avatar-recipe',
    customRecipe
  )
  await page.getByText('Edit illustrated appearance', { exact: true }).click()
  await expect(page.getByLabel('Hair style', { exact: true })).toHaveValue(
    'locs'
  )
  await page
    .getByRole('button', { name: 'Restore default illustration' })
    .click()
  await expect(page.getByRole('status')).toContainText(
    'Default illustration restored'
  )
  await expect(page.locator('.go-profile-header svg')).toHaveAttribute(
    'data-avatar-recipe',
    recipe!
  )
  await page.getByRole('button', { name: 'Close player profile' }).click()
})

test('the reusable illustration gallery is varied, stable and makes no portrait requests', async ({
  page,
}, info) => {
  const remoteImages: string[] = []
  page.on('request', (request) => {
    if (
      request.resourceType() === 'image' &&
      !request.url().startsWith(process.env.GAMEOVER_E2E_BASE_URL!)
    )
      remoteImages.push(request.url())
  })
  await page.goto('/tests/fixtures/avatar-gallery.html')
  await expect(
    page.getByRole('img', { name: /illustrated avatar/ })
  ).toHaveCount(16)
  const recipes = await page
    .locator('svg[data-avatar-recipe]')
    .evaluateAll((nodes) =>
      nodes.map((node) => ({
        identity: node.getAttribute('data-avatar-identity'),
        recipe: node.getAttribute('data-avatar-recipe'),
      }))
    )
  expect(new Set(recipes.map((row) => row.recipe)).size).toBe(16)
  await screenshot(
    page,
    'GameOver-illustrated-avatar-sheet.png',
    info.outputPath('illustrated-avatar-sheet.png')
  )
  await page.reload()
  await expect(
    page.getByRole('img', { name: /illustrated avatar/ })
  ).toHaveCount(16)
  expect(
    await page.locator('svg[data-avatar-recipe]').evaluateAll((nodes) =>
      nodes.map((node) => ({
        identity: node.getAttribute('data-avatar-identity'),
        recipe: node.getAttribute('data-avatar-recipe'),
      }))
    )
  ).toEqual(recipes)
  expect(remoteImages).toEqual([])
})

test('drafted team sets starters, bench order and minutes, with CPU lineups ready', async ({
  page,
}, info) => {
  await signUp(page, 'LineupOwner')
  await page.getByRole('link', { name: 'Create league', exact: true }).click()
  await page
    .getByLabel('League name')
    .fill(`Lineups ${randomUUID().slice(0, 8)}`)
  await page.getByRole('button', { name: 'Solo vs CPU', exact: true }).click()
  await page.getByLabel('Players per team').selectOption('8')
  await page.getByLabel('Your starting team').selectOption('SHK')
  await page.getByRole('button', { name: 'Create league', exact: true }).click()
  await page
    .getByRole('link', { name: 'View your roster', exact: true })
    .click()
  await page.getByRole('link', { name: 'Your lineup', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Your lineup is waiting.' })
  ).toBeVisible()
  await page.getByRole('link', { name: 'Go to your league' }).click()
  await page.getByRole('button', { name: 'Start draft now' }).click()
  await page.getByRole('button', { name: 'Confirm automatic draft' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(8)
  const leagueId = new URL(page.url()).pathname.split('/')[2]
  await page.getByRole('link', { name: 'Set your lineup' }).click()
  await expect(
    page.getByRole('heading', { name: 'Set your lineup', exact: true })
  ).toBeVisible()
  await expect(
    page.getByText('1 / 1 teams ready', { exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Save lineup', exact: true })
  ).toBeDisabled()
  await page
    .getByRole('button', { name: 'Auto-select best lineup', exact: true })
    .click()
  await expect(page.getByRole('status')).toContainText(
    'Best lineup selected and saved.'
  )
  await expect(page.getByText('240 / 240', { exact: true })).toBeVisible()
  const positions = ['PG', 'SG', 'SF', 'PF', 'C']
  const starters = await Promise.all(
    positions.map((p) =>
      page.getByLabel(`Starter at ${p}`, { exact: true }).inputValue()
    )
  )
  expect(new Set(starters).size).toBe(5)
  const teams = (
    await (await page.request.get(`/api/v1/myleague/${leagueId}/team`)).json()
  ).data
  const human = teams.find((t: { isCpu: boolean }) => !t.isCpu)
  const cpu = teams.find((t: { isCpu: boolean }) => t.isCpu)
  const base = `/api/v1/myleague/${leagueId}/lineup/${human.id}`
  const stored = (await (await page.request.get(base)).json()).data
  expect(stored.issues).toEqual([])
  expect(stored.lineup).toHaveLength(8)
  const bench = stored.lineup.slice(5)
  const benchName = stored.roster.find(
    (p: { id: string }) => p.id === bench[0].playerId
  ).name
  const oldPg = await page
    .getByLabel('Minutes at PG', { exact: true })
    .inputValue()
  await page
    .getByLabel('Minutes at PG', { exact: true })
    .fill(String(Number(oldPg) - 1))
  await expect(
    page.getByRole('button', { name: 'Save lineup', exact: true })
  ).toBeDisabled()
  await page
    .getByLabel(`Minutes for ${benchName}`, { exact: true })
    .fill(String(bench[0].minutes + 1))
  await expect(
    page.getByRole('button', { name: 'Save lineup', exact: true })
  ).toBeEnabled()
  await page
    .getByRole('button', { name: `Move ${benchName} down`, exact: true })
    .click()
  await page
    .getByLabel('Starter at PG', { exact: true })
    .selectOption(bench[1].playerId)
  await page.getByRole('button', { name: 'Save lineup', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Lineup saved.')
  await page.reload()
  await expect(page.getByLabel('Starter at PG', { exact: true })).toHaveValue(
    bench[1].playerId
  )
  await expect(page.getByLabel('Minutes at PG', { exact: true })).toHaveValue(
    String(Number(oldPg) - 1)
  )
  const saved = (await (await page.request.get(base)).json()).data.lineup
  expect(saved[5].playerId).toBe(starters[0])
  expect(saved[6].playerId).toBe(bench[0].playerId)
  const invalid = structuredClone(saved)
  invalid[0].playerId = invalid[1].playerId
  expect(
    (await page.request.put(base, { data: { lineup: invalid } })).status()
  ).toBe(400)
  expect(
    (
      await page.request.post(
        `/api/v1/myleague/${leagueId}/lineup/${cpu.id}/auto`
      )
    ).status()
  ).toBe(403)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await screenshot(
    page,
    'GameOver-lineup-desktop.png',
    info.outputPath('lineup-desktop.png')
  )
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true)
  await screenshot(
    page,
    'GameOver-lineup-mobile.png',
    info.outputPath('lineup-mobile.png')
  )
})

// Exercise the real advance endpoint for the middle of each game. The browser
// plays the opening and closing possessions at normal supported speeds.
async function playToBuzzer(page: Page, path: string) {
  let game = (await (await page.request.get(path)).json()).data.game
  for (let i = 0; i < 600 && game.live; i++) {
    const p = game.live.play
    if (
      p.period >= 4 &&
      p.seconds === p.clock &&
      game.live.box.home.score + (p.side === 'home' ? p.points : 0) !==
        game.live.box.away.score + (p.side === 'away' ? p.points : 0)
    )
      break
    const response = await page.request.post(path + '/advance', {
      data: { sequence: p.sequence },
    })
    expect(response.ok()).toBe(true)
    game = (await response.json()).data
  }
  expect(game.live.play.clock).toBe(game.live.play.seconds)
  await page.reload()
  await page.getByRole('button', { name: '4×' }).click()
  await expect(
    page.getByRole('heading', { name: 'Game result', exact: true })
  ).toBeVisible({ timeout: 30000 })
}

test('creates a season, plays saved-lineup games once, and persists box scores and final standings', async ({
  page,
}, info) => {
  await signUp(page, 'SeasonOwner')
  await page.getByRole('link', { name: 'Create league', exact: true }).click()
  await page
    .getByLabel('League name')
    .fill(`Season ${randomUUID().slice(0, 8)}`)
  await page.getByRole('button', { name: 'Solo vs CPU', exact: true }).click()
  await page.getByLabel('Players per team').selectOption('8')
  await page.getByLabel('Your starting team').selectOption('SHK')
  await page.getByRole('button', { name: 'Create league', exact: true }).click()
  await page
    .getByRole('link', { name: 'View your roster', exact: true })
    .click()
  const leagueId = new URL(page.url()).pathname.split('/')[2]
  const seasonPath = `/api/v1/myleague/${leagueId}/season`
  expect(
    (
      await page.request.post(`${seasonPath}/schedule`, { data: { legs: 2 } })
    ).status()
  ).toBe(409)
  expect(
    (
      await page.request.post(`${seasonPath}/schedule`, { data: { legs: 3 } })
    ).status()
  ).toBe(400)
  await page.getByRole('link', { name: 'Prepare your draft' }).click()
  await page.getByRole('button', { name: 'Start draft now' }).click()
  await page.getByRole('button', { name: 'Confirm automatic draft' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(8)
  await page
    .getByRole('link', { name: 'Schedule & standings', exact: true })
    .click()
  await page
    .getByRole('button', { name: 'Create schedule', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Next league game' })
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Play next game', exact: true })
  ).toBeDisabled()
  await page.getByRole('link', { name: 'Set your lineup' }).click()
  await page.getByRole('button', { name: 'Auto-select best lineup' }).click()
  await expect(page.getByRole('status')).toContainText(
    'Best lineup selected and saved.'
  )
  await page
    .getByRole('link', { name: 'Schedule & standings', exact: true })
    .click()
  await expect(
    page.getByRole('button', { name: 'Play next game', exact: true })
  ).toBeEnabled()
  await expect(page.getByRole('heading', { name: 'Season Hub', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Top 5 statistical leaders' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Statistics & awards', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Top 5 statistical leaders' })).toBeVisible()
  const profiles = (await (await page.request.get(`${seasonPath}/award-profiles`)).json()).data
  const rookieId = profiles[0].id
  expect((await page.request.put(`${seasonPath}/award-profiles/${rookieId}`, { data: { experience: 0, previous: null } })).status()).toBe(200)
  expect((await page.request.put(`${seasonPath}/award-profiles/${rookieId}`, { data: { experience: -1, previous: null } })).status()).toBe(400)
  const initial = (await (await page.request.get(seasonPath)).json()).data
  expect(initial.games).toHaveLength(2)
  await page.getByRole('link', { name: 'Schedule & standings', exact: true }).click()
  await screenshot(
    page,
    'GameOver-season-desktop.png',
    info.outputPath('season-desktop.png')
  )
  await page
    .getByRole('button', { name: 'Play next game', exact: true })
    .click()
  const court = page.getByRole('group', {
    name: 'Interactive basketball court',
  })
  await expect(court).toBeVisible()
  await expect(court.getByRole('button')).toHaveCount(10)
  const id = new URL(page.url()).pathname.split('/').at(-1)!
  const detailPath = `${seasonPath}/games/${id}`
  const gameClock = page.getByLabel('Game clock')
  await expect(gameClock).not.toHaveText('12:00')
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  const stopped = await gameClock.textContent()
  const frame = await court
    .locator('canvas')
    .evaluate((el) => (el as HTMLCanvasElement).toDataURL())
  await page.waitForTimeout(1100)
  expect(await gameClock.textContent()).toBe(stopped)
  expect(
    await court
      .locator('canvas')
      .evaluate((el) => (el as HTMLCanvasElement).toDataURL())
  ).toBe(frame)
  const pending = (await (await page.request.get(detailPath)).json()).data.game
  expect(pending.result).toBeNull()
  expect(pending.live.play.sequence).toBe(1)
  expect(
    (
      await page.request.post(detailPath + '/advance', {
        data: { sequence: 3 },
      })
    ).status()
  ).toBe(409)
  expect(
    (
      await page.request.post(detailPath + '/advance', {
        data: { sequence: 1, points: 3 },
      })
    ).status()
  ).toBe(400)
  await court.getByRole('button').first().press('Enter')
  await expect(
    page.getByRole('button', { name: /Close player details/ })
  ).toBeVisible()
  await expect(court.locator('svg[data-avatar-recipe]')).toHaveCount(1)
  await screenshot(
    page,
    'GameOver-pixel-player.png',
    info.outputPath('pixel-player.png')
  )
  await page.getByRole('button', { name: /Close player details/ }).click()
  await page.getByRole('button', { name: 'Simulate to end' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(gameClock).toHaveText(stopped!)
  await expect(
    page.getByRole('button', { name: 'Play', exact: true })
  ).toBeVisible()
  await page.getByRole('button', { name: '2×' }).click()
  await page.reload()
  await expect(gameClock).toHaveText(stopped!)
  await expect(page.getByRole('button', { name: '2×' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await page.getByRole('button', { name: '4×' }).click()
  await page.route(
    detailPath + '/advance',
    (route) => route.fulfill({ status: 503, body: 'unavailable' }),
    { times: 1 }
  )
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('cannot reach')
  expect(
    (await (await page.request.get(detailPath)).json()).data.game.live.play
      .sequence
  ).toBe(1)
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByText('Possession 2', { exact: true })).toBeVisible()
  await expect(
    page
      .getByRole('region', { name: 'Live play-by-play' })
      .getByRole('listitem')
      .nth(2)
  ).toBeVisible()
  await page.waitForTimeout(750)
  await screenshot(
    page,
    'GameOver-live-desktop.png',
    info.outputPath('live-desktop.png')
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(court).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)
  await screenshot(
    page,
    'GameOver-live-mobile.png',
    info.outputPath('live-mobile.png')
  )
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('link', { name: /Schedule & standings/ }).click()
  await expect(page.getByRole('button', { name: 'Resume game' })).toBeEnabled()
  await page.getByRole('button', { name: 'Resume game' }).click()
  await expect(
    page.getByRole('button', { name: 'Play', exact: true })
  ).toBeVisible()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await playToBuzzer(page, detailPath)
  await expect(page.getByRole('region', { name: 'Final score' })).toBeVisible()
  const first = (await (await page.request.get(detailPath)).json()).data.game
  expect(first.status).toBe('completed')
  expect(first.result.home.score).not.toBe(first.result.away.score)
  for (const side of [first.result.home, first.result.away]) {
    expect(
      side.players.reduce((n: number, p: { points: number }) => n + p.points, 0)
    ).toBe(side.score)
    await expect(
      page
        .getByRole('table', { name: `${side.name} box score` })
        .getByRole('row')
    ).toHaveCount(10)
  }
  const retries = await Promise.all([
    page.request.post(`${detailPath}/play`),
    page.request.post(`${detailPath}/play`),
  ])
  for (const response of retries)
    expect((await response.json()).data.result).toEqual(first.result)
  const after = (await (await page.request.get(seasonPath)).json()).data
  expect(
    after.games.filter((g: { status: string }) => g.status === 'completed')
  ).toHaveLength(1)
  expect(
    after.standings.reduce((n: number, t: { wins: number }) => n + t.wins, 0)
  ).toBe(1)
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Game result', exact: true })
  ).toBeVisible()
  expect(
    (await (await page.request.get(detailPath)).json()).data.game.result
  ).toEqual(first.result)
  await screenshot(
    page,
    'GameOver-game-result-desktop.png',
    info.outputPath('game-result-desktop.png')
  )
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true)
  const statsScroller = page.getByRole('region', {
    name: `${first.result.home.name} statistics table`,
  })
  expect(
    await statsScroller.evaluate((element) => {
      element.scrollLeft = element.scrollWidth
      return element.scrollLeft > 0
    })
  ).toBe(true)
  await statsScroller.evaluate((element) => {
    element.scrollLeft = 0
  })
  await screenshot(
    page,
    'GameOver-game-result-mobile.png',
    info.outputPath('game-result-mobile.png')
  )
  await page
    .getByRole('link', { name: 'Schedule & standings', exact: true })
    .click()
  await page.getByLabel('Round', { exact: true }).selectOption('1')
  await expect(page.getByRole('link', { name: /Box score/ })).toHaveCount(1)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true)
  await screenshot(
    page,
    'GameOver-season-mobile.png',
    info.outputPath('season-mobile.png')
  )
  await page
    .getByRole('button', { name: 'Play next game', exact: true })
    .click()
  await expect(court).toBeVisible()
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  const finishPath = seasonPath + '/games/' + after.nextGameId + '/finish'
  expect(
    (await page.request.post(finishPath, { data: { homeScore: 99 } })).status()
  ).toBe(400)
  await page.getByRole('button', { name: 'Simulate to end' }).click()
  const dialog = page.getByRole('dialog', { name: /Simulate the rest/ })
  await expect(dialog).toBeVisible()
  await screenshot(
    page,
    'GameOver-finish-mobile.png',
    info.outputPath('finish-mobile.png')
  )
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(
    page.getByRole('button', { name: 'Play', exact: true })
  ).toBeVisible()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await page.getByRole('button', { name: 'Simulate to end' }).click()
  await page.route(
    finishPath,
    (route) => route.fulfill({ status: 503, body: 'unavailable' }),
    { times: 1 }
  )
  await dialog.getByRole('button', { name: 'Finish game' }).click()
  await expect(dialog.getByRole('alert')).toContainText('cannot reach')
  await dialog.getByRole('button', { name: 'Retry' }).click()
  await expect(
    page.getByRole('heading', { name: 'Game result', exact: true })
  ).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Season complete')
  const final = (await (await page.request.get(seasonPath)).json()).data
  expect(final.league.status).toBe('finished')
  expect(final.nextGameId).toBeNull()
  expect(
    final.games.filter((g: { status: string }) => g.status === 'completed')
  ).toHaveLength(2)
  expect(final.standings.every((t: { played: number }) => t.played === 2)).toBe(
    true
  )
  await page
    .getByRole('link', { name: 'Schedule & standings', exact: true })
    .click()
  await expect(page.getByRole('status')).toContainText('Season complete')
  await expect(page.getByRole('heading', { name: 'Statistics & awards' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Statistics & awards', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/leagues/${leagueId}/statistics$`))
  await expect(page.getByRole('heading', { name: 'Season award winners' })).toBeVisible()
  const statistics = (await (await page.request.get(`${seasonPath}/statistics`)).json()).data
  expect(statistics.final).toBe(true)
  expect(statistics.history).toEqual([1, 2])
  expect(statistics.awards.MVP.length).toBeLessThanOrEqual(10)
  expect(statistics.leaders.points.length).toBe(5)
  expect(statistics.winners.MVP.playerId).toBe(statistics.awards.MVP[0].playerId)
  expect((await page.request.put(`${seasonPath}/award-profiles/${rookieId}`, { data: { experience: 1, previous: null } })).status()).toBe(409)
  const leaderboard = page.getByRole('region', { name: 'Player leaderboard', exact: true })
  const playerSearch = page.getByRole('searchbox', { name: 'Search players or teams' })
  await expect(leaderboard.locator('tbody tr')).toHaveCount(statistics.players.length)
  await playerSearch.fill('no-player-will-match-this')
  await expect(leaderboard).toContainText('No players match your search.')
  await playerSearch.fill('')
  await leaderboard.getByRole('button', { name: /^PTS/ }).click()
  await expect(leaderboard.locator('th[aria-sort="ascending"]')).toContainText('PTS')
  await page.getByRole('combobox', { name: 'Statistics', exact: true }).selectOption('totals')
  await page.getByRole('combobox', { name: 'Award', exact: true }).selectOption('DPOY')
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('fgPct')
  await page.getByRole('combobox', { name: 'Ranking history' }).selectOption('1')
  await expect(page.getByText('1 completed games', { exact: false })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Season award winners' })).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Ranking history' }).selectOption('')
  await expect(page.getByRole('heading', { name: 'Season award winners' })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await screenshot(page, 'GameOver-season-awards-mobile.png', info.outputPath('season-awards-mobile.png'))
  await page.setViewportSize({ width: 1440, height: 1000 })
  await screenshot(page, 'GameOver-season-awards-desktop.png', info.outputPath('season-awards-desktop.png'))
  await expect(
    page.getByRole('button', { name: 'Play next game' })
  ).toHaveCount(0)
})

test('custom exhibitions play live, resume, simulate and rematch without a league', async ({
  page,
}, info) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await signUp(page, 'Arcade')
  await page.getByRole('link', { name: 'Exhibition', exact: true }).click()
  const home = page.getByRole('combobox', { name: 'Home team' })
  const away = page.getByRole('combobox', { name: 'Away team' })
  await expect(home).toHaveValue('CHI')
  await expect(away).toHaveValue('LAL')
  await expect(page.locator('.ex-player')).toHaveCount(16)
  await screenshot(
    page,
    'GameOver-exhibition.png',
    info.outputPath('exhibition.png')
  )
  await page.getByRole('button', { name: 'Random away team' }).click()
  await expect(page.getByLabel('Away Finals year')).not.toHaveValue('LAL-1987')
  await page.getByRole('button', { name: 'Match 1996 finalists' }).click()
  await expect(away).toHaveValue('SEA')
  await page.getByRole('button', { name: /Swap sides/ }).click()
  await expect(away).toHaveValue('CHI')
  await home.selectOption('BOS')
  await page.getByLabel('Home Finals year').selectOption('BOS-1986')
  await page
    .getByRole('region', { name: 'Home team' })
    .getByRole('button', { name: 'Edit lineup' })
    .click()
  await page.getByLabel('Home PG').selectOption('6')
  await page.getByLabel('Heal injuries').uncheck()
  await expect(page.getByLabel('Home PG')).not.toHaveValue('6')
  await page.getByLabel('Home PG').selectOption('5')
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await page.getByLabel('Neutral court').uncheck()
  await page.getByLabel('Playing style').selectOption('1980s')
  await page.getByRole('button', { name: '3', exact: true }).click()
  await page.getByRole('button', { name: /Customize/ }).click()
  await page.getByLabel('Shot clock').selectOption('18')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)
  const homePanel = page.getByRole('region', { name: 'Home team' })
  await expect(homePanel.locator('.ex-player').first()).toBeHidden()
  await homePanel.getByRole('button', { name: /View roster/ }).click()
  await expect(homePanel.locator('.ex-player').first()).toContainText(
    'Cal Grant'
  )
  await homePanel.getByRole('button', { name: /Hide roster/ }).click()
  await screenshot(
    page,
    'GameOver-exhibition-mobile.png',
    info.outputPath('exhibition-mobile.png')
  )
  await page.getByRole('button', { name: /Watch live/ }).click()
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  const path = '/api/v1' + new URL(page.url()).pathname
  const game = (await (await page.request.get(path)).json()).data
  expect(game.config).toMatchObject({
    neutral: false,
    minutes: 3,
    shotClock: 18,
    era: '1980s',
    heal: false,
  })
  expect(game.live.play.clock).toBe(180)
  expect(game.live.play.shotClock).toBe(18)
  expect(game.live.box.home.players[0].playerId).toBe('BOS-1986-5')
  expect(
    game.live.box.home.players.find(
      (p: { playerId: string }) => p.playerId === 'BOS-1986-6'
    ).minutes
  ).toBe(0)
  await page.getByRole('link', { name: '← Exhibition', exact: true }).click()
  await page.getByRole('link', { name: /Resume/ }).click()
  await page.getByRole('button', { name: '4×' }).click()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByText('Possession 2', { exact: true })).toBeVisible()
  await expect(page.locator('.tv-team svg')).toHaveCount(2)
  await screenshot(
    page,
    'GameOver-exhibition-live.png',
    info.outputPath('exhibition-live.png')
  )
  await page.getByRole('button', { name: 'Simulate to end' }).click()
  await page.getByRole('button', { name: 'Finish game' }).click()
  await expect(page.getByRole('region', { name: 'Final score' })).toBeVisible()
  await expect(page.locator('.go-box-score')).toHaveCount(2)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await screenshot(
    page,
    'GameOver-exhibition-result.png',
    info.outputPath('exhibition-result.png')
  )
  const before = page.url()
  await page.getByRole('button', { name: 'Simulate rematch' }).click()
  await expect(page).not.toHaveURL(before)
  await expect(page.getByRole('region', { name: 'Final score' })).toBeVisible()
  await page.getByRole('link', { name: /Exhibition setup/ }).click()
  await page.getByRole('button', { name: 'Simulate game', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Final score' })).toBeVisible()
  expect(errors).toEqual([])
})

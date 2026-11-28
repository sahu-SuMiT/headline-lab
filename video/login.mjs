// Opens Chrome with the recording profile (video/.profile) on the Flagsmith login page.
// You sign in yourself; the window closes on its own once the Flagsmith app has loaded.
import { chromium } from 'playwright-core';

const ctx = await chromium.launchPersistentContext('video/.profile', {
  channel: 'chrome',
  headless: false,
  viewport: null,
  args: ['--window-size=1280,900'],
});
const page = ctx.pages()[0] || (await ctx.newPage());
await page.goto('https://app.flagsmith.com/login');
console.log('Waiting for you to sign in to Flagsmith (up to 10 minutes)...');

const deadline = Date.now() + 10 * 60_000;
while (Date.now() < deadline) {
  const url = page.url();
  if (/app\.flagsmith\.com\/(project|organisation)/.test(url)) {
    console.log('Signed in. Saving session.');
    await page.waitForTimeout(4000);
    await ctx.close();
    process.exit(0);
  }
  await page.waitForTimeout(1000).catch(() => {});
}
console.log('Timed out waiting for sign-in.');
await ctx.close();
process.exit(1);

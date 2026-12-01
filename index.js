/**
 * Weak-connection test window (XQ-5431).
 *
 * Opens a browser window on the given site with a Stall / Release / Drop panel that controls that
 * window's connection only. See README.md.
 *
 *   npm start                                   # http://localhost:8080
 *   npm start -- https://<staging-url>
 */
const fs = require('fs');
const path = require('path');

const { chromium } = require('playwright-core');

const DEFAULT_URL = 'http://localhost:8080';
const url = process.argv[2] || DEFAULT_URL;

const pageScript = ['netshim.js', 'panel.js']
  .map((file) => fs.readFileSync(path.join(__dirname, file), 'utf8'))
  .join('\n');

// Installed Google Chrome first (nothing to download); Playwright's own Chromium as a fallback
// (`npx playwright-core install chromium`).
const launchBrowser = async () => {
  try {
    return await chromium.launch({ channel: 'chrome', headless: false });
  } catch (chromeError) {
    try {
      return await chromium.launch({ headless: false });
    } catch {
      throw new Error(
        `Could not start Google Chrome (${chromeError.message.split('\n')[0]}).\n` +
          'Install Chrome, or run `npx playwright-core install chromium` once and try again.',
      );
    }
  }
};

(async () => {
  const browser = await launchBrowser();
  const context = await browser.newContext({ viewport: null });

  // While stalled, new connection attempts (socket.io's polling fallback) fail as well: no
  // network at all, not just a quiet socket.
  let networkDown = false;
  await context.exposeBinding('weakNetworkSetDown', (_source, down) => {
    networkDown = Boolean(down);
  });
  await context.route('**/socket.io/**', (route) =>
    networkDown ? route.abort('internetdisconnected') : route.continue(),
  );

  await context.addInitScript(pageScript);
  const page = await context.newPage();
  await page.goto(url);

  console.log(`Weak-connection window open on ${url}. Close the window to quit.`);
  browser.on('disconnected', () => process.exit(0));
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});

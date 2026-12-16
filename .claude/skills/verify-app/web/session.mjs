// Browser session for verify-app flows: drives your installed Google Chrome through playwright-core,
// records one video per session, and saves numbered screenshots into the run's evidence folder.
//
//   import { startSession } from '<skill>/web/session.mjs';
//   const s = await startSession({ evidenceDir, name: 'admin-adds-package' });
//   await s.login('admin');                 // QA account key, or { email, password }
//   await s.page.goto(s.url('/home/'));
//   await s.shot('home-after-login');       // -> <evidenceDir>/web-admin-adds-package-01-home-after-login.png
//   await s.end();                          // -> <evidenceDir>/web-admin-adds-package.webm
//
// Env: BASE_URL (default http://localhost:8080), QA_PASSWORD (default qa-local-pass-1),
//      HEADED=1 to watch the browser.

import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';
const QA_PASSWORD = process.env.QA_PASSWORD || 'qa-local-pass-1';

export function qaCredentials(account) {
  if (typeof account === 'object') return account;
  return { email: `qa-${account}@dcvault.test`, password: QA_PASSWORD };
}

export async function startSession({ evidenceDir, name, viewport = { width: 1280, height: 800 } }) {
  if (!evidenceDir || !name) throw new Error('startSession needs evidenceDir and name');
  fs.mkdirSync(evidenceDir, { recursive: true });
  const videoTmp = fs.mkdtempSync(path.join(evidenceDir, '.video-'));

  const browser = await chromium.launch({ channel: 'chrome', headless: !process.env.HEADED });
  const context = await browser.newContext({ viewport, recordVideo: { dir: videoTmp, size: viewport } });
  const page = await context.newPage();

  const consoleErrors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => consoleErrors.push(String(err)));

  let shotCount = 0;
  const prefix = `web-${name}`;

  const session = {
    page,
    context,
    consoleErrors,
    url: (p = '/') => new URL(p, BASE_URL).toString(),

    // Full-page screenshot; returns the file path for the report.
    async shot(label, options = {}) {
      shotCount += 1;
      const file = path.join(evidenceDir, `${prefix}-${String(shotCount).padStart(2, '0')}-${label}.png`);
      await page.screenshot({ path: file, fullPage: true, ...options });
      console.log(`shot ${file}`);
      return file;
    },

    // Website login at /login/ (#login-email, #login-password). Lands where the page redirects.
    async login(account) {
      const { email, password } = qaCredentials(account);
      await page.goto(session.url('/login/'));
      await page.locator('#login-email').fill(email);
      await page.locator('#login-password').fill(password);
      await page.locator('#login-page button[type=submit]').click();
      await page.waitForFunction(() => !!window.localStorage.getItem('token'), null, { timeout: 15000 });
      await page.waitForLoadState('networkidle');
    },

    // Closes the browser and moves the video to <evidenceDir>/web-<name>.webm.
    async end() {
      const video = page.video();
      await context.close();
      await browser.close();
      let videoFile = null;
      if (video) {
        videoFile = path.join(evidenceDir, `${prefix}.webm`);
        fs.renameSync(await video.path(), videoFile);
        console.log(`video ${videoFile}`);
      }
      fs.rmSync(videoTmp, { recursive: true, force: true });
      if (consoleErrors.length) {
        console.log(`console errors (${consoleErrors.length}):\n  ${consoleErrors.join('\n  ')}`);
      }
      return { videoFile, consoleErrors };
    },
  };
  return session;
}

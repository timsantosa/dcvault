// Smoke flow: proves Chrome, login, screenshots, and video all work.
//   node <skill>/web/smoke.mjs <evidenceDir> [account]
import { startSession } from './session.mjs';

const [evidenceDir, account = 'athlete'] = process.argv.slice(2);
if (!evidenceDir) {
  console.error('usage: node smoke.mjs <evidenceDir> [account]');
  process.exit(1);
}

const s = await startSession({ evidenceDir, name: `smoke-${account}` });
try {
  await s.page.goto(s.url('/login/'));
  await s.shot('login-page');
  await s.login(account);
  await s.shot('after-login');
} finally {
  await s.end();
}

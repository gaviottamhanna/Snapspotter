/**
 * Fails when work on the website changed the phone app. Compares everything outside website/ (except
 * the notes PLAN.md and PROGRESS.md) with a commit: node scripts/check_app_untouched.mjs [commit]
 * The default is the app's state when the website was started.
 */
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const base = process.argv[2] ?? 'b8baf8d5b869dbcabc0b6bb89b3e7ec7d504a4a5';
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' });
const files = [...git('diff', '--name-only', base).split('\n'), ...git('ls-files', '--others', '--exclude-standard', '--full-name').split('\n')]
  .filter((f) => f && !f.startsWith('website/') && f !== 'PLAN.md' && f !== 'PROGRESS.md');
if (files.length) {
  console.error(`The app changed since ${base.slice(0, 7)}:\n${files.join('\n')}`);
  process.exit(1);
}
console.log('The phone app is unchanged.');

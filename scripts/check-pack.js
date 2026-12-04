// Checks what `npm pack` would publish: the build, the docs files npm always adds, the
// `core` stub for node10 resolution, and nothing else.
import {execFileSync} from 'node:child_process';

const allowed = [
  /^dist\//u,
  /^core\/package\.json$/u,
  /^package\.json$/u,
  /^README\.md$/u,
  /^LICENSE\.md$/u,
  /^THIRD-PARTY-NOTICES\.md$/u
];
const required = ['dist/index.js', 'dist/index.cjs', 'dist/index.d.ts', 'README.md', 'LICENSE.md'];

const [report] = JSON.parse(
  execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {encoding: 'utf8'})
);
const files = report.files.map((file) => file.path);
const unexpected = files.filter((file) => !allowed.some((pattern) => pattern.test(file)));
const missing = required.filter((file) => !files.includes(file));
if (unexpected.length || missing.length) {
  console.error({unexpected, missing});
  process.exit(1);
}
console.log(`tarball: ${String(files.length)} files, ${String(report.size)} bytes packed`);

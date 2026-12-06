// Счётчик загрузок: сумма download_count всех .nasprowin в GitHub Releases
// по каждому окну → поле downloads в index.json. Запускается GitHub Action
// раз в 6 часов и tools/publish.mjs перед публикацией.
// node scripts/stats.mjs [index.json] — токен из GITHUB_TOKEN, репозиторий из GITHUB_REPOSITORY.
import fs from 'node:fs';
import path from 'node:path';

const file = process.argv[2] || path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'index.json');
const repo = process.env.GITHUB_REPOSITORY || 'nasiboveditor-dotcom/naspro-store';
const token = process.env.GITHUB_TOKEN || '';

const counts = {};
for (let page = 1; page < 50; page++) {
  const r = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`, {
    headers: { 'User-Agent': 'naspro-store-stats', Accept: 'application/vnd.github+json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }
  });
  if (!r.ok) throw new Error('GitHub API ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const list = await r.json();
  for (const rel of list) for (const a of rel.assets || []) {
    const m = a.name.match(/^(.+)-\d+\.\d+\.\d+\.nasprowin$/);
    if (m) counts[m[1]] = (counts[m[1]] || 0) + (a.download_count || 0);
  }
  if (list.length < 100) break;
}

const idx = JSON.parse(fs.readFileSync(file, 'utf8'));
let changed = false;
for (const w of idx.windows) {
  const n = counts[w.id] || 0;
  if (w.downloads !== n) { w.downloads = n; changed = true; }
}
if (changed) { idx.statsAt = new Date().toISOString(); fs.writeFileSync(file, JSON.stringify(idx, null, 2)); }
console.log(changed ? '✓ downloads updated: ' + JSON.stringify(counts) : '✓ downloads unchanged');

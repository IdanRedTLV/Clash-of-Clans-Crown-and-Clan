// Turn the integrated browser inventory into a browsable, local QA gallery.
// The gallery is evidence from test fixtures, not a source-design comparison.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? 'output/ui-fidelity');
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  );
const source = (folder, file) =>
  relative(root, join(folder, file)).split('/').map(encodeURIComponent).join('/');
const reports = [];
async function collect(directory, nested) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const folder = join(directory, entry.name);
    try {
      const report = JSON.parse(await readFile(join(folder, 'controls.json'), 'utf8'));
      reports.push({ folder, report });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      if (nested) await collect(folder, false);
    }
  }
}
await collect(root, true);
if (!reports.length) throw new Error(`No browser inventories found in ${root}`);
reports.sort(
  (a, b) =>
    a.report.viewport.width - b.report.viewport.width ||
    a.report.viewport.height - b.report.viewport.height ||
    Number(!!a.report.insets) - Number(!!b.report.insets) ||
    (a.report.browser ?? '').localeCompare(b.report.browser ?? ''),
);
const cards = reports
  .map(({ folder, report }) => {
    const { viewport, records, errors, findings, opened, actionFamilies, environment, insets } =
      report;
    const rendering = [
      [report.browser, report.browserVersion].filter(Boolean).join(' '),
      report.input && `${report.input} input`,
      environment && `${environment.dpr}× DPR`,
      insets &&
        `Insets (top/right/bottom/left): ${insets.top}/${insets.right}/${insets.bottom}/${insets.left}px`,
    ].filter(Boolean);
    const controls = records.reduce((sum, row) => sum + row.controls.length, 0);
    const screenshots = records.filter((row) => row.screenshot).length;
    const diagnostics = [
      ...errors,
      ...findings,
      ...(report.missingPanels ?? []).map((panel) => `Missing panel: ${panel}`),
    ];
    const status =
      report.completed !== true
        ? 'Incomplete or legacy report'
        : diagnostics.length
          ? 'Findings'
          : 'No recorded issues';
    return `<section><h2>${viewport.width} × ${viewport.height} · ${escape(status)}</h2>
${rendering.length ? `<p>${escape(rendering.join(' · '))}</p>` : ''}
<p>${records.length} presentations · ${opened.length} panel types · ${controls} controls · ${actionFamilies.length} action families · ${screenshots} captures · <a href="${source(folder, 'controls.json')}">Full JSON inventory</a></p>
${diagnostics.length ? `<ul class="issues">${diagnostics.map((issue) => `<li>${escape(issue)}</li>`).join('')}</ul>` : ''}
<div class="grid">${records
      .map((row) => {
        const url = row.screenshot ? source(folder, row.screenshot) : null;
        const geometry = row.geometry;
        return `<article><h3>${escape(row.surface)}</h3>${url ? `<a href="${url}"><img loading="lazy" src="${url}" alt="${escape(row.surface)} at ${viewport.width} by ${viewport.height}"></a>` : '<p class="muted">No screenshot requested</p>'}
<p>${row.controls.length} controls${geometry ? ` · ${Math.round(geometry.width)} × ${Math.round(geometry.height)} window` : ''}</p>
${geometry ? `<details><summary>Window geometry</summary><pre>${escape(JSON.stringify(geometry, null, 2))}</pre></details>` : ''}
</article>`;
      })
      .join('\n')}</div></section>`;
  })
  .join('\n');
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Crown & Clan UI review</title><style>
:root{color-scheme:dark;font:16px/1.5 system-ui,sans-serif;background:#182d28;color:#f5eacb}body{max-width:1800px;margin:auto;padding:20px}h1,h2,h3{line-height:1.2}a{color:#f1cb7e}section{border-top:1px solid #87704b;padding:16px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:14px}article{background:#263f36;border:1px solid #a08b63;border-radius:10px;padding:12px;min-width:0}article h3{font-size:15px;margin:0 0 8px}article img{width:100%;height:360px;object-fit:contain;display:block;background:#12251f}article p,.muted{font-size:13px;color:#d6dfc8}pre{overflow:auto;font-size:12px}.issues{color:#ffd2ae}summary{cursor:pointer}details{font-size:13px}
</style><h1>Crown & Clan — visual QA gallery</h1><p>Captured browser states of the authored interface. Open a screenshot to inspect its original pixels. Geometry and control checks are not claims of exact fidelity to an external game.</p>${cards}</html>`;
await writeFile(join(root, 'index.html'), html);
console.log(`Wrote ${join(root, 'index.html')} (${reports.length} browser profiles)`);

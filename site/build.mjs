import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { examples, posts } from './content.mjs';

process.chdir(dirname(fileURLToPath(import.meta.url)));
const origin = 'https://priory.land';
const repo = 'https://github.com/aither-computer/priory';
const assets = 'dist';
const pages = new Map();
const corpus = JSON.parse(readFileSync('../specs/Conformance.json', 'utf8'));
const vectors = readFileSync('../specs/ScoreMerge.tsv');
if (corpus.format !== 1 || corpus.scoring.vectors !== 'ScoreMerge.tsv' ||
    corpus.scoring.sha256 !== createHash('sha256').update(vectors).digest('hex')) {
  throw new Error('Conformance corpus and scoring vectors must be published at matching revisions.');
}
const caseCount = Object.keys(corpus.scoring.prefixes).length +
  Object.keys(corpus.posterior.cases).length + Object.keys(corpus.training.cases).length;

const targets = JSON.parse(readFileSync('../ci/targets.json', 'utf8'));
if (targets.length < 41 || new Set(targets).size !== targets.length ||
    !targets.every(t => typeof t === 'string' && /^[a-z0-9_][a-z0-9_.]*(?:-[a-z0-9_.]+)+$/.test(t))) {
  throw new Error('Expected at least 41 unique Rust target triples.');
}
const glyph = `<svg aria-hidden="true" viewBox="0 0 28 28" fill="currentColor"><path d="M14 0l2.3 9.7 7.6-5.6-5.6 7.6L28 14l-9.7 2.3 5.6 7.6-7.6-5.6L14 28l-2.3-9.7-7.6 5.6 5.6-7.6L0 14l9.7-2.3-5.6-7.6 7.6 5.6Z"/><circle fill="#faf5e8" cx="14" cy="14" r="2.4"/></svg>`;
const rule = `<div class="divide" aria-hidden="true"><svg viewBox="0 0 100 24" fill="currentColor"><path d="M50 0q1 10 12 12-11 2-12 12-2-10-12-12Q48 10 50 0ZM2 12l4-3 4 3-4 3zm88 0 4-3 4 3-4 3z"/><path d="M8 12h30m24 0h30M24 8q12-8 17 0-9 3-17 0Zm0 8q12 8 17 0-9-3-17 0Zm52-8Q64 0 59 8q9 3 17 0Zm0 8q-12 8-17 0 9-3 17 0Z" stroke="currentColor" stroke-width="1.1" fill="none"/></svg></div>`;
const arrow = `<svg class="arrow" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 10h17m-7-7 7 7-7 7"/></svg>`;
const github = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.8 11.8 0 0 0-3.7 23c.6.1.8-.25.8-.57v-2.2c-3.3.72-4-1.4-4-1.4-.53-1.36-1.32-1.72-1.32-1.72-1.08-.74.08-.72.08-.72 1.19.09 1.82 1.23 1.82 1.23 1.06 1.82 2.78 1.3 3.46 1 .1-.76.42-1.28.76-1.58-2.64-.3-5.42-1.32-5.42-5.9 0-1.3.46-2.36 1.22-3.19-.12-.3-.53-1.51.12-3.14 0 0 1-.32 3.27 1.22a11.3 11.3 0 0 1 5.96 0c2.27-1.54 3.27-1.22 3.27-1.22.65 1.63.24 2.84.12 3.14a4.61 4.61 0 0 1 1.22 3.19c0 4.59-2.79 5.6-5.44 5.89.43.37.81 1.1.81 2.22v3.19c0 .32.22.68.82.57A11.8 11.8 0 0 0 12 .5Z"/></svg>`;
const brand = `<a href="/" class="brand"><img src="/priory.svg" width="48" height="48" alt="">Priory</a>`;
const link = (to, label, cls='text-link') => `<a href="${to}" class="${cls}">${label}${arrow}</a>`;
const meta = text => `<div class="meta">${glyph}${text}</div>`;
const date = post => `<time datetime="${post.date}">${new Date(post.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})}</time>`;

function page(path, title, description, body) {
  if (pages.has(path)) throw new Error(`Duplicate page: ${path}`);
  const nav = ['Docs','Examples','Benchmarks','Blog'].map(label => {
    const href = `/${label.toLowerCase()}/`;
    return `<a href="${href}"${path.startsWith(href) ? ` aria-current="${path === href ? 'page' : 'location'}"` : ''}>${label}</a>`;
  }).join('');
  pages.set(path, `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Priory</title><meta name="description" content="${description}">
${path === '/404.html' ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${origin}${path}">`}
<link rel="icon" href="/priory.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/eb-garamond.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css"></head>
<body><header class="wrap"><nav aria-label="Main">${brand}<div>${nav}<a class="github" aria-label="GitHub" href="${repo}">${github}<span>GitHub</span><svg class="arrow" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 16 16 4M5 4h11v11"/></svg></a></div></nav></header>
<main class="wrap">${body}</main>
<footer><div class="wrap">${brand}<a href="/docs/">Docs</a><a href="/examples/">Examples</a><a href="/benchmarks/">Benchmarks</a><a href="/blog/">Blog</a><a href="${repo}">GitHub</a></div></footer></body></html>\n`);
}

const topics = [
  ['classical', 'Classical learning', 'Fit a pipeline without letting test data influence the training step.', 'Pipeline'],
  ['bayes', 'Bayesian inference', 'Separate uncertainty about a model from the noise in a new observation.', 'Posterior'],
  ['neural', 'Deep learning', 'Follow an optimizer step by step, even across a training restart.', 'Training'],
];
const chapters = topics.map(([id, title, description, model]) => `<a class="chapter" href="/examples/${examples.find(e => e.model === model).slug}/">
  <img width="90" height="80" src="/chapters.svg#${id}" alt=""><h2>${title}</h2><p>${description}</p></a>`).join('');
const latest = posts[0];
page('/', 'Machine learning in Rust', 'Priory is a Rust machine learning library in development for classical learning, Bayesian inference and deep learning.', `
<section class="hero"><div class="hero-copy">${meta('In development')}
  <h1>Machine learning<br><em>in Rust.</em></h1>
  <p>Priory brings classical, Bayesian, and deep learning together in one Rust crate, designed for formal verification.</p>
  <div class="actions">${link('/docs/', 'Read the docs', 'button')}${link('/examples/', 'Explore examples')}</div>
</div><img class="art" src="/abbey.svg" width="760" height="540" alt="A woodcut of a hilltop priory, with pennants flying above the trees and a stone bridge across the river."></section>
${rule}<section class="chapters" aria-label="Featured examples">${chapters}</section>
<section class="news split"><div><div class="meta">From the blog</div><h2>${latest.title}</h2></div>${link(`/blog/${latest.slug}/`,'Read the post')}</section>`);

page('/docs/', 'Documentation', 'The design of Priory, its planned Cargo features, and how to check the first formal specifications.', `
<div class="docs"><aside aria-label="Contents"><div class="meta">Documentation</div>
<a href="#start">Introduction</a><a href="#features">Planned features</a><a href="#platforms">Planned platforms</a><a href="#verification">Verification</a><a href="#run">Run a model</a></aside>
<article class="article"><h1 id="start">About Priory</h1>
<p class="lede">Priory is a Rust machine learning library in development. We are specifying how it should behave before writing the implementation.</p>
<p class="note">The first planned release is <code>priory 0.0.1</code>. There is no Rust release to install yet. You can explore ${examples.length} worked examples today and check the accompanying specifications with Quint.</p>
<p>Priory’s original work is available under the <a href="https://opensource.org/license/mit">MIT License</a> or <a href="https://www.apache.org/licenses/LICENSE-2.0">Apache License 2.0</a>, at your option. Third-party materials keep their own terms.</p>
<h2 id="features">One crate, optional features</h2>
<p>The base will cover row identity, splits, estimator interfaces and shared metrics. We’re designing it for <code>no_std</code> inference without a heap. Optional <code>alloc</code> and <code>std</code> features will add owned buffers and host services. Training dependencies should stay off devices that only need prediction.</p>
<ul><li><code>classical</code> for preprocessing, fitted pipelines, classical models and model selection.</li>
<li><code>probability</code> and <code>effects</code> for distributions, constraints, named random variables, conditioning and replay.</li>
<li><code>bayes</code> for posterior analysis and prediction, <code>nuts</code> for sampling and <code>vi</code> for variational inference.</li>
<li><code>training</code> for training loops and checkpoints, <code>nn</code> for neural models on <a href="https://burn.dev/">Burn</a> and <code>wgpu</code> for optional acceleration.</li></ul>
<p>These names describe the design, not an available API. The goal is to share evaluation across models without making classical users compile an accelerator backend.</p>
<h2 id="platforms">Planned platforms</h2>
<p>We’re targeting ${targets.length} Rust platforms, from servers and phones to browsers and microcontrollers. None is supported by a Priory release yet.</p>
<p>The goal is to train once and move a fitted model, its preprocessing and its feature order to another machine. Prediction must be possible using caller-provided memory. A model that is too large for a device must be rejected before writing any results.</p>
<details><summary>View all ${targets.length} proposed Rust targets</summary>
<ul>${targets.map(t => `<li><code>${t}</code></li>`).join('')}</ul></details>
<p>Our pull request checks compile a small, standalone Rust test for each target. We use Miri to interpret the test with the target’s memory layout, including 32-bit sizes and big-endian data. That doesn’t establish that a Priory application links or runs on a device. Hardware tests, formal proofs and optional backends need separate evidence.</p>
<p>Correctness and formal verification come first. Performance comes next in every design decision. See <a href="/benchmarks/">how we measure work</a> without trading away accuracy.</p>
<h2 id="verification">What verification means</h2>
<p>A Quint specification describes states, the transitions between them and the conditions that must hold. We enumerate every reachable state in a small, fixed problem and check those conditions at each step. For example, the <a href="/examples/resume-training/">training model</a> asks whether a resumed experiment takes the same steps as an uninterrupted one.</p>
<p>Our plan is to use <a href="https://github.com/google/anneal">Anneal</a> and Lean 4 to verify the Rust implementation against the contracts. Checking a finite model does not prove Rust correctness, the accuracy of an external numerical kernel or the convergence of a sampler.</p>
<p>Rust is the planned reference implementation. The mathematical contracts define the results and errors, independently of Rust syntax or data layout. Our <a href="/examples/merge-scores/">scoring example</a> gives the same inputs and expected observations to any implementation. Each needs its own evidence.</p>
<h3>What has to match across languages?</h3>
<p>A portable profile describes a capability’s inputs, legal steps, failure behavior and observations. It also gives worked cases, proof obligations and resource limits. A different implementation can choose its own data structures. It still has to show what happened at each step.</p>
<ul><li>In <a href="/examples/merge-scores/">scoring</a>, rejecting a batch must leave the next call with exactly the previous rows.</li>
<li>In <a href="/examples/future-observations/">posterior prediction</a>, replaying supplied noise must preserve which draw produced each observation. That does not test a random number generator.</li>
<li>In <a href="/examples/resume-training/">training</a>, the same final weight cannot excuse an extra optimizer step.</li></ul>
<p>Try all ${caseCount} cases. Save the <a href="/specs/Conformance.json" download>observation traces (JSON)</a> and <a href="/specs/ScoreMerge.tsv" download>scoring vectors (TSV)</a> together. The <a href="/specs/Conformance.md" download>decoding guide (Markdown)</a> explains the field order, scales and rejection cases.</p>
<p>We plan to use <strong>property-based testing</strong>. In the <a href="/examples/train-test-leakage/">pipeline example</a>, change a held-out value from 8 to 800. The prediction for that row may change, but the scaler fitted on the training rows must stay the same. We’ll generate variations, reduce failures to small examples and keep them as regression tests. Finding one counterexample disproves a rule; passing many examples doesn’t prove it.</p>
<h2 id="run">Run a model</h2>
<p>Use <a href="https://quint-lang.org/">Quint</a> 0.35.0 with its Rust evaluator 0.8.0 and GNU coreutils. Our <a href="${repo}#pick-up-the-factory-on-another-machine">development environment</a> pins these tools. Save <a href="/specs/Pipeline.qnt" download>Pipeline.qnt</a> and <a href="/specs/Finite.qnt" download>Finite.qnt</a> together in a fresh directory. From that directory, run:</p>
<pre><code>timeout -k 1s 120s quint test Pipeline.qnt --backend=rust --max-samples=1 --verbosity=3 --match='^exhaustiveTest$'</code></pre>
<p>Look for a passing <code>exhaustiveTest</code>, 156 distinct states and depth 9. One test explores the entire bounded graph, not one random path. Other examples declare their own counts and depths in <code>exhaustiveTest</code>.</p>
<p>To see the check catch leakage, edit a disposable copy. In <code>FitScaler</code>, replace <code>Scale(s, Train(s, f))</code> with <code>Scale(s, Input)</code>. Running it again should report a violation of <code>FitIsolation</code>.</p>
<div class="actions">${link('/examples/','See all examples','button')}</div></article></div>`);
function collection(section, label, intro, items) {
  const base = `/${section}/`;
  const entries = items.map(item => {
    const href = `${base}${item.slug}/`;
    const category = item.model ? item.area : date(item);
    const downloads = item.model ? `<h2>Check the specification</h2><p>Download both files, then follow the <a href="/docs/#run">Quint instructions</a> using <code>${item.model}</code> as the model name.</p>
      <div class="actions">${[item.model,'Finite'].map(name => `<a class="text-link" download href="/specs/${name}.qnt">${name}.qnt ↓</a>`).join('')}</div>` : '';
    page(href, item.title, item.summary, `<article class="article">${meta(category)}<h1>${item.title}</h1><p class="lede">${item.summary}</p>${rule}${item.body}${downloads}<div class="actions">${link(base, item.model?'All examples':'All posts')}</div></article>`);
    return `<a class="entry" href="${href}"><div class="meta">${category}</div><div><h2>${item.title}</h2><p>${item.summary}</p></div>${arrow}</a>`;
  });
  page(base, label, intro, `<div class="intro"><h1>${label}</h1><p>${intro}</p></div>${rule}<div class="entries">${entries.join('')}</div>`);
}
collection('examples', 'Worked examples', 'Small, hand-worked problems with downloadable Quint models. Each one catches a different way a plausible answer can be wrong.', examples);
collection('blog', 'Blog', 'Essays on statistics, machine learning and the mathematics behind Priory.', posts);
page('/benchmarks/', 'Benchmarks', 'What Priory measures, how to reproduce the results and where the evidence stops.', `
<article class="article">${meta('Performance · 22 Dec 2026')}<h1>Benchmarks</h1>
<p class="lede">First, get the answer right and verify it. Then measure how much time and memory it took.</p>
<p class="note">These are two checks of our portability fixture. Priory has no released ML implementation yet. These numbers tell us nothing about model training or prediction speed.</p>
<h2>One batch of 4,096 inputs</h2>
<p>Each row below is a separate Rust benchmark. The timer excludes input construction and an independent check of the result. It includes the loop and the sum that consumes its output.</p>
<table><thead><tr><th>Work</th><th>Median</th><th>Min–max</th></tr></thead>
<tbody><tr><td>Decode IDs and weights</td><td>4.268 µs</td><td>4.136–43.87 µs</td></tr>
<tr><td>Check square sizes</td><td>1.101 µs</td><td>0.939–2.836 µs</td></tr></tbody></table>
<p>The first case reads little-endian 64-bit row IDs above the 32-bit limit and signed 32-bit floating-point weights. The second squares side lengths 1 through 4,096 with checked multiplication. Overflow rejection is tested separately.</p>
<p>Local wall time, 100 samples per case, one iteration per sample. Intel Core Ultra 9 275HX, WSL2 Linux, <code>x86_64-unknown-linux-gnu</code>, Rust nightly <code>bd0fb336e</code>, LLVM 23.1.8, optimized Divan build. The wide range shows why this machine is not a regression threshold.</p>
${link('/benchmarks-2026-12-22.txt','Run summary and source hashes')}
<h2>Continuous testing</h2>
<p>Our pull requests run both cases under <a href="https://codspeed.io/docs/benchmarks/rust">CodSpeed</a> CPU simulation. The <a href="${repo}/actions/runs/51135448328/job/157916995646">first measured run with native Git</a> failed at profile upload. We don’t have a hosted baseline or a regression comparison yet.</p>
<p>A simulated cost is not elapsed time on a phone or microcontroller. A speedup only counts if the same checks pass at the same precision and quality.</p>
<p>See the <a href="${repo}/actions">CI runs</a> for current checks. We publish reviewed measurements here separately from CI and from formal proofs.</p>
<h2>Reproduce locally</h2>
<pre><code>devenv --profile benchmarks shell
cd ci
cargo test --locked --lib
cargo bench --locked --bench portability</code></pre>
<p>Compare the source hashes before comparing times. Run on an idle machine and keep changes to the compiler, inputs or hardware separate from changes to the implementation.</p></article>`);
page('/404.html','Page not found','Page not found.',`<div class="intro">${meta('404')}<h1>Page not found</h1><p>The page you’re looking for isn’t here. <a href="/">Return to Priory</a>.</p></div>`);

// Publish an allowlist, never the research checkouts or repository root.
const models = readdirSync('../specs').filter(file => file.endsWith('.qnt') && file !== 'Finite.qnt').map(file => file.slice(0,-4));
if (models.sort().join() !== examples.map(e => e.model).sort().join()) throw new Error('Every Quint model needs a matching worked example.');
rmSync(assets, { force: true, recursive: true });
cpSync('assets', assets, { recursive: true });
for (const file of ['Conformance.json', 'ScoreMerge.tsv', 'Conformance.md']) {
  cpSync(`../specs/${file}`, join(assets, 'specs', file));
}
for (const model of ['Finite', ...models]) {
  const file = `specs/${model}.qnt`;
  cpSync(`../${file}`, join(assets,file));
}
for (const [path, html] of pages) {
  const file = join(assets,path,path.endsWith('/') ? 'index.html' : '');
  mkdirSync(dirname(file), {recursive:true});
  writeFileSync(file,html);
}
for (const [path, html] of pages) {
  for (const [,url] of html.matchAll(/(?:href|src)="(?!https:)([^"]+)"/g)) {
    const { pathname, hash } = new URL(url,origin+path);
    const target = pages.get(pathname);
    if (!target && !existsSync(join(assets,pathname))) throw new Error(`Broken link: ${path} → ${url}`);
    if (target && hash && !target.includes(`id="${hash.slice(1)}"`)) throw new Error(`Missing anchor: ${url}`);
  }
}
for (const [,path] of readFileSync('assets/style.css','utf8').matchAll(/url\(['"]?(\/[^'"\)]+)\b/g)) {
  if (!existsSync(join(assets,path))) throw new Error(`Missing CSS asset: ${path}`);
}
const urls = [...pages.keys()].filter(p => p !== '/404.html').map(p => `<url><loc>${origin}${p}</loc></url>`);
writeFileSync('dist/sitemap.xml', `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>\n`);
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
console.log(`Built ${pages.size} pages with ${models.length} models and checked local links.`);

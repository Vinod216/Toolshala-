const siteRoot = new URL('./', import.meta.url);
const resolveSitePath = path => new URL(path.replace(/^\/+/, ''), siteRoot);
const box = document.querySelector('.lookup');
const input = document.querySelector('#home-search');
const clear = document.querySelector('#clear-search');
const panel = document.querySelector('#home-results');
const list = panel.querySelector('ul');
const status = panel.querySelector('p');

const normalize = value => value.normalize('NFC').toLowerCase()
  .replace(/[^\p{Letter}\p{Number}\p{Mark}]+/gu, ' ').trim();
const entries = new Map();
function add(path, title, keywords = '') {
  if (!entries.has(path)) {
    entries.set(path, { path, title, terms: normalize(title + ' ' + keywords + ' ' + path.slice(1, -5)) });
  }
}

// Immediately usable, even if the larger directory is still loading.
for (const link of document.querySelectorAll('main a[data-keywords]')) {
  add('/' + link.pathname.slice(siteRoot.pathname.length) + link.hash, link.textContent.trim().replace(/\s*→$/, ''), link.dataset.keywords);
}
box.hidden = false;
let directory;
function loadDirectory() {
  if (directory) return;
  directory = fetch(resolveSitePath('search-index.json'))
    .then(response => {
      if (!response.ok) throw new Error(`Search index unavailable (${response.status})`);
      return response.json();
    })
    .then(items => {
      for (const [path, title] of items) add(path, title);
      if (document.activeElement === input && !panel.hidden) showMatches();
    })
    .catch(() => { directory = null; });
}

function showMatches() {
  const query = normalize(input.value);
  clear.hidden = !input.value;
  panel.hidden = !query;
  list.replaceChildren();
  if (!query) return;
  const words = query.split(' ');
  const matches = [...entries.values()].filter(({ terms }) => {
    const tokens = terms.split(' ');
    return words.every(word => tokens.some(token => token.startsWith(word)));
  });
  const rank = item => item.terms.startsWith(query) ? 0 : item.terms.includes(query) ? 1 : 2;
  matches.sort((a, b) => rank(a) - rank(b));
  status.textContent = matches.length ? 'Matching resources' : 'No match. Try CET, resume or photo.';
  for (const item of matches.slice(0, 8)) {
    const row = document.createElement('li');
    const link = document.createElement('a');
    link.href = resolveSitePath(item.path).href;
    link.textContent = item.title;
    row.append(link);
    list.append(row);
  }
}

function reset() {
  input.value = '';
  showMatches();
  input.focus();
}
clear.addEventListener('click', reset);
input.addEventListener('input', showMatches);
input.addEventListener('focus', () => { loadDirectory(); showMatches(); });
box.addEventListener('keydown', event => {
  if (event.isComposing) return;
  if (event.key === 'Escape') return reset();
  if (panel.hidden) return;
  const links = [...list.querySelectorAll('a')];
  if (!links.length) return;
  if (event.key === 'Enter' && event.target === input) links[0].click();
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const at = links.indexOf(event.target);
    const next = at + (event.key === 'ArrowDown' ? 1 : -1);
    (links[next] || input).focus();
  }
});
document.addEventListener('pointerdown', event => {
  if (!box.contains(event.target)) panel.hidden = true;
});
box.addEventListener('focusout', event => {
  if (!box.contains(event.relatedTarget)) panel.hidden = true;
});

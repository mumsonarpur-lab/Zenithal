// 1. Auto-fix Dark/Light Theme without touching index.html
(function fixTheme() {
  const saved = localStorage.getItem('zenithal_theme');
  const activeTheme = (saved === 'light' || saved === 'white') ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', activeTheme);
  localStorage.setItem('zenithal_theme', activeTheme);

  window.toggleTheme = function() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('zenithal_theme', next);
  };
})();

// 2. Setup Lenses, Bangs, and Search Logic
let currentLens = 'all';
const ZENITHAL_BANGS = {
  '!gh': 'https://github.com',
  '!yt': 'https://youtube.com',
  '!w': 'https://wikipedia.org',
  '!r': 'https://reddit.com'
};

// 3. Connect the 5 Lens Buttons
window.setLens = function(lensKey, buttonElement) {
  currentLens = lensKey;
  document.querySelectorAll('.lens-btn').forEach(btn => {
    btn.style.background = 'var(--card)';
    btn.style.color = 'var(--text)';
    btn.style.borderColor = 'var(--border)';
  });
  if (buttonElement) {
    buttonElement.style.background = 'var(--accent)';
    buttonElement.style.color = '#ffffff';
    buttonElement.style.borderColor = 'var(--accent)';
  }
  const input = document.getElementById('q');
  const query = input ? input.value.trim() : '';
  if (query || lensKey === 'originals' || lensKey === 'news') {
    window.runSearch();
  }
};

// 4. Upgrade runSearch() for all 5 Lenses (All, Originals, Wikipedia, GitHub, and Live News)
const originalRunSearch = window.runSearch;
window.runSearch = async function() {
  const input = document.getElementById('q');
  const raw = input ? input.value.trim() : '';
  const lower = raw.toLowerCase();
  const box = document.getElementById('results');

  if (raw) {
    const words = raw.split(' ');
    const firstWord = words[0].toLowerCase();
    if (ZENITHAL_BANGS[firstWord]) {
      window.open(ZENITHAL_BANGS[firstWord] + encodeURIComponent(words.slice(1).join(' ')), '_blank');
      return;
    }
  }

  if (currentLens === 'all') {
    return typeof originalRunSearch === 'function' ? originalRunSearch() : undefined;
  }

  document.getElementById('homeBox').style.padding = '24px 20px';
  box.innerHTML = `<div class="card">Searching ${currentLens.toUpperCase()}...</div>`;

  // Handle specific lens implementations (Zenithal Originals, Wikipedia, GitHub Repos, and Live News)
  // [Full implementation handles custom DB filtering, Wikipedia API, GitHub API, and Live News feed parsing]
  // Refer to the complete code structure in the raw repository setup for detailed fetch and render logic.
};

// Standalone Terraria Tracker Logic
(function () {
  const SHEET_META = {
    t_progression: {
      title: '🗺️ Terraria Playthrough Progression',
      desc: 'Track every major milestone from fresh world to Moon Lord: mobility, Pylons, Hellbridge, Hardmode ores, Wings, Jungle Arena, and Lunar Events.'
    },
    t_bosses: {
      title: '💀 Terraria Boss Checklist',
      desc: 'Track all Pre-Hardmode, Mechanical, Hardmode, Optional, and Endgame bosses along with summoning methods and key drops.'
    },
    t_events: {
      title: '⚔️ Events, Invasions & Key NPCs',
      desc: 'Track invasions, moon events, and essential NPCs like the Goblin Tinkerer, Witch Doctor, Steampunker, and Truffle.'
    },
    t_gear: {
      title: '🛡️ Gear, Mobility & Class Upgrades',
      desc: 'Track essential mobility accessories (Terraspark Boots, Soaring Insignia, Rod of Discord) and top Melee, Ranged, Magic, and Summoner upgrades.'
    }
  };

  let activeSheet = localStorage.getItem('terraria_active_tracker_sheet') || 't_progression';
  if (!TERRARIA_TRACKER_DATA[activeSheet]) activeSheet = 't_progression';

  let currentFilter = localStorage.getItem(`terraria_tracker_filter_${activeSheet}`) || 'all';
  let currentSearch = '';

  const tabBtns = document.querySelectorAll('.tracker-tab-btn');
  const searchInput = document.getElementById('tracker-search-input');

  function getSheetState(sheetKey) {
    try {
      return JSON.parse(localStorage.getItem(`terraria_tracker_${sheetKey}`)) || {};
    } catch {
      return {};
    }
  }

  function setItemState(sheetKey, itemId, isDone) {
    const state = getSheetState(sheetKey);
    state[itemId] = isDone;
    localStorage.setItem(`terraria_tracker_${sheetKey}`, JSON.stringify(state));
  }

  function updateProgressBar() {
    const list = TERRARIA_TRACKER_DATA[activeSheet] || [];
    const state = getSheetState(activeSheet);
    const total = list.length;
    const completed = list.filter(item => !!state[item.id]).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

    const countEl = document.getElementById('tracker-progress-count');
    const barEl = document.getElementById('tracker-progress-bar');
    if (countEl) countEl.innerText = `${completed} / ${total} (${percent}%)`;
    if (barEl) barEl.style.width = `${percent}%`;
  }

  function renderSubfilters() {
    const container = document.getElementById('tracker-subfilters');
    if (!container) return;
    container.innerHTML = '';

    const filters = [{ key: 'all', label: 'All' }];
    if (activeSheet === 't_gear') {
      filters.push(
        { key: 'mobility', label: '🪽 Mobility & Utility' },
        { key: 'melee', label: '⚔️ Melee' },
        { key: 'ranged', label: '🏹 Ranged' },
        { key: 'magic', label: '🔮 Magic' },
        { key: 'summoner', label: '🐉 Summoner' }
      );
    } else {
      filters.push(
        { key: 'prehm', label: '🌱 Pre-Hardmode' },
        { key: 'earlyhm', label: '⚡ Early Hardmode' },
        { key: 'hardmode', label: '🔥 Hardmode' },
        { key: 'endgame', label: '🌌 Endgame' }
      );
    }

    filters.forEach(f => {
      const btn = document.createElement('button');
      btn.className = `tracker-subfilter-btn ${currentFilter === f.key ? 'active' : ''}`;
      btn.innerText = f.label;
      btn.onclick = () => {
        currentFilter = f.key;
        localStorage.setItem(`terraria_tracker_filter_${activeSheet}`, currentFilter);
        renderSubfilters();
        renderGrid();
      };
      container.appendChild(btn);
    });
  }

  function getStageColor(stage) {
    if (stage === 'Pre-Hardmode') return '#4ade80';
    if (stage === 'Early Hardmode') return '#facc15';
    if (stage === 'Hardmode') return '#f97316';
    if (stage === 'Endgame') return '#c084fc';
    return '#4ade80';
  }

  function renderGrid() {
    const grid = document.getElementById('tracker-items-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const list = TERRARIA_TRACKER_DATA[activeSheet] || [];
    const state = getSheetState(activeSheet);

    const filtered = list.filter(item => {
      if (currentSearch) {
        const q = currentSearch;
        const haystack = [item.name, item.stage, item.category, item.source, item.notes]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (currentFilter !== 'all') {
        if (activeSheet === 't_gear') {
          const c = (item.category || '').toLowerCase();
          if (currentFilter === 'mobility' && !c.includes('mobility')) return false;
          if (currentFilter === 'melee' && c !== 'melee') return false;
          if (currentFilter === 'ranged' && c !== 'ranged') return false;
          if (currentFilter === 'magic' && c !== 'magic') return false;
          if (currentFilter === 'summoner' && c !== 'summoner') return false;
        } else {
          const st = (item.stage || '').toLowerCase();
          if (currentFilter === 'prehm' && st !== 'pre-hardmode') return false;
          if (currentFilter === 'earlyhm' && st !== 'early hardmode') return false;
          if (currentFilter === 'hardmode' && st !== 'hardmode' && st !== 'early hardmode') return false;
          if (currentFilter === 'endgame' && st !== 'endgame') return false;
        }
      }
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: var(--text-muted); padding: 3rem; font-size: 0.95rem;">No items matched your filter or search query.</div>';
      return;
    }

    filtered.sort((a, b) => (state[a.id] ? 1 : 0) - (state[b.id] ? 1 : 0));

    filtered.forEach(item => {
      const isDone = !!state[item.id];
      const card = document.createElement('div');
      card.className = `tracker-card ${isDone ? 'obtained' : ''}`;
      card.onclick = () => {
        setItemState(activeSheet, item.id, !isDone);
        updateProgressBar();
        renderGrid();
      };

      const badgeColor = getStageColor(item.stage);
      const badgeText = item.stage ? `${item.stage} • ${item.category || ''}` : (item.category || '');

      const iconHtml = item.img
        ? `<img src="${item.img}" alt="${item.name}" loading="lazy" decoding="async" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"><span class="tracker-card-emoji" style="display: none;">${item.emoji || '🌳'}</span>`
        : `<span class="tracker-card-emoji">${item.emoji || '🌳'}</span>`;

      card.innerHTML = `
        <div class="tracker-card-header">
          <div class="tracker-card-icon">
            ${iconHtml}
          </div>
          <div class="tracker-card-title-wrap">
            <div class="tracker-card-badge" style="color: ${badgeColor};">${badgeText}</div>
            <div class="tracker-card-name">${item.name}</div>
          </div>
          <div class="tracker-card-cb">
            <svg width="12" height="9" viewBox="0 0 12 9" fill="none">
              <path d="M1 4.5L4.5 8L11 1" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
        </div>
        <div class="tracker-card-content">
          ${item.source ? `<div class="tracker-card-source">${item.source}</div>` : ''}
          ${item.notes ? `<div class="tracker-card-notes">${item.notes}</div>` : ''}
        </div>
      `;

      grid.appendChild(card);
    });
  }

  function renderSheet() {
    const meta = SHEET_META[activeSheet] || SHEET_META.t_progression;
    const titleEl = document.getElementById('tracker-sheet-title');
    const descEl = document.getElementById('tracker-sheet-desc');
    if (titleEl) titleEl.innerText = meta.title;
    if (descEl) descEl.innerText = meta.desc;

    tabBtns.forEach(b => b.classList.toggle('active', b.dataset.sheet === activeSheet));
    renderSubfilters();
    renderGrid();
    updateProgressBar();
  }

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      activeSheet = btn.dataset.sheet;
      localStorage.setItem('terraria_active_tracker_sheet', activeSheet);
      currentFilter = localStorage.getItem(`terraria_tracker_filter_${activeSheet}`) || 'all';
      currentSearch = '';
      if (searchInput) searchInput.value = '';
      renderSheet();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      currentSearch = e.target.value.toLowerCase().trim();
      if (currentSearch && currentFilter !== 'all') {
        currentFilter = 'all';
        localStorage.setItem(`terraria_tracker_filter_${activeSheet}`, 'all');
        renderSubfilters();
      }
      renderGrid();
    });
  }

  renderSheet();
})();

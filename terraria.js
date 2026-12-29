// Standalone Terraria Icon Progression Tree Tracker (Combined Flow)
(function () {
  const SHEET_KEYS = ['t_progression', 't_bosses', 't_events', 't_gear'];

  let currentFilter = localStorage.getItem('terraria_tracker_filter_combined') || 'all';
  let currentSearch = '';
  let lastInteractedId = null;
  let justCheckedNodeId = null;
  let peakOverlayEl = null;

  function triggerTerrariaConfetti(anchorEl) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = anchorEl && anchorEl.getBoundingClientRect ? anchorEl.getBoundingClientRect() : null;
    const cx = (r && r.width) ? (r.left + r.width / 2) : (window.innerWidth / 2);
    const cy = (r && r.height) ? (r.top + r.height / 2) : (window.innerHeight * 0.42);
    const colors = ['#10b981', '#4ade80', '#fbbf24', '#c084fc', '#38bdf8', '#f97316'];
    for (let i = 0; i < 18; i++) {
      const piece = document.createElement('span');
      piece.className = 'hc-confetti-piece';
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.1;
      const speed = 44 + Math.random() * 66;
      piece.style.left = `${cx}px`;
      piece.style.top = `${cy}px`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty('--cx', `${(Math.cos(angle) * speed).toFixed(1)}px`);
      piece.style.setProperty('--cy', `${(Math.sin(angle) * speed + 28 + Math.random() * 24).toFixed(1)}px`);
      piece.style.setProperty('--cr', `${((Math.random() > 0.5 ? 1 : -1) * (180 + Math.random() * 260)).toFixed(0)}deg`);
      document.body.appendChild(piece);
      setTimeout(() => piece.remove(), 840);
    }
  }

  function showTerrariaPeakEnd({ hero = 'Milestone Complete!', sub = '', pill = '' } = {}) {
    const esc = (s) => String(s || '').replace(/[&<>'"]/g, (t) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[t] || t));
    if (!peakOverlayEl) {
      peakOverlayEl = document.createElement('div');
      peakOverlayEl.className = 'hc-peak-end-overlay';
      peakOverlayEl.setAttribute('role', 'dialog');
      peakOverlayEl.setAttribute('aria-modal', 'true');
      document.body.appendChild(peakOverlayEl);
    }
    const close = () => {
      if (!peakOverlayEl) return;
      peakOverlayEl.classList.remove('is-open');
      document.removeEventListener('keydown', onKey);
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    peakOverlayEl.innerHTML = `
      <div class="hc-peak-end-card">
        <div class="hc-peak-end-badge">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline class="hc-check-path" points="20 6 9 17 4 12"></polyline>
          </svg>
        </div>
        <h3 class="hc-peak-end-hero">${esc(hero)}</h3>
        ${sub ? `<p class="hc-peak-end-sub">${esc(sub)}</p>` : ''}
        ${pill ? `<div class="hc-peak-end-pill">${esc(pill)}</div>` : ''}
        <button type="button" class="hc-peak-end-done">Done</button>
      </div>
    `;
    peakOverlayEl.onclick = (e) => { if (e.target === peakOverlayEl) close(); };
    const doneBtn = peakOverlayEl.querySelector('.hc-peak-end-done');
    if (doneBtn) doneBtn.onclick = close;
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => {
      peakOverlayEl.classList.add('is-open');
      const badge = peakOverlayEl.querySelector('.hc-peak-end-badge');
      if (badge) triggerTerrariaConfetti(badge);
      if (doneBtn) doneBtn.focus();
    });
  }

  function updateTerrariaProgressPill(list, allStates) {
    const pill = document.getElementById('terraria-progress-pill');
    if (!pill) return;
    const total = list.length;
    const done = list.filter(it => isItemDone(allStates, it._sheet, it.id)).length;
    const rem = Math.max(0, total - done);
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    pill.style.setProperty('--t-pct', `${pct}%`);
    pill.classList.toggle('is-near-goal', total > 0 && pct >= 75 && pct < 100);
    pill.classList.toggle('is-complete', total > 0 && pct === 100);
    if (total === 0) {
      pill.textContent = '0 / 0';
    } else if (rem === 0) {
      pill.textContent = `${done} / ${total} • Complete!`;
    } else if (pct >= 75) {
      pill.textContent = `${done} / ${total} • Only ${rem} left`;
    } else {
      pill.textContent = `${done} / ${total} • ${rem} left`;
    }
    pill.title = total > 0
      ? (rem === 0 ? 'All Terraria progression steps completed!' : `${done} of ${total} steps done (${pct}%) • ${rem} remaining`)
      : 'Terraria Progression Progress';
  }

  const searchInput = document.getElementById('tracker-search-input');

  function getCombinedList() {
    const combined = [];
    SHEET_KEYS.forEach(sheetKey => {
      const items = TERRARIA_TRACKER_DATA[sheetKey] || [];
      items.forEach(item => {
        combined.push({ ...item, _sheet: sheetKey });
      });
    });
    return combined;
  }

  // Shared floating description popover
  let tooltipEl = document.getElementById('tree-tooltip');
  if (!tooltipEl) {
    tooltipEl = document.createElement('div');
    tooltipEl.id = 'tree-tooltip';
    tooltipEl.className = 'tree-tooltip';
    tooltipEl.style.display = 'none';
    document.body.appendChild(tooltipEl);
  }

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

  function getAllStates() {
    const all = {};
    SHEET_KEYS.forEach(k => {
      all[k] = getSheetState(k);
    });
    return all;
  }

  function isItemDone(allStates, sheetKey, itemId) {
    if (allStates[sheetKey] && allStates[sheetKey][itemId]) return true;
    return SHEET_KEYS.some(k => !!(allStates[k] && allStates[k][itemId]));
  }

  function renderSubfilters() {
    const container = document.getElementById('tracker-subfilters');
    if (!container) return;
    container.innerHTML = '';

    const classKeys = ['melee', 'ranged', 'magic', 'summoner'];

    const classSelect = document.createElement('select');
    classSelect.className = `tracker-subfilter-btn tracker-class-select ${classKeys.includes(currentFilter) ? 'active' : ''}`;
    classSelect.setAttribute('aria-label', 'Filter by class');
    const classOptions = [
      { key: 'all', label: '⚔️ Class: All' },
      { key: 'melee', label: '⚔️ Melee' },
      { key: 'ranged', label: '🏹 Ranged' },
      { key: 'magic', label: '🔮 Magic' },
      { key: 'summoner', label: '🐉 Summoner' }
    ];
    classOptions.forEach(opt => {
      const option = document.createElement('option');
      option.value = opt.key;
      option.textContent = opt.label;
      if (classKeys.includes(currentFilter) && currentFilter === opt.key) {
        option.selected = true;
      }
      classSelect.appendChild(option);
    });
    classSelect.onchange = () => {
      currentFilter = classSelect.value;
      localStorage.setItem('terraria_tracker_filter_combined', currentFilter);
      renderSubfilters();
      renderTree();
    };
    container.appendChild(classSelect);
  }

  function getStageColor(stage) {
    if (stage === 'Pre-Hardmode') return '#4ade80';
    if (stage === 'Early Hardmode') return '#facc15';
    if (stage === 'Hardmode') return '#f97316';
    if (stage === 'Endgame') return '#c084fc';
    return '#4ade80';
  }

  function getNodeTypeClass(item) {
    if (item.id && item.id.startsWith('tg_armor_')) return 'type-armor';
    const c = (item.category || '').toLowerCase();
    if (['melee', 'ranged', 'magic', 'summoner'].includes(c)) return 'type-weapon';
    if (c === 'crafting & ores') return 'type-tool';
    if (c === 'boss') return 'type-boss';
    if (c === 'npc' || c === 'event') return 'type-npc';
    return 'type-utility';
  }

  function matchesFilterAndSearch(item) {
    if (currentSearch) {
      const haystack = [item.name, item.stage, item.category, item.source, item.notes]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(currentSearch)) return false;
    }

    if (currentFilter !== 'all') {
      const c = (item.category || '').toLowerCase();
      const st = (item.stage || '').toLowerCase();
      const classCategories = ['melee', 'ranged', 'magic', 'summoner'];
      if (classCategories.includes(currentFilter)) {
        if (classCategories.includes(c) && c !== currentFilter) return false;
      } else if (currentFilter === 'mobility' && !c.includes('mobility')) return false;
      else if (currentFilter === 'prehm' && st !== 'pre-hardmode') return false;
      else if (currentFilter === 'earlyhm' && st !== 'early hardmode') return false;
      else if (currentFilter === 'hardmode' && st !== 'hardmode' && st !== 'early hardmode') return false;
      else if (currentFilter === 'endgame' && st !== 'endgame') return false;
    }

    return true;
  }

  function showTooltip(nodeEl, item, isDone, isReady) {
    const stageColor = getStageColor(item.stage);
    const statusHtml = isDone
      ? '<span class="tree-status-pill done">✓ Finished</span>'
      : (isReady
        ? '<span class="tree-status-pill next">★ Next Up</span>'
        : '<span class="tree-status-pill locked">Locked</span>');

    tooltipEl.innerHTML = `
      <div class="tree-tooltip-header">
        <div>
          <div class="tree-tooltip-title">${item.name}</div>
        </div>
        ${statusHtml}
      </div>
      ${item.source ? `<div class="tree-node-source">${item.source}</div>` : ''}
      ${item.notes ? `<div class="tree-node-notes">${item.notes}</div>` : ''}
    `;

    tooltipEl.style.display = 'flex';
    tooltipEl.style.visibility = 'hidden';

    const rect = nodeEl.getBoundingClientRect();
    const tw = tooltipEl.offsetWidth || 270;
    const th = tooltipEl.offsetHeight || 120;
    const pad = 10;

    let left = rect.left + rect.width / 2 - tw / 2;
    if (left < pad) left = pad;
    if (left + tw > window.innerWidth - pad) left = window.innerWidth - tw - pad;

    let top = rect.bottom + 8;
    if (top + th > window.innerHeight - pad) {
      top = Math.max(pad, rect.top - th - 8);
    }

    tooltipEl.style.left = `${left}px`;
    tooltipEl.style.top = `${top}px`;
    tooltipEl.style.visibility = 'visible';
  }

  function hideTooltip() {
    tooltipEl.style.display = 'none';
  }

  function drawConnectors(wrap, list, allStates) {
    const svg = wrap.querySelector('.tree-connectors-svg');
    if (!svg) return;
    svg.innerHTML = '';

    const wrapRect = wrap.getBoundingClientRect();
    const width = wrap.scrollWidth || wrapRect.width;
    const height = wrap.scrollHeight || wrapRect.height;
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const arrowColors = {
      done: '#4ade80',
      next: '#facc15',
      locked: 'rgba(148, 163, 184, 0.28)'
    };
    Object.entries(arrowColors).forEach(([key, color]) => {
      const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
      marker.setAttribute('id', `arrow-${key}`);
      marker.setAttribute('viewBox', '0 0 10 10');
      marker.setAttribute('refX', '7');
      marker.setAttribute('refY', '5');
      marker.setAttribute('markerWidth', '6');
      marker.setAttribute('markerHeight', '6');
      marker.setAttribute('orient', 'auto-start-reverse');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M 0 1.2 L 8 5 L 0 8.8 L 2.2 5 z');
      path.setAttribute('fill', color);
      marker.appendChild(path);
      defs.appendChild(marker);
    });
    svg.appendChild(defs);

    list.forEach(item => {
      const childEl = wrap.querySelector(`.tree-node[data-sheet="${item._sheet}"][data-id="${item.id}"]`) || wrap.querySelector(`.tree-node[data-id="${item.id}"]`);
      if (!childEl || !Array.isArray(item.requires)) return;

      const cRect = childEl.getBoundingClientRect();
      const allReqsDone = item.requires.every(r => isItemDone(allStates, item._sheet, r));
      const childDone = isItemDone(allStates, item._sheet, item.id);

      item.requires.forEach(reqId => {
        const parentEl = wrap.querySelector(`.tree-node[data-sheet="${item._sheet}"][data-id="${reqId}"]`) || wrap.querySelector(`.tree-node[data-id="${reqId}"]`);
        if (!parentEl) return;

        const pRect = parentEl.getBoundingClientRect();
        const sameRow = Math.abs((pRect.top + pRect.height / 2) - (cRect.top + cRect.height / 2)) < 24;

        let d = '';
        if (sameRow) {
          const leftToRight = pRect.left < cRect.left;
          const x1 = (leftToRight ? pRect.right : pRect.left) - wrapRect.left + (leftToRight ? 2 : -2);
          const y1 = pRect.top - wrapRect.top + pRect.height / 2;
          const x2 = (leftToRight ? cRect.left : cRect.right) - wrapRect.left + (leftToRight ? -5 : 5);
          const y2 = cRect.top - wrapRect.top + cRect.height / 2;
          const arcY = Math.min(y1, y2) - Math.min(24, Math.abs(x2 - x1) * 0.18);
          const midX = (x1 + x2) / 2;
          d = `M ${x1} ${y1} Q ${midX} ${arcY}, ${x2} ${y2}`;
        } else {
          const x1 = pRect.left - wrapRect.left + pRect.width / 2;
          const y1 = pRect.bottom - wrapRect.top + 2;
          const x2 = cRect.left - wrapRect.left + cRect.width / 2;
          const y2 = cRect.top - wrapRect.top - 5;
          const dy = y2 - y1;
          const cOffset = Math.max(22, Math.abs(dy) * 0.48);
          d = `M ${x1} ${y1} C ${x1} ${y1 + cOffset}, ${x2} ${y2 - cOffset}, ${x2} ${y2}`;
        }

        const parentDone = isItemDone(allStates, item._sheet, reqId);
        let connState = 'locked';
        if (parentDone && childDone) connState = 'done';
        else if (allReqsDone && !childDone) connState = 'next';

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', d);
        path.setAttribute('class', `tree-edge tree-edge-${connState}`);
        path.setAttribute('data-from', reqId);
        path.setAttribute('data-to', item.id);
        path.setAttribute('marker-end', `url(#arrow-${connState})`);
        svg.appendChild(path);
      });
    });
  }

  function highlightRelated(wrap, itemId, active) {
    if (!active) {
      wrap.querySelectorAll('.tree-edge').forEach(edge => {
        edge.classList.remove('edge-highlight', 'is-flow-dimmed');
      });
      wrap.querySelectorAll('.tree-node').forEach(node => {
        node.classList.remove('is-flow-active', 'is-flow-dimmed');
      });
      return;
    }

    const relatedNodes = new Set([itemId]);
    const edges = Array.from(wrap.querySelectorAll('.tree-edge'));

    // Trace upstream (ancestors)
    const upQueue = [itemId];
    while (upQueue.length) {
      const curr = upQueue.shift();
      edges.forEach(edge => {
        if (edge.dataset.to === curr && !relatedNodes.has(edge.dataset.from)) {
          relatedNodes.add(edge.dataset.from);
          upQueue.push(edge.dataset.from);
        }
      });
    }

    // Trace downstream (descendants)
    const downQueue = [itemId];
    while (downQueue.length) {
      const curr = downQueue.shift();
      edges.forEach(edge => {
        if (edge.dataset.from === curr && !relatedNodes.has(edge.dataset.to)) {
          relatedNodes.add(edge.dataset.to);
          downQueue.push(edge.dataset.to);
        }
      });
    }

    edges.forEach(edge => {
      const isRelated = relatedNodes.has(edge.dataset.from) && relatedNodes.has(edge.dataset.to);
      edge.classList.toggle('edge-highlight', isRelated);
      edge.classList.toggle('is-flow-dimmed', !isRelated);
    });

    wrap.querySelectorAll('.tree-node').forEach(node => {
      const isRelated = relatedNodes.has(node.dataset.id);
      node.classList.toggle('is-flow-active', isRelated);
      node.classList.toggle('is-flow-dimmed', !isRelated);
    });
  }

  function renderTree() {
    const grid = document.getElementById('tracker-items-grid');
    if (!grid) return;
    grid.className = 'terraria-tree-wrap';
    grid.innerHTML = '';

    const list = getCombinedList();
    const allStates = getAllStates();
    updateTerrariaProgressPill(list, allStates);

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'tree-connectors-svg');
    grid.appendChild(svg);

    const tiersContainer = document.createElement('div');
    tiersContainer.className = 'tree-tiers-container';

    const tierMap = new Map();
    list.forEach(item => {
      const t = item.tier || 1;
      if (!tierMap.has(t)) tierMap.set(t, []);
      tierMap.get(t).push(item);
    });

    const sortedTiers = Array.from(tierMap.keys()).sort((a, b) => a - b);

    sortedTiers.forEach(tierNum => {
      let tierItems = tierMap.get(tierNum);
      if (currentFilter !== 'all' || currentSearch) {
        tierItems = tierItems.filter(item => matchesFilterAndSearch(item));
      }
      if (!tierItems.length) return;

      const tierRow = document.createElement('div');
      tierRow.className = 'tree-tier-row';

      const tierLabel = document.createElement('div');
      tierLabel.className = 'tree-tier-label';
      tierLabel.innerText = `Step ${tierNum}`;
      tierRow.appendChild(tierLabel);

      const nodesRow = document.createElement('div');
      nodesRow.className = 'tree-nodes-row';

      tierItems.forEach(item => {
        const isDone = isItemDone(allStates, item._sheet, item.id);
        const reqs = Array.isArray(item.requires) ? item.requires : [];
        const isReady = !isDone && reqs.every(r => isItemDone(allStates, item._sheet, r));
        const isMatch = matchesFilterAndSearch(item);

        let statusClass = isDone ? 'is-done' : (isReady ? 'is-next' : 'is-locked');
        if (!isMatch) statusClass += ' is-dimmed';

        const iconHtml = item.img
          ? `<img src="${item.img}" alt="${item.name}" loading="lazy" decoding="async" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"><span class="tracker-card-emoji" style="display: none;">${item.emoji || '🌳'}</span>`
          : `<span class="tracker-card-emoji">${item.emoji || '🌳'}</span>`;

        const node = document.createElement('div');
        const isJustChecked = (justCheckedNodeId === item.id);
        node.className = `tree-node ${statusClass} ${getNodeTypeClass(item)} ${isJustChecked ? 'hc-just-checked' : ''}`.trim();
        node.dataset.id = item.id;
        node.dataset.sheet = item._sheet;
        node.setAttribute('aria-label', item.name);
        node.innerHTML = `
          ${iconHtml}
          ${isDone ? '<span class="tree-node-check">✓</span>' : ''}
        `;
        if (isJustChecked) {
          setTimeout(() => node.classList.remove('hc-just-checked'), 680);
        }

        node.onclick = (e) => {
          e.stopPropagation();
          const newDone = !isDone;
          const prevDoneCount = list.filter(it => isItemDone(allStates, it._sheet, it.id)).length;
          lastInteractedId = item.id;
          justCheckedNodeId = newDone ? item.id : null;
          setItemState(item._sheet, item.id, newDone);
          renderTree();
          justCheckedNodeId = null;

          if (newDone) {
            const nextStates = getAllStates();
            const nextDoneCount = list.filter(it => isItemDone(nextStates, it._sheet, it.id)).length;
            const isMoonLord = /moon\s*lord/i.test(item.name || '') || item.id === 'tb_moonlord';
            if (nextDoneCount === list.length && prevDoneCount < list.length && list.length > 0) {
              showTerrariaPeakEnd({
                hero: 'Progression Complete!',
                sub: 'Every Terraria milestone, boss, and tier unlocked.',
                pill: `${nextDoneCount} / ${list.length} (100%)`
              });
            } else if (isMoonLord) {
              showTerrariaPeakEnd({
                hero: 'Moon Lord Defeated!',
                sub: 'Endgame boss conquered — welcome to post-Moon Lord!',
                pill: `${nextDoneCount} / ${list.length} steps complete`
              });
            }
          }
        };
        node.onmouseenter = () => {
          highlightRelated(grid, item.id, true);
          showTooltip(node, item, isDone, isReady);
        };
        node.onmouseleave = () => {
          highlightRelated(grid, item.id, false);
          if (lastInteractedId !== item.id) {
            hideTooltip();
          }
        };

        nodesRow.appendChild(node);

        if (lastInteractedId === item.id) {
          requestAnimationFrame(() => showTooltip(node, item, isDone, isReady));
        }
      });

      tierRow.appendChild(nodesRow);
      tiersContainer.appendChild(tierRow);
    });

    grid.appendChild(tiersContainer);

    requestAnimationFrame(() => drawConnectors(grid, list, allStates));
  }

  document.addEventListener('click', (e) => {
    const subBtn = e.target.closest('.subfilter-btn');
    if (subBtn && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      subBtn.classList.remove('hc-squash');
      void subBtn.offsetWidth;
      subBtn.classList.add('hc-squash');
      setTimeout(() => subBtn.classList.remove('hc-squash'), 320);
    }
    if (!e.target.closest('.tree-node')) {
      lastInteractedId = null;
      hideTooltip();
    }
  });

  // Unified Bottom-Left Brand Nav Popup (Tap: switch game | Hold 450ms: reveal JeyCub Finance)
  (function initTerrariaBrandNav() {
    const trigger = document.getElementById('brand-nav-trigger');
    const popup = document.getElementById('brand-nav-popup');
    if (!trigger || !popup) return;

    let backdrop = document.getElementById('brand-nav-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'brand-nav-backdrop';
      backdrop.className = 'brand-nav-backdrop';
      document.body.appendChild(backdrop);
    }
    if (popup.parentElement !== document.body) {
      document.body.appendChild(popup);
    }

    const HOLD_DELAY_MS = 450;
    let holdTimer = null;
    let longPressTriggered = false;
    let isPressed = false;
    let suppressNextClick = false;
    let startX = 0;
    let startY = 0;

    const clearHold = () => {
      if (holdTimer !== null) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    };
    const resetPress = () => {
      clearHold();
      isPressed = false;
    };
    const togglePopup = (open, showFinance = false) => {
      const willOpen = open !== undefined ? open : !popup.classList.contains('is-open');
      popup.classList.toggle('show-finance', willOpen && !!showFinance);
      popup.classList.toggle('is-open', willOpen);
      backdrop.classList.toggle('is-open', willOpen);
      popup.setAttribute('aria-hidden', willOpen ? 'false' : 'true');
      trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    };

    backdrop.addEventListener('click', () => togglePopup(false));
    trigger.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    trigger.addEventListener('selectstart', (e) => e.preventDefault());
    trigger.addEventListener('dragstart', (e) => e.preventDefault());
    trigger.addEventListener('contextmenu', (e) => e.preventDefault());

    trigger.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.pointerType === 'mouse') e.preventDefault();
      clearHold();
      isPressed = true;
      longPressTriggered = false;
      startX = e.clientX;
      startY = e.clientY;
      holdTimer = setTimeout(() => {
        holdTimer = null;
        isPressed = false;
        longPressTriggered = true;
        togglePopup(true, true);
        if (navigator.vibrate) { try { navigator.vibrate(15); } catch (_) {} }
      }, HOLD_DELAY_MS);
    });

    trigger.addEventListener('pointermove', (e) => {
      if (!isPressed || holdTimer === null) return;
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 12) resetPress();
    });

    trigger.addEventListener('pointerup', (e) => {
      if (!isPressed) return;
      const wasHold = longPressTriggered;
      resetPress();
      if (!wasHold && e.pointerType !== 'mouse') {
        suppressNextClick = true;
        setTimeout(() => { suppressNextClick = false; }, 400);
        togglePopup(undefined, false);
      }
    });

    trigger.addEventListener('pointercancel', resetPress);
    trigger.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') resetPress(); });

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      if (longPressTriggered || suppressNextClick) {
        longPressTriggered = false;
        suppressNextClick = false;
        return;
      }
      togglePopup(undefined, false);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && popup.classList.contains('is-open')) {
        togglePopup(false);
        trigger.focus();
      }
    });

    // Suppress Android/iOS/iPadOS long-press contextmenu & selection on buttons/dock
    const isEditable = (el) => !!(el && el.closest && el.closest('input, textarea, [contenteditable="true"], [contenteditable=""]'));
    document.addEventListener('contextmenu', (e) => {
      if (!isEditable(e.target) && e.target && e.target.closest && e.target.closest('button, .brand-nav-btn, .jeycub-bottom-panel, .jeycub-dock-pill-link, .subfilter-btn')) {
        e.preventDefault();
      }
    });
    document.addEventListener('selectstart', (e) => {
      if (!isEditable(e.target)) e.preventDefault();
    });

    // #02 Ripple (delegated) & #05 3D Tilt on fine-pointer desktop
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion) {
      document.addEventListener('pointerdown', (e) => {
        const target = e.target && e.target.closest ? e.target.closest('.subfilter-btn, .jeycub-dock-pill-link') : null;
        if (!target) return;
        const r = target.getBoundingClientRect();
        if (!r.width || !r.height) return;
        target.classList.add('hc-btn-ripple-host');
        const size = Math.max(r.width, r.height);
        const wave = document.createElement('span');
        wave.className = 'hc-btn-ripple-wave';
        wave.style.width = `${size}px`;
        wave.style.height = `${size}px`;
        wave.style.left = `${e.clientX - r.left - size / 2}px`;
        wave.style.top = `${e.clientY - r.top - size / 2}px`;
        target.appendChild(wave);
        setTimeout(() => wave.remove(), 520);
      });
    }
    const finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (finePointer && !reducedMotion) {
      document.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const tiltBtn = e.target && e.target.closest ? e.target.closest('.brand-nav-popup .brand-nav-btn') : null;
        if (tiltBtn) {
          const r = tiltBtn.getBoundingClientRect();
          const px = (e.clientX - r.left) / (r.width || 1) - 0.5;
          const py = (e.clientY - r.top) / (r.height || 1) - 0.5;
          const rx = Math.max(-6, Math.min(6, -py * 12));
          const ry = Math.max(-6, Math.min(6, px * 12));
          tiltBtn.style.transform = `perspective(420px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) translateY(-2px) scale(1.06)`;
        }
      });
      document.addEventListener('pointerout', (e) => {
        const tiltBtn = e.target && e.target.closest ? e.target.closest('.brand-nav-popup .brand-nav-btn') : null;
        if (tiltBtn && (!e.relatedTarget || !tiltBtn.contains(e.relatedTarget))) {
          tiltBtn.style.transform = '';
        }
      });
    }
  })();

  function renderSheet() {
    lastInteractedId = null;
    hideTooltip();
    renderSubfilters();
    renderTree();
  }

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      currentSearch = e.target.value.toLowerCase().trim();
      if (currentSearch && currentFilter !== 'all') {
        currentFilter = 'all';
        localStorage.setItem('terraria_tracker_filter_combined', 'all');
        renderSubfilters();
      }
      renderTree();
    });
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    hideTooltip();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const wrap = document.getElementById('tracker-items-grid');
      if (wrap && wrap.classList.contains('terraria-tree-wrap')) {
        drawConnectors(wrap, getCombinedList(), getAllStates());
      }
    }, 80);
  });

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const delta = e.key === 'ArrowDown' ? 180 : -180;
      const mainView = document.getElementById('tracker-main-view');
      if (mainView && mainView.scrollHeight > mainView.clientHeight) {
        mainView.scrollBy({ top: delta, behavior: 'smooth' });
      } else {
        (document.scrollingElement || document.documentElement || document.body).scrollBy({ top: delta, behavior: 'smooth' });
      }
    }
  });

  renderSheet();
})();



(() => {
  const data = window.NETWORK_DATA;
  const sizeSelect = document.getElementById('size-select');
  const colorSelect = document.getElementById('color-select');
  const weightRange = document.getElementById('weight-range');
  const weightVal = document.getElementById('weight-val');
  const resetBtn = document.getElementById('reset-btn');
  const viewTitle = document.getElementById('view-title');
  const legendBox = document.getElementById('legend');
  const selectionBox = document.getElementById('selection-info');
  const seasonBtnsBox = document.getElementById('season-btns');
  const playBtn = document.getElementById('play-btn');
  const timelineStat = document.getElementById('timeline-stat');
  const modeBtns = document.querySelectorAll('.mode-btn');

  const PALETTE = ['#2563eb','#ea580c','#16a34a','#9333ea','#0891b2','#dc2626','#ca8a04','#4f46e5','#db2777','#475569'];

  const COLUMN_LABELS = {
    rank: '排名 (Rank)',
    league: '所屬聯賽 (League)',
    seasons: '參與賽季數 (Seasons)',
    total_players: '累積登錄人次 (Total Players)',
    PageRank: '重要度分數 (PageRank)',
    Hub: '輸出樞紐 (Hub)',
    Authority: '輸入權威 (Authority)',
    'In-degree': '轉入隊數 (In-degree)',
    'Out-degree': '轉出隊數 (Out-degree)',
    'In-weight': '轉入人數 (In-weight)',
    'Out-weight': '轉出人數 (Out-weight)',
    Eigenvector: '特徵向量中心性 (Eigenvector)',
    Degree: '度中心性 (Degree)',
    Betweenness: '中介中心性 (Betweenness)'
  };
  const SEASON_LABELS = {
    'ALL': '全部 (2022–27)',
    '2023-24': '2023-24 企排19',
    '2024-25': '2024-25 企排20',
    '2025-26': '2025-26 職排元年',
    '2026-27': '2026-27 職排二年'
  };
  const shortYear = s => (s || '').replace(/^20/, '');
  const labelOf = col => COLUMN_LABELS[col] || col;
  const HIDE_EXTRA_COLS = new Set(['Louvain', 'LPA', 'GN', 'total_players']);

  const seasons = (data.seasons && data.seasons.length) ? data.seasons : ['2023-24', '2024-25', '2025-26', '2026-27'];
  let selectedSeason = 'ALL';
  let timelineMode = 'single'; // 'single' = 當季 | 'cumulative' = 累積至該季
  let playTimer = null;
  let currentSelected = null;
  let currentSelectedEdge = null;

  // Render timeline buttons
  const seasonOptions = ['ALL', ...seasons];
  seasonOptions.forEach(s => {
    const b = document.createElement('button');
    b.className = 'season-btn' + (s === 'ALL' ? ' active' : '');
    b.dataset.season = s;
    b.textContent = SEASON_LABELS[s] || s;
    b.addEventListener('click', () => {
      stopPlay();
      selectedSeason = s;
      updateSeasonButtons();
      applyFiltersAndStyle(currentSelected, currentSelectedEdge);
    });
    seasonBtnsBox.appendChild(b);
  });

  function updateSeasonButtons() {
    document.querySelectorAll('.season-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.season === selectedSeason);
    });
  }

  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      timelineMode = btn.dataset.mode;
      modeBtns.forEach(b => b.classList.toggle('active', b === btn));
      applyFiltersAndStyle(currentSelected, currentSelectedEdge);
    });
  });

  function stopPlay() {
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
    }
    playBtn.textContent = '▶ 播放演變';
    playBtn.classList.remove('playing');
  }

  playBtn.addEventListener('click', () => {
    if (playTimer) {
      stopPlay();
      return;
    }
    let idx = 0;
    selectedSeason = seasons[0];
    updateSeasonButtons();
    applyFiltersAndStyle(currentSelected, currentSelectedEdge);
    playBtn.textContent = '⏸ 停止播放';
    playBtn.classList.add('playing');
    playTimer = setInterval(() => {
      idx += 1;
      if (idx >= seasons.length) {
        stopPlay();
        return;
      }
      selectedSeason = seasons[idx];
      updateSeasonButtons();
      applyFiltersAndStyle(currentSelected, currentSelectedEdge);
    }, 1700);
  });

  data.numericColumns.filter(c => !HIDE_EXTRA_COLS.has(c)).forEach(c => {
    const opt = document.createElement('option');
    opt.value = c; opt.textContent = labelOf(c);
    if (c === data.defaultSize) opt.selected = true;
    sizeSelect.appendChild(opt);
  });

  data.colorColumns.filter(c => !HIDE_EXTRA_COLS.has(c)).forEach(c => {
    const opt = document.createElement('option');
    opt.value = c; opt.textContent = labelOf(c);
    if (c === data.defaultColor) opt.selected = true;
    colorSelect.appendChild(opt);
  });

  const maxWeight = Math.max(...data.edges.map(e => e.weight), 1);
  weightRange.max = maxWeight;

  function filterEventsForEdge(edge) {
    const evs = edge.events || [];
    if (!evs.length) return [];
    if (selectedSeason === 'ALL') return evs;
    if (timelineMode === 'single') {
      return evs.filter(ev => ev.to_season === selectedSeason);
    }
    return evs.filter(ev => ev.to_season <= selectedSeason);
  }

  function edgeActiveWeight(edge) {
    if (edge.events && edge.events.length) {
      return filterEventsForEdge(edge).length;
    }
    return selectedSeason === 'ALL' ? edge.weight : 0;
  }

  function edgeLabelText(edge, w) {
    if (w <= 0) return '';
    const evs = filterEventsForEdge(edge);
    if (selectedSeason !== 'ALL') {
      const years = [...new Set(evs.map(ev => shortYear(ev.to_season)))];
      return w >= 2 ? `${w}人 (${years.join(',')})` : `${shortYear(evs[0]?.to_season || '')}`;
    }
    if (w >= 2) {
      const years = [...new Set(evs.map(ev => shortYear(ev.to_season)))];
      return years.length ? `${w}人 [${years.join('/')}]` : `${w}`;
    }
    return '';
  }

  function edgeTooltip(edge, w) {
    const evs = filterEventsForEdge(edge);
    if (evs.length) {
      const lines = evs.map(ev => `• ${ev.player}（${ev.from_season} → ${ev.to_season}）`);
      return `${edge.from} → ${edge.to}（${w} 人次）\n${lines.join('\n')}`;
    }
    return `${edge.from} → ${edge.to}（${Math.round(w)} 人次）${edge.players ? '\n球員：' + edge.players : ''}`;
  }

  function isCategory(col) {
    return Boolean(data.categoryOrder[col]);
  }

  function sizeFunction(col) {
    const vals = data.nodes.map(n => n.values[col]).filter(v => typeof v === 'number');
    const minV = Math.min(...vals, 0), maxV = Math.max(...vals, 1);
    return n => {
      const v = n.values[col];
      if (typeof v !== 'number' || maxV === minV) return 24;
      return 18 + 30 * ((v - minV) / (maxV - minV));
    };
  }

  function colorFunction(col) {
    if (!col) return () => '#3b82f6';
    if (isCategory(col)) {
      const order = data.categoryOrder[col];
      const map = {};
      order.forEach((k, i) => map[k] = PALETTE[i % PALETTE.length]);
      return n => map[n.values[col]] || '#94a3b8';
    }
    const vals = data.nodes.map(n => n.values[col]).filter(v => typeof v === 'number');
    const minV = Math.min(...vals, 0), maxV = Math.max(...vals, 1);
    return n => {
      const v = n.values[col];
      if (typeof v !== 'number' || maxV === minV) return '#93c5fd';
      const t = (v - minV) / (maxV - minV);
      const r = Math.round(219 - 182 * t);
      const g = Math.round(234 - 135 * t);
      const b = Math.round(254 - 19 * t);
      return `rgb(${r},${g},${b})`;
    };
  }

  function renderLegend(colorCol) {
    legendBox.innerHTML = '';
    if (!colorCol) return;
    if (isCategory(colorCol)) {
      const order = data.categoryOrder[colorCol];
      order.forEach((k, i) => {
        const div = document.createElement('div');
        div.className = 'legend-item';
        div.innerHTML = `<span class="swatch" style="background:${PALETTE[i % PALETTE.length]}"></span><span>${k}</span>`;
        legendBox.appendChild(div);
      });
    } else {
      const div = document.createElement('div');
      div.className = 'hint';
      div.textContent = `淺藍（低）→ 深藍（高）：${labelOf(colorCol)}`;
      legendBox.appendChild(div);
    }
  }

  function nodeTooltip(n) {
    const v = n.values;
    return `${n.label} (${v.league || ''})\nPageRank: ${v.PageRank ?? '-'} | 轉入人數: ${v['In-weight'] ?? 0} | 轉出人數: ${v['Out-weight'] ?? 0}`;
  }

  const nodesDS = new vis.DataSet(data.nodes.map(n => ({
    id: n.id,
    label: n.label,
    x: n.x,
    y: n.y,
    font: { size: 15, color: '#0f172a', strokeWidth: 3, strokeColor: '#ffffff' }
  })));

  const edgesDS = new vis.DataSet(data.edges.map(e => ({
    id: e.id,
    from: e.from,
    to: e.to,
    font: { size: 11, color: '#334155', strokeWidth: 3, strokeColor: '#ffffff', align: 'middle' },
    arrows: { to: { enabled: data.directed, scaleFactor: 0.75 } },
    smooth: { type: 'curvedCW', roundness: 0.14 }
  })));

  const container = document.getElementById('network');
  const network = new vis.Network(container, { nodes: nodesDS, edges: edgesDS }, {
    physics: { enabled: false },
    interaction: { hover: true, navigationButtons: true, tooltipDelay: 120 }
  });

  function showNodeDetail(nodeId) {
    if (!nodeId) {
      selectionBox.innerHTML = '<h3>點擊節點或箭頭查看詳情</h3><div class="hint">• 點擊任一球隊可看該隊的指標與轉入／轉出球員年份。<br>• 點擊或滑過任一條箭頭，可看該組合的所有轉隊球員與賽季。<br>• 使用上方「時間軸」或「播放演變」觀察企排到職排的變化！</div>';
      return;
    }
    const n = data.nodes.find(item => item.id === nodeId);
    if (!n) return;
    const rowsHtml = Object.entries(n.values)
      .filter(([k]) => !HIDE_EXTRA_COLS.has(k))
      .map(([k, val]) => `<tr><td>${labelOf(k)}</td><td>${val === null ? '-' : val}</td></tr>`)
      .join('');

    const inItems = [], outItems = [];
    data.edges.forEach(e => {
      const evs = filterEventsForEdge(e);
      if (e.to === nodeId) {
        evs.forEach(ev => inItems.push(`<li>${ev.player}（來自 ${e.from}，<span class="year-tag">${ev.from_season}→${ev.to_season}</span>）</li>`));
      }
      if (e.from === nodeId) {
        evs.forEach(ev => outItems.push(`<li>${ev.player}（轉往 ${e.target || e.to}，<span class="year-tag">${ev.from_season}→${ev.to_season}</span>）</li>`));
      }
    });

    const inHtml = inItems.length ? `<h4>轉入球員（${inItems.length} 人次）</h4><ul class="ev-list">${inItems.join('')}</ul>` : '';
    const outHtml = outItems.length ? `<h4>轉出球員（${outItems.length} 人次）</h4><ul class="ev-list">${outItems.join('')}</ul>` : '';
    selectionBox.innerHTML = `<h3>${n.label}</h3><table class="detail-table">${rowsHtml}</table>${inHtml}${outHtml}`;
  }

  function showEdgeDetail(edgeId) {
    const e = data.edges.find(item => item.id === edgeId);
    if (!e) return;
    const evs = filterEventsForEdge(e);
    const listHtml = evs.length
      ? `<ul class="ev-list">${evs.map(ev => `<li><b>${ev.player}</b>：<span class="year-tag">${ev.from_season} → ${ev.to_season}</span></li>`).join('')}</ul>`
      : `<div>${e.players || '（該賽季無轉隊紀錄）'}</div>`;
    selectionBox.innerHTML = `<h3>${e.from} → ${e.to}</h3><div>目前區間轉隊人次：<b>${evs.length || Math.round(edgeActiveWeight(e))}</b></div><h4>球員與轉隊年份</h4>${listHtml}`;
  }

  function applyFiltersAndStyle(selectedNodeId = null, selectedEdgeId = null) {
    const sizeCol = sizeSelect.value;
    const colorCol = colorSelect.value;
    const minW = Number(weightRange.value);
    weightVal.textContent = minW;

    const sizeOf = sizeFunction(sizeCol);
    const colorOf = colorFunction(colorCol);

    let visibleEdgeCount = 0;
    let visibleTransferCount = 0;
    const activeNodesInSeason = new Set();
    const edgeUpdates = [];

    data.edges.forEach(e => {
      const w = edgeActiveWeight(e);
      const hidden = (w <= 0) || (w < minW);
      if (!hidden) {
        visibleEdgeCount += 1;
        visibleTransferCount += w;
        activeNodesInSeason.add(e.from);
        activeNodesInSeason.add(e.to);
      }
      const connected = !selectedNodeId || e.from === selectedNodeId || e.to === selectedNodeId;
      edgeUpdates.push({
        id: e.id,
        hidden: hidden,
        width: 1.5 + w * 1.15,
        label: edgeLabelText(e, w),
        title: edgeTooltip(e, w),
        color: connected ? { color: selectedNodeId ? '#2563eb' : (selectedSeason === 'ALL' ? '#94a3b8' : '#3b82f6'), highlight: '#ea580c', hover: '#ea580c' } : { color: 'rgba(203,213,225,0.22)' }
      });
    });
    edgesDS.update(edgeUpdates);

    const activeNeighbors = new Set();
    if (selectedNodeId) {
      activeNeighbors.add(selectedNodeId);
      data.edges.forEach(e => {
        const w = edgeActiveWeight(e);
        if (w > 0 && w >= minW && (e.from === selectedNodeId || e.to === selectedNodeId)) {
          activeNeighbors.add(e.from); activeNeighbors.add(e.to);
        }
      });
    }

    nodesDS.update(data.nodes.map(n => {
      let dim = false;
      if (selectedNodeId) {
        dim = !activeNeighbors.has(n.id);
      } else if (selectedSeason !== 'ALL') {
        dim = !activeNodesInSeason.has(n.id);
      }
      const bg = dim ? '#e2e8f0' : colorOf(n);
      return {
        id: n.id,
        size: sizeOf(n),
        title: nodeTooltip(n),
        color: {
          background: bg,
          border: dim ? '#cbd5e1' : '#1e293b',
          highlight: { background: '#f59e0b', border: '#b45309' },
          hover: { background: bg, border: '#0f172a' }
        }
      };
    }));

    const sText = SEASON_LABELS[selectedSeason] || selectedSeason;
    const modeText = selectedSeason === 'ALL' ? '' : (timelineMode === 'single' ? '（當季）' : '（累積）');
    timelineStat.textContent = `${sText}${modeText}：${visibleEdgeCount} 條連結｜${visibleTransferCount} 人次`;
    viewTitle.textContent = `大小：${labelOf(sizeCol)}｜顏色：${labelOf(colorCol)}｜權重 ≥ ${minW}`;
    renderLegend(colorCol);

    if (selectedNodeId) showNodeDetail(selectedNodeId);
    else if (selectedEdgeId) showEdgeDetail(selectedEdgeId);
  }

  sizeSelect.addEventListener('change', () => applyFiltersAndStyle(currentSelected, currentSelectedEdge));
  colorSelect.addEventListener('change', () => applyFiltersAndStyle(currentSelected, currentSelectedEdge));
  weightRange.addEventListener('input', () => applyFiltersAndStyle(currentSelected, currentSelectedEdge));
  resetBtn.addEventListener('click', () => {
    stopPlay();
    currentSelected = null;
    currentSelectedEdge = null;
    selectedSeason = 'ALL';
    weightRange.value = 1;
    updateSeasonButtons();
    network.unselectAll();
    showNodeDetail(null);
    applyFiltersAndStyle(null, null);
    network.fit({ animation: true });
  });

  network.on('selectNode', params => {
    currentSelected = params.nodes[0];
    currentSelectedEdge = null;
    showNodeDetail(currentSelected);
    applyFiltersAndStyle(currentSelected, null);
  });
  network.on('selectEdge', params => {
    if (params.nodes.length === 0 && params.edges.length > 0) {
      currentSelected = null;
      currentSelectedEdge = params.edges[0];
      showEdgeDetail(currentSelectedEdge);
      applyFiltersAndStyle(null, currentSelectedEdge);
    }
  });
  network.on('deselectNode', () => {
    currentSelected = null;
    showNodeDetail(null);
    applyFiltersAndStyle(null, null);
  });
  network.on('deselectEdge', () => {
    if (!currentSelected) {
      currentSelectedEdge = null;
      showNodeDetail(null);
      applyFiltersAndStyle(null, null);
    }
  });

  showNodeDetail(null);
  applyFiltersAndStyle(null, null);
  setTimeout(() => network.fit({ animation: false }), 150);
})();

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
    'In-weight': '轉入人次 (In-weight)',
    'Out-weight': '轉出人次 (Out-weight)',
    Eigenvector: '特徵向量中心性 (Eigenvector)',
    Degree: '度中心性 (Degree)',
    Betweenness: '中介中心性 (Betweenness)',
    Louvain: 'Louvain 分群 (Louvain)',
    LPA: '標籤傳播分群 (LPA)',
    GN: 'GN 分群 (Girvan-Newman)'
  };
  const labelOf = col => COLUMN_LABELS[col] || col;
  const HIDE_EXTRA_COLS = new Set(['In-weight', 'Out-weight', 'total_players']);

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
    return `${n.label} (${v.league || ''})\nPageRank: ${v.PageRank ?? '-'} | 轉入隊數: ${v['In-degree'] ?? 0} | 轉出隊數: ${v['Out-degree'] ?? 0}`;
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
    width: 1.5 + e.weight * 1.15,
    label: e.weight >= 2 ? String(Math.round(e.weight)) : '',
    font: { size: 12, color: '#334155', strokeWidth: 2, strokeColor: '#ffffff', align: 'middle' },
    title: `${e.from} → ${e.to}（${Math.round(e.weight)} 人次）${e.players ? '\n球員：' + e.players : ''}`,
    arrows: { to: { enabled: data.directed, scaleFactor: 0.75 } },
    color: { color: '#94a3b8', highlight: '#ea580c', hover: '#2563eb' },
    smooth: { type: 'curvedCW', roundness: 0.14 }
  })));

  const container = document.getElementById('network');
  const network = new vis.Network(container, { nodes: nodesDS, edges: edgesDS }, {
    physics: { enabled: false },
    interaction: { hover: true, navigationButtons: true, tooltipDelay: 120 }
  });

  function showNodeDetail(nodeId) {
    if (!nodeId) {
      selectionBox.innerHTML = '<h3>點擊節點查看詳情</h3><div class="hint">點擊任一球隊可高亮該隊的轉入與轉出路線；滑鼠移過箭頭可查看轉隊球員名單。</div>';
      return;
    }
    const n = data.nodes.find(item => item.id === nodeId);
    if (!n) return;
    const rowsHtml = Object.entries(n.values).filter(([k]) => !HIDE_EXTRA_COLS.has(k)).map(([k, val]) =>
      `<tr><td>${labelOf(k)}</td><td>${val === null ? '-' : val}</td></tr>`
    ).join('');
    selectionBox.innerHTML = `<h3>${n.label}</h3><table class="detail-table">${rowsHtml}</table>`;
  }

  function showEdgeDetail(edgeId) {
    const e = data.edges.find(item => item.id === edgeId);
    if (!e) return;
    selectionBox.innerHTML = `<h3>${e.from} → ${e.to}</h3><div>轉隊人次：<b>${Math.round(e.weight)}</b></div><div style="margin-top:6px;">球員名單：<br>${e.players || '（無紀錄）'}</div>`;
  }

  function applyFiltersAndStyle(selectedNodeId = null) {
    const sizeCol = sizeSelect.value;
    const colorCol = colorSelect.value;
    const minW = Number(weightRange.value);
    weightVal.textContent = minW;

    const sizeOf = sizeFunction(sizeCol);
    const colorOf = colorFunction(colorCol);

    const visibleEdges = data.edges.filter(e => e.weight >= minW);
    const activeSet = new Set();
    if (selectedNodeId) {
      activeSet.add(selectedNodeId);
      visibleEdges.forEach(e => {
        if (e.from === selectedNodeId || e.to === selectedNodeId) {
          activeSet.add(e.from); activeSet.add(e.to);
        }
      });
    }

    nodesDS.update(data.nodes.map(n => {
      const dim = selectedNodeId && !activeSet.has(n.id);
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

    edgesDS.update(data.edges.map(e => {
      const hidden = e.weight < minW;
      const connected = !selectedNodeId || e.from === selectedNodeId || e.to === selectedNodeId;
      return {
        id: e.id,
        hidden: hidden,
        color: connected ? { color: selectedNodeId ? '#2563eb' : '#94a3b8', highlight: '#ea580c', hover: '#2563eb' } : { color: 'rgba(203,213,225,0.25)' }
      };
    }));

    viewTitle.textContent = `大小：${labelOf(sizeCol)}｜顏色：${labelOf(colorCol)}｜權重 ≥ ${minW}`;
    renderLegend(colorCol);
  }

  let currentSelected = null;
  sizeSelect.addEventListener('change', () => applyFiltersAndStyle(currentSelected));
  colorSelect.addEventListener('change', () => applyFiltersAndStyle(currentSelected));
  weightRange.addEventListener('input', () => applyFiltersAndStyle(currentSelected));
  resetBtn.addEventListener('click', () => {
    currentSelected = null;
    weightRange.value = 1;
    network.unselectAll();
    showNodeDetail(null);
    applyFiltersAndStyle(null);
    network.fit({ animation: true });
  });

  network.on('selectNode', params => {
    currentSelected = params.nodes[0];
    showNodeDetail(currentSelected);
    applyFiltersAndStyle(currentSelected);
  });
  network.on('selectEdge', params => {
    if (params.nodes.length === 0 && params.edges.length > 0) {
      showEdgeDetail(params.edges[0]);
    }
  });
  network.on('deselectNode', () => {
    currentSelected = null;
    showNodeDetail(null);
    applyFiltersAndStyle(null);
  });

  showNodeDetail(null);
  applyFiltersAndStyle(null);
  setTimeout(() => network.fit({ animation: false }), 150);
})();

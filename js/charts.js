// =================================================================
// CHART.JS LAZY LOADER
// =================================================================
const CHARTJS_CDN_URL = 'https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.min.js';
let _chartJsLoadPromise = null;

function ensureChartJS() {
  if (typeof Chart !== 'undefined') return Promise.resolve(Chart);
  if (_chartJsLoadPromise) return _chartJsLoadPromise;
  _chartJsLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CHARTJS_CDN_URL;
    script.async = true;
    script.onload = () => resolve(window.Chart);
    script.onerror = (err) => {
      _chartJsLoadPromise = null;
      reject(err || new Error('Failed to load Chart.js'));
    };
    document.head.appendChild(script);
  });
  return _chartJsLoadPromise;
}

// =================================================================
// CHART RENDERING
// =================================================================
function renderFilesPerGroupChart(data) {
  if (typeof Chart === 'undefined') {
    ensureChartJS()
      .then(() => renderFilesPerGroupChart(data))
      .catch(err => console.error('Chart.js load failed:', err));
    return;
  }
  const ctx = document.getElementById('filesPerGroupChart').getContext('2d');
  if (appState.charts.filesPerGroup) appState.charts.filesPerGroup.destroy();

  const isDark = document.body.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#bbb4a9' : '#6b6560';
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)';
  const fontName = 'Sarabun, sans-serif';

  // Create beautiful gradients for group bars
  const backgroundColors = data.map((d, index) => {
    const groupIndex = appState.allGroups.findIndex(g => g.GroupName === d.groupName);
    const idx = groupIndex !== -1 ? groupIndex : index;
    
    let start, end;
    switch(idx % 5) {
      case 0: start = '#047857'; end = '#10b981'; break; // Emerald
      case 1: start = '#d97706'; end = '#fbbf24'; break; // Amber
      case 2: start = '#65a30d'; end = '#84cc16'; break; // Lime
      case 3: start = '#334155'; end = '#475569'; break; // Slate
      case 4: start = '#c27b53'; end = '#e3a683'; break; // Terracotta / Accent
    }
    
    const g = ctx.createLinearGradient(0, 0, 0, 250);
    g.addColorStop(0, start);
    g.addColorStop(1, end);
    return g;
  });

  appState.charts.filesPerGroup = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: data.map(d => d.groupName),
      datasets: [{
        label: 'จำนวนไฟล์',
        data: data.map(d => d.count),
        backgroundColor: backgroundColors,
        borderColor: 'transparent',
        borderWidth: 0,
        borderRadius: 8,
        borderSkipped: false
      }]
    },
    options: {
      maintainAspectRatio: false,
      responsive: true,
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: gridColor },
          ticks: { color: textColor, font: { family: fontName } }
        },
        x: {
          grid: { display: false },
          ticks: { color: textColor, font: { family: fontName } }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          titleFont: { family: fontName },
          bodyFont: { family: fontName }
        }
      }
    }
  });
}

function renderSatisfactionChart(data) {
  if (typeof Chart === 'undefined') {
    ensureChartJS()
      .then(() => renderSatisfactionChart(data))
      .catch(err => console.error('Chart.js load failed:', err));
    return;
  }
  const ctx = document.getElementById('satisfactionChart').getContext('2d');
  if (appState.charts.satisfaction) appState.charts.satisfaction.destroy();

  const isDark = document.body.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#bbb4a9' : '#6b6560';
  const fontName = 'Sarabun, sans-serif';

  // Update Center score label
  const scoreEl = document.getElementById('satisfaction-center-score');
  if (scoreEl) {
    const avgScore = (appState.lastStatsData && appState.lastStatsData.kpi) 
      ? appState.lastStatsData.kpi.avgSatisfaction 
      : '5.0';
    scoreEl.textContent = avgScore + ' / 5';
  }

  // Create smooth gradients for doughnut sections
  const satisfactionColors = [
    ['#ef4444', '#f87171'], // 1 star
    ['#f97316', '#fb923c'], // 2 stars
    ['#eab308', '#facc15'], // 3 stars
    ['#84cc16', '#a3e635'], // 4 stars
    ['#22c55e', '#34d399']  // 5 stars
  ].map(([end, start]) => {
    const g = ctx.createLinearGradient(0, 0, 0, 250);
    g.addColorStop(0, start);
    g.addColorStop(1, end);
    return g;
  });

  appState.charts.satisfaction = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['1 😞', '2 😐', '3 🙂', '4 😄', '5 😍'],
      datasets: [{
        label: 'ความพึงพอใจ',
        data: data,
        backgroundColor: satisfactionColors,
        borderColor: isDark ? '#1a1816' : '#ffffff',
        borderWidth: 2,
        hoverOffset: 4
      }]
    },
    options: {
      maintainAspectRatio: false,
      responsive: true,
      cutout: '75%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: textColor,
            font: { family: fontName, size: 11 },
            padding: 12,
            boxWidth: 12
          }
        },
        tooltip: {
          titleFont: { family: fontName },
          bodyFont: { family: fontName }
        }
      }
    }
  });
}

// ========== Cooperative Comparison Charts ==========
function renderFilesPerCoopChart(data) {
  if (typeof Chart === 'undefined') {
    ensureChartJS()
      .then(() => renderFilesPerCoopChart(data))
      .catch(err => console.error('Chart.js load failed:', err));
    return;
  }
  const ctx = document.getElementById('filesPerCoopChart');
  if (!ctx) return;
  if (appState.charts.filesPerCoop) appState.charts.filesPerCoop.destroy();

  const isDark = document.body.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#bbb4a9' : '#6b6560';
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)';
  const fontName = 'Sarabun, sans-serif';

  const fullNames = data.map(d => d.coopName);

  // Create Terracotta gradient
  const canvasCtx = ctx.getContext('2d');
  const gradient = canvasCtx.createLinearGradient(0, 0, 300, 0);
  gradient.addColorStop(0, '#c27b53');
  gradient.addColorStop(1, '#e3a683');

  appState.charts.filesPerCoop = new Chart(canvasCtx, {
    type: 'bar',
    data: {
      labels: data.map(d => d.coopName.length > 18 ? d.coopName.substring(0, 18) + '...' : d.coopName),
      datasets: [{
        label: 'จำนวนไฟล์',
        data: data.map(d => d.count),
        backgroundColor: gradient,
        borderColor: 'transparent',
        borderWidth: 0,
        borderRadius: 6,
        borderSkipped: false
      }]
    },
    options: {
      indexAxis: 'y',
      maintainAspectRatio: false,
      responsive: true,
      scales: {
        x: {
          beginAtZero: true,
          grid: { color: gridColor },
          ticks: { color: textColor, font: { family: fontName } }
        },
        y: {
          grid: { display: false },
          ticks: { color: textColor, font: { family: fontName } }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: function (context) {
              return fullNames[context[0].dataIndex];
            },
            label: function (context) {
              return 'จำนวนไฟล์: ' + context.parsed.x.toLocaleString();
            }
          },
          titleFont: { family: fontName },
          bodyFont: { family: fontName }
        }
      }
    }
  });
}

function renderDownloadsPerCoopChart(data) {
  if (typeof Chart === 'undefined') {
    ensureChartJS()
      .then(() => renderDownloadsPerCoopChart(data))
      .catch(err => console.error('Chart.js load failed:', err));
    return;
  }
  const ctx = document.getElementById('downloadsPerCoopChart');
  if (!ctx) return;
  if (appState.charts.downloadsPerCoop) appState.charts.downloadsPerCoop.destroy();

  const isDark = document.body.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#bbb4a9' : '#6b6560';
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)';
  const fontName = 'Sarabun, sans-serif';

  const sortedData = [...data].sort((a, b) => b.downloads - a.downloads).slice(0, 10);
  const fullNames = sortedData.map(d => d.coopName);

  // Create Emerald gradient
  const canvasCtx = ctx.getContext('2d');
  const gradient = canvasCtx.createLinearGradient(0, 0, 300, 0);
  gradient.addColorStop(0, '#10b981');
  gradient.addColorStop(1, '#6ee7b7');

  appState.charts.downloadsPerCoop = new Chart(canvasCtx, {
    type: 'bar',
    data: {
      labels: sortedData.map(d => d.coopName.length > 18 ? d.coopName.substring(0, 18) + '...' : d.coopName),
      datasets: [{
        label: 'ยอดดาวน์โหลด',
        data: sortedData.map(d => d.downloads),
        backgroundColor: gradient,
        borderColor: 'transparent',
        borderWidth: 0,
        borderRadius: 6,
        borderSkipped: false
      }]
    },
    options: {
      indexAxis: 'y',
      maintainAspectRatio: false,
      responsive: true,
      scales: {
        x: {
          beginAtZero: true,
          grid: { color: gridColor },
          ticks: { color: textColor, font: { family: fontName } }
        },
        y: {
          grid: { display: false },
          ticks: { color: textColor, font: { family: fontName } }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: function (context) {
              return fullNames[context[0].dataIndex];
            },
            label: function (context) {
              return 'ยอดดาวน์โหลด: ' + context.parsed.x.toLocaleString();
            }
          },
          titleFont: { family: fontName },
          bodyFont: { family: fontName }
        }
      }
    }
  });
}

// Store all coop data for filtering
let allCoopData = [];
let allCoopTotalFiles = 0;

function renderCoopSummaryTable(data, totalFiles, filter = 'all') {
  allCoopData = data;
  allCoopTotalFiles = totalFiles;

  const tbody = document.getElementById('coop-summary-table');
  if (!tbody) return;
  tbody.innerHTML = '';

  // Filter data based on type
  let filteredData = data;
  if (filter === 'coop') {
    filteredData = data.filter(c => c.coopName.includes('สหกรณ์'));
  } else if (filter === 'group') {
    filteredData = data.filter(c => c.coopName.includes('กลุ่มเกษตรกร'));
  }

  // Update counts on buttons
  const coopCount = data.filter(c => c.coopName.includes('สหกรณ์')).length;
  const groupCount = data.filter(c => c.coopName.includes('กลุ่มเกษตรกร')).length;
  const allCount = data.length;

  const countAll = document.getElementById('filter-count-all');
  const countCoop = document.getElementById('filter-count-coop');
  const countGroup = document.getElementById('filter-count-group');
  if (countAll) countAll.textContent = allCount;
  if (countCoop) countCoop.textContent = coopCount;
  if (countGroup) countGroup.textContent = groupCount;

  const rowsHtml = filteredData.map((coop, index) => {
    const percentage = totalFiles > 0 ? ((coop.count / totalFiles) * 100).toFixed(1) : 0;
    const progressWidth = Math.min(percentage, 100);

    // Add type badge using premium file-badge styles
    let typeBadge = '';
    if (coop.coopName.includes('สหกรณ์')) {
      typeBadge = '<span class="file-badge file-badge-excel mr-2">สหกรณ์</span>';
    } else if (coop.coopName.includes('กลุ่มเกษตรกร')) {
      typeBadge = '<span class="file-badge file-badge-zip mr-2">กลุ่มเกษตรกร</span>';
    }

    const displayName = coop.coopName === 'SHARED_CENTER' ? 'ส่วนกลาง' : coop.coopName;
    return `
      <tr class="hover:bg-warm-50 transition-colors duration-150">
        <td class="px-4 py-3 text-warm-600" data-label="ลำดับ">${index + 1}</td>
        <td class="px-4 py-3 font-medium text-warm-800" data-label="ชื่อ">
          <div class="flex items-center">${typeBadge}${displayName}</div>
        </td>
        <td class="px-4 py-3 text-center" data-label="จำนวนไฟล์">
          <div class="inline-flex items-center justify-center">
            <span class="bg-accent-muted text-accent px-2 py-1 rounded-md text-xs font-semibold">${coop.count.toLocaleString()}</span>
            <button onclick="showFileTypeBreakdown('${coop.coopId || coop.coopName}', '${displayName.replace(/'/g, "\\'")}')" 
              class="ml-2 text-amber-500 hover:text-accent hover:bg-accent-muted p-1 rounded-full transition-all" 
              title="ดูรายละเอียดประเภทไฟล์">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
            </button>
          </div>
        </td>
        <td class="px-4 py-3 text-center" data-label="ดาวน์โหลด">
          <span class="bg-sage/10 text-sage px-2 py-1 rounded-full text-xs font-semibold">${coop.downloads.toLocaleString()}</span>
        </td>
        <td class="px-4 py-3" data-label="สัดส่วน">
          <div class="stats-progress-container">
            <div class="stats-progress-track">
              <div class="stats-progress-fill" style="width: ${progressWidth}%"></div>
            </div>
            <span class="text-xs font-semibold text-warm-600 w-10 text-right">${percentage}%</span>
          </div>
        </td>
      </tr>
    `;
  });
  tbody.innerHTML = rowsHtml.join('');

  // Setup filter button events
  document.querySelectorAll('.coop-filter-btn').forEach(btn => {
    btn.onclick = function () {
      const filterType = this.dataset.filter;
      // Update button styles for segmented control
      document.querySelectorAll('.coop-filter-btn').forEach(b => {
        b.classList.remove('active');
      });
      this.classList.add('active');
      // Re-render table with filter
      renderCoopSummaryTable(allCoopData, allCoopTotalFiles, filterType);
    };
  });
}


// ========== File Type Breakdown Modal Functions ==========
let currentFileTypeData = [];
let currentFileTypeMeta = {
  coopId: '',
  coopName: '',
  peerGroup: '',
  peerGroupCount: 0,
  staleYearsThreshold: 5
};
let currentFileTypeSortMode = 'order'; // 'order' | 'attention' | 'count'
let fileTypeModalEventsBound = false;

function bindFileTypeModalEvents() {
  if (fileTypeModalEventsBound) return;
  const contentEl = document.getElementById('file-type-modal-content');
  if (!contentEl) return;
  fileTypeModalEventsBound = true;

  contentEl.addEventListener('click', (e) => {
    const actionBtn = e.target.closest('[data-ftm-action]');
    if (!actionBtn) return;
    const action = actionBtn.dataset.ftmAction;
    const typeId = actionBtn.dataset.typeid;
    if (action === 'set-na' && typeId) {
      promptSetCoopTypeNA(typeId);
    } else if (action === 'unset-na' && typeId) {
      confirmUnsetCoopTypeNA(typeId);
    } else if (action === 'sort') {
      sortFileTypeModal(actionBtn.dataset.sortMode || 'order');
    }
  });
}

function canManageCoopTypeNA() {
  return !!(appState.currentUser && ['admin', 'subadmin', 'officer'].includes(appState.currentUser.Role));
}

function escapeFtmHtml(str) {
  if (typeof escapeHtml === 'function') return escapeHtml(String(str ?? ''));
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showFileTypeBreakdown(coopId, coopName, silent = false) {
  const modal = document.getElementById('file-type-modal');
  const coopNameEl = document.getElementById('file-type-modal-coop-name');
  const contentEl = document.getElementById('file-type-modal-content');
  if (!modal || !contentEl) return;

  bindFileTypeModalEvents();

  currentFileTypeMeta = {
    ...currentFileTypeMeta,
    coopId: String(coopId || ''),
    coopName: String(coopName || '')
  };

  if (coopNameEl) coopNameEl.textContent = coopName;
  if (!silent) {
    contentEl.innerHTML = `
      <div class="flex justify-center items-center py-8">
        <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    `;
    modal.classList.add('flex');
  }

  google.script.run
    .withSuccessHandler(response => {
      if (response && response.success) {
        currentFileTypeMeta = {
          coopId: response.coopId || String(coopId || ''),
          coopName: response.coopName || String(coopName || ''),
          peerGroup: response.peerGroup || 'ไม่ระบุกลุ่ม',
          peerGroupCount: response.peerGroupCount || 1,
          staleYearsThreshold: response.staleYearsThreshold || 5
        };
        if (coopNameEl) coopNameEl.textContent = currentFileTypeMeta.coopName;
        renderFileTypeBreakdown(response.data || [], currentFileTypeMeta);
      } else {
        contentEl.innerHTML = `
          <div class="text-center py-8 text-brick">
            <p>เกิดข้อผิดพลาด: ${escapeFtmHtml((response && response.message) || 'ไม่สามารถโหลดข้อมูลได้')}</p>
          </div>
        `;
      }
    })
    .withFailureHandler(error => {
      contentEl.innerHTML = `
        <div class="text-center py-8 text-brick">
          <p>เกิดข้อผิดพลาด: ${escapeFtmHtml(error && error.message ? error.message : String(error))}</p>
        </div>
      `;
    })
    .getFileTypesByCooperative(coopId);
}

function getFileTypeAttentionRank(item) {
  if (item.isNA) return 3;
  if (item.count > 0 && item.isStale) return 0;
  if (item.count === 0) return 1;
  return 2;
}

function renderFileTypeBreakdown(data, meta) {
  const contentEl = document.getElementById('file-type-modal-content');
  if (!contentEl) return;

  bindFileTypeModalEvents();

  const resolvedMeta = meta && typeof meta === 'object' ? meta : currentFileTypeMeta;
  currentFileTypeData = Array.isArray(data) ? data : [];

  if (currentFileTypeData.length === 0) {
    contentEl.innerHTML = `
      <div class="text-center py-8 text-warm-500">
        <svg class="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
        </svg>
        <p class="font-medium">ไม่พบหมวดเอกสารในระบบ</p>
      </div>
    `;
    return;
  }

  const totalFiles = currentFileTypeData.reduce((sum, item) => sum + (Number(item.count) || 0), 0);
  const hasFilesCategories = currentFileTypeData.filter(item => (Number(item.count) || 0) > 0 && !item.isNA).length;
  const staleCategories = currentFileTypeData.filter(item => (Number(item.count) || 0) > 0 && item.isStale && !item.isNA).length;
  const naCategories = currentFileTypeData.filter(item => !!item.isNA).length;
  const staleYears = resolvedMeta.staleYearsThreshold || 5;
  const peerGroupLabel = resolvedMeta.peerGroup || 'กลุ่มเดียวกัน';
  const peerGroupCount = resolvedMeta.peerGroupCount || 1;
  const canEditNA = canManageCoopTypeNA();

  // Sort data based on mode
  const sortedData = [...currentFileTypeData];
  if (currentFileTypeSortMode === 'count') {
    sortedData.sort((a, b) => (Number(b.count) || 0) - (Number(a.count) || 0));
  } else if (currentFileTypeSortMode === 'attention') {
    sortedData.sort((a, b) => {
      const rankDiff = getFileTypeAttentionRank(a) - getFileTypeAttentionRank(b);
      if (rankDiff !== 0) return rankDiff;
      if (getFileTypeAttentionRank(a) === 1) {
        return (Number(b.peerAdoptionPercent) || 0) - (Number(a.peerAdoptionPercent) || 0);
      }
      if (getFileTypeAttentionRank(a) === 0) {
        return (Number(b.latestAgeYears) || 0) - (Number(a.latestAgeYears) || 0);
      }
      const aId = parseInt(a.typeId, 10) || 999;
      const bId = parseInt(b.typeId, 10) || 999;
      return aId - bId;
    });
  } else {
    sortedData.sort((a, b) => {
      const aId = parseInt(a.typeId, 10) || 999;
      const bId = parseInt(b.typeId, 10) || 999;
      return aId - bId;
    });
  }

  let html = `
    <div class="ftm-summary-bar">
      <span class="ftm-pill ftm-pill-peer">กลุ่มเทียบเคียง: ${escapeFtmHtml(peerGroupLabel)} (${peerGroupCount} แห่ง)</span>
      <span class="ftm-pill ftm-pill-total">รวม ${totalFiles.toLocaleString()} ไฟล์</span>
      <span class="ftm-pill ftm-pill-ok">มีแล้ว ${hasFilesCategories} หมวด</span>
      ${staleCategories > 0 ? `<span class="ftm-pill ftm-pill-stale">⚠️ เก่าเกิน ${staleYears} ปี: ${staleCategories} หมวด</span>` : ''}
      ${naCategories > 0 ? `<span class="ftm-pill ftm-pill-na">➖ ไม่ได้ใช้ (N/A): ${naCategories} หมวด</span>` : ''}
    </div>
  `;

  if (totalFiles === 0) {
    html += `
      <div class="ftm-empty-notice">
        <span>ℹ️ ยังไม่มีไฟล์ในระบบสำหรับสหกรณ์นี้ — สามารถตรวจสอบหมวดเอกสารและกด “ไม่ได้ใช้ (N/A)” ได้ด้านล่าง</span>
      </div>
    `;
  }

  html += `
    <div class="ftm-sort-bar">
      <button type="button" data-ftm-action="sort" data-sort-mode="order"
        class="ftm-sort-btn ${currentFileTypeSortMode === 'order' ? 'is-active' : ''}">
        📋 ลำดับแฟ้ม
      </button>
      <button type="button" data-ftm-action="sort" data-sort-mode="attention"
        class="ftm-sort-btn ${currentFileTypeSortMode === 'attention' ? 'is-active' : ''}">
        ⚠️ ควรตรวจก่อน
      </button>
      <button type="button" data-ftm-action="sort" data-sort-mode="count"
        class="ftm-sort-btn ${currentFileTypeSortMode === 'count' ? 'is-active' : ''}">
        📊 จำนวนไฟล์
      </button>
    </div>
    <div class="space-y-2">
  `;

  sortedData.forEach(item => {
    const count = Number(item.count) || 0;
    const hasFiles = count > 0;
    const peerPercent = Math.min(100, Math.max(0, Number(item.peerAdoptionPercent) || 0));
    const peerAvg = Number(item.peerAverage ?? item.average) || 0;
    const peerAdoptionCount = Number(item.peerAdoptionCount) || 0;
    const peerTotal = Number(item.peerTotalInGroup) || 1;
    const safeTypeId = escapeFtmHtml(String(item.typeId ?? ''));
    const safeTypeName = escapeFtmHtml(item.typeName || `ประเภท ${item.typeId}`);
    const canToggleNA = canEditNA && String(item.typeId) !== 'unknown';

    let cardClass = 'ftm-card-empty';
    let statusClass = 'ftm-status-empty';
    let statusLabel = '🔍 ยังไม่พบในคลัง';
    let progressClass = 'ftm-progress-empty';
    let infoLines = [];
    let actionHtml = '';

    if (item.isNA) {
      cardClass = 'ftm-card-na';
      statusClass = 'ftm-status-na';
      statusLabel = '➖ ไม่ได้กำหนดใช้ (N/A)';
      if (item.naNote) {
        infoLines.push(`<span class="ftm-na-note">เหตุผล: ${escapeFtmHtml(item.naNote)}</span>`);
      }
      if (item.naUpdatedBy || item.naUpdatedAt) {
        const who = item.naUpdatedBy ? escapeFtmHtml(item.naUpdatedBy) : 'เจ้าหน้าที่';
        const when = item.naUpdatedAt ? ` · ${escapeFtmHtml(item.naUpdatedAt)}` : '';
        infoLines.push(`<span class="ftm-na-note">บันทึกโดย: ${who}${when}</span>`);
      }
      if (canToggleNA) {
        actionHtml = `<button type="button" data-ftm-action="unset-na" data-typeid="${safeTypeId}" class="ftm-na-btn-undo">ยกเลิก N/A</button>`;
      }
    } else if (hasFiles && item.isStale) {
      cardClass = 'ftm-card-stale';
      statusClass = 'ftm-status-stale';
      statusLabel = '⚠️ ควรตรวจอัปเดต';
      progressClass = 'ftm-progress-stale';
      const ageText = item.latestAgeYears !== null && item.latestAgeYears !== undefined
        ? ` (เก่ากว่า ${item.latestAgeYears} ปี)`
        : ` (เก่าเกิน ${staleYears} ปี)`;
      infoLines.push(`<span class="ftm-meta-warn">ฉบับล่าสุด: ${escapeFtmHtml(item.latestHoldDate)}${ageText}</span>`);
      infoLines.push(`<span>กลุ่มเดียวกันมี ${peerPercent}% (${peerAdoptionCount}/${peerTotal} แห่ง · เฉลี่ย ${peerAvg} ไฟล์)</span>`);
    } else if (hasFiles) {
      cardClass = 'ftm-card-ok';
      statusClass = 'ftm-status-ok';
      statusLabel = '✅ มีในคลังแล้ว';
      progressClass = 'ftm-progress-ok';
      if (item.latestHoldDate) {
        infoLines.push(`<span>ฉบับล่าสุด: ${escapeFtmHtml(item.latestHoldDate)}${item.staleFileCount > 0 ? ` · มีฉบับเก่าเกิน ${staleYears} ปี ${item.staleFileCount} ไฟล์` : ''}</span>`);
      } else {
        infoLines.push(`<span>ยังไม่ระบุวันที่เอกสาร (HoldDate)</span>`);
      }
      infoLines.push(`<span>กลุ่มเดียวกันมี ${peerPercent}% (${peerAdoptionCount}/${peerTotal} แห่ง · เฉลี่ย ${peerAvg} ไฟล์)</span>`);
    } else {
      cardClass = 'ftm-card-empty';
      statusClass = 'ftm-status-empty';
      statusLabel = '🔍 ยังไม่พบในคลัง';
      progressClass = 'ftm-progress-empty';
      infoLines.push(`<span>กลุ่ม “${escapeFtmHtml(peerGroupLabel)}” มีหมวดนี้ ${peerPercent}% (${peerAdoptionCount}/${peerTotal} แห่ง · เฉลี่ย ${peerAvg} ไฟล์)</span>`);
      if (canToggleNA) {
        actionHtml = `<button type="button" data-ftm-action="set-na" data-typeid="${safeTypeId}" class="ftm-na-btn">➖ ไม่ได้ใช้ (N/A)</button>`;
      }
    }

    html += `
      <div class="ftm-card ${cardClass}">
        <div class="ftm-card-head">
          <p class="ftm-card-title">${safeTypeName}</p>
          <div class="ftm-count-wrap">
            <span class="ftm-status-badge ${statusClass}">${statusLabel}</span>
            <span class="ftm-count-badge" title="จำนวนไฟล์ในสหกรณ์นี้">${count.toLocaleString()} ไฟล์</span>
          </div>
        </div>
        ${!item.isNA ? `
          <div class="ftm-progress-track" title="อัตราการมีหมวดนี้ในกลุ่ม ${escapeFtmHtml(peerGroupLabel)}: ${peerPercent}%">
            <div class="ftm-progress-fill ${progressClass}" style="width: ${peerPercent}%"></div>
          </div>
        ` : ''}
        <div class="ftm-meta-row">
          <div class="ftm-meta-info">${infoLines.join('')}</div>
          ${actionHtml}
        </div>
      </div>
    `;
  });

  html += '</div>';
  contentEl.innerHTML = html;
}

function promptSetCoopTypeNA(typeId) {
  if (!canManageCoopTypeNA()) {
    if (typeof showToast === 'function') showToast('กรุณาเข้าสู่ระบบในฐานะเจ้าหน้าที่เพื่อบันทึกสถานะ', 'warning');
    return;
  }
  const item = currentFileTypeData.find(x => String(x.typeId) === String(typeId));
  const typeName = item ? item.typeName : `ประเภท ${typeId}`;
  const { coopId, coopName } = currentFileTypeMeta;

  Swal.fire({
    title: 'ตั้งสถานะ “ไม่ได้กำหนดใช้ (N/A)”',
    html: `<div class="text-sm text-warm-600 text-left">
      <p class="mb-1"><strong>สหกรณ์:</strong> ${escapeFtmHtml(coopName)}</p>
      <p class="mb-2"><strong>หมวดเอกสาร:</strong> ${escapeFtmHtml(typeName)}</p>
      <p class="text-xs text-warm-500">หมวดนี้จะไม่ถูกนับเป็นตัวหารเมื่อคำนวณสัดส่วนของกลุ่มเทียบเคียง</p>
    </div>`,
    input: 'text',
    inputLabel: 'หมายเหตุ / เหตุผล (ไม่บังคับ)',
    inputPlaceholder: 'เช่น ไม่ได้ดำเนินธุรกิจรับฝากเงิน / ไม่มีเจ้าหน้าที่จ้าง',
    inputAttributes: { maxlength: '200' },
    showCancelButton: true,
    confirmButtonText: 'บันทึกเป็น N/A',
    cancelButtonText: 'ยกเลิก',
    confirmButtonColor: '#c27b53',
    cancelButtonColor: '#6b6560'
  }).then(result => {
    if (!result.isConfirmed) return;
    const note = (result.value || '').trim();
    google.script.run
      .withSuccessHandler(res => {
        if (res && res.success) {
          if (typeof showToast === 'function') showToast(res.message || 'บันทึกสถานะ N/A เรียบร้อยแล้ว', 'success');
          showFileTypeBreakdown(coopId, coopName, true);
        } else {
          if (typeof showToast === 'function') showToast((res && res.message) || 'บันทึกไม่สำเร็จ', 'error');
        }
      })
      .withFailureHandler(err => {
        if (typeof showToast === 'function') showToast('เกิดข้อผิดพลาด: ' + (err && err.message ? err.message : String(err)), 'error');
      })
      .setCooperativeTypeNA(coopId, typeId, true, note, appState.currentUser.UserID);
  });
}

function confirmUnsetCoopTypeNA(typeId) {
  if (!canManageCoopTypeNA()) {
    if (typeof showToast === 'function') showToast('กรุณาเข้าสู่ระบบในฐานะเจ้าหน้าที่เพื่อยกเลิกสถานะ', 'warning');
    return;
  }
  const item = currentFileTypeData.find(x => String(x.typeId) === String(typeId));
  const typeName = item ? item.typeName : `ประเภท ${typeId}`;
  const { coopId, coopName } = currentFileTypeMeta;

  Swal.fire({
    title: 'ยกเลิกสถานะ N/A?',
    html: `<div class="text-sm text-warm-600">
      ต้องการยกเลิกสถานะไม่ได้กำหนดใช้ของหมวด<br>
      <strong>${escapeFtmHtml(typeName)}</strong><br>
      สำหรับ ${escapeFtmHtml(coopName)} ใช่หรือไม่?
    </div>`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: 'ยืนยันยกเลิก N/A',
    cancelButtonText: 'ปิด',
    confirmButtonColor: '#c27b53',
    cancelButtonColor: '#6b6560'
  }).then(result => {
    if (!result.isConfirmed) return;
    google.script.run
      .withSuccessHandler(res => {
        if (res && res.success) {
          if (typeof showToast === 'function') showToast(res.message || 'ยกเลิกสถานะ N/A เรียบร้อยแล้ว', 'success');
          showFileTypeBreakdown(coopId, coopName, true);
        } else {
          if (typeof showToast === 'function') showToast((res && res.message) || 'ยกเลิกไม่สำเร็จ', 'error');
        }
      })
      .withFailureHandler(err => {
        if (typeof showToast === 'function') showToast('เกิดข้อผิดพลาด: ' + (err && err.message ? err.message : String(err)), 'error');
      })
      .setCooperativeTypeNA(coopId, typeId, false, '', appState.currentUser.UserID);
  });
}

function sortFileTypeModal(mode) {
  currentFileTypeSortMode = mode;
  renderFileTypeBreakdown(currentFileTypeData, currentFileTypeMeta);
}

function closeFileTypeModal() {
  const modal = document.getElementById('file-type-modal');
  if (modal) modal.classList.remove('flex');
}

function renderAdminFilesPerGroupChart(data) {
  if (typeof Chart === 'undefined') {
    ensureChartJS()
      .then(() => renderAdminFilesPerGroupChart(data))
      .catch(err => console.error('Chart.js load failed:', err));
    return;
  }
  const ctx = document.getElementById('adminFilesPerGroupChart').getContext('2d');
  if (appState.charts.adminFiles) appState.charts.adminFiles.destroy();

  // Color mapping for groups, consistent with renderHomeDashboard
  const colors = [
    { bg: '#047857' }, // emerald-700
    { bg: '#fbbf24' }, // amber-400
    { bg: '#65a30d' }, // lime-600
    { bg: '#334155' }, // slate-700
    { bg: '#fef9c3' } // yellow-100
  ];

  // Map colors to groups based on their index in appState.allGroups
  const backgroundColors = data.map(d => {
    const groupIndex = appState.allGroups.findIndex(g => g.GroupName === d.groupName);
    return groupIndex !== -1 ? colors[groupIndex % colors.length].bg : '#6b7280';
  });

  appState.charts.adminFiles = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: data.map(d => d.groupName),
      datasets: [{
        label: 'จำนวนไฟล์',
        data: data.map(d => d.count),
        backgroundColor: backgroundColors
      }]
    },
    options: {
      maintainAspectRatio: false,
      responsive: true
    }
  });
}

function renderofficerFilesPerGroupChart(data) {
  if (typeof Chart === 'undefined') {
    ensureChartJS()
      .then(() => renderofficerFilesPerGroupChart(data))
      .catch(err => console.error('Chart.js load failed:', err));
    return;
  }
  const ctx = document.getElementById('officerFilesPerGroupChart').getContext('2d');
  if (appState.charts.officerFiles) appState.charts.officerFiles.destroy();

  // Color mapping for groups, consistent with renderHomeDashboard
  const colors = [
    { bg: '#047857' }, // emerald-700
    { bg: '#fbbf24' }, // amber-400
    { bg: '#65a30d' }, // lime-600
    { bg: '#334155' }, // slate-700
    { bg: '#fef9c3' } // yellow-100
  ];

  // Map colors to groups based on their index in appState.allGroups
  const backgroundColors = data.map(d => {
    const groupIndex = appState.allGroups.findIndex(g => g.GroupName === d.groupName);
    return groupIndex !== -1 ? colors[groupIndex % colors.length].bg : '#6b7280';
  });
  const borderColors = backgroundColors; // Use same colors for borders

  appState.charts.officerFiles = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: data.map(d => d.groupName),
      datasets: [{
        label: 'จำนวนไฟล์',
        data: data.map(d => d.count),
        backgroundColor: backgroundColors,
        borderColor: borderColors,
        borderWidth: 1
      }]
    },
    options: {
      maintainAspectRatio: false,
      responsive: true,
      scales: { y: { beginAtZero: true } }
    }
  });
}

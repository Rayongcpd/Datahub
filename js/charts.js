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
function showFileTypeBreakdown(coopId, coopName) {
  const modal = document.getElementById('file-type-modal');
  const coopNameEl = document.getElementById('file-type-modal-coop-name');
  const contentEl = document.getElementById('file-type-modal-content');

  // Show modal with loading state
  coopNameEl.textContent = coopName;
  contentEl.innerHTML = `
    <div class="flex justify-center items-center py-8">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
    </div>
  `;
  modal.classList.add('flex');

  // Fetch data from backend
  google.script.run
    .withSuccessHandler(response => {
      if (response.success) {
        renderFileTypeBreakdown(response.data, coopName);
      } else {
        contentEl.innerHTML = `
          <div class="text-center py-8 text-brick">
            <p>เกิดข้อผิดพลาด: ${response.message}</p>
          </div>
        `;
      }
    })
    .withFailureHandler(error => {
      contentEl.innerHTML = `
        <div class="text-center py-8 text-brick">
          <p>เกิดข้อผิดพลาด: ${error.message}</p>
        </div>
      `;
    })
    .getFileTypesByCooperative(coopId);
}

// Store current file type data for sorting
let currentFileTypeData = [];
let currentFileTypeSortMode = 'count'; // 'count' or 'order'

function renderFileTypeBreakdown(data, coopName) {
  const contentEl = document.getElementById('file-type-modal-content');
  const totalFiles = data.reduce((sum, item) => sum + item.count, 0);

  // Store data for sorting
  currentFileTypeData = data;

  if (totalFiles === 0) {
    contentEl.innerHTML = `
      <div class="text-center py-8 text-warm-500">
        <svg class="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
        </svg>
        <p class="font-medium">ไม่มีไฟล์ในระบบ</p>
      </div>
    `;
    return;
  }

  // Sort data based on mode
  let sortedData = [...data];
  if (currentFileTypeSortMode === 'count') {
    sortedData.sort((a, b) => b.count - a.count);
  } else {
    // Sort by typeId (document order)
    sortedData.sort((a, b) => {
      const aId = parseInt(a.typeId) || 999;
      const bId = parseInt(b.typeId) || 999;
      return aId - bId;
    });
  }

  let html = `
    <div class="mb-4 p-3 bg-warm-50 rounded-lg flex justify-between items-center">
      <p class="text-sm text-accent">
        <span class="font-semibold">รวมทั้งหมด:</span> ${totalFiles.toLocaleString()} ไฟล์
      </p>
    </div>
    <div class="mb-3 flex gap-2">
      <button onclick="sortFileTypeModal('order')" 
        class="flex-1 px-3 py-2 text-xs font-medium rounded-lg transition-all ${currentFileTypeSortMode === 'order' ? 'bg-accent text-white' : 'bg-warm-100 text-warm-600 hover:bg-warm-200'}">
        📋 ลำดับแฟ้มเอกสาร
      </button>
      <button onclick="sortFileTypeModal('count')" 
        class="flex-1 px-3 py-2 text-xs font-medium rounded-lg transition-all ${currentFileTypeSortMode === 'count' ? 'bg-accent text-white' : 'bg-warm-100 text-warm-600 hover:bg-warm-200'}">
        📊 ลำดับจำนวนไฟล์
      </button>
    </div>
    <div class="space-y-2">
  `;

  sortedData.forEach(item => {
    const hasFiles = item.count > 0;
    const average = item.average || 0;

    // คำนวณ % เทียบกับค่าเฉลี่ย (ค่าเฉลี่ย = 100%)
    const barPercent = average > 0 ? Math.min((item.count / average) * 100, 100) : 0;

    // เปรียบเทียบกับค่าเฉลี่ย
    let statusIcon = '';
    let statusText = '';
    let barColor = '';
    let bgColor = '';
    let badgeColor = '';

    if (item.count >= average && average > 0) {
      // เพียงพอ - สีเขียว
      statusIcon = '✅';
      statusText = 'เพียงพอ';
      barColor = 'bg-sage';
      bgColor = 'bg-sage/10 border-sage/20';
      badgeColor = 'bg-sage/10 text-sage';
    } else if (item.count >= average * 0.5 && item.count > 0) {
      // ควรเพิ่ม (50-99%) - สีเหลือง
      statusIcon = '⚠️';
      statusText = 'ควรเพิ่ม';
      barColor = 'bg-amber-400';
      bgColor = 'bg-amber-50 border-amber-200';
      badgeColor = 'bg-accent-muted text-accent';
    } else if (item.count > 0) {
      // น้อยกว่า 50% - สีแดง
      statusIcon = '🔴';
      statusText = 'น้อยกว่า 50%';
      barColor = 'bg-brick';
      bgColor = 'bg-brick/10 border-brick/20';
      badgeColor = 'bg-brick/10 text-brick';
    } else {
      // ขาดเอกสาร (0 ไฟล์) - สีเทา
      statusIcon = '📝';
      statusText = 'ขาดเอกสาร';
      barColor = 'bg-warm-400';
      bgColor = 'bg-warm-50 border-warm-200';
      badgeColor = 'bg-warm-100 text-warm-500';
    }

    html += `
      <div class="flex items-center justify-between p-3 rounded-lg border ${bgColor} transition-all hover:shadow-sm">
        <div class="flex-1">
          <div class="flex items-center gap-2">
            <p class="text-sm font-medium ${hasFiles ? 'text-warm-700' : 'text-warm-400'}">${item.typeName}</p>
            <span class="text-xs" title="ค่าเฉลี่ย: ${average} ไฟล์">${statusIcon}</span>
          </div>
          <div class="mt-1 w-full bg-warm-200 rounded-full h-1.5">
            <div class="${barColor} h-1.5 rounded-full transition-all" style="width: ${barPercent}%"></div>
          </div>
        </div>
        <div class="ml-4 flex items-center gap-2">
          <span class="px-2 py-1 rounded-full text-xs font-semibold ${badgeColor}">
            ${hasFiles ? item.count.toLocaleString() : '0'}
          </span>
          <span class="text-xs text-warm-500" title="ค่าเฉลี่ย">/${average}</span>
        </div>
      </div>
    `;
  });

  html += '</div>';
  contentEl.innerHTML = html;
}

function sortFileTypeModal(mode) {
  currentFileTypeSortMode = mode;
  renderFileTypeBreakdown(currentFileTypeData);
}

function closeFileTypeModal() {
  const modal = document.getElementById('file-type-modal');
  modal.classList.remove('flex');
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

    // =================================================================
    // PAGE-SPECIFIC RENDERERS
    // =================================================================

    function renderHomeDashboard() {
      const container = document.getElementById('home-dashboard');
      if (!container) return;
      container.classList.add('hidden');
    }

    function renderHomeTable() {
      const searchText = (document.getElementById('home-search-input')?.value || '').toLowerCase();
      const group = document.getElementById('home-group-filter')?.value || 'all';
      const type = document.getElementById('home-type-filter')?.value || 'all';

      // ✅ รองรับการค้นหาแยกคำด้วยเว้นวรรค
      const searchWords = searchText.split(/\s+/).filter(Boolean);
      const isCoopSearch = searchWords.length > 0 && searchWords.every(word =>
        appState.allCoops.some(c => (c.CoopName || '').toLowerCase().includes(word))
      );

      let filteredFiles = appState.allFiles.filter(file => {
        const title = (file.Title || '').toLowerCase();
        const subtitle = (file.SubTitle || '').toLowerCase();
        const coopName = (file.CoopName || '').toLowerCase();
        const groupName = (file.GroupName || '').toLowerCase();
        
        // ✅ ค้นหาแยกคำ: ทุกคำที่พิมพ์ต้องเจอในชื่อเรื่อง/คำอธิบาย/ชื่อสหกรณ์/ชื่อกลุ่มงาน
        const titleMatch = searchWords.length === 0 || searchWords.every(word =>
          title.includes(word) || subtitle.includes(word) || coopName.includes(word) || groupName.includes(word)
        );

        // --- Shared File Logic ---
        const isSharedFile = file.CoopID === 'SHARED_CENTER';
        const typeName = file.TypeName || "";
        const targetSharedType = "5.ประกาศ-ระเบียบ-คำสั่งของนายทะเบียน";

        const groupMatch = group === 'all' || file.GroupID === group;
        const typeMatch = type === 'all' || file.TypeID == type;

        if (isSharedFile) {
          if (typeName.startsWith(targetSharedType)) {
            return (titleMatch || isCoopSearch) && typeMatch;
          }
        }

        return titleMatch && groupMatch && typeMatch;
      });

      // Update compact context strip metrics & filter toolbar state
      const isHomeFiltered = searchWords.length > 0 || group !== 'all' || type !== 'all';
      const totalHomeFiles = appState.allFiles.length;
      const statFilesEl = document.getElementById('home-stat-total-files');
      const statGroupsEl = document.getElementById('home-stat-total-groups');
      const statTypesEl = document.getElementById('home-stat-total-types');
      if (statFilesEl) statFilesEl.textContent = totalHomeFiles.toLocaleString('th-TH');
      if (statGroupsEl) statGroupsEl.textContent = (appState.allGroups || []).length.toLocaleString('th-TH');
      if (statTypesEl) statTypesEl.textContent = (appState.allTypes || []).length.toLocaleString('th-TH');

      const homeResultCountEl = document.getElementById('home-result-count');
      if (homeResultCountEl) {
        homeResultCountEl.textContent = isHomeFiltered
          ? `พบ ${filteredFiles.length.toLocaleString('th-TH')} จาก ${totalHomeFiles.toLocaleString('th-TH')} รายการ`
          : `ทั้งหมด ${totalHomeFiles.toLocaleString('th-TH')} รายการ`;
      }
      document.getElementById('home-search-clear')?.classList.toggle('hidden', searchText.length === 0);
      document.getElementById('home-reset-filters')?.classList.toggle('hidden', !isHomeFiltered);

      // Simple pagination logic
      const { currentPage, rowsPerPage } = appState.tablePagination.home;
      const totalPages = Math.ceil(filteredFiles.length / rowsPerPage);
      const start = (currentPage - 1) * rowsPerPage;
      const end = start + rowsPerPage;
      const paginatedFiles = filteredFiles.slice(start, end);

      const tbody = document.getElementById('home-table-body');
      tbody.innerHTML = '';
      if (paginatedFiles.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-8 text-warm-400">ไม่พบข้อมูล</td></tr>`;
        const paginationEl = document.getElementById('home-pagination');
        if (paginationEl) paginationEl.innerHTML = '';
        return;
      }

      // Color mapping for group badges, consistent with renderHomeDashboard
      const colors = [
        { bg: 'bg-accent', text: 'text-white' },
        { bg: 'bg-sage', text: 'text-white' },
        { bg: 'bg-brick', text: 'text-white' },
        { bg: 'bg-warm-600', text: 'text-white' },
        { bg: 'bg-warm-100', text: 'text-warm-800' }
      ];

      const rowsHtml = paginatedFiles.map((file, index) => {
        const fileDetails = JSON.parse(file.FileDetails || '[]');
        let downloadButtons = fileDetails.map(f => {
          return `<div class="action-btn-group mb-2">
            <button data-drivefileid="${f.driveFileId}" data-filename="${f.fileName || ''}" data-fileid="${file.FileID}"
              class="action-btn preview-btn" title="ดูตัวอย่าง">
              <i data-lucide="eye" class="w-4 h-4"></i>
            </button>
            <button data-fileid="${file.FileID}" data-drivefileid="${f.driveFileId}"
              class="action-btn download-btn" title="ดาวน์โหลด">
              <i data-lucide="download" class="w-4 h-4"></i>
            </button>
          </div>`;
        }).join('');


        // Find the group index to assign the correct color
        const groupIndex = appState.allGroups.findIndex(g => g.GroupID === file.GroupID);
        const color = groupIndex !== -1 ? colors[groupIndex % colors.length] : { bg: 'bg-warm-500', text: 'text-white' };
        const groupBadge = `<span class="${color.bg} ${color.text} inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border border-current/10 shadow-sm">${file.GroupName || 'เอกสารกลาง'}</span>`;

        // Check pending status (though usually home shows all; ensure logic handles it if home displays pending)
        const isPending = appState.pendingDeleteFileIds.includes(file.FileID);
        const pendingClass = isPending ? 'is-pending' : '';
        const pendingBadge = isPending ? '<span class="badge-pending px-2 py-0.5 rounded-full ml-1">รออนุมัติลบ</span>' : '';

        // ✅ Title Edit Request badge & button
        const hasPendingTitleEdit = !!appState.pendingTitleEditRequests[file.FileID];
        const titleEditBadge = hasPendingTitleEdit
          ? `<span class="badge-title-edit ml-1" title="ชื่อใหม่ที่เสนอ: ${escapeHtml(appState.pendingTitleEditRequests[file.FileID])}">⏳ รอแก้ไขชื่อ</span>`
          : '';
        const titleEditBtn = (!isPending && !hasPendingTitleEdit)
          ? `<button class="title-edit-btn" title="เสนอแก้ไขชื่อเรื่อง" onclick="openEditTitleModal('${file.FileID}')">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
            </button>`
          : '';

        const row = `
  <tr>
    <td class="px-6 py-4 whitespace-nowrap text-sm text-warm-400" data-label="#">${start + index + 1}</td>
    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium leading-tight ${pendingClass}" data-label="ชื่อเรื่อง">
     <div class="file-title">${file.Title} ${pendingBadge}${titleEditBadge}${titleEditBtn}</div>
     ${file.SubTitle ? `<div class="file-subtitle">${file.SubTitle}</div>` : ''}
     ${file.HoldDate
            ? `<div class="file-hold">(${file.HoldType ? file.HoldType + ' ' : ''}${formatDateThaiJS(file.HoldDate)})</div>`
            : ''}
     ${file.TypeName ? `<div class="file-type">${file.TypeName}</div>` : ''}
     ${file.CoopName && file.CoopName !== 'ส่วนกลาง' && file.CoopName !== 'ไม่ระบุ'
            ? `<div class="file-coop"><i data-lucide="building" class="w-3.5 h-3.5"></i>${file.CoopName}</div>`
            : ''} 
    </td>
    <td class="px-6 py-4 whitespace-nowrap text-sm" data-label="กลุ่มงาน">${groupBadge}</td>

    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium" data-label="ไฟล์แนบ">${downloadButtons}</td>
  </tr>
`;
        return row;
      });
      tbody.innerHTML = rowsHtml.join('');
      renderPagination('home-pagination', currentPage, totalPages, 'home');
      lucide.createIcons();
    }

    function renderGroupPage(groupId) {
      const group = appState.allGroups.find(g => g.GroupID === groupId);
      if (!group) {
        renderPageContent('home');
        return;
      }

      document.getElementById('group-page-title').textContent = `ไฟล์ในกลุ่มงาน: ${group.GroupName}`;
      const searchText = (document.getElementById('group-search-input')?.value || '').toLowerCase();
      const type = document.getElementById('group-type-filter')?.value || 'all';

      // ✅ รองรับการค้นหาแยกคำด้วยเว้นวรรค
      const searchWords = searchText.split(/\s+/).filter(Boolean);

      let filteredFiles = appState.allFiles.filter(file => {
        const title = (file.Title || '').toLowerCase();
        const subtitle = (file.SubTitle || '').toLowerCase();
        const coopName = (file.CoopName || '').toLowerCase();
        const groupName = (file.GroupName || '').toLowerCase();
        
        const titleMatch = searchWords.length === 0 || searchWords.every(word =>
          title.includes(word) || subtitle.includes(word) || coopName.includes(word) || groupName.includes(word)
        );
        const typeMatch = type === 'all' || file.TypeID == type;
        return file.GroupID === groupId && titleMatch && typeMatch;
      });

      // Update group toolbar result count & reset/clear controls
      const isGroupFiltered = searchWords.length > 0 || type !== 'all';
      const totalGroupFiles = appState.allFiles.filter(f => f.GroupID === groupId).length;
      const groupResultCountEl = document.getElementById('group-result-count');
      if (groupResultCountEl) {
        groupResultCountEl.textContent = isGroupFiltered
          ? `พบ ${filteredFiles.length.toLocaleString('th-TH')} จาก ${totalGroupFiles.toLocaleString('th-TH')} รายการ`
          : `ทั้งหมด ${totalGroupFiles.toLocaleString('th-TH')} รายการ`;
      }
      document.getElementById('group-search-clear')?.classList.toggle('hidden', searchText.length === 0);
      document.getElementById('group-reset-filters')?.classList.toggle('hidden', !isGroupFiltered);

      const { currentPage, rowsPerPage } = appState.tablePagination.group;
      const totalPages = Math.ceil(filteredFiles.length / rowsPerPage);
      const start = (currentPage - 1) * rowsPerPage;
      const end = start + rowsPerPage;
      const paginatedFiles = filteredFiles.slice(start, end);

      const tbody = document.getElementById('group-table-body');
      tbody.innerHTML = '';
      if (paginatedFiles.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center py-8 text-warm-400">ไม่พบข้อมูล</td></tr>`;
        const paginationEl = document.getElementById('group-pagination');
        if (paginationEl) paginationEl.innerHTML = '';
        return;
      }

      const groupRowsHtml = paginatedFiles.map((file, index) => {
        const fileDetails = JSON.parse(file.FileDetails || '[]');
        let downloadButtons = fileDetails.map(f => {
          return `<div class="action-btn-group mb-2">
            <button data-drivefileid="${f.driveFileId}" data-filename="${f.fileName || ''}" data-fileid="${file.FileID}"
              class="action-btn preview-btn" title="ดูตัวอย่าง">
              <i data-lucide="eye" class="w-4 h-4"></i>
            </button>
            <button data-fileid="${file.FileID}" data-drivefileid="${f.driveFileId}"
              class="action-btn download-btn" title="ดาวน์โหลด">
              <i data-lucide="download" class="w-4 h-4"></i>
            </button>
          </div>`;
        }).join('');


        // Check pending status
        const isPending = appState.pendingDeleteFileIds.includes(file.FileID);
        const pendingClass = isPending ? 'is-pending' : '';
        const pendingBadge = isPending ? '<span class="badge-pending px-2 py-0.5 rounded-full ml-1">รออนุมัติลบ</span>' : '';

        // ✅ Title Edit Request badge & button
        const hasPendingTitleEdit = !!appState.pendingTitleEditRequests[file.FileID];
        const titleEditBadge = hasPendingTitleEdit
          ? `<span class="badge-title-edit ml-1" title="ชื่อใหม่ที่เสนอ: ${escapeHtml(appState.pendingTitleEditRequests[file.FileID])}">⏳ รอแก้ไขชื่อ</span>`
          : '';
        const titleEditBtn = (!isPending && !hasPendingTitleEdit)
          ? `<button class="title-edit-btn" title="เสนอแก้ไขชื่อเรื่อง" onclick="openEditTitleModal('${file.FileID}')">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
            </button>`
          : '';

        const row = `
      <tr>
        <td class="px-6 py-4 whitespace-nowrap text-sm text-warm-400" data-label="#">${start + index + 1}</td>
        <td class="px-6 py-4 whitespace-nowrap text-sm font-medium leading-tight ${pendingClass}" data-label="ชื่อเรื่อง">
         <div class="file-title">${file.Title} ${pendingBadge}${titleEditBadge}${titleEditBtn}</div>
         ${file.SubTitle ? `<div class="file-subtitle">${file.SubTitle}</div>` : ''}
         ${file.HoldDate
            ? `<div class="file-hold">(${file.HoldType ? file.HoldType + ' ' : ''}${formatDateThaiJS(file.HoldDate)})</div>`
            : ''}
         ${file.TypeName ? `<div class="file-type">${file.TypeName}</div>` : ''}
         ${file.CoopName && file.CoopName !== 'ส่วนกลาง' && file.CoopName !== 'ไม่ระบุ'
            ? `<div class="file-coop"><i data-lucide="building" class="w-3.5 h-3.5"></i>${file.CoopName}</div>`
            : ''}
        </td>

        <td class="px-6 py-4 whitespace-nowrap text-sm font-medium" data-label="ไฟล์แนบ">${downloadButtons}</td>
      </tr>
    `;
        return row;
      });
      tbody.innerHTML = groupRowsHtml.join('');
      renderPagination('group-pagination', currentPage, totalPages, 'group');
      lucide.createIcons();
    }

    function renderStatsPage() {
      showLoading();
      google.script.run
        .withSuccessHandler(response => {
          if (response.success) {
            const data = response.data;
            appState.lastStatsData = data; // Cache data for theme toggle re-renders

            // Render KPI Dashboard
            if (data.kpi) {
              document.getElementById('kpi-total-files').textContent = data.kpi.totalFiles.toLocaleString();
              document.getElementById('kpi-total-downloads').textContent = data.kpi.totalDownloads.toLocaleString();
              document.getElementById('kpi-total-coops').textContent = data.kpi.totalCooperatives.toLocaleString();
              document.getElementById('kpi-avg-satisfaction').textContent = data.kpi.avgSatisfaction + ' / 5';
            }

            // Render existing charts
            renderFilesPerGroupChart(data.filesPerGroup);
            renderSatisfactionChart(data.satisfaction);

            // Render Cooperative Comparison Charts
            if (data.filesPerCoop && data.filesPerCoop.length > 0) {
              renderFilesPerCoopChart(data.filesPerCoop.slice(0, 10));
              renderDownloadsPerCoopChart(data.filesPerCoop);
              renderCoopSummaryTable(data.filesPerCoop, data.kpi.totalFiles);
            }
          } else {
            showToast(response.message, 'error');
          }
          hideLoading();
        })
        .withFailureHandler(onFailure)
        .getStatistics();
    }


    function renderDashboardRequestCard(role, containerId) {
      const container = document.getElementById(containerId);
      if (!container) return;

      const cardId = 'request-summary-card-' + role;
      const placeholderHtml = `
      <div id="${cardId}" class="bg-accent text-white p-6 rounded-lg shadow-sm flex items-center justify-center space-x-4 cursor-pointer hover:bg-accent-hover transition" onclick="navigate('document-requests')">
        <div class="animate-pulse flex items-center gap-4">
          <div class="h-8 w-8 bg-accent rounded-full"></div>
          <div>
            <div class="h-4 w-24 bg-accent rounded mb-2"></div>
            <div class="h-6 w-16 bg-accent rounded"></div>
          </div>
        </div>
      </div>`;
      container.insertAdjacentHTML('beforeend', placeholderHtml);

      google.script.run.withSuccessHandler(res => {
        const card = document.getElementById(cardId);
        if (!card) return;
        
        if (res.success) {
          const requests = res.data;
          const pendingCount = requests.filter(r => r.Status === 'pending').length;
          const inProgressCount = requests.filter(r => r.Status === 'in_progress').length;
          const completedCount = requests.filter(r => r.Status === 'completed').length;
          
          card.innerHTML = `
      <svg class="w-8 h-8 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
      </svg>
      <div class="text-left flex-1 pl-2">
        <h3 class="text-base sm:text-lg font-medium mb-2 border-b border-indigo-500 pb-1">คำขอรับบริการข้อมูล</h3>
        <div class="flex flex-col gap-1 text-sm font-light">
          <div class="flex items-center justify-between"><span>🟡 รอดำเนินการ:</span> <strong class="text-base ml-2">${pendingCount}</strong></div>
          <div class="flex items-center justify-between"><span>🔵 กำลังดำเนินการ:</span> <strong class="text-base ml-2">${inProgressCount}</strong></div>
          <div class="flex items-center justify-between"><span>🟢 เสร็จสิ้น:</span> <strong class="text-base ml-2">${completedCount}</strong></div>
        </div>
      </div>
          `;
        } else {
          card.innerHTML = '<p class="text-sm">ไม่สามารถโหลดข้อมูลคำขอได้</p>';
        }
      }).getDocumentRequests(appState.currentUser.UserID);
    }

    function renderAdminDashboard() {
      const container = document.getElementById('admin-dashboard-cards');
      const totalFiles = appState.allFiles.length;
      const totalGroups = appState.allGroups.length;
      const totalUsers = appState.allUsers.length;

      container.innerHTML = `
    <div class="bg-accent text-white p-6 rounded-lg shadow-sm text-center flex items-center justify-center space-x-4">
      <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9l-7-7H7a2 2 0 00-2 2v16a2 2 0 002 2z"></path>
      </svg>
      <div>
        <h3 class="text-lg font-medium">ไฟล์ทั้งหมด</h3>
        <p class="mt-1 text-4xl font-semibold">${totalFiles}</p>
      </div>
    </div>
    <div class="bg-sage/100 text-white p-6 rounded-lg shadow-sm text-center flex items-center justify-center space-x-4">
      <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path>
      </svg>
      <div>
        <h3 class="text-lg font-medium">กลุ่มงานทั้งหมด</h3>
        <p class="mt-1 text-4xl font-semibold">${totalGroups}</p>
      </div>
    </div>
    <div class="bg-warning text-white p-6 rounded-lg shadow-sm text-center flex items-center justify-center space-x-4">
      <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path>
      </svg>
      <div>
        <h3 class="text-lg font-medium">ผู้ใช้ทั้งหมด</h3>
        <p class="mt-1 text-4xl font-semibold">${totalUsers}</p>
      </div>
    </div>
    
    <!-- ✅ Table Mode Settings -->
    <div class="bg-accent text-white p-6 rounded-lg shadow-sm text-center flex flex-col items-center justify-center space-y-2">
      <div class="flex items-center space-x-2">
        <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"></path>
        </svg>
        <h3 class="text-lg font-medium">การแสดงผลมือถือ</h3>
      </div>
      <div class="w-full">
        <select id="admin-table-mode-select" class="text-warm-700 border border-warm-200 rounded-md px-3 py-1 w-full focus:outline-none focus:ring-2 focus:ring-purple-300">
          <option value="scroll">เลื่อนแนวนอน (Default)</option>
          <option value="card">Card View (แนะนำ)</option>
          <option value="hide">ซ่อนคอลัมน์</option>
        </select>
      </div>
    </div>
    
    <!-- ✅ Theme Selection (Modern UI) -->
    <div class="bg-white border border-warm-200 p-6 rounded-lg shadow-sm flex flex-col space-y-3">
      <div class="flex items-center space-x-2 text-accent">
        <i data-lucide="palette" class="w-6 h-6"></i>
        <span class="text-lg font-semibold">การเลือกธีมระบบ (Theme Settings)</span>
      </div>
      <p class="text-warm-500 text-sm">เลือกสไตล์ธีมเริ่มต้นของการเข้าใช้งานเว็บแอปพลิเคชัน</p>
      <div>
        <select id="setting-theme" class="w-full form-select px-4 py-2 border border-warm-200 rounded-md focus:outline-none focus:ring-2 focus:ring-accent bg-transparent text-warm-800">
          <option value="none">โทนอุ่นธรรมชาติ (Claude Light)</option>
          <option value="dark">โหมดมืดถนอมสายตา (Sleek Dark)</option>
        </select>
      </div>
      <button onclick="saveTheme()" class="w-full bg-accent text-white font-bold py-2 px-4 rounded hover:bg-accent-hover transition duration-200 shadow">
        บันทึกการตั้งค่าธีมหลัก
      </button>
    </div><!-- ✅ Granular Table Appearance Settings (Split) -->
    
    <!-- Card 1: General Documents (Blue) -->
    <div class="bg-warm-700 text-white p-6 rounded-lg shadow-sm text-center flex flex-col items-center justify-center space-y-4">
      <div class="flex items-center space-x-2">
        <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <h3 class="text-lg font-medium">ตั้งค่า: เอกสารทั่วไป</h3>
      </div>
      
      <div class="w-full bg-white p-4 rounded-lg shadow text-warm-700 text-left">
        ${renderAppearanceRow('ชื่อเรื่อง', 'title')}
        ${renderAppearanceRow('ชื่อรอง', 'subtitle')}
        ${renderAppearanceRow('ข้อมูลวันที่', 'hold')}
        ${renderAppearanceRow('ประเภท', 'type')}
      </div>
      
      <button onclick="handleSaveAppearance()" class="w-full bg-white text-accent font-bold py-2 px-4 rounded hover:bg-warm-100 transition duration-200 shadow">
        บันทึกการตั้งค่า (ทั่วไป)
      </button>
    </div>

    <!-- Card 2: Pending Documents (Red) -->
    <div class="bg-red-900 text-white p-6 rounded-lg shadow-sm text-center flex flex-col items-center justify-center space-y-4">
      <div class="flex items-center space-x-2">
        <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h3 class="text-lg font-medium">ตั้งค่า: รออนุมัติลบ</h3>
      </div>

      <div class="w-full bg-white p-4 rounded-lg shadow text-warm-700 text-left border-2 border-red-100">
        ${renderAppearanceRow('ชื่อเรื่อง', 'p-title')}
        ${renderAppearanceRow('ชื่อรอง', 'p-subtitle')}
        ${renderAppearanceRow('ข้อมูลวันที่', 'p-hold')}
        ${renderAppearanceRow('ประเภท', 'p-type')}
      </div>

      <button onclick="handleSaveAppearance()" class="w-full bg-white text-brick font-bold py-2 px-4 rounded hover:bg-warm-100 transition duration-200 shadow">
        บันทึกการตั้งค่า (Pending)
      </button>
    </div>
  `;

      // Initialize values

      // Mode
      const currentMode = document.body.getAttribute('data-table-mode') || 'scroll';
      const modeSelect = document.getElementById('admin-table-mode-select');
      if (modeSelect) {
        modeSelect.value = currentMode;
        modeSelect.onchange = (e) => handleTableModeChange(e.target.value);
      }

      // Theme
      const currentTheme = appState.currentTheme || 'none';
      const themeSelect = document.getElementById('setting-theme');
      if (themeSelect) themeSelect.value = currentTheme;

      // Appearance
      const r = document.querySelector(':root');
      const rs = getComputedStyle(r);
      const fields = ['title', 'subtitle', 'hold', 'type', 'p-title', 'p-subtitle', 'p-hold', 'p-type'];

      fields.forEach(field => {
        const size = rs.getPropertyValue(`--${field}-size`).trim() || '0.875rem';
        const color = rs.getPropertyValue(`--${field}-color`).trim() || '#000000';
        const weight = rs.getPropertyValue(`--${field}-weight`).trim() || 'normal';

        const sizeEl = document.getElementById(`setting-${field}-size`);
        const colorEl = document.getElementById(`setting-${field}-color`);
        const weightEl = document.getElementById(`setting-${field}-weight`);

        if (sizeEl) sizeEl.value = size;
        if (colorEl) colorEl.value = color;
        if (weightEl) weightEl.value = (weight === '700' || weight === 'bold') ? 'bold' : 'normal';
      });



      const filesPerGroup = appState.allGroups.map(group => {
        const count = appState.allFiles.filter(file => file.GroupID === group.GroupID).length;
        return { groupName: group.GroupName, count: count };
      });
      renderAdminFilesPerGroupChart(filesPerGroup);
      renderDashboardRequestCard('admin', 'admin-dashboard-cards');
    }

    // Helper for Admin Dashboard Appearance Settings
    function renderAppearanceRow(label, idPrefix) {
      return `
  <div class="flex flex-col md:flex-row md:items-center justify-between gap-2 text-sm mb-2 border-b border-warm-100 pb-2 last:border-0">
    <span class="font-medium w-full md:w-24 shrink-0 text-warm-700">${label}</span>
    <div class="grid grid-cols-[1fr,1fr,auto] gap-2 w-full md:w-auto flex-1">
      <select id="setting-${idPrefix}-size" class="w-full border border-warm-200 rounded px-2 py-1 text-xs focus:ring-1 focus:ring-accent bg-white">
        <option value="0.75rem">เล็ก</option>
        <option value="0.875rem">ปกติ</option>
        <option value="1rem">กลาง</option>
        <option value="1.125rem">ใหญ่</option>
        <option value="1.25rem">ใหญ่+</option>
      </select>
      <select id="setting-${idPrefix}-weight" class="w-full border border-warm-200 rounded px-2 py-1 text-xs focus:ring-1 focus:ring-accent bg-white">
        <option value="normal">ปกติ</option>
        <option value="bold">ตัวหนา</option>
      </select>
      <input type="color" id="setting-${idPrefix}-color" class="w-8 h-8 p-0 border border-warm-200 rounded cursor-pointer">
    </div>
  </div>`;
    }
    function handleSaveAppearance() {
      const fields = ['title', 'subtitle', 'hold', 'type', 'p-title', 'p-subtitle', 'p-hold', 'p-type'];
      const settings = {};

      fields.forEach(field => {
        const sizeEl = document.getElementById(`setting-${field}-size`);
        const colorEl = document.getElementById(`setting-${field}-color`);
        const weightEl = document.getElementById(`setting-${field}-weight`);

        if (sizeEl) settings[`${field}Size`] = sizeEl.value;
        if (colorEl) settings[`${field}Color`] = colorEl.value;
        if (weightEl) settings[`${field}Weight`] = weightEl.value;
      });

      showLoading();
      google.script.run
        .withSuccessHandler(response => {
          hideLoading();
          if (response.success) {
            showToast('บันทึกการปรับแต่งตารางแล้ว', 'success');
            // Apply immediately
            fields.forEach(field => {
              if (settings[`${field}Size`]) document.documentElement.style.setProperty(`--${field}-size`, settings[`${field}Size`]);
              if (settings[`${field}Color`]) document.documentElement.style.setProperty(`--${field}-color`, settings[`${field}Color`]);
              if (settings[`${field}Weight`]) document.documentElement.style.setProperty(`--${field}-weight`, settings[`${field}Weight`]);
            });
          } else {
            showToast(response.message, 'error');
          }
        })
        .withFailureHandler(onFailure)
        .saveTableAppearance(settings, appState.currentUser.UserID);
    }

    function handleTableModeChange(mode) {
      showLoading();
      google.script.run
        .withSuccessHandler(response => {
          hideLoading();
          if (response.success) {
            showToast('บันทึกการตั้งค่าแล้ว', 'success');
            // Apply immediately
            document.body.setAttribute('data-table-mode', mode);
          } else {
            showToast(response.message, 'error');
          }
        })
        .withFailureHandler(onFailure)
        .saveTableMode(mode, appState.currentUser.UserID);
    }

    
    // =================================================================
    // SEASONAL THEME LOGIC (Removed - seasonal effects disabled per design v2)
    // =================================================================
    function saveTheme() {
      const themeSelect = document.getElementById('setting-theme');
      if (!themeSelect) return;
      const selectedTheme = themeSelect.value;
      
      showLoading();
      google.script.run
        .withSuccessHandler(response => {
          hideLoading();
          if (response.success) {
            appState.currentTheme = selectedTheme;
            // Clear local override so the global setting applies immediately
            localStorage.setItem('user-theme', selectedTheme);
            initTheme(selectedTheme);
            showToast("บันทึกการตั้งค่าธีมสำเร็จ", "success");
          } else {
            showToast("ไม่สามารถบันทึกธีมได้: " + response.message, "error");
          }
        })
        .withFailureHandler(err => {
          hideLoading();
          showToast("เกิดข้อผิดพลาด: " + err, "error");
        })
        .saveThemeSetting(selectedTheme, appState.currentUser.UserID);
    }

    function initTheme(theme) {
      // 1. Get resolved theme (check local preference first)
      const localTheme = localStorage.getItem('user-theme');
      const activeTheme = localTheme || theme || 'none';
      
      // 2. Set attribute on body
      if (activeTheme === 'dark') {
        document.body.setAttribute('data-theme', 'dark');
      } else {
        document.body.removeAttribute('data-theme');
      }
      
      // 3. Update the setting select element if it exists in the page
      const themeSelect = document.getElementById('setting-theme');
      if (themeSelect) {
        themeSelect.value = activeTheme === 'dark' ? 'dark' : 'none';
      }
      
      // 4. Update Header Theme Toggle Button Icon
      const toggleBtn = document.getElementById('theme-toggle-btn');
      if (toggleBtn) {
        if (activeTheme === 'dark') {
          toggleBtn.innerHTML = `<i data-lucide="sun" class="w-5 h-5 text-amber-400"></i>`;
        } else {
          toggleBtn.innerHTML = `<i data-lucide="moon" class="w-5 h-5"></i>`;
        }
        lucide.createIcons();
      }
      
      // 5. Classic seasonal theme cleanup (for backward compatibility)
      const existing = document.getElementById('seasonal-effects-layer');
      if (existing) existing.remove();
    }

function renderUsersTable() {
      showLoading();
      google.script.run
        .withSuccessHandler(response => {
          if (response.success) {
            appState.allUsers = response.data;
            const tbody = document.getElementById('users-table-body');
            tbody.innerHTML = appState.allUsers.map(user => `
              <tr>
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-warm-700">${user.FullName}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-warm-500">${user.Username}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-warm-500"><span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${user.Role === 'admin' ? 'bg-brick/10 text-brick' : user.Role === 'subadmin' ? 'bg-accent-muted text-accent' : 'bg-sage/10 text-warm-600'}">${user.Role}</span></td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-warm-500">${user.DateCreated}</td>
                <td class="px-6 py-4 whitespace-nowrap text-center text-sm font-medium">
                  <button data-userid="${user.UserID}" class="edit-user-btn text-accent hover:text-accent-hover mr-4"><i data-lucide="edit" class="w-5 h-5"></i></button>
                  <button data-userid="${user.UserID}" class="delete-user-btn text-brick hover:text-brick"><i data-lucide="trash-2" class="w-5 h-5"></i></button>
                </td>
              </tr>
            `).join('');
            lucide.createIcons();
          } else {
            showToast(response.message, 'error');
          }
          hideLoading();
        })
        .withFailureHandler(onFailure)
        .getUsers();
    }

    function renderGroupsTable() {
      const tbody = document.getElementById('groups-table-body');
      tbody.innerHTML = '';

      // Color mapping for group badges, consistent with renderHomeDashboard
      const colors = [
        { bg: 'bg-accent', text: 'text-white' },
        { bg: 'bg-sage', text: 'text-white' },
        { bg: 'bg-brick', text: 'text-white' },
        { bg: 'bg-warm-600', text: 'text-white' },
        { bg: 'bg-warm-100', text: 'text-warm-800' }
      ];

      const groupsRowsHtml = appState.allGroups.map((group, index) => {
        const color = colors[index % colors.length];
        const groupBadge = `<span class="${color.bg} ${color.text} inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border border-current/10 shadow-sm">${group.GroupName}</span>`;

        const row = `
      <tr>
        <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">${groupBadge}</td>
        <td class="px-6 py-4 whitespace-nowrap text-sm text-warm-500">${group.DateCreated}</td>
        <td class="px-6 py-4 whitespace-nowrap text-center text-sm font-medium">
          <button data-groupid="${group.GroupID}" class="edit-group-btn text-accent hover:text-accent-hover mr-4"><i data-lucide="edit" class="w-5 h-5"></i></button>
          <button data-groupid="${group.GroupID}" class="delete-group-btn text-brick hover:text-brick"><i data-lucide="trash-2" class="w-5 h-5"></i></button>
        </td>
      </tr>
    `;
        return row;
      });
      tbody.innerHTML = groupsRowsHtml.join('');
      lucide.createIcons();
    }

    function renderAdminFilesTable() {
      const search = document.getElementById('admin-search-input').value.toLowerCase();
      const groupFilter = document.getElementById('admin-group-filter').value;
      const typeFilter = document.getElementById('admin-type-filter')?.value || 'all'; // ✅

      // ✅ รองรับการค้นหาแยกคำด้วยเว้นวรรค
      const searchWords = search.split(/\s+/).filter(Boolean);

      let filteredFiles = appState.allFiles.filter(file => {
        const title = (file.Title || '').toLowerCase();
        const subtitle = (file.SubTitle || '').toLowerCase();
        const coopName = (file.CoopName || '').toLowerCase();
        const groupName = (file.GroupName || '').toLowerCase();

        const titleMatch = searchWords.length === 0 || searchWords.every(word =>
          title.includes(word) || subtitle.includes(word) || coopName.includes(word) || groupName.includes(word)
        );
        const groupMatch = groupFilter === 'all' || file.GroupID === groupFilter;
        const typeMatch = typeFilter === 'all' || file.TypeID == typeFilter; // ✅
        return titleMatch && groupMatch && typeMatch;
      });

      // ✅ เพิ่มส่วนแบ่งหน้า
      const { currentPage, rowsPerPage } = appState.tablePagination.adminFiles;
      const totalPages = Math.ceil(filteredFiles.length / rowsPerPage);
      const start = (currentPage - 1) * rowsPerPage;
      const end = start + rowsPerPage;
      const paginatedFiles = filteredFiles.slice(start, end);

      const tbody = document.getElementById('admin-files-table-body');
      tbody.innerHTML = '';
      if (paginatedFiles.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-8 text-warm-400">ไม่พบข้อมูล</td></tr>`;
        document.getElementById('admin-files-pagination').innerHTML = '';
        return;
      }

      // Color mapping for group badges, consistent with renderHomeDashboard
      const colors = [
        { bg: 'bg-accent', text: 'text-white' },
        { bg: 'bg-sage', text: 'text-white' },
        { bg: 'bg-brick', text: 'text-white' },
        { bg: 'bg-warm-600', text: 'text-white' },
        { bg: 'bg-warm-100', text: 'text-warm-800' }
      ];

      // ✅ เพิ่ม Checkbox Header
      const thead = document.querySelector('#page-admin-files thead tr');
      if (thead && !thead.querySelector('.select-all-header')) {
        const th = document.createElement('th');
        th.className = "px-6 py-3 text-center select-all-header"; // Add class to avoid duplicate
        th.innerHTML = `<input type="checkbox" id="select-all-files" class="w-4 h-4 rounded border-warm-200 text-accent focus:ring-accent">`;
        thead.insertBefore(th, thead.firstChild);
      }

      const adminRowsHtml = paginatedFiles.map(file => {
        const fileDetails = JSON.parse(file.FileDetails || '[]');
        let downloadButtons = fileDetails.map(f => {
          return `<div class="action-btn-group mb-2">
            <button data-drivefileid="${f.driveFileId}" data-filename="${f.fileName || ''}" data-fileid="${file.FileID}"
              class="action-btn preview-btn" title="ดูตัวอย่าง">
              <i data-lucide="eye" class="w-4 h-4"></i>
            </button>
            <button data-fileid="${file.FileID}" data-drivefileid="${f.driveFileId}"
              class="action-btn download-btn" title="ดาวน์โหลด">
              <i data-lucide="download" class="w-4 h-4"></i>
            </button>
          </div>`;
        }).join('');

        // Find the group index to assign the correct color
        const groupIndex = appState.allGroups.findIndex(g => g.GroupName === file.GroupName);
        const color = groupIndex !== -1 ? colors[groupIndex % colors.length] : { bg: 'bg-warm-500', text: 'text-white' };
        const groupBadge = `<span class="${color.bg} ${color.text} inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border border-current/10 shadow-sm">${file.GroupName || 'เอกสารกลาง'}</span>`;

        // ✅ ตรวจสอบสถานะ pending
        const isPending = appState.pendingDeleteFileIds.includes(file.FileID);
        const pendingClass = isPending ? 'is-pending' : '';
        const pendingBadge = isPending ? '<span class="badge-pending px-2 py-0.5 rounded-full ml-1">รออนุมัติลบ</span>' : '';

        const row = `
  <tr>
    <td class="px-6 py-4 text-center">
      <input type="checkbox" class="file-checkbox w-4 h-4 rounded border-warm-200 text-accent focus:ring-accent" value="${file.FileID}">
    </td>
    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium leading-tight ${pendingClass}" data-label="ชื่อเรื่อง">
     <div class="file-title">${file.Title} ${pendingBadge}</div>
     ${file.SubTitle ? `<div class="file-subtitle">${file.SubTitle}</div>` : ''}
     ${file.HoldDate
            ? `<div class="file-hold">(${file.HoldType ? file.HoldType + ' ' : ''}${formatDateThaiJS(file.HoldDate)})</div>`
            : ''}
     ${file.TypeName ? `<div class="file-type">${file.TypeName}</div>` : ''}
     ${file.CoopName && file.CoopName !== 'ส่วนกลาง' && file.CoopName !== 'ไม่ระบุ'
            ? `<div class="file-coop"><i data-lucide="building" class="w-3.5 h-3.5"></i>${file.CoopName}</div>`
            : ''}
    </td>
    <td class="px-6 py-4 whitespace-nowrap text-sm" data-label="กลุ่มงาน">${groupBadge}</td>
    <td class="px-6 py-4 whitespace-nowrap text-sm text-warm-500" data-label="ผู้บันทึก">${file.UploaderName}</td>

    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium" data-label="ไฟล์แนบ">${downloadButtons}</td>
    <td class="px-6 py-4 whitespace-nowrap text-center text-sm font-medium" data-label="จัดการ">
      <button data-fileid="${file.FileID}" class="delete-file-btn text-brick hover:text-brick">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5-4h4a1 1 0 011 1v1H9V4a1 1 0 011-1zm-5 4h12"></path>
        </svg>
      </button>
    </td>
  </tr>
`;
        return row;
      });
      tbody.innerHTML = adminRowsHtml.join('');
      renderPagination('admin-files-pagination', currentPage, totalPages, 'adminFiles');

      // Re-bind events for new checkboxes
      bindCheckboxEvents();
      lucide.createIcons();
    }

    function renderofficerDashboard() {
      if (!appState.currentUser) return;
      const container = document.getElementById('officer-dashboard-cards');
      const myFiles = appState.allFiles.filter(f => f.UserID === appState.currentUser.UserID);
      const totalMyFiles = myFiles.length;
      const totalMyDownloads = myFiles.reduce((sum, file) => sum + file.DownloadCount, 0);

      container.innerHTML = `
    <div class="bg-accent text-white p-6 rounded-lg shadow-sm text-center flex items-center justify-center space-x-4">
      <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9l-7-7H7a2 2 0 00-2 2v16a2 2 0 002 2z"></path>
      </svg>
      <div>
        <h3 class="text-lg font-medium">ไฟล์ของคุณทั้งหมด</h3>
        <p class="mt-1 text-4xl font-semibold">${totalMyFiles}</p>
      </div>
    </div>
    <div class="bg-sage/100 text-white p-6 rounded-lg shadow-sm text-center flex items-center justify-center space-x-4">
      <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 16v2a2 2 0 002 2h14a2 2 0 002-2v-2m-4-4l-4 4m0 0l-4-4m4 4V4"></path>
      </svg>
      <div>
        <h3 class="text-lg font-medium">ยอดดาวน์โหลดรวม</h3>
        <p class="mt-1 text-4xl font-semibold">${totalMyDownloads}</p>
      </div>
    </div>
  `;

      const filesPerGroup = appState.allGroups.map(group => {
        const count = myFiles.filter(file => file.GroupID === group.GroupID).length;
        return { groupName: group.GroupName, count: count };
      });
      renderofficerFilesPerGroupChart(filesPerGroup);
      renderDashboardRequestCard('officer', 'officer-dashboard-cards');
    }

    function renderofficerFilesTable() {
      if (!appState.currentUser) return;
      const searchText = (document.getElementById('officer-search-input')?.value || '').toLowerCase();
      const groupFilter = document.getElementById('officer-group-filter')?.value || 'all';
      const typeFilter = document.getElementById('officer-type-filter')?.value || 'all';

      let myFiles = appState.allFiles.filter(f => f.UserID === appState.currentUser.UserID);

      // ✅ รองรับการค้นหาแยกคำด้วยเว้นวรรค
      const searchWords = searchText.split(/\s+/).filter(Boolean);

      myFiles = myFiles.filter(f => {
        const title = (f.Title || '').toLowerCase();
        const subtitle = (f.SubTitle || '').toLowerCase();
        const coopName = (f.CoopName || '').toLowerCase();
        const groupName = (f.GroupName || '').toLowerCase();

        const titleMatch = searchWords.length === 0 || searchWords.every(word =>
          title.includes(word) || subtitle.includes(word) || coopName.includes(word) || groupName.includes(word)
        );
        const groupMatch = groupFilter === 'all' || f.GroupID === groupFilter;
        const typeMatch = typeFilter === 'all' || f.TypeID == typeFilter;
        return titleMatch && groupMatch && typeMatch;
      });

      // ✅ เพิ่มส่วนแบ่งหน้า
      const { currentPage, rowsPerPage } = appState.tablePagination.officerFiles;
      const totalPages = Math.ceil(myFiles.length / rowsPerPage);
      const start = (currentPage - 1) * rowsPerPage;
      const end = start + rowsPerPage;
      const paginatedFiles = myFiles.slice(start, end);

      const tbody = document.getElementById('officer-files-table-body');
      tbody.innerHTML = '';
      if (paginatedFiles.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-8 text-warm-500">คุณยังไม่มีไฟล์</td></tr>`;
        document.getElementById('officer-files-pagination').innerHTML = '';
        return;
      }

      // สีสำหรับ group badge ให้เหมือนทุกหน้า
      const colors = [
        { bg: 'bg-sage/10', text: 'text-sage font-bold' },
        { bg: 'bg-accent-muted', text: 'text-warm-700 font-bold' },
        { bg: 'bg-brick/10', text: 'text-brick font-bold' },
        { bg: 'bg-accent-muted', text: 'text-warm-700 font-bold' },
        { bg: 'bg-accent-muted', text: 'text-purple-900 font-bold' },
        { bg: 'bg-slate-100', text: 'text-slate-900 font-bold' }
      ];

      const officerRowsHtml = paginatedFiles.map(file => {
        const fileDetails = JSON.parse(file.FileDetails || '[]');
        let downloadButtons = fileDetails.map(f => {
          return `<div class="action-btn-group mb-2">
            <button data-drivefileid="${f.driveFileId}" data-filename="${f.fileName || ''}" data-fileid="${file.FileID}"
              class="action-btn preview-btn" title="ดูตัวอย่าง">
              <i data-lucide="eye" class="w-4 h-4"></i>
            </button>
            <button data-fileid="${file.FileID}" data-drivefileid="${f.driveFileId}"
              class="action-btn download-btn" title="ดาวน์โหลด">
              <i data-lucide="download" class="w-4 h-4"></i>
            </button>
          </div>`;
        }).join('');

        const groupIndex = appState.allGroups.findIndex(g => g.GroupID === file.GroupID);
        const color = groupIndex !== -1 ? colors[groupIndex % colors.length] : { bg: 'bg-warm-500', text: 'text-white' };
        const groupBadge = `<span class="${color.bg} ${color.text} inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border border-current/10 shadow-sm">${file.GroupName || 'เอกสารกลาง'}</span>`;

        const deleteButton = `
  <button data-fileid="${file.FileID}" class="request-delete-btn text-brick hover:text-brick">
   <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
     d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7
     m5-4h4a1 1 0 011 1v1H9V4a1 1 0 011-1zm-5 4h12" />
   </svg>
  </button>`;

        // ✅ ตรวจสอบสถานะ pending
        const isPending = appState.pendingDeleteFileIds.includes(file.FileID);
        const pendingClass = isPending ? 'is-pending' : '';
        const pendingBadge = isPending ? '<span class="badge-pending px-2 py-0.5 rounded-full ml-1">รออนุมัติลบ</span>' : '';

        const row = `
   <tr>
    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium leading-tight ${pendingClass}" data-label="ชื่อเรื่อง">
     <div class="file-title">${file.Title} ${pendingBadge}</div>
     ${file.SubTitle ? `<div class="file-subtitle">${file.SubTitle}</div>` : ''}
     ${file.HoldDate
            ? `<div class="file-hold">(${file.HoldType ? file.HoldType + ' ' : ''}${formatDateThaiJS(file.HoldDate)})</div>`
            : ''}
     ${file.TypeName ? `<div class="file-type">${file.TypeName}</div>` : ''}
     ${file.CoopName && file.CoopName !== 'ส่วนกลาง' && file.CoopName !== 'ไม่ระบุ'
            ? `<div class="file-coop"><i data-lucide="building" class="w-3.5 h-3.5"></i>${file.CoopName}</div>`
            : ''}
     
    </td>
    <td class="px-6 py-4 whitespace-nowrap text-sm" data-label="กลุ่มงาน">${groupBadge}</td>

    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium" data-label="ไฟล์แนบ">${downloadButtons}</td>
    <td class="px-6 py-4 whitespace-nowrap text-center text-sm font-medium" data-label="จัดการ">
     <button data-fileid="${file.FileID}" class="edit-file-btn text-accent hover:text-accent-hover mr-4">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
       <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
      </svg>
     </button>
     ${deleteButton}
    </td>
   </tr>
  `;

        return row;
      });
      tbody.innerHTML = officerRowsHtml.join('');
      renderPagination('officer-files-pagination', currentPage, totalPages, 'officerFiles');
      lucide.createIcons(); // ✅ โหลด icons ให้แน่ใจว่าแสดงผล
    }

    // =================================================================
    // SUBADMIN RENDERING FUNCTIONS
    // =================================================================
    function renderSubadminDashboard() {
      if (!appState.currentUser) return;
      const container = document.getElementById('subadmin-dashboard-cards');
      const allFiles = appState.allFiles;
      const totalFiles = allFiles.length;
      const totalDownloads = allFiles.reduce((sum, file) => sum + file.DownloadCount, 0);
      const totalUsers = appState.allUsers.length;

      container.innerHTML = `
    <div class="bg-accent text-white p-6 rounded-lg shadow-sm text-center flex items-center justify-center space-x-4">
      <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9l-7-7H7a2 2 0 00-2 2v16a2 2 0 002 2z"></path>
      </svg>
      <div>
        <h3 class="text-lg font-medium">ไฟล์ทั้งหมด</h3>
        <p class="mt-1 text-4xl font-semibold">${totalFiles}</p>
      </div>
    </div>
    <div class="bg-sage/100 text-white p-6 rounded-lg shadow-sm text-center flex items-center justify-center space-x-4">
      <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 16v2a2 2 0 002 2h14a2 2 0 002-2v-2m-4-4l-4 4m0 0l-4-4m4 4V4"></path>
      </svg>
      <div>
        <h3 class="text-lg font-medium">ยอดดาวน์โหลดรวม</h3>
        <p class="mt-1 text-4xl font-semibold">${totalDownloads}</p>
      </div>
    </div>
    <div class="bg-accent text-white p-6 rounded-lg shadow-sm text-center flex items-center justify-center space-x-4">
      <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path>
      </svg>
      <div>
        <h3 class="text-lg font-medium">ผู้ใช้ทั้งหมด</h3>
        <p class="mt-1 text-4xl font-semibold">${totalUsers}</p>
      </div>
    </div>
  `;

      // Render chart similar to admin
      const filesPerGroup = appState.allGroups.map(group => {
        const count = allFiles.filter(file => file.GroupID === group.GroupID).length;
        return { groupName: group.GroupName, count: count };
      });
      renderSubadminFilesPerGroupChart(filesPerGroup);
      renderDashboardRequestCard('subadmin', 'subadmin-dashboard-cards');
    }

    function renderSubadminFilesPerGroupChart(data) {
      if (typeof Chart === 'undefined') {
        ensureChartJS()
          .then(() => renderSubadminFilesPerGroupChart(data))
          .catch(err => console.error('Chart.js load failed:', err));
        return;
      }
      const ctx = document.getElementById('subadminFilesPerGroupChart')?.getContext('2d');
      if (!ctx) return;

      if (appState.charts.subadminFilesPerGroup) appState.charts.subadminFilesPerGroup.destroy();

      const colors = ['#9333ea', '#a855f7', '#c084fc', '#d8b4fe', '#ede9fe'];

      appState.charts.subadminFilesPerGroup = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: data.map(d => d.groupName),
          datasets: [{
            label: 'จำนวนไฟล์',
            data: data.map(d => d.count),
            backgroundColor: data.map((_, i) => colors[i % colors.length])
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } }
        }
      });
    }

    function renderSubadminFilesTable() {
      if (!appState.currentUser) return;

      const searchText = (document.getElementById('subadmin-search-input')?.value || '').toLowerCase();
      const groupFilter = document.getElementById('subadmin-group-filter')?.value || 'all';
      const typeFilter = document.getElementById('subadmin-type-filter')?.value || 'all';

      // ✅ รองรับการค้นหาแยกคำด้วยเว้นวรรค
      const searchWords = searchText.split(/\s+/).filter(Boolean);

      // Subadmin sees ALL files
      let allFiles = appState.allFiles.filter(f => {
        const title = (f.Title || '').toLowerCase();
        const subtitle = (f.SubTitle || '').toLowerCase();
        const coopName = (f.CoopName || '').toLowerCase();
        const groupName = (f.GroupName || '').toLowerCase();

        const titleMatch = searchWords.length === 0 || searchWords.every(word =>
          title.includes(word) || subtitle.includes(word) || coopName.includes(word) || groupName.includes(word)
        );
        const groupMatch = groupFilter === 'all' || f.GroupID === groupFilter;
        const typeMatch = typeFilter === 'all' || f.TypeID == typeFilter;
        return titleMatch && groupMatch && typeMatch;
      });

      // Pagination
      const { currentPage, rowsPerPage } = appState.tablePagination.subadminFiles;
      const totalPages = Math.ceil(allFiles.length / rowsPerPage);
      const start = (currentPage - 1) * rowsPerPage;
      const end = start + rowsPerPage;
      const paginatedFiles = allFiles.slice(start, end);

      const tbody = document.getElementById('subadmin-files-table-body');
      tbody.innerHTML = '';
      if (paginatedFiles.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-8 text-warm-500">ไม่พบไฟล์</td></tr>`;
        document.getElementById('subadmin-files-pagination').innerHTML = '';
        return;
      }

      // Group color mapping
      const colors = [
        { bg: 'bg-sage/10', text: 'text-sage font-bold' },
        { bg: 'bg-accent-muted', text: 'text-warm-700 font-bold' },
        { bg: 'bg-brick/10', text: 'text-brick font-bold' },
        { bg: 'bg-accent-muted', text: 'text-warm-700 font-bold' },
        { bg: 'bg-accent-muted', text: 'text-purple-900 font-bold' },
        { bg: 'bg-slate-100', text: 'text-slate-900 font-bold' }
      ];

      const subadminRowsHtml = paginatedFiles.map((file, index) => {
        const groupIndex = appState.allGroups.findIndex(g => g.GroupID === file.GroupID);
        const color = groupIndex !== -1 ? colors[groupIndex % colors.length] : { bg: 'bg-warm-500', text: 'text-white' };
        const groupBadge = `<span class="${color.bg} ${color.text} inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border border-current/10 shadow-sm">${file.GroupName || 'เอกสารกลาง'}</span>`;

        // Find uploader name
        const uploader = appState.allUsers.find(u => u.UserID === file.UserID);
        const uploaderName = uploader ? uploader.FullName : 'ไม่ระบุ';

        // Parse file details to show attachment text
        const fileDetails = JSON.parse(file.FileDetails || '[]');
        const attachmentsText = fileDetails.map(f => f.fileName).join(', ');

        // Subadmin can always edit and request delete
        const editButton = `<button data-fileid="${file.FileID}" class="subadmin-edit-file-btn text-accent hover:text-accent-hover mr-2" title="แก้ไข">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
          </svg>
        </button>`;

        const isPending = appState.pendingDeleteFileIds.includes(file.FileID);
        const pendingBadge = isPending ? '<span class="badge-pending px-2 py-0.5 rounded-full ml-1 text-xs">รออนุมัติลบ</span>' : '';

        const deleteButton = isPending ? '' : `<button data-fileid="${file.FileID}" class="subadmin-request-delete-btn text-brick hover:text-brick" title="ขอลบ">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5-4h4a1 1 0 011 1v1H9V4a1 1 0 011-1zm-5 4h12" />
          </svg>
        </button>`;

        const row = `
    <tr>
      <td class="px-6 py-4 whitespace-nowrap text-sm text-warm-500">${start + index + 1}</td>
      <td class="px-6 py-4 whitespace-nowrap text-sm font-medium leading-tight">
        <div class="file-title mb-1">${file.Title} ${pendingBadge}</div>
        ${file.SubTitle ? `<div class="file-subtitle text-warm-500 mb-0.5">${file.SubTitle}</div>` : ''}
        ${file.HoldDate ? `<div class="file-hold text-warm-500 text-xs mb-0.5">(${file.HoldType ? file.HoldType + ' ' : ''}${formatDateThaiJS(file.HoldDate)})</div>` : ''}
        ${file.TypeName ? `<div class="file-type text-accent text-xs mb-1">${file.TypeName}</div>` : ''}
        ${file.CoopName && file.CoopName !== 'ส่วนกลาง' && file.CoopName !== 'ไม่ระบุ'
               ? `<div class="file-coop mb-1"><i data-lucide="building" class="w-3.5 h-3.5"></i>${file.CoopName}</div>`
               : ''}
        ${attachmentsText ? `<div class="text-xs text-warm-400 mt-1">ไฟล์แนบ: ${attachmentsText}</div>` : ''}
      </td>
      <td class="px-6 py-4 whitespace-nowrap text-sm">${groupBadge}</td>
      <td class="px-6 py-4 whitespace-nowrap text-sm text-warm-500">${uploaderName}</td>

      <td class="px-6 py-4 whitespace-nowrap text-center text-sm font-medium">
        ${editButton}
        ${deleteButton}
      </td>
    </tr>
  `;
        return row;
      });
      tbody.innerHTML = subadminRowsHtml.join('');

      renderPagination('subadmin-files-pagination', currentPage, totalPages, 'subadminFiles');
      lucide.createIcons();
    }

    // Subadmin Edit File Click Handler
    function handleSubadminEditFileClick(fileId) {
      const file = appState.allFiles.find(f => f.FileID === fileId);
      if (!file) return;

      // Populate form fields
      document.getElementById('subadmin-file-id').value = file.FileID;
      document.getElementById('subadmin-file-title').value = file.Title || '';
      document.getElementById('subadmin-file-subtitle').value = file.SubTitle || '';
      document.getElementById('subadmin-file-coop').value = file.CoopName || '';

      // Populate dropdowns
      populateGroupDropdown(document.getElementById('subadmin-file-group'));
      populateTypeDropdown(document.getElementById('subadmin-file-type'));

      // Set selected values after population
      setTimeout(() => {
        document.getElementById('subadmin-file-group').value = file.GroupID || '';
        document.getElementById('subadmin-file-group').required = (file.CoopName !== 'ส่วนกลาง');
        document.getElementById('subadmin-file-type').value = file.TypeID || '';
      }, 50);

      // Handle hold type
      const holdTypeSelect = document.getElementById('subadmin-file-holdtype');
      const customInput = document.getElementById('subadmin-file-holdtype-custom');
      const standardValues = ["", "รับจดทะเบียน", "ถือใช้", "ลงวันที่", "ประกาศ ณ วันที่"];
      if (standardValues.includes(file.HoldType)) {
        holdTypeSelect.value = file.HoldType || '';
        customInput.classList.add('hidden');
        customInput.value = '';
      } else if (file.HoldType) {
        holdTypeSelect.value = 'อื่นๆ';
        customInput.classList.remove('hidden');
        customInput.value = file.HoldType;
      } else {
        holdTypeSelect.value = '';
        customInput.classList.add('hidden');
        customInput.value = '';
      }

      // Handle hold date
      if (file.HoldDate) {
        try {
          if (file.HoldDate.includes('/')) {
            const parts = file.HoldDate.split(' ')[0].split('/');
            const day = parts[0].padStart(2, '0');
            const month = parts[1].padStart(2, '0');
            let year = parseInt(parts[2], 10);
            if (year > 2400) year -= 543;
            document.getElementById('subadmin-file-holddate').value = `${year}-${month}-${day}`;
          } else {
            const parts = file.HoldDate.split('-');
            if (parts.length === 3) {
              let year = parseInt(parts[0], 10);
              if (year > 2400) year -= 543;
              document.getElementById('subadmin-file-holddate').value = `${year}-${parts[1]}-${parts[2]}`;
            } else {
              document.getElementById('subadmin-file-holddate').value = file.HoldDate;
            }
          }
        } catch (err) {
          document.getElementById('subadmin-file-holddate').value = '';
        }
      } else {
        document.getElementById('subadmin-file-holddate').value = '';
      }

      // Show form
      const formContainer = document.getElementById('subadmin-file-form-container');
      formContainer.classList.remove('hidden');

      const toggleBtn = document.getElementById('toggle-subadmin-file-form-btn');
      if (toggleBtn) {
        const label = toggleBtn.querySelector('span');
        const icon = toggleBtn.querySelector('i');
        if (label) label.textContent = 'ซ่อนฟอร์มแก้ไข';
        if (icon) icon.setAttribute('data-lucide', 'chevron-up');
        lucide.createIcons();
      }

      window.scrollTo(0, 0);
    }

    // Reset subadmin file form
    function resetSubadminFileForm() {
      document.getElementById('subadmin-file-form').reset();
      document.getElementById('subadmin-file-id').value = '';
      const formContainer = document.getElementById('subadmin-file-form-container');
      if (formContainer) formContainer.classList.add('hidden');

      const toggleBtn = document.getElementById('toggle-subadmin-file-form-btn');
      if (toggleBtn) {
        const label = toggleBtn.querySelector('span');
        const icon = toggleBtn.querySelector('i');
        if (label) label.textContent = 'เปิดฟอร์มแก้ไขไฟล์';
        if (icon) icon.setAttribute('data-lucide', 'chevron-down');
        lucide.createIcons();
      }
    }

    // ✅ Subadmin Upload Logic
    let filesToUploadSubadmin = [];

    function handleSubadminUpload(e) {
      e.preventDefault();
      if (filesToUploadSubadmin.length === 0) {
        Swal.fire('แจ้งเตือน', 'กรุณาเลือกไฟล์อย่างน้อย 1 ไฟล์', 'warning');
        return;
      }

      // ตรวจสอบขนาดไฟล์รวมทั้งหมดไม่เกิน 30 MB
      const MAX_TOTAL_SIZE = 30 * 1024 * 1024; // 30 MB
      const totalSize = filesToUploadSubadmin.reduce((sum, f) => sum + f.size, 0);
      if (totalSize > MAX_TOTAL_SIZE) {
        Swal.fire({
          icon: 'warning',
          title: 'ไฟล์มีขนาดใหญ่เกินไป',
          text: 'ขนาดไฟล์รวมทั้งหมดต้องไม่เกิน 30 MB (เนื่องจากข้อจำกัดในการส่งข้อมูลไปยัง Google Apps Script)',
          confirmButtonColor: '#c27b53'
        });
        return;
      }

      // Defaults for Subadmin Upload
      const coopName = 'ส่วนกลาง';
      const coopId = 'SHARED_CENTER';
      const groupId = 'general'; // Default group

      // Handle custom hold type
      let holdType = document.getElementById('subadmin-upload-holdtype').value;
      if (holdType === 'อื่นๆ') {
        holdType = document.getElementById('subadmin-upload-holdtype-custom').value || 'อื่นๆ';
      }

      // Read files
      const filePromises = filesToUploadSubadmin.map(file => {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            const data = e.target.result.split(',');
            resolve({
              name: file.name,
              mimeType: file.type,
              data: data[1]
            });
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      });

      Swal.fire({
        title: 'กำลังอัปโหลด...',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });

      Promise.all(filePromises).then(fileData => {
        const formData = {
          FileID: '', // New file
          UserID: appState.currentUser?.UserID || '',
          Title: document.getElementById('subadmin-upload-title').value,
          SubTitle: document.getElementById('subadmin-upload-subtitle').value,
          GroupID: groupId,
          TypeID: document.getElementById('subadmin-upload-type').value,
          CoopID: coopId,
          CoopName: coopName,
          HoldType: holdType,
          HoldDate: document.getElementById('subadmin-upload-holddate').value,
          files: fileData
        };

        google.script.run
          .withSuccessHandler(response => {
            Swal.close();
            if (response.success) {
              Swal.fire('สำเร็จ', 'อัปโหลดไฟล์เรียบร้อย', 'success');
              resetSubadminUploadForm();
              google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
            } else {
              Swal.fire('ผิดพลาด', response.message || 'เกิดข้อผิดพลาด', 'error');
            }
          })
          .withFailureHandler(err => {
            Swal.close();
            Swal.fire('ผิดพลาด', err.message, 'error');
          })
          .uploadFiles(formData);
      });
    }

    function resetSubadminUploadForm() {
      document.getElementById('subadmin-upload-form').reset();
      filesToUploadSubadmin = [];
      updateSubadminFileList();
      document.getElementById('subadmin-upload-form-container').classList.add('hidden');
    }

    function getFileIconName(fileName) {
      const ext = fileName.split('.').pop().toLowerCase();
      if (['pdf'].includes(ext)) return 'PDF';
      if (['xlsx', 'xls', 'csv'].includes(ext)) return 'EXCEL';
      if (['docx', 'doc'].includes(ext)) return 'WORD';
      if (['zip', 'rar', '7z'].includes(ext)) return 'ZIP';
      if (['png', 'jpg', 'jpeg', 'gif', 'svg'].includes(ext)) return 'IMG';
      return ext.toUpperCase().substring(0, 4);
    }

    function getFileIconClass(fileName) {
      const ext = fileName.split('.').pop().toLowerCase();
      if (['pdf'].includes(ext)) return 'bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400';
      if (['xlsx', 'xls', 'csv'].includes(ext)) return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400';
      if (['docx', 'doc'].includes(ext)) return 'bg-blue-100 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400';
      if (['zip', 'rar', '7z'].includes(ext)) return 'bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400';
      if (['png', 'jpg', 'jpeg', 'gif', 'svg'].includes(ext)) return 'bg-purple-100 text-purple-700 dark:bg-purple-950/30 dark:text-purple-400';
      return 'bg-warm-100 text-warm-700 dark:bg-warm-900/30 dark:text-warm-400';
    }

    function updateSubadminFileList() {
      const listContainer = document.getElementById('subadmin-upload-file-list');
      if (!listContainer) return;

      // ตรวจสอบขนาดไฟล์รวมทั้งหมดไม่เกิน 30 MB
      const MAX_TOTAL_SIZE = 30 * 1024 * 1024; // 30 MB
      const totalSize = filesToUploadSubadmin.reduce((sum, f) => sum + f.size, 0);

      if (totalSize > MAX_TOTAL_SIZE) {
        Swal.fire({
          icon: 'warning',
          title: 'ไฟล์มีขนาดใหญ่เกินไป',
          text: 'ขนาดไฟล์รวมทั้งหมดต้องไม่เกิน 30 MB (เนื่องจากข้อจำกัดในการส่งข้อมูลไปยัง Google Apps Script)',
          confirmButtonColor: '#c27b53'
        });
        const inputElement = document.getElementById('subadmin-upload-file');
        if (inputElement) inputElement.value = '';
        filesToUploadSubadmin = [];
        listContainer.innerHTML = '';
        return;
      }

      listContainer.innerHTML = '';
      if (filesToUploadSubadmin.length > 0) {
        listContainer.innerHTML = filesToUploadSubadmin.map((file, i) => {
          const sizeKb = (file.size / 1024).toFixed(2);
          const iconText = getFileIconName(file.name);
          const iconClass = getFileIconClass(file.name);
          return `
            <div class="file-item-card">
              <div class="file-item-info">
                <div class="file-item-icon ${iconClass}">${iconText}</div>
                <div class="min-w-0">
                  <div class="file-item-name" title="${file.name}">${file.name}</div>
                  <div class="file-item-size">${sizeKb} KB</div>
                </div>
              </div>
              <button type="button" class="file-item-remove" onclick="removeSubadminFile(${i})" title="ลบไฟล์">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                </svg>
              </button>
            </div>
          `;
        }).join('');
      }
    }

    window.removeSubadminFile = function (index) {
      filesToUploadSubadmin.splice(index, 1);
      updateSubadminFileList();
    };

    // Handle subadmin file form submit
    function handleSubadminSaveFile(e) {
      e.preventDefault();

      const fileId = document.getElementById('subadmin-file-id').value;
      if (!fileId) {
        Swal.fire('แจ้งเตือน', 'กรุณาเลือกไฟล์ที่ต้องการแก้ไข', 'warning');
        return;
      }

      // Find coop ID from name
      const coopName = document.getElementById('subadmin-file-coop').value;
      const coop = appState.allCoops?.find(c => c.CoopName === coopName);
      const coopId = coop ? coop.CoopID : '';

      // Handle custom hold type
      let holdType = document.getElementById('subadmin-file-holdtype').value;
      if (holdType === 'อื่นๆ') {
        holdType = document.getElementById('subadmin-file-holdtype-custom').value || 'อื่นๆ';
      }

      const formData = {
        FileID: fileId,
        UserID: appState.currentUser?.UserID || '', // ✅ Add for activity logging
        Title: document.getElementById('subadmin-file-title').value,
        SubTitle: document.getElementById('subadmin-file-subtitle').value,
        GroupID: document.getElementById('subadmin-file-group').value,
        TypeID: document.getElementById('subadmin-file-type').value,
        CoopID: coopId,
        CoopName: coopName,
        HoldType: holdType,
        HoldDate: document.getElementById('subadmin-file-holddate').value,
        files: [] // No new files for edit
      };

      Swal.fire({
        title: 'กำลังบันทึก...',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });

      google.script.run
        .withSuccessHandler(response => {
          Swal.close();
          if (response.success) {
            Swal.fire('สำเร็จ', 'บันทึกการแก้ไขเรียบร้อย', 'success');
            resetSubadminFileForm();
            // Reload data
            google.script.run
              .withSuccessHandler(onInitialDataSuccess)
              .getInitialData();
          } else {
            Swal.fire('ผิดพลาด', response.message || 'เกิดข้อผิดพลาด', 'error');
          }
        })
        .withFailureHandler(err => {
          Swal.close();
          Swal.fire('ผิดพลาด', err.message, 'error');
        })
        .uploadFiles(formData);
    }

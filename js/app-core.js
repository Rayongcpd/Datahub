// Polyfill / Safe helper สำหรับ SweetAlert2 ในการตรวจสถานะ Toast
if (typeof Swal !== 'undefined' && typeof Swal.isToast !== 'function') {
  Swal.isToast = function() {
    const popup = typeof Swal.getPopup === 'function' ? Swal.getPopup() : null;
    return !!(popup && popup.classList && popup.classList.contains('swal2-toast'));
  };
}

// =================================================================
// APP STATE & INITIALIZATION
// =================================================================
const appState = {
  currentUser: null,
  allFiles: [],
  allGroups: [],
  allUsers: [],
  currentPage: 'home',
  fileToDownload: null, // { fileId, driveFileId }
  tablePagination: {
    home: { currentPage: 1, rowsPerPage: 10 },
    group: { currentPage: 1, rowsPerPage: 10 },
    adminFiles: { currentPage: 1, rowsPerPage: 10 },  // ✅ เพิ่ม
    officerFiles: { currentPage: 1, rowsPerPage: 10 }, // ✅ เพิ่ม
    subadminFiles: { currentPage: 1, rowsPerPage: 10 }, // ✅ Subadmin
  },
  charts: {},
  pendingDeleteFileIds: [], // ✅ เก็บรายการไฟล์ที่รอลบ
  pendingTitleEditRequests: {} // ✅ เก็บ FileID → NewTitle ที่รออนุมัติแก้ไขชื่อเรื่อง
};

// Helper to generate dynamic file type badges with Lucide icons
function getFileBadgeHTML(fileName) {
  if (!fileName) return '';
  const ext = fileName.split('.').pop().toLowerCase();
  let badgeClass = 'file-badge-default';
  let icon = 'file';

  if (ext === 'pdf') {
    badgeClass = 'file-badge-pdf';
    icon = 'file-text';
  } else if (['xls', 'xlsx', 'csv'].includes(ext)) {
    badgeClass = 'file-badge-excel';
    icon = 'table';
  } else if (['doc', 'docx', 'txt'].includes(ext)) {
    badgeClass = 'file-badge-word';
    icon = 'file-edit';
  } else if (['zip', 'rar', '7z'].includes(ext)) {
    badgeClass = 'file-badge-zip';
    icon = 'archive';
  }

  return `<span class="file-badge ${badgeClass} mr-1">
            <i data-lucide="${icon}" class="w-3.5 h-3.5"></i>
            .${ext.toUpperCase()}
          </span>`;
}

// =================================================================
// CONNECTION RESILIENCE & INITIAL LOAD
// =================================================================
window.startInitialLoad = function() {
  const retryCard = document.getElementById('loading-retry-card');
  const failedCard = document.getElementById('loading-failed-card');
  const statusText = document.getElementById('loading-status-text');
  if (retryCard) retryCard.classList.add('hidden');
  if (failedCard) failedCard.classList.add('hidden');
  if (statusText) statusText.textContent = 'กำลังเชื่อมต่อและโหลดข้อมูลระบบ...';
  showLoading();

  google.script.run
    .withSuccessHandler(onInitialDataSuccess)
    .withFailureHandler(onFailure)
    .getInitialData();
};

// Listeners for Smart Auto-Retry events from api-client.js
window.addEventListener('datahub:connection-retry', (e) => {
  const { action, attempt, maxRetries, delayMs, isCriticalBootstrap } = e.detail;
  const overlay = document.getElementById('loading-overlay');
  const isOverlayVisible = overlay && !overlay.classList.contains('hidden');

  if (isOverlayVisible || isCriticalBootstrap) {
    const retryCard = document.getElementById('loading-retry-card');
    const retryBadge = document.getElementById('loading-retry-badge');
    const retryCountdown = document.getElementById('loading-retry-countdown');
    const statusText = document.getElementById('loading-status-text');

    if (retryCard) retryCard.classList.remove('hidden');
    if (retryBadge) retryBadge.textContent = `ครั้งที่ ${attempt}/${maxRetries}`;
    if (statusText) statusText.textContent = `เซิร์ฟเวอร์กำลังเตรียมความพร้อม... (ครั้งที่ ${attempt})`;

    let secondsLeft = Math.ceil(delayMs / 1000);
    if (retryCountdown) retryCountdown.textContent = secondsLeft;

    clearInterval(window._retryCountdownInterval);
    window._retryCountdownInterval = setInterval(() => {
      secondsLeft--;
      if (retryCountdown) retryCountdown.textContent = Math.max(1, secondsLeft);
      if (secondsLeft <= 0) clearInterval(window._retryCountdownInterval);
    }, 1000);
  } else {
    const pill = document.getElementById('datahub-retry-pill');
    const pillText = document.getElementById('datahub-retry-pill-text');
    if (pill) {
      pill.classList.remove('hidden');
      pill.classList.add('flex');
    }
    if (pillText) {
      pillText.textContent = `กำลังส่งข้อมูลใหม่ (${attempt}/${maxRetries})...`;
    }
  }
});

window.addEventListener('datahub:connection-recovered', (e) => {
  clearInterval(window._retryCountdownInterval);
  const retryCard = document.getElementById('loading-retry-card');
  if (retryCard) retryCard.classList.add('hidden');

  const pill = document.getElementById('datahub-retry-pill');
  if (pill) {
    pill.classList.add('hidden');
    pill.classList.remove('flex');
  }

  // หากมี Modal อื่นเปิดทำงานอยู่ (เช่น กล่องตรวจสอบข้อมูลรวม) จะไม่ยิง Toast เพื่อป้องกันการปิด Modal
  const swalPopup = typeof Swal !== 'undefined' && typeof Swal.getPopup === 'function' ? Swal.getPopup() : null;
  const isModalVisible = typeof Swal !== 'undefined' && Swal.isVisible && Swal.isVisible() && 
                         swalPopup && !swalPopup.classList.contains('swal2-toast') && !swalPopup.classList.contains('swal2-hide');
  if (isModalVisible) {
    console.log('[Datahub API] เชื่อมต่อฐานข้อมูลสำเร็จเรียบร้อย (มี Modal แสดงอยู่ ไม่ยิง Toast ซ้ำ)');
    return;
  }

  showToast('เชื่อมต่อฐานข้อมูลสำเร็จเรียบร้อย', 'success');
});

window.addEventListener('datahub:connection-failed', (e) => {
  clearInterval(window._retryCountdownInterval);
  const { isCriticalBootstrap, error } = e.detail;
  if (isCriticalBootstrap) {
    const retryCard = document.getElementById('loading-retry-card');
    const failedCard = document.getElementById('loading-failed-card');
    const failedReason = document.getElementById('loading-failed-reason');
    if (retryCard) retryCard.classList.add('hidden');
    if (failedCard) failedCard.classList.remove('hidden');
    if (failedReason && error) failedReason.textContent = error;
  } else {
    const pill = document.getElementById('datahub-retry-pill');
    if (pill) {
      pill.classList.add('hidden');
      pill.classList.remove('flex');
    }
    const swalPopup = typeof Swal !== 'undefined' && typeof Swal.getPopup === 'function' ? Swal.getPopup() : null;
    const isModalVisible = typeof Swal !== 'undefined' && Swal.isVisible && Swal.isVisible() && 
                           swalPopup && !swalPopup.classList.contains('swal2-toast') && !swalPopup.classList.contains('swal2-hide');
    if (isModalVisible) {
      console.warn('[Datahub API] การเชื่อมต่อขัดข้อง (มี Modal แสดงอยู่ ไม่ยิง Toast ซ้ำ):', error);
    } else {
      showToast('การเชื่อมต่อขัดข้อง: ' + error, 'error');
    }
  }
});

document.addEventListener('DOMContentLoaded', () => {
  window.startInitialLoad();
  setupEventListeners();
  lucide.createIcons();
});

function onInitialDataSuccess(response) {
  if (response && response.success) {
    appState.allGroups = response.data.groups;
    appState.allFiles = response.data.files;
    appState.allTypes = response.data.types;
    appState.allCoops = response.data.coops;
    appState.userTypeMap = response.data.userTypeMap || [];
    appState.pendingDeleteFileIds = response.data.pendingDeleteFileIds || []; // ✅ รับค่าจาก server
    appState.pendingTitleEditRequests = response.data.pendingTitleEditRequests || {}; // ✅ รับคำขอแก้ไขชื่อเรื่อง
    appState.currentTheme = response.data.currentTheme || 'none'; // ✅ รับค่า Theme

    // ✅ Apply Seasonal Theme
    initTheme(appState.currentTheme);

    // ✅ Apply Table Mode Globally
    const mode = response.data.tableMode || 'scroll';
    document.body.setAttribute('data-table-mode', mode);

    // ✅ Apply Table Appearance (Granular)
    if (response.data.tableAppearance) {
      const settings = response.data.tableAppearance;
      const fields = ['title', 'subtitle', 'hold', 'type', 'p-title', 'p-subtitle', 'p-hold', 'p-type'];

      fields.forEach(field => {
        if (settings[`${field}Size`]) document.documentElement.style.setProperty(`--${field}-size`, settings[`${field}Size`]);
        if (settings[`${field}Color`]) document.documentElement.style.setProperty(`--${field}-color`, settings[`${field}Color`]);
        if (settings[`${field}Weight`]) document.documentElement.style.setProperty(`--${field}-weight`, settings[`${field}Weight`]);
      });
    }

    document.getElementById('visitor-count').textContent = response.data.visitorCount;

    // ✅ กู้คืน session ผู้ใช้จาก localStorage (ถ้ามี)
    const savedUser = localStorage.getItem('datahub_user');
    if (savedUser) {
      try {
        appState.currentUser = JSON.parse(savedUser);
      } catch (e) {
        localStorage.removeItem('datahub_user');
      }
    }

    renderAll();

    populateImportGroups();
    populateImportUsers();
    populateCoopLists();

    hideLoading();
  } else {
    const errorMsg = (response && response.message) ? response.message : 'ไม่สามารถโหลดข้อมูลระบบได้';
    showToast(errorMsg, 'error');

    const retryCard = document.getElementById('loading-retry-card');
    const failedCard = document.getElementById('loading-failed-card');
    const failedReason = document.getElementById('loading-failed-reason');
    if (retryCard) retryCard.classList.add('hidden');
    if (failedCard) failedCard.classList.remove('hidden');
    if (failedReason) failedReason.textContent = errorMsg;
  }
}

function populateCoopLists() {
  const adminList = document.getElementById('coop-list');
  const userList = document.getElementById('coop-list-user');
  const optionsHtml = appState.allCoops.map(c => `<option value="${c.CoopName}">`).join('');
  if (adminList) adminList.innerHTML = optionsHtml;
  if (userList) userList.innerHTML = optionsHtml;
}

function onFailure(error) {
  const errorMsg = (error && error.message) ? error.message : String(error);
  const retryCard = document.getElementById('loading-retry-card');
  const failedCard = document.getElementById('loading-failed-card');
  const failedReason = document.getElementById('loading-failed-reason');
  if (retryCard) retryCard.classList.add('hidden');
  if (failedCard) failedCard.classList.remove('hidden');
  if (failedReason) failedReason.textContent = errorMsg;
  showToast('เกิดข้อผิดพลาด: ' + errorMsg, 'error');
  console.error(error);
}

// =================================================================
// RENDER FUNCTIONS
// =================================================================
function renderAll() {
  renderMenus();
  renderAuthButtons();
  renderPageContent(appState.currentPage, appState.currentOptions);
  populateImportUsers();
}

function renderMenus() {
  const mainMenu = document.getElementById('main-menu');
  const mobileMainMenu = document.getElementById('mobile-main-menu');
  let menuHtml = '';
  let mobileMenuHtml = '';

  // If no user is logged in, show public menus
  if (!appState.currentUser) {
    menuHtml += '<a href="#" data-page="home" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">หน้าแรก</a>';
    mobileMenuHtml += '<a href="#" data-page="home" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">หน้าแรก</a>';

    // --- Desktop Dropdown (accessible hover + click + keyboard) ---
    menuHtml += '<div class="nav-dropdown relative z-50">' +
      '<button type="button" class="nav-dropdown-trigger" data-dropdown="group" aria-haspopup="true" aria-expanded="false">' +
        '<span>กลุ่มงาน</span>' +
        '<svg class="nav-dropdown-chevron" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>' +
      '</button>' +
      '<div class="nav-dropdown-menu" role="menu">' +
        '<div class="nav-dropdown-panel w-64">';

    // Add separator for mobile
    mobileMenuHtml += '<div class="px-3 py-2 text-warm-500 text-xs font-semibold uppercase tracking-wider mt-2">กลุ่มงาน</div>';

    appState.allGroups.forEach(function (group) {
      // Desktop Item
      menuHtml += '<a href="#" data-page="group" data-groupid="' + group.GroupID + '" class="nav-link" role="menuitem">' + group.GroupName + '</a>';

      // Mobile Item
      mobileMenuHtml += '<a href="#" data-page="group" data-groupid="' + group.GroupID + '" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200 pl-6 border-l-2 border-transparent hover:border-accent">' + group.GroupName + '</a>';
    });

    menuHtml += '</div></div></div>';

    // เมนูเข้าสู่หน้าคลังแม่แบบเอกสารสำหรับบุคคลทั่วไป (แสดงก่อนสถิติ)
    menuHtml += '<a href="#" data-page="templates-hub" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">แม่แบบเอกสาร</a>';
    mobileMenuHtml += '<a href="#" data-page="templates-hub" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">แม่แบบเอกสาร</a>';

    menuHtml += '<a href="#" data-page="user-guide" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">แนะนำการใช้งาน</a>';
    mobileMenuHtml += '<a href="#" data-page="user-guide" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">แนะนำการใช้งาน</a>';

    menuHtml += '<a href="#" data-page="stats" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">สถิติ</a>';
    mobileMenuHtml += '<a href="#" data-page="stats" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">สถิติ</a>';
  }

  // Role-based menus
  if (appState.currentUser) {
    if (appState.currentUser.Role === 'admin') {
      // --- Desktop: Admin dropdown ---
      menuHtml += '<div class="nav-dropdown relative z-50">' +
        '<button type="button" class="nav-dropdown-trigger" data-dropdown="admin" aria-haspopup="true" aria-expanded="false">' +
          '<span>จัดการระบบ</span>' +
          '<svg class="nav-dropdown-chevron" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>' +
        '</button>' +
        '<div class="nav-dropdown-menu" role="menu">' +
          '<div class="nav-dropdown-panel w-56">' +
            '<a href="#" data-page="admin-dashboard" class="nav-link" role="menuitem">Dashboard</a>' +
            '<a href="#" data-page="admin-users" class="nav-link" role="menuitem">จัดการผู้ใช้</a>' +
            '<a href="#" data-page="admin-groups" class="nav-link" role="menuitem">จัดการกลุ่มงาน</a>' +
            '<a href="#" data-page="admin-files" class="nav-link" role="menuitem">ไฟล์ทั้งหมด</a>' +
            '<a href="#" data-page="admin-delete-requests" class="nav-link" role="menuitem">คำขอลบไฟล์</a>' +
            '<a href="#" data-page="admin-title-requests" class="nav-link" role="menuitem">คำขอแก้ไขชื่อเรื่อง</a>' +
            '<a href="#" data-page="admin-recycle-bin" class="nav-link" role="menuitem">ถังขยะ</a>' +
            '<a href="#" data-page="admin-activity-log" class="nav-link" role="menuitem">Activity Log</a>' +
          '</div>' +
        '</div>' +
      '</div>';
      menuHtml += '<a href="#" data-page="document-requests" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">ขอรับบริการข้อมูล</a>';

      // --- Mobile: grouped admin menus ---
      mobileMenuHtml += '<div class="px-3 py-2 text-warm-500 text-xs font-semibold uppercase tracking-wider mt-2">จัดการระบบ</div>';
      mobileMenuHtml += '<a href="#" data-page="admin-dashboard" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200 pl-6 border-l-2 border-transparent hover:border-accent">Dashboard</a>';
      mobileMenuHtml += '<a href="#" data-page="admin-users" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200 pl-6 border-l-2 border-transparent hover:border-accent">จัดการผู้ใช้</a>';
      mobileMenuHtml += '<a href="#" data-page="admin-groups" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200 pl-6 border-l-2 border-transparent hover:border-accent">จัดการกลุ่มงาน</a>';
      mobileMenuHtml += '<a href="#" data-page="admin-files" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200 pl-6 border-l-2 border-transparent hover:border-accent">ไฟล์ทั้งหมด</a>';
      mobileMenuHtml += '<a href="#" data-page="admin-delete-requests" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200 pl-6 border-l-2 border-transparent hover:border-accent">คำขอลบไฟล์</a>';
      mobileMenuHtml += '<a href="#" data-page="admin-title-requests" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200 pl-6 border-l-2 border-transparent hover:border-accent">คำขอแก้ไขชื่อเรื่อง</a>';
      mobileMenuHtml += '<a href="#" data-page="admin-recycle-bin" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200 pl-6 border-l-2 border-transparent hover:border-accent">ถังขยะ</a>';
      mobileMenuHtml += '<a href="#" data-page="admin-activity-log" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200 pl-6 border-l-2 border-transparent hover:border-accent">Activity Log</a>';
      mobileMenuHtml += '<a href="#" data-page="document-requests" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">ขอรับบริการข้อมูล</a>';
    } else if (appState.currentUser.Role === 'subadmin') {
      // Subadmin: Dashboard, ไฟล์ทั้งหมด, Activity Log (ไม่มีสิทธิ์เข้าหน้าคำขอลบ, ถังขยะ, จัดการผู้ใช้/กลุ่ม)
      menuHtml += '<a href="#" data-page="subadmin-dashboard" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">Dashboard</a>';
      menuHtml += '<a href="#" data-page="subadmin-files" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">ไฟล์ทั้งหมด</a>';
      menuHtml += '<a href="#" data-page="admin-activity-log" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">Activity Log</a>';
      menuHtml += '<a href="#" data-page="document-requests" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">ขอรับบริการข้อมูล</a>';
      mobileMenuHtml += '<a href="#" data-page="subadmin-dashboard" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">Dashboard</a>';
      mobileMenuHtml += '<a href="#" data-page="subadmin-files" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">ไฟล์ทั้งหมด</a>';
      mobileMenuHtml += '<a href="#" data-page="admin-activity-log" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">Activity Log</a>';
      mobileMenuHtml += '<a href="#" data-page="document-requests" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">ขอรับบริการข้อมูล</a>';
    } else if (appState.currentUser.Role === 'officer') {
      menuHtml += '<a href="#" data-page="officer-dashboard" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">Dashboard</a>';
      menuHtml += '<a href="#" data-page="officer-profile" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">ข้อมูลส่วนตัว</a>';
      menuHtml += '<a href="#" data-page="officer-files" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">จัดการไฟล์</a>';
      menuHtml += '<a href="#" data-page="document-requests" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">ขอรับบริการข้อมูล</a>';
      mobileMenuHtml += '<a href="#" data-page="officer-dashboard" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">Dashboard</a>';
      mobileMenuHtml += '<a href="#" data-page="officer-profile" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">ข้อมูลส่วนตัว</a>';
      mobileMenuHtml += '<a href="#" data-page="officer-files" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">จัดการไฟล์</a>';
      mobileMenuHtml += '<a href="#" data-page="document-requests" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">ขอรับบริการข้อมูล</a>';
    }

    // ✅ เพิ่มเมนูเข้าสู่หน้าคลังแม่แบบเอกสารสำหรับผู้ใช้ที่ล็อกอินแล้ว
    menuHtml += '<a href="#" data-page="templates-hub" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">แม่แบบเอกสาร</a>';
    mobileMenuHtml += '<a href="#" data-page="templates-hub" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">แม่แบบเอกสาร</a>';

    menuHtml += '<a href="#" data-page="user-guide" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">แนะนำการใช้งาน</a>';
    mobileMenuHtml += '<a href="#" data-page="user-guide" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">แนะนำการใช้งาน</a>';

    menuHtml += '<a href="#" data-page="stats" class="nav-link px-3 py-2 rounded-lg text-sm font-medium">สถิติ</a>';
    mobileMenuHtml += '<a href="#" data-page="stats" class="nav-link text-warm-700 hover:text-accent block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200">สถิติ</a>';
  }

  if (mainMenu) mainMenu.innerHTML = menuHtml;
  if (mobileMainMenu) mobileMainMenu.innerHTML = mobileMenuHtml;
  updateActiveMenu();
}

function renderAuthButtons() {
  const authContainer = document.getElementById('auth-buttons');
  const mobileAuthContainer = document.getElementById('mobile-auth-buttons');
  let authHtml = '';

  if (appState.currentUser) {
    authHtml = '<span class="bg-sage-50 text-sage border border-sage-100 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold mr-2 whitespace-nowrap">' +
      '<i data-lucide="user-check" class="w-3.5 h-3.5"></i>' +
      '<span>' + escapeHtml(appState.currentUser.FullName || '') + '</span></span>' +
      '<button id="logout-btn" type="button" class="bg-transparent text-warm-600 px-3 py-2 rounded-lg text-sm font-medium hover:bg-warm-100 hover:text-warm-800 border border-warm-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap">' +
      '<i data-lucide="log-out" class="w-4 h-4"></i><span>ออกจากระบบ</span></button>';
  } else {
    authHtml = '<button id="login-btn" type="button" class="bg-accent text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-accent-400 shadow-sm transition-colors inline-flex items-center gap-2 whitespace-nowrap">' +
      '<i data-lucide="log-in" class="w-4 h-4"></i><span>เข้าสู่ระบบ</span></button>';
  }

  if (authContainer) authContainer.innerHTML = authHtml;
  if (mobileAuthContainer) mobileAuthContainer.innerHTML = '<div class="px-5 flex flex-wrap items-center gap-2">' + authHtml.replace('id="logout-btn"', 'id="mobile-logout-btn"').replace('id="login-btn"', 'id="mobile-login-btn"') + '</div>';
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function openLoginModal() {
  const modal = document.getElementById('login-modal');
  if (modal) modal.classList.add('flex');
}

function closeLoginModal() {
  const modal = document.getElementById('login-modal');
  if (modal) modal.classList.remove('flex');
}

function navigate(pageId, options = {}) {
  renderPageContent(pageId, options);
}

function renderPageContent(pageId = appState.currentPage, options = {}) {
  // 🔒 Route Guard: ตรวจสอบสิทธิ์การเข้าถึงหน้าที่มีการจำกัดสิทธิ์
  const isOfficerPage = pageId.startsWith('officer-');
  const isSubadminPage = pageId.startsWith('subadmin-');
  const isAdminPage = pageId.startsWith('admin-');

  if (isOfficerPage || isSubadminPage || isAdminPage) {
    if (!appState.currentUser) {
      showToast('⚠️ กรุณาเข้าสู่ระบบก่อนเข้าใช้งานหน้านี้', 'warning');
      openLoginModal();
      pageId = 'home';
    } else {
      const role = appState.currentUser.Role;
      if (isAdminPage && role !== 'admin') {
        if (pageId === 'admin-activity-log' && role === 'subadmin') {
          // Subadmin can view activity log
        } else {
          showToast('⛔ คุณไม่มีสิทธิ์เข้าถึงหน้านี้ (เฉพาะผู้ดูแลระบบ)', 'error');
          pageId = role === 'subadmin' ? 'subadmin-dashboard' : 'officer-dashboard';
        }
      } else if (isSubadminPage && !['admin', 'subadmin'].includes(role)) {
        showToast('⛔ คุณไม่มีสิทธิ์เข้าถึงหน้านี้ (เฉพาะ Subadmin)', 'error');
        pageId = 'officer-dashboard';
      } else if (isOfficerPage && !['admin', 'subadmin', 'officer'].includes(role)) {
        showToast('⛔ คุณไม่มีสิทธิ์เข้าถึงหน้านี้', 'error');
        pageId = 'home';
      }
    }
  }

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const pageElement = document.getElementById(`page-${pageId}`);
  if (pageElement) {
    pageElement.classList.add('active');
  }

  appState.currentPage = pageId;
  appState.currentOptions = options; // e.g., { groupId: '...' }
  updateActiveMenu();

  // Call specific render functions for the active page
  switch (pageId) {
    case 'home':
      populateGroupFilters();
      populateTypeFilters(); // ✅ เพิ่ม
      renderHomeDashboard();
      renderHomeTable();
      break;
    case 'group':
      populateTypeFilters(); // ✅ เพิ่ม
      renderGroupPage(options.groupId);
      break;
    case 'stats':
      renderStatsPage();
      break;
    case 'admin-dashboard':
      renderAdminDashboard();
      break;
    case 'admin-users':
      renderUsersTable();
      break;
    case 'admin-groups':
      renderGroupsTable();
      break;
    case 'admin-files':
      populateGroupFilters();
      renderAdminFilesTable();
      break;
    case 'admin-delete-requests':
      renderDeleteRequestsTable();
      break;
    case 'admin-title-requests':
      renderTitleRequestsTable();
      break;
    case 'admin-recycle-bin':
      renderRecycleBinTable();
      break;
    case 'admin-activity-log':
      initActivityLogPage();
      break;
    case 'admin-import-logs':
      renderImportLogs();
      break;
    case 'officer-dashboard':
      renderofficerDashboard();
      break;
    case 'officer-profile':
      populateProfileForm();
      break;
    case 'officer-files':
      renderofficerFilesTable();
      populateGroupDropdown(document.getElementById('file-group'));
      populateTypeDropdown(document.getElementById('file-type')); // ✅
      populateGroupDropdown(document.getElementById('officer-group-filter'));
      populateTypeDropdown(document.getElementById('officer-type-filter'));
      break;
    case 'subadmin-dashboard':
      renderSubadminDashboard();
      break;
    case 'subadmin-files':
      renderSubadminFilesTable();
      // Populate filter dropdowns
      populateGroupDropdown(document.getElementById('subadmin-group-filter'), true);
      populateTypeDropdown(document.getElementById('subadmin-type-filter'), true);
      // Populate form dropdowns
      populateGroupDropdown(document.getElementById('subadmin-file-group'));
      populateTypeDropdown(document.getElementById('subadmin-file-type'));
      break;
    case 'document-requests':
      renderDocumentRequests();
      break;
    case 'templates-hub':
      renderTemplatesHub();
      break;
    case 'user-guide':
      renderUserGuidePage(options);
      break;
  }
  lucide.createIcons();
}

function updateActiveMenu() {
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.remove('active-menu');
    link.removeAttribute('aria-current');
    const page = link.dataset.page;
    const groupId = link.dataset.groupid;

    if (page && page === appState.currentPage) {
      if (page === 'group' && groupId === appState.currentOptions.groupId) {
        link.classList.add('active-menu');
        link.setAttribute('aria-current', 'page');
      } else if (page !== 'group') {
        link.classList.add('active-menu');
        link.setAttribute('aria-current', 'page');
      }
    }
  });

  const groupTrigger = document.querySelector('.nav-dropdown-trigger[data-dropdown="group"]');
  if (groupTrigger) {
    groupTrigger.classList.toggle('active-menu', appState.currentPage === 'group');
  }
  const adminTrigger = document.querySelector('.nav-dropdown-trigger[data-dropdown="admin"]');
  if (adminTrigger) {
    adminTrigger.classList.toggle('active-menu', (appState.currentPage || '').startsWith('admin-'));
  }
}

/**
 * Escape HTML characters เพื่อป้องกัน XSS
 */
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

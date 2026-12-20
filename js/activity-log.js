// =================================================================
// ✅ ฟังก์ชัน: เติมข้อมูลส่วนตัว (Officer Profile)
// =================================================================
function populateProfileForm() {
  if (!appState.currentUser) return;

  // ดึงข้อมูลผู้ใช้ปัจจุบัน
  const user = appState.currentUser;

  // เติมค่าลงในฟอร์ม
  document.getElementById('profile-userid').value = user.UserID || '';
  document.getElementById('profile-fullname').value = user.FullName || '';
  document.getElementById('profile-username').value = user.Username || '';
  document.getElementById('profile-password').value = ''; // ไม่เติมรหัสผ่านเดิม

  // Profile form populated
}

function formatDateThaiJS(dateString) {
  if (!dateString) return '';

  // รับรูปแบบ dd/mm/yyyy หรือ yyyy-mm-dd
  let d;

  if (dateString.includes('/')) {
    // dd/mm/yyyy → แปลงใหม่เป็น yyyy-mm-dd
    const parts = dateString.split('/');
    let y = parseInt(parts[2], 10);
    if (y > 2400) y -= 543;
    d = new Date(y, parts[1] - 1, parts[0]);
  } else {
    // yyyy-mm-dd
    d = new Date(dateString);
  }

  const months = [
    "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
    "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
  ];

  let day = d.getDate();
  let month = months[d.getMonth()];
  let year = d.getFullYear();
  if (year <= 2400) {
    year += 543;
  }

  return `${day} ${month} ${year}`;
}

function formatDateTimeThaiJS(dateString) {
  if (!dateString) return '';

  // Standard Javascript Date can parse ISO string and handle timezone automatically
  let d = new Date(dateString);

  // If invalid date, try parsing manually (fallback for old data if any)
  if (isNaN(d.getTime())) {
    return dateString;
  }

  const months = [
    "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
    "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
  ];

  let day = d.getDate();
  let month = months[d.getMonth()];
  let year = d.getFullYear();
  if (year <= 2400) {
    year += 543;
  }
  let hours = d.getHours().toString().padStart(2, '0');
  let minutes = d.getMinutes().toString().padStart(2, '0');

  return `${day} ${month} ${year} เวลา ${hours}:${minutes} น.`;
}

// =================================================================
// ACTIVITY LOG FUNCTIONS
// =================================================================

let activityLogData = { users: [], dates: [], detailLogs: [] };
let activityCurrentTab = 'timeline';
let activityCurrentPage = 1;
const ACTIVITY_ITEMS_PER_PAGE = 10;

function initActivityLogPage() {
  // Set default date range (last 7 days)
  const today = new Date();
  const lastWeek = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000);

  // Helper to format date as YYYY-MM-DD in local time
  const formatDateLocal = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  document.getElementById('activity-date-to').value = formatDateLocal(today);
  document.getElementById('activity-date-from').value = formatDateLocal(lastWeek);

  loadActivitySummary();
}

function loadActivitySummary() {
  showLoading();
  const dateFrom = document.getElementById('activity-date-from').value;
  const dateTo = document.getElementById('activity-date-to').value;
  const roleFilter = document.getElementById('activity-role-filter').value;
  const actionFilter = document.getElementById('activity-action-filter').value;

  google.script.run
    .withSuccessHandler(response => {
      if (!response) {
        showToast('ไม่สามารถโหลดข้อมูลได้ กรุณา Deploy ใหม่', 'error');
        hideLoading();
        return;
      }
      if (response.success) {
        try {
          activityLogData.users = (response.data && response.data.users) || [];
          activityLogData.dates = (response.data && response.data.dates) || [];
          renderActivityTimeline();
          loadActivityDetails({ dateFrom, dateTo, userRole: roleFilter, action: actionFilter });
        } catch (renderErr) {
          console.error(renderErr);
          hideLoading();
        }
      } else {
        showToast(response.message || 'เกิดข้อผิดพลาด', 'error');
        hideLoading();
      }
    })
    .withFailureHandler(err => {
      showToast('Error: ' + (err.message || 'Unknown error'), 'error');
      hideLoading();
    })
    .getActivitySummary(dateFrom, dateTo);
}

function loadActivityDetails(filters) {
  // Security: console log removed
  google.script.run
    .withSuccessHandler(response => {
      // Security: console log removed
      if (!response) {
        // Response is null/undefined
        hideLoading();
        return;
      }
      try {
        if (response.success) {
          activityLogData.detailLogs = response.data || [];
          // detailLogs loaded
          activityCurrentPage = 1; // Reset to first page
          renderActivityDetailTable();
        }
      } catch (renderErr) {
        console.error(renderErr);
      } finally {
        hideLoading();
        if (typeof lucide !== 'undefined') lucide.createIcons();
      }
    })
    .withFailureHandler(err => {
      // Activity logs error
      hideLoading();
      showToast('Error loading details: ' + (err.message || 'Unknown error'), 'error');
    })
    .getActivityLogs(filters);
}

function switchActivityTab(tab) {
  activityCurrentTab = tab;
  const timelineTab = document.getElementById('tab-timeline');
  const detailTab = document.getElementById('tab-detail');
  const timelineView = document.getElementById('activity-timeline-view');
  const detailView = document.getElementById('activity-detail-view');

  if (tab === 'timeline') {
    timelineTab.className = 'px-4 py-2 rounded-t-lg bg-accent text-white font-medium';
    detailTab.className = 'px-4 py-2 rounded-t-lg bg-warm-200 text-warm-700 font-medium';
    timelineView.classList.remove('hidden');
    detailView.classList.add('hidden');
  } else {
    detailTab.className = 'px-4 py-2 rounded-t-lg bg-accent text-white font-medium';
    timelineTab.className = 'px-4 py-2 rounded-t-lg bg-warm-200 text-warm-700 font-medium';
    detailView.classList.remove('hidden');
    timelineView.classList.add('hidden');
  }
}

function renderActivityTimeline() {
  const container = document.getElementById('activity-timeline-container');
  const { users, dates } = activityLogData;

  if (!users || users.length === 0) {
    container.innerHTML = '<p class="text-warm-500 text-center py-8">ไม่พบข้อมูลกิจกรรมในช่วงเวลาที่เลือก</p>';
    return;
  }

  // Sort users by Role: Admin > Subadmin > Officer > Visitor
  users.sort((a, b) => {
    const roleOrder = { 'admin': 1, 'subadmin': 2, 'officer': 3, 'visitor': 4 };
    const getOrder = (role) => roleOrder[role] || 5; // unknown roles last
    return getOrder(a.UserRole) - getOrder(b.UserRole);
  });

  // Action color mapping
  const actionColors = {
    'login': 'bg-warm-400',
    'upload': 'bg-sage/100',
    'edit_file': 'bg-warning',
    'download': 'bg-warm-300',
    'delete_file': 'bg-brick',
    'request_delete': 'bg-orange-400',
    'approve_delete': 'bg-accent',
    'reject_delete': 'bg-brick/30',
    'create_user': 'bg-sage',
    'edit_user': 'bg-warning',
    'delete_user': 'bg-brick',
    'create_group': 'bg-sage/60',
    'edit_group': 'bg-warning/50',
    'delete_group': 'bg-red-400',
    'move_to_recycle': 'bg-warning',
    'restore_file': 'bg-sage',
    'permanent_delete': 'bg-red-700',
    'auto_cleanup_recycle': 'bg-warm-500',
    'security_violation': 'bg-red-800'
  };

  const actionLabels = {
    'login': 'เข้าสู่ระบบ',
    'upload': 'อัปโหลด',
    'edit_file': 'แก้ไขไฟล์',
    'download': 'ดาวน์โหลด',
    'delete_file': 'ลบไฟล์',
    'request_delete': 'ขอลบ',
    'approve_delete': 'อนุมัติ',
    'reject_delete': 'ปฏิเสธ',
    'create_user': 'สร้างผู้ใช้',
    'edit_user': 'แก้ไขผู้ใช้',
    'delete_user': 'ลบผู้ใช้',
    'create_group': 'สร้างกลุ่ม',
    'edit_group': 'แก้ไขกลุ่ม',
    'delete_group': 'ลบกลุ่ม',
    'move_to_recycle': 'ย้ายลงถังขยะ',
    'restore_file': 'กู้คืนไฟล์',
    'permanent_delete': 'ลบถาวร',
    'auto_cleanup_recycle': 'ระบบลบอัตโนมัติ',
    'security_violation': '🚨 พยายามเข้าถึงโดยไม่มีสิทธิ์'
  };

  const roleColors = {
    'admin': 'bg-warning',
    'subadmin': 'bg-accent',
    'officer': 'bg-accent',
    'visitor': 'bg-warm-400'
  };

  let html = `
    <table class="w-full border-collapse">
      <thead>
        <tr class="bg-warm-100">
          <th class="px-4 py-3 text-left font-medium text-warm-700 border-b min-w-[200px]">ผู้ใช้</th>
          <th class="px-4 py-3 text-left font-medium text-warm-700 border-b min-w-[150px]">สรุป</th>
  `;

  // Date headers
  dates.forEach(d => {
    html += `<th class="px-2 py-3 text-center font-medium text-warm-600 border-b min-w-[80px]">
      <div class="text-xs">${d.dayNum}/${d.month}</div>
      <div class="text-xs text-warm-400">${d.dayName}</div>
    </th>`;
  });

  html += '</tr></thead><tbody>';

  // User rows
  users.forEach((user, idx) => {
    const bgClass = idx % 2 === 0 ? 'bg-white' : 'bg-warm-50';
    const roleColor = roleColors[user.UserRole] || 'bg-warm-400';

    // Summary totals
    const totalActivities = Object.values(user.totals).reduce((sum, n) => sum + n, 0);
    const topActions = Object.entries(user.totals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([action, count]) => `${actionLabels[action] || action}: ${count}`)
      .join(', ');

    html += `
      <tr class="${bgClass}">
        <td class="px-4 py-3 border-b">
          <div class="flex items-center gap-2">
            <span class="${roleColor} text-white text-xs px-2 py-0.5 rounded">${user.UserRole}</span>
            <span class="font-medium text-warm-800">${user.UserName}</span>
          </div>
        </td>
        <td class="px-4 py-3 border-b text-xs text-warm-600">${topActions || '-'}</td>
    `;

    // Activity cells for each date
    dates.forEach(d => {
      const activities = user.activities[d.date] || {};
      let cellHtml = '<td class="px-2 py-3 border-b">';

      if (Object.keys(activities).length > 0) {
        cellHtml += '<div class="flex flex-wrap gap-1">';
        Object.entries(activities).forEach(([action, count]) => {
          const color = actionColors[action] || 'bg-warm-400';
          const label = actionLabels[action] || action;
          for (let i = 0; i < Math.min(count, 5); i++) {
            cellHtml += `<span class="${color} w-3 h-3 rounded-sm inline-block" title="${label}: ${count}"></span>`;
          }
          if (count > 5) {
            cellHtml += `<span class="text-xs text-warm-500">+${count - 5}</span>`;
          }
        });
        cellHtml += '</div>';
      } else {
        cellHtml += '<span class="text-gray-300">-</span>';
      }

      cellHtml += '</td>';
      html += cellHtml;
    });

    html += '</tr>';
  });

  html += '</tbody></table>';

  // Legend
  html += `
    <div class="mt-4 p-3 bg-warm-50 rounded-lg">
      <p class="text-sm font-medium text-warm-700 mb-2">คำอธิบายสี:</p>
      <div class="flex flex-wrap gap-3 text-xs">
        <span><span class="bg-sage/100 w-3 h-3 rounded-sm inline-block mr-1"></span>อัปโหลด</span>
        <span><span class="bg-warm-300 w-3 h-3 rounded-sm inline-block mr-1"></span>ดาวน์โหลด</span>
        <span><span class="bg-warm-400 w-3 h-3 rounded-sm inline-block mr-1"></span>เข้าสู่ระบบ</span>
        <span><span class="bg-warning w-3 h-3 rounded-sm inline-block mr-1"></span>แก้ไข</span>
        <span><span class="bg-brick w-3 h-3 rounded-sm inline-block mr-1"></span>ลบ</span>
        <span><span class="bg-accent w-3 h-3 rounded-sm inline-block mr-1"></span>อนุมัติ</span>
        <span><span class="bg-warning w-3 h-3 rounded-sm inline-block mr-1"></span>ถังขยะ</span>
        <span><span class="bg-sage w-3 h-3 rounded-sm inline-block mr-1"></span>กู้คืน</span>
        <span><span class="bg-red-700 w-3 h-3 rounded-sm inline-block mr-1"></span>ลบถาวร</span>
      </div>
    </div>
  `;

  container.innerHTML = html;
}

function renderActivityDetailTable() {
  const tbody = document.getElementById('activity-detail-table-body');
  const logs = activityLogData.detailLogs;
  const paginationContainer = document.getElementById('activity-detail-pagination');

  if (!logs || logs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-8 text-warm-400">ไม่พบข้อมูล</td></tr>';
    paginationContainer.innerHTML = '';
    return;
  }

  const totalPages = Math.ceil(logs.length / ACTIVITY_ITEMS_PER_PAGE);
  const startIndex = (activityCurrentPage - 1) * ACTIVITY_ITEMS_PER_PAGE;
  const endIndex = startIndex + ACTIVITY_ITEMS_PER_PAGE;
  const currentLogs = logs.slice(startIndex, endIndex);


  const actionLabels = {
    'login': 'เข้าสู่ระบบ',
    'upload': 'อัปโหลดไฟล์',
    'edit_file': 'แก้ไขไฟล์',
    'download': 'ดาวน์โหลด',
    'delete_file': 'ลบไฟล์',
    'request_delete': 'ขอลบไฟล์',
    'approve_delete': 'อนุมัติลบ',
    'reject_delete': 'ปฏิเสธลบ',
    'create_user': 'สร้างผู้ใช้',
    'edit_user': 'แก้ไขผู้ใช้',
    'delete_user': 'ลบผู้ใช้',
    'create_group': 'สร้างกลุ่มงาน',
    'edit_group': 'แก้ไขกลุ่มงาน',
    'delete_group': 'ลบกลุ่มงาน',
    'move_to_recycle': 'ย้ายลงถังขยะ',
    'restore_file': 'กู้คืนไฟล์',
    'permanent_delete': 'ลบถาวร',
    'auto_cleanup_recycle': 'ระบบลบอัตโนมัติ',
    'security_violation': '🚨 พยายามเข้าถึงโดยไม่มีสิทธิ์'
  };

  const roleColors = {
    'admin': 'bg-warning text-white',
    'subadmin': 'bg-accent text-white',
    'officer': 'bg-accent text-white',
    'visitor': 'bg-warm-400 text-white'
  };

  const actionColors = {
    'login': 'text-accent',
    'upload': 'text-sage',
    'edit_file': 'text-warning',
    'download': 'text-warm-500',
    'delete_file': 'text-brick',
    'request_delete': 'text-warning',
    'approve_delete': 'text-accent',
    'reject_delete': 'text-brick',
    'create_user': 'text-sage',
    'edit_user': 'text-warning',
    'delete_user': 'text-brick',
    'move_to_recycle': 'text-warning',
    'restore_file': 'text-accent',
    'permanent_delete': 'text-brick',
    'auto_cleanup_recycle': 'text-warm-600',
    'security_violation': 'text-brick font-bold'
  };

  let html = '';
  currentLogs.forEach(log => {
    const roleClass = roleColors[log.UserRole] || 'bg-warm-400 text-white';
    const actionClass = actionColors[log.Action] || 'text-warm-600';
    const actionLabel = actionLabels[log.Action] || log.Action;

    html += `
      <tr class="hover:bg-warm-50">
        <td class="px-4 py-2 whitespace-nowrap text-sm">
          <div>${log.TimestampFormatted || ''}</div>
          <div class="text-xs text-warm-400">${log.TimeFormatted || ''}</div>
        </td>
        <td class="px-4 py-2 whitespace-nowrap text-sm font-medium">${log.UserName || 'บุคคลทั่วไป'}</td>
        <td class="px-4 py-2 whitespace-nowrap">
          <span class="${roleClass} text-xs px-2 py-0.5 rounded">${log.UserRole || 'visitor'}</span>
        </td>
        <td class="px-4 py-2 whitespace-nowrap text-sm ${actionClass} font-medium">${actionLabel}</td>
        <td class="px-4 py-2 text-sm text-warm-600 max-w-xs truncate" title="${log.Details || ''}">${log.Details || '-'}</td>
      </tr>
    `;
  });

  tbody.innerHTML = html;

  // Pagination UI
  let paginationHtml = `<div class="flex items-center justify-between border-t border-warm-200 bg-white px-4 py-3 sm:px-6 w-full">
    <div class="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
      <div>
        <p class="text-sm text-warm-700">
          แสดง <span class="font-medium">${startIndex + 1}</span> ถึง <span class="font-medium">${Math.min(endIndex, logs.length)}</span> จาก <span class="font-medium">${logs.length}</span> รายการ
        </p>
      </div>
      <div>
        <nav class="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
          <button onclick="changeActivityPage(${activityCurrentPage - 1})" ${activityCurrentPage === 1 ? 'disabled' : ''} class="relative inline-flex items-center rounded-l-md px-2 py-2 text-warm-400 ring-1 ring-inset ring-gray-300 hover:bg-warm-50 focus:z-20 focus:outline-offset-0 ${activityCurrentPage === 1 ? 'opacity-50 cursor-not-allowed' : ''}">
            <span class="sr-only">Previous</span>
            <i data-lucide="chevron-left" class="h-5 w-5"></i>
          </button>
  `;

  // Page numbers logic (simplified: show max 5 pages around current)
  let startPage = Math.max(1, activityCurrentPage - 2);
  let endPage = Math.min(totalPages, startPage + 4);
  if (endPage - startPage < 4) {
    startPage = Math.max(1, endPage - 4);
  }

  for (let i = startPage; i <= endPage; i++) {
    const isActive = i === activityCurrentPage;
    paginationHtml += `
      <button onclick="changeActivityPage(${i})" aria-current="${isActive ? 'page' : ''}" class="relative inline-flex items-center px-4 py-2 text-sm font-semibold ${isActive ? 'bg-accent text-white focus:z-20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600' : 'text-warm-700 ring-1 ring-inset ring-gray-300 hover:bg-warm-50 focus:z-20 focus:outline-offset-0'}">
        ${i}
      </button>
    `;
  }

  paginationHtml += `
          <button onclick="changeActivityPage(${activityCurrentPage + 1})" ${activityCurrentPage === totalPages ? 'disabled' : ''} class="relative inline-flex items-center rounded-r-md px-2 py-2 text-warm-400 ring-1 ring-inset ring-gray-300 hover:bg-warm-50 focus:z-20 focus:outline-offset-0 ${activityCurrentPage === totalPages ? 'opacity-50 cursor-not-allowed' : ''}">
            <span class="sr-only">Next</span>
            <i data-lucide="chevron-right" class="h-5 w-5"></i>
          </button>
        </nav>
      </div>
    </div>
  </div>`;

  paginationContainer.innerHTML = paginationHtml;
  lucide.createIcons();
}

function changeActivityPage(newPage) {
  const logs = activityLogData.detailLogs;
  const totalPages = Math.ceil(logs.length / ACTIVITY_ITEMS_PER_PAGE);

  if (newPage >= 1 && newPage <= totalPages) {
    activityCurrentPage = newPage;
    renderActivityDetailTable();
  }
}

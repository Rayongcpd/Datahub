// =================================================================
// ✅ DOCUMENT REQUESTS FUNCTIONS (ขอรับบริการข้อมูล)
// =================================================================
let currentRequestTab = 'all';
let currentRequestId = null;
let allDocumentRequests = [];
let chatPollingInterval = null; // ✅ Real-time chat polling
let lastMessageCount = 0; // ✅ เก็บจำนวนข้อความล่าสุดเพื่อเปรียบเทียบ

function renderDocumentRequests() {
  if (!appState.currentUser || !appState.currentUser.UserID) {
    document.getElementById('requests-list').innerHTML = `
      <div class="col-span-full text-center py-12 text-warm-500">
        <i data-lucide="lock" class="w-16 h-16 mx-auto mb-4 text-gray-300"></i>
        <p>กรุณาเข้าสู่ระบบเพื่อใช้งานระบบขอรับบริการข้อมูล</p>
      </div>`;
    lucide.createIcons();
    return;
  }

  showLoading();
  google.script.run
    .withSuccessHandler(res => {
      hideLoading();
      if (res.success) {
        allDocumentRequests = res.data;
        filterAndRenderRequests();
      } else {
        showToast(res.message, 'error');
      }
    })
    .withFailureHandler(onFailure)
    .getDocumentRequests(appState.currentUser.UserID);
}

function showRequestTab(tab) {
  currentRequestTab = tab;
  document.querySelectorAll('.req-tab-btn').forEach(btn => {
    btn.classList.remove('bg-accent', 'text-white');
    btn.classList.add('bg-warm-200', 'text-warm-700');
  });
  const tabBtn = document.getElementById(`req-tab-${tab}`);
  if (tabBtn) {
    tabBtn.classList.remove('bg-warm-200', 'text-warm-700');
    tabBtn.classList.add('bg-accent', 'text-white');
  }
  filterAndRenderRequests();
}

function filterAndRenderRequests() {
  let filtered = allDocumentRequests;

  if (currentRequestTab === 'mine') {
    filtered = allDocumentRequests.filter(r => r.RequestedBy === appState.currentUser.UserID);
  } else if (currentRequestTab === 'assigned') {
    filtered = allDocumentRequests.filter(r => r.AssignedTo === appState.currentUser.UserID);
  }

  const container = document.getElementById('requests-list');
  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="col-span-full text-center py-12 text-warm-500">
        <i data-lucide="inbox" class="w-16 h-16 mx-auto mb-4 text-gray-300"></i>
        <p>ยังไม่มีคำขอเอกสาร</p>
      </div>`;
    lucide.createIcons();
    return;
  }

  container.innerHTML = filtered.map(req => {
    const statusConfig = {
      'pending': { icon: '🟡', text: 'รอดำเนินการ', bg: 'bg-yellow-100', color: 'text-yellow-800' },
      'in_progress': { icon: '🔵', text: 'กำลังดำเนินการ', bg: 'bg-accent-muted', color: 'text-blue-800' },
      'completed': { icon: '🟢', text: 'เสร็จสิ้น', bg: 'bg-sage/10', color: 'text-warm-600' }
    };
    const status = statusConfig[req.Status] || statusConfig.pending;

    return `
      <div onclick="showRequestDetail('${req.RequestID}')" 
        class="bg-white rounded-xl shadow-sm hover:border border-warm-200 card-hover transition-shadow cursor-pointer border border-warm-100 overflow-hidden">
        <div class="p-4">
          <div class="flex items-start justify-between mb-2">
            <h3 class="font-semibold text-warm-800 text-sm line-clamp-2">${req.Title}</h3>
            <span class="${status.bg} ${status.color} px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ml-2">
              ${status.icon} ${status.text}
            </span>
          </div>
          <p class="text-warm-500 text-xs mb-3 line-clamp-2">${req.Description || 'ไม่มีรายละเอียด'}</p>
          <div class="flex items-center justify-between text-xs text-warm-500">
            <div class="flex items-center gap-1">
              <span>จาก:</span>
              <span class="font-medium text-warm-700">${req.RequesterName || 'ไม่ระบุ'}</span>
            </div>
            <span>📅 ${formatDateTimeThaiJS(req.CreatedAt)}</span>
          </div>
          ${req.AssigneeName && req.AssigneeName !== 'ไม่ระบุ' ? `
            <div class="text-xs text-warm-500 mt-1">
              → ถึง: <span class="font-medium text-accent">${req.AssigneeName}</span>
            </div>
          ` : ''}
        </div>
      </div>`;
  }).join('');
  lucide.createIcons();
}

function showCreateRequestModal() {
  if (!appState.currentUser || !appState.currentUser.UserID) {
    showToast('กรุณาเข้าสู่ระบบก่อน', 'warning');
    return;
  }

  try {
    // Populate dropdowns
    const assignedSelect = document.getElementById('req-assigned-to');
    if (assignedSelect) {
      assignedSelect.innerHTML = '<option value="">-- เลือกผู้รับผิดชอบ --</option>' +
        (appState.allUsers || [])
          .filter(u => u && u.UserID)
          .map(u => `<option value="${u.UserID}">${u.FullName || u.UserID}</option>`)
          .join('');
    }

    // Reset form
    const form = document.getElementById('create-request-form');
    if (form) form.reset();

    const modal = document.getElementById('create-request-modal');
    if (modal) modal.classList.add('flex');

    lucide.createIcons();
  } catch (err) {
    console.error('Error opening create request modal:', err);
    showToast('เกิดข้อผิดพลาดในการเปิดหน้าต่าง', 'error');
  }
}

function closeCreateRequestModal() {
  const modal = document.getElementById('create-request-modal');
  if (modal) modal.classList.remove('flex');
}

// Form submit handler
document.addEventListener('DOMContentLoaded', () => {
  const createRequestForm = document.getElementById('create-request-form');
  if (createRequestForm) {
    createRequestForm.addEventListener('submit', e => {
      e.preventDefault();

      const requestData = {
        Title: document.getElementById('req-title').value,
        Description: document.getElementById('req-description').value,
        AssignedTo: document.getElementById('req-assigned-to').value
      };

      showLoading();
      google.script.run
        .withSuccessHandler(res => {
          hideLoading();
          if (res.success) {
            showToast('สร้างคำขอเอกสารสำเร็จ', 'success');
            closeCreateRequestModal();
            renderDocumentRequests();
          } else {
            showToast(res.message, 'error');
          }
        })
        .withFailureHandler(onFailure)
        .createDocumentRequest(requestData, appState.currentUser.UserID);
    });
  }
});

function showRequestDetail(requestId) {
  currentRequestId = requestId;
  showLoading();

  google.script.run
    .withSuccessHandler(res => {
      hideLoading();
      if (!res.success) {
        showToast(res.message, 'error');
        return;
      }

      const request = res.data && res.data.request ? res.data.request : null;
      const replies = res.data && res.data.replies ? res.data.replies : [];

      if (!request) {
        hideLoading();
        showToast('ไม่พบข้อมูลคำขอ', 'error');
        return;
      }

      // Header
      document.getElementById('req-detail-title').textContent = request.Title || 'ไม่มีหัวข้อ';
      document.getElementById('req-detail-meta').textContent =
        `จาก: ${request.RequesterName} → ถึง: ${request.AssigneeName || 'ไม่ระบุ'}`;

      // Status
      const statusEl = document.getElementById('req-detail-status');
      const statusConfig = {
        'pending': { text: '🟡 รอดำเนินการ', bg: 'bg-yellow-100', color: 'text-yellow-800' },
        'in_progress': { text: '🔵 กำลังดำเนินการ', bg: 'bg-accent-muted', color: 'text-blue-800' },
        'completed': { text: '🟢 เสร็จสิ้น', bg: 'bg-sage/10', color: 'text-warm-600' }
      };
      const status = statusConfig[request.Status] || statusConfig.pending;

      // ✅ แสดงเวลาที่ใช้ดำเนินการ (ถ้า completed)
      if (request.Status === 'completed' && request.ProcessingTime) {
        statusEl.innerHTML = `${status.text} <span class="ml-2 text-xs text-warm-600">⏱️ ${request.ProcessingTime.text}</span>`;
      } else {
        statusEl.textContent = status.text;
      }
      statusEl.className = `px-3 py-1 rounded-full text-sm font-medium ${status.bg} ${status.color}`;

      document.getElementById('req-detail-group').textContent =
        request.GroupName !== 'ไม่ระบุ' ? `📁 ${request.GroupName}` : '';
      document.getElementById('req-detail-description').textContent =
        request.Description || 'ไม่มีรายละเอียดเพิ่มเติม';

      // Action buttons
      const actionsEl = document.getElementById('req-detail-actions');
      const actionButtonsHtml = [];

      // ผู้รับมอบหมาย หรือ admin/subadmin สามารถกด "รับเรื่อง" ได้
      if ((appState.currentUser.UserID === request.AssignedTo ||
        appState.currentUser.Role === 'admin' ||
        appState.currentUser.Role === 'subadmin') && request.Status === 'pending') {
        actionButtonsHtml.push(`
          <button onclick="updateRequestStatus('in_progress')" 
            class="px-3 py-1 bg-accent text-white rounded-lg text-sm hover:bg-accent">
            รับเรื่อง
          </button>`);
      }

      const currentUser = appState.currentUser;
      const isRequester = currentUser.UserID === request.RequestedBy;
      const isAdmin = currentUser.Role === 'admin' || currentUser.Role === 'subadmin';
      const isCompleted = request.Status === 'completed';

      // 1. ปุ่ม "เสร็จสิ้น" ผู้ขอ, ผู้รับผิดชอบ หรือ Admin กดได้ (ถ้ายังไม่เสร็๋จ)
      const isAssignee = currentUser.UserID === request.AssignedTo;
      if ((isRequester || isAssignee || isAdmin) && !isCompleted) {
        actionButtonsHtml.push(`
          <button onclick="markRequestCompleted()" 
            class="px-3 py-1 bg-sage/100 text-white rounded-lg text-sm hover:bg-sage">
            ✓ เสร็จสิ้น
          </button>`);
      }

      // 2. ปุ่ม "ลบคำขอ" เฉพาะ Admin/Subadmin และต้องเสร็จแล้วเท่านั้น
      if (isAdmin && isCompleted) {
        actionButtonsHtml.push(`
          <button onclick="deleteRequest('${request.RequestID}')" 
            class="px-3 py-1 bg-brick/10 text-brick border border-brick/20 rounded-lg text-sm hover:bg-brick/10">
            🗑️ ลบคำขอ
          </button>`);
      }
      actionsEl.innerHTML = actionButtonsHtml.join('');

      // Chat messages
      const chatEl = document.getElementById('req-detail-chat');
      if (replies.length === 0) {
        chatEl.innerHTML = `
          <div class="text-center py-8 text-warm-400">
            <i data-lucide="message-circle" class="w-12 h-12 mx-auto mb-2"></i>
            <p>ยังไม่มีข้อความสนทนา</p>
          </div>`;
      } else {
        chatEl.innerHTML = replies.map(reply => {
          const isMe = reply.SenderID === appState.currentUser.UserID;
          return `
            <div class="flex ${isMe ? 'justify-end' : 'justify-start'}">
              <div class="max-w-xs ${isMe ? 'bg-accent text-white' : 'bg-white'} rounded-lg px-4 py-2">
                <p class="text-xs ${isMe ? 'text-white/80' : 'text-warm-500'} mb-1">${reply.SenderName}</p>
                <p class="text-sm">${reply.Message}</p>
                ${reply.LinkedFileName ? `
                  <div class="flex items-center gap-2 mt-1">
                    <p class="text-xs ${isMe ? 'text-warm-400' : 'text-accent'} flex items-center gap-1">
                      <span>📎</span>
                      ${reply.LinkedFileDriveID ? `
                        <a href="javascript:void(0)" 
                          onclick="appState.fileToDownload = { fileId: '${reply.LinkedFileID}', driveFileId: '${reply.LinkedFileDriveID}' }; document.getElementById('satisfaction-modal').classList.add('flex');"
                          class="hover:underline">
                          ${reply.LinkedFileName}
                        </a>
                      ` : `<span>${reply.LinkedFileName}</span>`}
                    </p>
                    ${reply.LinkedFileDriveID ? `
                      <button class="download-btn flex items-center gap-1 px-2 py-0.5 bg-sage/100 text-white text-xs rounded hover:bg-sage ml-2"
                        data-fileid="${reply.LinkedFileID}" 
                        data-drivefileid="${reply.LinkedFileDriveID}">
                        <i data-lucide="download" class="w-3 h-3"></i>
                        โหลด
                      </button>
                    ` : ''}
                  </div>
                ` : ''}
                <p class="text-xs ${isMe ? 'text-warm-400' : 'text-warm-400'} mt-1">${formatDateTimeThaiJS(reply.CreatedAt)}</p>
              </div>
            </div>`;
        }).join('');
      }

      // Load files for reference dropdown
      loadFilesForReference();

      // ✅ Clear input fields เพื่อป้องกันข้อความค้างจาก session อื่น
      const replyMsg = document.getElementById('req-reply-message');
      const replyFile = document.getElementById('req-reply-file');
      if (replyMsg) replyMsg.value = '';
      if (replyFile) replyFile.value = '';

      const detailModal = document.getElementById('request-detail-modal');
      if (detailModal) detailModal.classList.add('flex');
      lucide.createIcons();

      // Scroll to bottom of chat
      if (chatEl) chatEl.scrollTop = chatEl.scrollHeight;

      // ✅ เริ่ม Real-time Chat Polling
      lastMessageCount = replies.length;
      startChatPolling();
    })
    .withFailureHandler(onFailure)
    .getRequestDetail(requestId, appState.currentUser.UserID);
}

function closeRequestDetailModal() {
  const modal = document.getElementById('request-detail-modal');
  if (modal) modal.classList.remove('flex');
  currentRequestId = null;
  stopChatPolling(); // ✅ หยุด polling เมื่อปิด modal
}

// ✅ เริ่ม Real-time Chat Polling
function startChatPolling() {
  stopChatPolling(); // หยุดอันเก่าก่อน (ถ้ามี)
  chatPollingInterval = setInterval(() => {
    if (currentRequestId) {
      refreshChatMessages();
    }
  }, 3000); // Poll ทุก 3 วินาที
  console.log('🟢 Real-time chat polling started');
}

// ✅ หยุด Chat Polling
function stopChatPolling() {
  if (chatPollingInterval) {
    clearInterval(chatPollingInterval);
    chatPollingInterval = null;
    console.log('🔴 Real-time chat polling stopped');
  }
}

// ✅ Refresh Chat Messages แบบ Silent (ไม่โชว์ loading)
// force = true จะ update เสมอ ไม่เช็คจำนวน
function refreshChatMessages(force = false) {
  if (!currentRequestId || !appState.currentUser) return;

  google.script.run
    .withSuccessHandler(res => {
      if (!res.success) return;

      const { replies } = res.data;

      // ✅ ถ้า force หรือมีข้อความใหม่ ให้ update
      if (force || replies.length !== lastMessageCount) {
        lastMessageCount = replies.length;

        // ✅ อัปเดตเฉพาะส่วน chat messages
        const chatEl = document.getElementById('req-detail-chat');
        if (replies.length === 0) {
          chatEl.innerHTML = `
            <div class="text-center py-8 text-warm-400">
              <i data-lucide="message-circle" class="w-12 h-12 mx-auto mb-2"></i>
              <p>ยังไม่มีข้อความสนทนา</p>
            </div>`;
        } else {
          chatEl.innerHTML = replies.map(reply => {
            const isMe = reply.SenderID === appState.currentUser.UserID;
            return `
              <div class="flex ${isMe ? 'justify-end' : 'justify-start'}">
                <div class="max-w-xs ${isMe ? 'bg-accent text-white' : 'bg-white'} rounded-lg px-4 py-2">
                  <p class="text-xs ${isMe ? 'text-white/80' : 'text-warm-500'} mb-1">${reply.SenderName}</p>
                  <p class="text-sm">${reply.Message}</p>
                  ${reply.LinkedFileName ? `
                    <div class="flex items-center gap-2 mt-1">
                      <p class="text-xs ${isMe ? 'text-warm-400' : 'text-accent'} flex items-center gap-1">
                        <span>📎</span>
                        ${reply.LinkedFileDriveID ? `
                          <a href="javascript:void(0)" 
                            onclick="appState.fileToDownload = { fileId: '${reply.LinkedFileID}', driveFileId: '${reply.LinkedFileDriveID}' }; document.getElementById('satisfaction-modal').classList.add('flex');"
                            class="hover:underline">
                            ${reply.LinkedFileName}
                          </a>
                        ` : `<span>${reply.LinkedFileName}</span>`}
                      </p>
                      ${reply.LinkedFileDriveID ? `
                        <button class="download-btn flex items-center gap-1 px-2 py-0.5 bg-sage/100 text-white text-xs rounded hover:bg-sage ml-2"
                          data-fileid="${reply.LinkedFileID}" 
                          data-drivefileid="${reply.LinkedFileDriveID}">
                          <i data-lucide="download" class="w-3 h-3"></i>
                          โหลด
                        </button>
                      ` : ''}
                    </div>
                  ` : ''}
                  <p class="text-xs ${isMe ? 'text-warm-400' : 'text-warm-400'} mt-1">${formatDateTimeThaiJS(reply.CreatedAt)}</p>
                </div>
              </div>`;
          }).join('');
        }

        lucide.createIcons();

        // ✅ Scroll to bottom เมื่อมีข้อความใหม่
        chatEl.scrollTop = chatEl.scrollHeight;

        console.log('💬 Chat updated, messages:', replies.length);
      }
    })
    .withFailureHandler(err => {
      console.error('Chat polling error:', err);
    })
    .getRequestDetail(currentRequestId, appState.currentUser.UserID);
}

// ✅ Force Refresh Chat - ใช้หลังส่งข้อความสำเร็จ
function forceRefreshChat() {
  refreshChatMessages(true);
}

let referenceFilesData = [];

function loadFilesForReference() {
  google.script.run
    .withSuccessHandler(res => {
      if (res.success) {
        referenceFilesData = res.data;
        renderFileDropdown(referenceFilesData.slice(0, 50));
      }
    })
    .getFilesForReference(appState.currentUser.UserID);
}

function renderFileDropdown(filesToRender) {
  const listContainer = document.getElementById('req-reply-file-list');
  if (!listContainer) return;

  let html = `
    <div class="px-3 py-2 cursor-pointer rounded-md hover:bg-warm-100 text-sm text-warm-700" onclick="selectFileReference('', '📎 อ้างอิงไฟล์')">
      <span class="text-warm-500">📎 ย้ายการเลิกอ้างอิงไฟล์ (ไม่ระบุ)</span>
    </div>
  `;
  
  if (!filesToRender || filesToRender.length === 0) {
    html += `<div class="text-sm text-warm-500 text-center py-2">ไม่พบไฟล์</div>`;
  } else {
    filesToRender.forEach(f => {
      const safeTitle = f.Title.replace(/'/g, "\\'").replace(/"/g, '&quot;');
      html += `
        <div class="px-3 py-2 cursor-pointer rounded-md hover:bg-warm-100 text-sm text-warm-700 truncate" 
           onclick="selectFileReference('${f.FileID}', '${safeTitle}')" title="${f.Title}">
          ${f.Title}
        </div>
      `;
    });
  }
  listContainer.innerHTML = html;
}

function toggleFileDropdown(e) {
  if(e) e.stopPropagation();
  const dropdown = document.getElementById('req-reply-file-dropdown');
  const icon = document.getElementById('req-reply-file-icon');
  if (!dropdown) return;
  if (dropdown.classList.contains('hidden')) {
    dropdown.classList.remove('hidden');
    dropdown.classList.add('flex');
    if (icon) icon.classList.remove('rotate-180');
    renderFileDropdown(referenceFilesData.slice(0, 50));
    const searchInput = document.getElementById('req-reply-file-search');
    if (searchInput) {
      searchInput.value = '';
      setTimeout(() => searchInput.focus(), 50);
    }
  } else {
    dropdown.classList.add('hidden');
    dropdown.classList.remove('flex');
    if (icon) icon.classList.add('rotate-180');
  }
}

function filterFileDropdown() {
  const searchTerm = document.getElementById('req-reply-file-search').value.toLowerCase();
  const filtered = referenceFilesData.filter(f => f.Title.toLowerCase().includes(searchTerm)).slice(0, 50);
  renderFileDropdown(filtered);
}

function selectFileReference(id, title) {
  const fileInput = document.getElementById('req-reply-file');
  const fileText = document.getElementById('req-reply-file-text');
  if (fileInput) fileInput.value = id;
  if (fileText) {
    fileText.textContent = id ? title : '📎 อ้างอิงไฟล์';
    fileText.className = id ? 'truncate text-accent font-medium w-36 inline-block' : 'truncate text-warm-400 w-36 inline-block';
  }

  const dropdown = document.getElementById('req-reply-file-dropdown');
  const icon = document.getElementById('req-reply-file-icon');
  if (dropdown && !dropdown.classList.contains('hidden')) {
    dropdown.classList.add('hidden');
    dropdown.classList.remove('flex');
    if (icon) icon.classList.add('rotate-180');
  }
}

document.addEventListener('click', function (event) {
  const container = document.getElementById('req-reply-file-container');
  const dropdown = document.getElementById('req-reply-file-dropdown');
  const icon = document.getElementById('req-reply-file-icon');
  if (container && !container.contains(event.target)) {
    if (dropdown && !dropdown.classList.contains('hidden')) {
      dropdown.classList.add('hidden');
      dropdown.classList.remove('flex');
      if (icon) icon.classList.add('rotate-180');
    }
  }
});

function sendRequestReply() {
  const msgInput = document.getElementById('req-reply-message');
  const fileInput = document.getElementById('req-reply-file');

  if (!msgInput || !fileInput) {
    showToast('ไม่พบช่องกรอกข้อความ', 'error');
    return;
  }

  const message = msgInput.value.trim();
  const linkedFileId = fileInput.value;

  if (!message && !linkedFileId) {
    showToast('กรุณาพิมพ์ข้อความหรือเลือกไฟล์อ้างอิง', 'warning');
    return;
  }

  // ✅ Optimistic UI Update - แสดงข้อความทันทีก่อน server ตอบกลับ
  const chatEl = document.getElementById('req-detail-chat');
  if (!chatEl) return;

  const tempId = 'temp-msg-' + Date.now();

  // สร้าง element ข้อความชั่วคราว
  const tempMsgHtml = `
    <div id="${tempId}" class="flex justify-end opacity-70">
      <div class="max-w-xs bg-accent text-white rounded-lg px-4 py-2">
        <p class="text-xs text-warm-400 mb-1">${appState.currentUser.FullName || 'คุณ'}</p>
        <p class="text-sm">${message || '📎 แนบไฟล์'}</p>
        <p class="text-xs text-warm-400 mt-1 flex items-center gap-1">
          <i data-lucide="loader-2" class="w-3 h-3 animate-spin"></i>
          กำลังส่ง...
        </p>
      </div>
    </div>`;

  chatEl.insertAdjacentHTML('beforeend', tempMsgHtml);
  lucide.createIcons();
  chatEl.scrollTop = chatEl.scrollHeight;

  // ✅ เคลียร์ input ทันที
  msgInput.value = '';
  fileInput.value = '';

  const fileText = document.getElementById('req-reply-file-text');
  if (fileText) {
    fileText.textContent = '📎 อ้างอิงไฟล์';
    fileText.className = 'truncate text-warm-400 w-36 inline-block';
  }

  // ✅ Disable ปุ่มชั่วคราว
  const sendBtn = document.querySelector('#request-detail-modal button[onclick="sendRequestReply()"]');
  if (sendBtn) sendBtn.disabled = true;

  google.script.run
    .withSuccessHandler(res => {
      // ✅ คืนสถานะปุ่ม
      if (sendBtn) sendBtn.disabled = false;

      if (res.success) {
        // ✅ ลบข้อความชั่วคราว แล้ว force refresh เพื่อดึงข้อความจริงจาก server
        const tempEl = document.getElementById(tempId);
        if (tempEl) tempEl.remove();
        forceRefreshChat(); // ✅ ใช้ force refresh
      } else {
        // ✅ ถ้า error ลบข้อความชั่วคราวออก และแจ้งเตือน
        const tempEl = document.getElementById(tempId);
        if (tempEl) tempEl.remove();
        showToast(res.message, 'error');
      }
    })
    .withFailureHandler(err => {
      // ✅ ลบข้อความชั่วคราวเมื่อ error
      const tempEl = document.getElementById(tempId);
      if (tempEl) tempEl.remove();
      if (sendBtn) sendBtn.disabled = false;
      showToast('เกิดข้อผิดพลาด: ' + (err.message || err), 'error');
    })
    .replyToRequest(currentRequestId, message, linkedFileId, appState.currentUser.UserID);
}

function updateRequestStatus(status) {
  showLoading();
  google.script.run
    .withSuccessHandler(res => {
      hideLoading();

      if (res.success) {
        // ✅ ถ้าเสร็จสิ้น แสดง popup พร้อมเวลาที่ใช้ดำเนินการ
        if (status === 'completed' && res.processingTime) {
          Swal.fire({
            title: '✅ ดำเนินการเสร็จสิ้น!',
            html: `
              <div class="text-center">
                <p class="text-warm-600 mb-3">คำขอนี้ได้รับการดำเนินการเรียบร้อยแล้ว</p>
                <div class="bg-accent-muted rounded-lg p-4 inline-block">
                  <p class="text-sm text-accent mb-1">⏱️ ระยะเวลาดำเนินการ</p>
                  <p class="text-2xl font-bold text-accent">${res.processingTime.text}</p>
                </div>
              </div>
            `,
            icon: 'success',
            confirmButtonColor: '#16a34a',
            confirmButtonText: 'ตกลง'
          });
        } else {
          showToast(res.message, 'success');
        }

        showRequestDetail(currentRequestId);
        renderDocumentRequests();
      } else {
        showToast(res.message, 'error');
      }
    })
    .withFailureHandler(onFailure)
    .updateRequestStatus(currentRequestId, status, '', appState.currentUser.UserID);
}

function markRequestCompleted() {
  Swal.fire({
    title: 'ปิดคำขอเอกสาร?',
    text: 'ยืนยันว่าคำขอนี้ดำเนินการเสร็จสิ้นแล้ว',
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#16a34a',
    cancelButtonColor: '#6b7280',
    confirmButtonText: 'ยืนยัน เสร็จสิ้น',
    cancelButtonText: 'ยกเลิก'
  }).then(result => {
    if (result.isConfirmed) {
      updateRequestStatus('completed');
    }
  });
}
// Make deleteRequest global accessible if needed, or just define it here like others
function deleteRequest(requestId) {
  Swal.fire({
    title: 'ยืนยันการลบคำขอ?',
    text: "การลบนี้จะลบแค่ 'คำขอ' และ 'ข้อความสนทนา' เท่านั้น ไม่ได้ลบไฟล์ที่อัพโหลด ไฟล์ยังคงค้นหาได้ในหน้าแรก",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#d33',
    cancelButtonColor: '#6b6560',
    confirmButtonText: 'ลบคำขอ',
    cancelButtonText: 'ยกเลิก'
  }).then((result) => {
    if (result.isConfirmed) {
      showLoading();
      google.script.run
        .withSuccessHandler(res => {
          hideLoading();
          if (res.success) {
            showToast('ลบคำขอเรียบร้อยแล้ว', 'success');
            closeRequestDetailModal();
            // Refresh list
            renderDocumentRequests();
          } else {
            showToast(res.message, 'error');
          }
        })
        .withFailureHandler(onFailure)
        .deleteDocumentRequest(requestId, appState.currentUser.UserID);
    }
  });
}
document.body.addEventListener('click', e => {
  const approveBtn = e.target.closest('.approve-btn');
  const rejectBtn = e.target.closest('.reject-btn');

  // ✅ เมื่อกด “อนุมัติ”
  if (approveBtn) {
    // ✅ ตรวจสอบว่าล็อกอินอยู่หรือไม่
    if (!appState.currentUser || !appState.currentUser.UserID) {
      showToast('กรุณาเข้าสู่ระบบใหม่', 'error');
      navigate('home');
      return;
    }

    Swal.fire({
      title: 'ยืนยันการอนุมัติ?',
      text: 'ระบบจะลบไฟล์นี้ออกจากระบบถาวร',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'อนุมัติ',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#16a34a',
      cancelButtonColor: '#d33'
    }).then(result => {
      if (result.isConfirmed) {
        showLoading();
        google.script.run
          .withSuccessHandler(res => {
            hideLoading();
            showToast(res.message, res.success ? 'success' : 'error');

            if (res.success) {
              // ✅ โหลดข้อมูลทั้งหมดใหม่ เพื่อให้ตาราง home/group/admin อัปเดตทันที
              google.script.run
                .withSuccessHandler(onInitialDataSuccess)
                .getInitialData();
            }

            // ✅ โหลดตารางคำขอใหม่ทันที
            renderDeleteRequestsTable();
          })
          .withFailureHandler(onFailure)
          .approveDeleteRequest(approveBtn.dataset.id, appState.currentUser.UserID);
      }
    });
  }

  // ✅ เมื่อกด “ปฏิเสธ”
  if (rejectBtn) {
    // ✅ ตรวจสอบว่าล็อกอินอยู่หรือไม่
    if (!appState.currentUser || !appState.currentUser.UserID) {
      showToast('กรุณาเข้าสู่ระบบใหม่', 'error');
      navigate('home');
      return;
    }

    Swal.fire({
      title: 'ปฏิเสธคำขอนี้?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'ปฏิเสธ',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6'
    }).then(result => {
      if (result.isConfirmed) {
        showLoading();
        google.script.run
          .withSuccessHandler(res => {
            hideLoading();
            showToast(res.message, res.success ? 'success' : 'error');

            if (res.success) {
              // ✅ โหลดข้อมูลใหม่เช่นกัน (เพื่อรีเฟรชหน้า admin-files)
              google.script.run
                .withSuccessHandler(onInitialDataSuccess)
                .getInitialData();
            }

            renderDeleteRequestsTable();
          })
          .withFailureHandler(onFailure)
          .rejectDeleteRequest(rejectBtn.dataset.id, appState.currentUser.UserID);
      }
    });
  }
});

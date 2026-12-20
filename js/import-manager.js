// ============================================================
// ADMIN IMPORT SECTION (with user dropdown)
// ============================================================

function populateImportGroups() {
  const select = document.getElementById('import-group');
  if (!select) return;
  select.innerHTML = '<option value="">-- เลือกกลุ่มงาน --</option>';
  appState.allGroups.forEach(group => {
    select.innerHTML += `<option value="${group.GroupID}">${group.GroupName}</option>`;
  });
}

function populateImportUsers() {
  const select = document.getElementById('import-user');
  if (!select) return;
  const currentVal = select.value;
  select.innerHTML = '<option value="">-- เลือกผู้บันทึก --</option>';
  (appState.allUsers || []).forEach(user => {
    select.innerHTML += `<option value="${user.UserID}">${user.FullName} (${user.Role})</option>`;
  });

  const defaultDeptUser = (appState.allUsers || []).find(u => String(u.FullName || '').trim() === 'ฝ่ายบริหาร')
    || (appState.allUsers || []).find(u => String(u.FullName || '').includes('ฝ่ายบริหาร'));
  const lastUser = localStorage.getItem('datahub_last_import_user');

  // Auto-select user: current value > last selected > ฝ่ายบริหาร > logged-in user
  if (currentVal && (appState.allUsers || []).some(u => u.UserID === currentVal)) {
    select.value = currentVal;
  } else if (lastUser && (appState.allUsers || []).some(u => u.UserID === lastUser)) {
    select.value = lastUser;
  } else if (defaultDeptUser) {
    select.value = defaultDeptUser.UserID;
  } else if (appState.currentUser && (appState.allUsers || []).some(u => u.UserID === appState.currentUser.UserID)) {
    select.value = appState.currentUser.UserID;
  }

  const autoSelect = document.getElementById('auto-import-user');
  if (autoSelect) {
    const autoCurrentVal = autoSelect.value;
    autoSelect.innerHTML = '<option value="">-- ฝ่ายบริหาร (ค่าเริ่มต้น) --</option>';
    (appState.allUsers || []).forEach(user => {
      autoSelect.innerHTML += `<option value="${user.UserID}">${user.FullName} (${user.Role})</option>`;
    });
    if (autoCurrentVal && (appState.allUsers || []).some(u => String(u.UserID) === String(autoCurrentVal))) {
      autoSelect.value = autoCurrentVal;
    } else if (defaultDeptUser) {
      autoSelect.value = defaultDeptUser.UserID;
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  populateImportGroups();

  const importUserSelect = document.getElementById('import-user');
  if (importUserSelect) {
    importUserSelect.addEventListener('change', (e) => {
      if (e.target.value) {
        localStorage.setItem('datahub_last_import_user', e.target.value);
      }
    });
  }

  google.script.run
    .withSuccessHandler(response => {
      if (response.success) {
        appState.allUsers = response.data;
        populateImportUsers();
        // init theme here too if needed, but mostly from getInitialData
      }
    })
    .getUsers();
});



document.getElementById('import-form')?.addEventListener('submit', (e) => {
  e.preventDefault();

  const selectedCoopName = document.getElementById('import-coop-name').value.trim();
  const groupId = document.getElementById('import-group').value.trim();
  const userId = document.getElementById('import-user').value.trim();
  const folderUrl = document.getElementById('import-folder-url').value.trim();

  if (!selectedCoopName || !groupId || !userId || !folderUrl) {
    showToast('กรุณากรอกข้อมูลให้ครบทุกช่อง', 'warning');
    return;
  }

  const match = folderUrl.match(/[-\w]{25,}/);
  if (!match) {
    showToast('ลิงก์โฟลเดอร์ไม่ถูกต้อง', 'error');
    return;
  }

  const folderId = match[0];
  const selectedCoop = appState.allCoops.find(c => c.CoopName === selectedCoopName);
  const coopId = selectedCoop ? selectedCoop.CoopID : '';

  if (!coopId) {
    showToast('ไม่พบสหกรณ์ที่เลือก กรุณาเลือกชื่อจากรายการ', 'warning');
    return;
  }

  Swal.fire({
    title: 'ยืนยันการนำเข้า?',
    text: `ระบบจะนำเข้าไฟล์ทั้งหมดจากโฟลเดอร์ "${selectedCoopName}"`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#16a34a',
    cancelButtonColor: '#d33',
    confirmButtonText: 'ยืนยัน',
    cancelButtonText: 'ยกเลิก'
  }).then(result => {
    if (!result.isConfirmed) return;

    // สร้าง import session id (UUID)
    const importSessionId = ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c =>
      (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)
    );

    // UI: แสดง progress
    const progressContainer = document.getElementById('import-progress-container');
    const progressBar = document.getElementById('import-progress-bar');
    const progressText = document.getElementById('import-progress-text');
    const cancelBtn = document.getElementById('import-cancel-btn');
    progressContainer.classList.remove('hidden');
    progressContainer.classList.remove('hidden');
    // progressContainer.classList.add('hidden');    // ✅ ซ่อนตลอด -> ลบออกเพื่อให้แสดงผล
    cancelBtn.classList.add('hidden');
    progressBar.style.width = '0%';
    progressText.textContent = '0%';

    // showLoading(); // ❌ ปิด Loading เต็มจอ เพื่อให้เห็น Progress Bar

    // Polling function
    let pollInterval = null;
    function startPolling() {
      pollInterval = setInterval(() => {
        google.script.run
          .withSuccessHandler(val => {
            if (!val) return;
            // หากค่าเป็น ERROR:message
            if (typeof val === 'string' && val.indexOf('ERROR:') === 0) {
              clearInterval(pollInterval);
              hideLoading();
              progressText.textContent = 'Error';
              showToast('เกิดข้อผิดพลาดในการนำเข้า: ' + val.replace('ERROR:', ''), 'error');
              return;
            }
            const percent = parseInt(val, 10);
            if (!isNaN(percent)) {
              progressBar.style.width = percent + '%';
              progressText.textContent = percent + '%';
            }
            // ถ้าเป็น 100 ให้หยุด poll
            if (percent >= 100) {
              clearInterval(pollInterval);
              hideLoading();
              progressBar.style.width = '100%';
              progressText.textContent = '100%';
              // รีเฟรชข้อมูลที่หน้า
              google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
              showToast('นำเข้าจบแล้ว', 'success');
              // ซ่อน progress หลัง 1.5 วินาที
              setTimeout(() => {
                progressContainer.classList.add('hidden');
              }, 1500);
            }
          })
          .withFailureHandler(err => {
            // ถ้า poll เกิด error
            clearInterval(pollInterval);
            hideLoading();
            showToast('ไม่สามารถตรวจสอบสถานะได้', 'error');
            console.error(err);
          })
          .getImportProgress(importSessionId);
      }, 2000);
    }

    startImportBatch(groupId, folderId, userId, coopId, importSessionId);

    // เริ่ม poll ทันที
    startPolling();
  });
});



function renderImportLogs() {
  renderAutoImportSummaryLogs();
  const tbody = document.getElementById('import-logs-table-body');
  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-warm-500 text-sm">กำลังโหลดข้อมูล...</td></tr>`;

  google.script.run
    .withSuccessHandler(response => {
      hideLoading();
      if (!response || !response.success || !Array.isArray(response.data) || !response.data.length) {
        const msg = response && !response.success && response.message ? escapeHtml(response.message) : 'ไม่มีข้อมูล';
        const cls = response && !response.success ? 'text-brick' : 'text-warm-500';
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 ${cls} text-sm">${msg}</td></tr>`;
        return;
      }

      const coopMap = new Map();
      (appState.allCoops || []).forEach(c => {
        if (c && c.CoopID) coopMap.set(String(c.CoopID), c.CoopName || String(c.CoopID));
      });

      tbody.innerHTML = response.data.map(log => {
        const coopIdFromLog = String(log.CoopName || log.CoopID || '');
        const coopDisplayName = coopMap.get(coopIdFromLog) || coopIdFromLog || '-';
        const safeUrl = log.FolderUrl ? escapeHtml(String(log.FolderUrl)) : '';
        const linkHtml = safeUrl
          ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="text-accent hover:underline">เปิดโฟลเดอร์</a>`
          : '-';
        return `<tr>
  <td class="px-6 py-4 text-sm">${escapeHtml(coopDisplayName)}</td>
  <td class="px-6 py-4 text-sm">${escapeHtml(log.GroupName || '-')}</td>
  <td class="px-6 py-4 text-sm">${escapeHtml(log.UserName || '-')}</td>
  <td class="px-6 py-4 text-sm text-center">${escapeHtml(String(log.FileCount ?? 0))}</td>
  <td class="px-6 py-4 text-sm whitespace-nowrap">${escapeHtml(log.DateImported || '')}</td>
  <td class="px-6 py-4 text-sm">${linkHtml}</td>
 </tr>`;
      }).join('');
    })
    .withFailureHandler(err => {
      hideLoading();
      const errMsg = escapeHtml((err && err.message) || String(err || 'ไม่สามารถโหลดข้อมูลได้'));
      tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-brick text-sm">เกิดข้อผิดพลาด: ${errMsg}</td></tr>`;
    })
    .getImportLogs();
}

// ============================================================
// 🔍 Duplicate Check Functions (ตรวจสอบไฟล์ซ้ำก่อน Import)
// ============================================================

// เก็บผลตรวจสอบล่าสุดเพื่อใช้ตอน import
let lastDupCheckResult = null;

/**
 * Format ขนาดไฟล์เป็น human readable
 */
function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

/**
 * ดึงค่า form import (ใช้ร่วมกัน)
 */
function getImportFormValues() {
  const selectedCoopName = document.getElementById('import-coop-name').value.trim();
  const groupId = document.getElementById('import-group').value.trim();
  let userId = document.getElementById('import-user').value.trim();
  
  // Auto fallback to currentUser if empty
  if (!userId && appState.currentUser) {
    userId = appState.currentUser.UserID;
    const userSelect = document.getElementById('import-user');
    if (userSelect) userSelect.value = userId;
  }

  const folderUrl = document.getElementById('import-folder-url').value.trim();

  if (!selectedCoopName || !groupId || !userId || !folderUrl) {
    showToast('กรุณากรอกข้อมูลให้ครบทุกช่อง (รวมถึงผู้บันทึก)', 'warning');
    return null;
  }

  const match = folderUrl.match(/[-\w]{25,}/);
  if (!match) {
    showToast('ลิงก์โฟลเดอร์ไม่ถูกต้อง', 'error');
    return null;
  }

  const folderId = match[0];
  const selectedCoop = appState.allCoops.find(c => c.CoopName === selectedCoopName);
  const coopId = selectedCoop ? selectedCoop.CoopID : '';

  if (!coopId) {
    showToast('ไม่พบสหกรณ์ที่เลือก กรุณาเลือกชื่อจากรายการ', 'warning');
    return null;
  }

  return { selectedCoopName, groupId, userId, folderUrl, folderId, coopId };
}

/**
 * กดปุ่ม "ตรวจสอบไฟล์"
 */
function handleCheckDuplicates() {
  const formVals = getImportFormValues();
  if (!formVals) return;

  const btn = document.getElementById('check-duplicates-btn');
  btn.disabled = true;
  btn.innerHTML = '<svg class="animate-spin w-5 h-5" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg> กำลังตรวจสอบ...';

  google.script.run
    .withSuccessHandler(result => {
      btn.disabled = false;
      btn.innerHTML = '🔍 ตรวจสอบไฟล์';

      if (!result || !result.success) {
        showToast('ไม่สามารถตรวจสอบได้: ' + (result?.message || 'Unknown error'), 'error');
        return;
      }

      lastDupCheckResult = result;
      lastDupCheckResult._formVals = formVals;
      renderDupCheckResult(result);
    })
    .withFailureHandler(err => {
      btn.disabled = false;
      btn.innerHTML = '🔍 ตรวจสอบไฟล์';
      showToast('เกิดข้อผิดพลาด: ' + (err.message || err), 'error');
    })
    .checkImportDuplicates(formVals.folderId, formVals.coopId);
}

/**
 * แสดงผลตรวจสอบไฟล์ซ้ำ
 */
function renderDupCheckResult(result) {
  const container = document.getElementById('duplicate-check-result');
  container.classList.remove('hidden');

  // Summary
  const summary = document.getElementById('dup-check-summary');
  summary.innerHTML = `
    <span class="bg-white/20 px-3 py-1 rounded-full">📁 ทั้งหมด: ${result.totalInFolder} ไฟล์</span>
    <span class="bg-sage/60/30 px-3 py-1 rounded-full">🟢 ใหม่: ${result.totalNew}</span>
    ${result.totalUpdated > 0 ? `<span class="bg-orange-400/30 px-3 py-1 rounded-full">🔄 Version ใหม่: ${result.totalUpdated}</span>` : ''}
    <span class="bg-warning/30 px-3 py-1 rounded-full">🟡 มีอยู่แล้ว: ${result.totalExisting}</span>
  `;

  // Counts
  document.getElementById('dup-new-count').textContent = result.totalNew;
  document.getElementById('dup-updated-count').textContent = result.totalUpdated;
  document.getElementById('dup-existing-count').textContent = result.totalExisting;
  document.getElementById('btn-new-count').textContent = result.totalNew;
  document.getElementById('btn-replace-count').textContent = result.totalNew + result.totalUpdated;

  // Show/hide replace button
  const replaceBtn = document.getElementById('btn-import-new-replace');
  if (result.totalUpdated > 0) {
    replaceBtn.classList.remove('hidden');
  } else {
    replaceBtn.classList.add('hidden');
  }

  // Render new files table
  const newBody = document.getElementById('dup-new-body');
  if (result.newFiles.length === 0) {
    newBody.innerHTML = '<tr><td colspan="3" class="px-3 py-4 text-center text-warm-400">ไม่มีไฟล์ใหม่</td></tr>';
  } else {
    newBody.innerHTML = result.newFiles.map(f => `
      <tr class="border-b border-warm-100 hover:bg-sage/10/50">
        <td class="px-3 py-2 font-medium text-warm-800">${f.fileName}</td>
        <td class="px-3 py-2 text-warm-500">${f.typeName || '-'}</td>
        <td class="px-3 py-2 text-right text-warm-500">${formatFileSize(f.fileSize)}</td>
      </tr>
    `).join('');
  }

  // Render updated files table
  const updatedBody = document.getElementById('dup-updated-body');
  if (result.updatedFiles.length === 0) {
    updatedBody.innerHTML = '<tr><td colspan="4" class="px-3 py-4 text-center text-warm-400">ไม่มีไฟล์ที่ต้องแทนที่</td></tr>';
  } else {
    updatedBody.innerHTML = result.updatedFiles.map(f => `
      <tr class="border-b border-warm-100 hover:bg-warning/10/50">
        <td class="px-3 py-2 font-medium text-warm-800">${f.fileName}</td>
        <td class="px-3 py-2 text-warm-500">${f.typeName || '-'}</td>
        <td class="px-3 py-2 text-right text-warning font-medium">${formatFileSize(f.fileSize)}</td>
        <td class="px-3 py-2 text-warm-400 text-xs">${f.systemTitle || '-'}</td>
      </tr>
    `).join('');
  }

  // Render existing files table
  const existingBody = document.getElementById('dup-existing-body');
  if (result.existingFiles.length === 0) {
    existingBody.innerHTML = '<tr><td colspan="4" class="px-3 py-4 text-center text-warm-400">ไม่มีไฟล์ซ้ำ</td></tr>';
  } else {
    existingBody.innerHTML = result.existingFiles.map(f => `
      <tr class="border-b border-warm-100 hover:bg-warm-50">
        <td class="px-3 py-2 text-warm-600">${f.fileName}</td>
        <td class="px-3 py-2 text-warm-400">${f.typeName || '-'}</td>
        <td class="px-3 py-2 text-right text-warm-400">${formatFileSize(f.fileSize)}</td>
        <td class="px-3 py-2 text-center"><span class="bg-sage/10 text-sage px-2 py-0.5 rounded-full text-xs font-medium">✅ อัพแล้ว</span></td>
      </tr>
    `).join('');
  }

  // Switch to first tab
  switchDupTab('new');

  // Scroll to result
  container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/**
 * สลับ Tab ในผลตรวจสอบ
 */
function switchDupTab(tab) {
  // Hide all panels
  document.querySelectorAll('.dup-panel').forEach(p => p.classList.add('hidden'));
  // Reset all tab buttons
  document.querySelectorAll('.dup-tab-btn').forEach(b => {
    b.classList.remove('border-sage', 'text-sage', 'border-orange-500', 'text-warning', 'border-gray-500', 'text-warm-700');
    b.classList.add('border-transparent', 'text-warm-500');
  });

  // Show selected panel and style tab
  const panel = document.getElementById(`dup-panel-${tab}`);
  const tabBtn = document.getElementById(`dup-tab-${tab}`);
  if (panel) panel.classList.remove('hidden');
  if (tabBtn) {
    tabBtn.classList.remove('border-transparent', 'text-warm-500');
    const colors = { new: ['border-sage', 'text-sage'], updated: ['border-orange-500', 'text-warning'], existing: ['border-gray-500', 'text-warm-700'] };
    tabBtn.classList.add(...(colors[tab] || colors.new));
  }
}

/**
 * นำเข้าเฉพาะไฟล์ใหม่ (ข้ามไฟล์ซ้ำ + ไฟล์ที่ต้องแทนที่)
 */
function handleImportNewOnly() {
  if (!lastDupCheckResult || !lastDupCheckResult._formVals) {
    showToast('กรุณาตรวจสอบไฟล์ก่อน', 'warning');
    return;
  }

  if (lastDupCheckResult.totalNew === 0) {
    showToast('ไม่มีไฟล์ใหม่ที่จะนำเข้า', 'info');
    return;
  }

  const formVals = lastDupCheckResult._formVals;

  // สร้าง skip list (ไฟล์ที่มีอยู่แล้ว + ไฟล์ที่ต้องแทนที่)
  const skipList = [
    ...lastDupCheckResult.existingFiles.map(f => `${f.fileName}_${f.typeId || ''}`.toLowerCase()),
    ...lastDupCheckResult.updatedFiles.map(f => `${f.fileName}_${f.typeId || ''}`.toLowerCase())
  ];

  Swal.fire({
    title: 'ยืนยันนำเข้าเฉพาะไฟล์ใหม่?',
    html: `จะนำเข้า <strong>${lastDupCheckResult.totalNew}</strong> ไฟล์ใหม่<br>(ข้าม ${lastDupCheckResult.totalExisting + lastDupCheckResult.totalUpdated} ไฟล์ที่มีอยู่แล้ว)`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#16a34a',
    cancelButtonColor: '#d33',
    confirmButtonText: 'ยืนยัน',
    cancelButtonText: 'ยกเลิก'
  }).then(result => {
    if (!result.isConfirmed) return;
    closeDupCheckResult();
    startImportWithMode(formVals, 'new_only', skipList, []);
  });
}

/**
 * นำเข้าไฟล์ใหม่ + แทนที่ไฟล์ที่มี version ใหม่
 */
function handleImportNewAndReplace() {
  if (!lastDupCheckResult || !lastDupCheckResult._formVals) {
    showToast('กรุณาตรวจสอบไฟล์ก่อน', 'warning');
    return;
  }

  const formVals = lastDupCheckResult._formVals;

  // skip list = เฉพาะไฟล์ที่มีอยู่แล้ว (ซ้ำ 100%)
  const skipList = lastDupCheckResult.existingFiles.map(f => `${f.fileName}_${f.typeId || ''}`.toLowerCase());

  // replace list = ไฟล์ที่ต้องแทนที่
  const replaceList = lastDupCheckResult.updatedFiles.map(f => ({
    fileName: f.fileName,
    typeId: f.typeId,
    systemFileId: f.systemFileId,
    systemDriveFileId: f.systemDriveFileId
  }));

  Swal.fire({
    title: 'ยืนยันนำเข้า + แทนที่?',
    html: `จะนำเข้า <strong>${lastDupCheckResult.totalNew}</strong> ไฟล์ใหม่<br>และแทนที่ <strong>${lastDupCheckResult.totalUpdated}</strong> ไฟล์ด้วยเวอร์ชันใหม่<br><small class="text-warm-500">(ข้าม ${lastDupCheckResult.totalExisting} ไฟล์ที่เหมือนกันทุกประการ)</small>`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#f97316',
    cancelButtonColor: '#6b7280',
    confirmButtonText: 'ยืนยันแทนที่',
    cancelButtonText: 'ยกเลิก'
  }).then(result => {
    if (!result.isConfirmed) return;
    closeDupCheckResult();
    startImportWithMode(formVals, 'new_and_replace', skipList, replaceList);
  });
}

/**
 * เริ่ม Import ด้วย mode ที่กำหนด
 */
function startImportWithMode(formVals, importMode, skipFileNames, replaceFiles) {
  const importSessionId = ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c =>
    (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)
  );

  // UI: แสดง progress
  const progressContainer = document.getElementById('import-progress-container');
  const progressBar = document.getElementById('import-progress-bar');
  const progressText = document.getElementById('import-progress-text');
  progressContainer.classList.remove('hidden');
  progressBar.style.width = '0%';
  progressText.textContent = '0%';

  // Polling
  let pollInterval = setInterval(() => {
    google.script.run
      .withSuccessHandler(val => {
        if (!val) return;
        if (typeof val === 'string' && val.indexOf('ERROR:') === 0) {
          clearInterval(pollInterval);
          hideLoading();
          progressText.textContent = 'Error';
          showToast('เกิดข้อผิดพลาดในการนำเข้า: ' + val.replace('ERROR:', ''), 'error');
          return;
        }
        const percent = parseInt(val, 10);
        if (!isNaN(percent)) {
          progressBar.style.width = percent + '%';
          progressText.textContent = percent + '%';
        }
        if (percent >= 100) {
          clearInterval(pollInterval);
          hideLoading();
          progressBar.style.width = '100%';
          progressText.textContent = '100%';
          google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
          showToast('นำเข้าจบแล้ว', 'success');
          setTimeout(() => {
            progressContainer.classList.add('hidden');
          }, 1500);
        }
      })
      .withFailureHandler(err => {
        clearInterval(pollInterval);
        hideLoading();
        showToast('ไม่สามารถตรวจสอบสถานะได้', 'error');
      })
      .getImportProgress(importSessionId);
  }, 2000);

  startImportBatch(formVals.groupId, formVals.folderId, formVals.userId, formVals.coopId, importSessionId, 0, importMode, skipFileNames, replaceFiles);
}

/**
 * ปิดผลตรวจสอบ
 */
function closeDupCheckResult() {
  document.getElementById('duplicate-check-result').classList.add('hidden');
}


// ============================================================
// 🧩 Batch Import Function (แทน importFromDriveStructure เดิม)
// ============================================================
function startImportBatch(groupId, folderId, userId, coopId, importSessionId, startIndex = 0, importMode = 'all', skipFileNames = [], replaceFiles = []) {
  google.script.run
    .withSuccessHandler(res => {
      if (!res) {
        hideLoading();
        showToast('การนำเข้าเสร็จ (แต่ไม่พบผลลัพธ์จาก server)', 'info');
        return;
      }

      // ✅ อัปเดตแถบ progress UI
      if (res.percent !== undefined && res.percent !== null) {
        const progressBar = document.getElementById('import-progress-bar');
        const progressText = document.getElementById('import-progress-text');
        if (progressBar) progressBar.style.width = res.percent + '%';
        if (progressText) progressText.textContent = res.percent + '%';
      }

      if (res.done) {
        // ✅ เสร็จสมบูรณ์
        hideLoading();
        document.getElementById('import-progress-container').classList.add('hidden');
        google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
        const msg = res.replacedCount > 0 
          ? `นำเข้าจบแล้ว (แทนที่ ${res.replacedCount} ไฟล์)` 
          : 'นำเข้าจบแล้ว';
        showToast(msg, 'success');
      } else {
        // 🔁 ถ้ายังไม่จบ เรียก batch ถัดไป
        setTimeout(() => {
          startImportBatch(groupId, folderId, userId, coopId, importSessionId, res.nextIndex, importMode, skipFileNames, replaceFiles);
        }, 200);
      }
    })
    .withFailureHandler(err => {
      hideLoading();
      document.getElementById('import-progress-container').classList.add('hidden');
      showToast('เกิดข้อผิดพลาดในการนำเข้า: ' + (err.message || err), 'error');
      console.error(err);
    })
    // 🔧 เรียก Apps Script Function พร้อม params ใหม่
    .importFromDriveBatch(groupId, folderId, userId, coopId, importSessionId, startIndex, importMode, skipFileNames, replaceFiles);
}

document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('toggle-import-form');
  const formContainer = document.getElementById('import-form-container');
  if (toggleBtn && formContainer) {
    toggleBtn.addEventListener('click', () => {
      formContainer.classList.toggle('hidden');
      const isOpen = !formContainer.classList.contains('hidden');
      toggleBtn.textContent = isOpen
        ? '❌ ปิดฟอร์มนำเข้า'
        : '📂 เปิดฟอร์มนำเข้าไฟล์';
      if (isOpen && appState.currentUser && appState.currentUser.Role === 'admin') {
        loadAutoBulkImportSettings(true);
      }
    });
  }
});


// =================================================================
// BULK IMPORT FOR ALL COOPERATIVES
// =================================================================
let allCoopsDupCheckResults = [];
let lastFailedBulkCheckCoops = [];
let isBulkCheckingCancelled = false;

async function handleCheckAllCoops(customCoopsList = null) {
  // 1. ตรวจสอบผู้บันทึกก่อนเริ่มการตรวจสอบ เพื่อไม่ให้เสียเวลารอการตรวจสอบฟรีหากลืมเลือก
  const userSelect = document.getElementById('import-user');
  let userId = userSelect ? userSelect.value.trim() : '';

  if (!userId && appState.currentUser) {
    userId = appState.currentUser.UserID;
    if (userSelect) userSelect.value = userId;
  }

  if (!userId) {
    Swal.fire({
      icon: 'warning',
      title: 'กรุณาเลือกผู้บันทึก',
      text: 'โปรดเลือกผู้บันทึกข้อมูลก่อนเริ่มการตรวจสอบข้อมูลรวม เพื่อป้องกันการต้องตรวจสอบใหม่อีกครั้ง',
      confirmButtonText: 'ตกลง',
      confirmButtonColor: '#3085d6'
    }).then(() => {
      userSelect?.focus();
    });
    return;
  }

  // ถ้าส่ง customCoopsList เข้ามา (กรณี retry เฉพาะสหกรณ์ที่ผิดพลาด) ให้ตรวจเฉพาะชุดนั้น
  // ถ้าไม่ได้ส่ง ให้ตรวจทุกสหกรณ์ที่มีลิงก์ Google Drive
  const isRetryingFailedOnly = Array.isArray(customCoopsList) && customCoopsList.length > 0;
  const targetCoops = isRetryingFailedOnly 
    ? customCoopsList 
    : appState.allCoops.filter(c => c.FolderURL && c.FolderURL.trim() !== '');

  if (targetCoops.length === 0) {
    showToast(isRetryingFailedOnly ? 'ไม่มีรายการสหกรณ์ที่ต้องตรวจสอบซ้ำ' : 'ไม่พบสหกรณ์ที่มีการบันทึกลิงก์ Google Drive', 'warning');
    return;
  }

  const btn = document.getElementById('check-all-coops-btn');
  const originalHtml = btn ? btn.innerHTML : '📊 ตรวจสอบข้อมูลรวม';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> กำลังเตรียมตรวจ...';
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }

  // ถ้าเป็นการตรวจใหม่ทั้งหมด ให้เคลียร์ผลลัพธ์เก่า แต่ถ้าเป็นการ retry ให้เก็บของเดิมไว้
  if (!isRetryingFailedOnly) {
    allCoopsDupCheckResults = [];
  }
  lastFailedBulkCheckCoops = [];
  isBulkCheckingCancelled = false;

  let totalNew = allCoopsDupCheckResults.reduce((s, r) => s + (r.totalNew || 0), 0);
  let totalUpdated = allCoopsDupCheckResults.reduce((s, r) => s + (r.totalUpdated || 0), 0);
  let totalExisting = allCoopsDupCheckResults.reduce((s, r) => s + (r.totalExisting || 0), 0);
  let successCount = allCoopsDupCheckResults.length;
  let failedCoops = [];

  try {
    // ใช้ Swal.fire พร้อมแสดงข้อมูล Real-time และปุ่มหยุดชั่วคราว/ยกเลิก
    Swal.fire({
      title: isRetryingFailedOnly ? 'กำลังตรวจซ้ำสหกรณ์ที่ขัดข้อง...' : 'กำลังตรวจสอบข้อมูลรวม...',
      html: `
        <div class="text-left space-y-3 mt-2">
          <div class="flex items-center justify-between text-xs text-warm-600 font-medium">
            <span id="bulk-check-coop-name" class="font-bold text-warm-800 truncate max-w-[280px]">กำลังเตรียมการ...</span>
            <span id="bulk-check-pct">0%</span>
          </div>
          <div class="w-full bg-warm-200 rounded-full h-3 overflow-hidden">
            <div id="bulk-check-bar" class="bg-accent h-3 rounded-full transition-all duration-300" style="width: 0%"></div>
          </div>
          <div class="grid grid-cols-3 gap-2 text-center text-xs mt-3">
            <div class="bg-sage/10 border border-sage/20 rounded p-2">
              <span class="text-warm-500 block text-[11px]">ตรวจสำเร็จ</span>
              <span id="bulk-check-count-success" class="font-bold text-sage text-sm">${successCount}</span>
            </div>
            <div class="bg-amber-50 border border-amber-200 rounded p-2">
              <span class="text-warm-500 block text-[11px]">ไฟล์ใหม่/อัปเดต</span>
              <span id="bulk-check-count-files" class="font-bold text-amber-600 text-sm">${totalNew + totalUpdated}</span>
            </div>
            <div class="bg-brick/10 border border-brick/20 rounded p-2">
              <span class="text-warm-500 block text-[11px]">ขัดข้อง/ข้าม</span>
              <span id="bulk-check-count-failed" class="font-bold text-brick text-sm">0</span>
            </div>
          </div>
          <div id="bulk-check-status-log" class="text-[11px] text-warm-500 italic mt-2 truncate">เริ่มการตรวจสอบ...</div>
        </div>
      `,
      allowOutsideClick: false,
      allowEscapeKey: false,
      showConfirmButton: false,
      showCancelButton: true,
      cancelButtonText: '⏹️ หยุดการตรวจ (ข้อมูลที่ตรวจแล้วจะคงอยู่)',
      cancelButtonColor: '#9c948c'
    }).then((result) => {
      if (result.dismiss === Swal.DismissReason.cancel) {
        isBulkCheckingCancelled = true;
      }
    });

    for (let i = 0; i < targetCoops.length; i++) {
      if (isBulkCheckingCancelled) {
        console.warn('[Bulk Check] User cancelled bulk check');
        break;
      }

      const coop = targetCoops[i];
      const progressPct = Math.round(((i) / targetCoops.length) * 100);

      // อัปเดตข้อความบนปุ่มแบบ Real-time เสมอ ผู้ใช้จะเห็นทันทีว่าทำงานอยู่
      if (btn) {
        btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> ตรวจ [${i + 1}/${targetCoops.length}]...`;
        if (typeof lucide !== 'undefined') lucide.createIcons();
      }

      // อัปเดต UI Real-time ใน Modal (ถ้ายังเปิดอยู่)
      const coopNameEl = document.getElementById('bulk-check-coop-name');
      const pctEl = document.getElementById('bulk-check-pct');
      const barEl = document.getElementById('bulk-check-bar');
      const logEl = document.getElementById('bulk-check-status-log');
      const successEl = document.getElementById('bulk-check-count-success');
      const filesEl = document.getElementById('bulk-check-count-files');
      const failedEl = document.getElementById('bulk-check-count-failed');

      if (coopNameEl) coopNameEl.textContent = `[${i + 1}/${targetCoops.length}] ${coop.CoopName}`;
      if (pctEl) pctEl.textContent = `${progressPct}%`;
      if (barEl) barEl.style.width = `${progressPct}%`;
      if (logEl) logEl.textContent = `กำลังตรวจ: ${coop.CoopName}`;

      // ดึง Drive Folder ID ด้วย Regex ที่รองรับทุกรูปแบบ URL รวมถึง trailing slash และ query params
      let folderId = "";
      if (coop.FolderURL) {
        const match = coop.FolderURL.match(/[-\w]{25,}/);
        if (match) {
          folderId = match[0];
        }
      }

      if (!folderId) {
        console.warn('[Bulk Check] Invalid URL for coop', coop.CoopName, coop.FolderURL);
        failedCoops.push({ coop: coop, reason: 'ไม่พบ ID โฟลเดอร์ Google Drive ที่ถูกต้อง' });
        if (failedEl) failedEl.textContent = failedCoops.length;
        continue; 
      }

      console.log(`[Bulk Check ${i + 1}/${targetCoops.length}] กำลังตรวจ: ${coop.CoopName} (Folder ID: ${folderId})`);

      let coopResult = null;
      let lastErrReason = '';

      try {
        const result = await new Promise((resolve, reject) => {
          google.script.run
            .withSuccessHandler(resolve)
            .withFailureHandler(reject)
            .checkImportDuplicates(folderId, coop.CoopID);
        });

        if (result && result.success) {
          coopResult = result;
        } else {
          lastErrReason = result?.message || 'การตอบกลับจากเซิร์ฟเวอร์ไม่สมบูรณ์';
        }
      } catch (err) {
        lastErrReason = err?.message || String(err);
      }

      if (coopResult) {
        coopResult.coop = coop; 
        coopResult.folderId = folderId;

        // ลบผลลัพธ์เก่าของสหกรณ์นี้ออกถ้าเป็นการ retry
        const existingIdx = allCoopsDupCheckResults.findIndex(r => String(r.coop.CoopID) === String(coop.CoopID));
        if (existingIdx !== -1) {
          allCoopsDupCheckResults[existingIdx] = coopResult;
        } else {
          allCoopsDupCheckResults.push(coopResult);
        }

        // Recalculate totals
        totalNew = allCoopsDupCheckResults.reduce((s, r) => s + (r.totalNew || 0), 0);
        totalUpdated = allCoopsDupCheckResults.reduce((s, r) => s + (r.totalUpdated || 0), 0);
        totalExisting = allCoopsDupCheckResults.reduce((s, r) => s + (r.totalExisting || 0), 0);
        successCount = allCoopsDupCheckResults.length;

        if (successEl) successEl.textContent = successCount;
        if (filesEl) filesEl.textContent = totalNew + totalUpdated;
      } else {
        console.error('[Bulk Check] Error checking coop', coop.CoopName, lastErrReason);
        failedCoops.push({ coop: coop, folderId: folderId, reason: lastErrReason });
        if (failedEl) failedEl.textContent = failedCoops.length;
      }

      // เว้นวรรค 350ms ระหว่างสหกรณ์เพื่อไม่ให้เกิน Quota ของ Google Apps Script / Drive
      await new Promise(r => setTimeout(r, 350));
    }

    lastFailedBulkCheckCoops = failedCoops;

    // แสดงปุ่มนำเข้าข้อมูลรวมถ้ามีผลการตรวจสอบอย่างน้อย 1 สหกรณ์
    const importAllBtn = document.getElementById('import-all-coops-btn');
    if (allCoopsDupCheckResults.length > 0 && importAllBtn) {
      importAllBtn.style.display = 'flex';
    }

    // แสดงสรุปผลลัพธ์สุดท้าย
    if (allCoopsDupCheckResults.length > 0) {
      let fileListHtml = '';
      if (totalNew > 0 || totalUpdated > 0) {
        fileListHtml += `<div class="mt-4 max-h-56 overflow-y-auto border border-warm-200 rounded p-3 text-sm text-warm-700 bg-warm-50 space-y-3">`;
        allCoopsDupCheckResults.forEach(res => {
          if (res.totalNew > 0 || res.totalUpdated > 0) {
            fileListHtml += `<div>`;
            fileListHtml += `<p class="font-bold text-warm-700 border-b border-warm-200 mb-1 pb-1">${res.coop.CoopName}</p>`;
            if (res.totalNew > 0) {
              res.newFiles.forEach(f => {
                fileListHtml += `<p class="text-sage truncate ml-2">🟢 [ใหม่] ${f.fileName}</p>`;
              });
            }
            if (res.totalUpdated > 0) {
              res.updatedFiles.forEach(f => {
                fileListHtml += `<p class="text-warning truncate ml-2">🔄 [อัปเดต] ${f.fileName}</p>`;
              });
            }
            fileListHtml += `</div>`;
          }
        });
        fileListHtml += `</div>`;
      }

      let failedNoticeHtml = '';
      if (failedCoops.length > 0) {
        failedNoticeHtml = `
          <div class="mt-3 p-3 bg-brick/10 border border-brick/20 rounded-md text-left text-xs">
            <div class="flex items-center justify-between font-bold text-brick mb-1">
              <span>⚠️ ตรวจไม่สำเร็จ ${failedCoops.length} สหกรณ์ (ระบบข้ามให้อัตโนมัติ):</span>
            </div>
            <ul class="list-disc pl-4 text-warm-600 space-y-0.5 max-h-24 overflow-y-auto">
              ${failedCoops.map(f => `<li><strong>${f.coop.CoopName}</strong>: <span class="text-warm-500">${f.reason || 'เชื่อมต่อไม่ได้'}</span></li>`).join('')}
            </ul>
          </div>
        `;
      }

      const dialogButtons = {
        confirmButtonText: '🚀 นำเข้าทั้งหมดเดี๋ยวนี้',
        showDenyButton: failedCoops.length > 0,
        denyButtonText: `🔄 ลองตรวจเฉพาะ ${failedCoops.length} สหกรณ์ที่ขัดข้องอีกครั้ง`,
        denyButtonColor: '#c27b53',
        showCancelButton: true,
        cancelButtonText: 'ปิด'
      };

      Swal.fire({
        title: isBulkCheckingCancelled ? 'ผลการตรวจสอบ (หยุดก่อนกำหนด)' : 'ผลการตรวจสอบข้อมูลรวม',
        width: '640px',
        html: `
          <div class="text-left space-y-2 mt-2">
            <p>ตรวจสอบสำเร็จ: <b>${allCoopsDupCheckResults.length}</b> สหกรณ์</p>
            <p class="text-sage">🟢 ไฟล์ใหม่พร้อมนำเข้า: <b>${totalNew}</b> ไฟล์</p>
            <p class="text-warning">🔄 ไฟล์ที่ต้องอัปเดต: <b>${totalUpdated}</b> ไฟล์</p>
            <p class="text-warm-500">⚪ ไฟล์ที่มีอยู่แล้ว (ซ้ำ): <b>${totalExisting}</b> ไฟล์</p>
          </div>
          ${fileListHtml}
          ${failedNoticeHtml}
        `,
        icon: failedCoops.length > 0 ? 'warning' : 'success',
        ...dialogButtons
      }).then((result) => {
        if (result.isConfirmed) {
          setTimeout(() => {
            startBulkImportAllCoops();
          }, 300);
        } else if (result.isDenied) {
          setTimeout(() => {
            handleCheckAllCoops(failedCoops.map(f => f.coop));
          }, 300);
        }
      });
    } else {
      // กรณีไม่มีสหกรณ์ใดตรวจผ่านเลย
      let failedNoticeHtml = '';
      if (failedCoops.length > 0) {
        failedNoticeHtml = `
          <div class="mt-3 p-3 bg-brick/10 border border-brick/20 rounded-md text-left text-xs">
            <p class="font-bold text-brick mb-1">สาเหตุที่ตรวจไม่สำเร็จ:</p>
            <ul class="list-disc pl-4 text-warm-600 space-y-0.5 max-h-36 overflow-y-auto">
              ${failedCoops.map(f => `<li><strong>${f.coop.CoopName}</strong>: <span class="text-warm-500">${f.reason || 'เชื่อมต่อไม่ได้'}</span></li>`).join('')}
            </ul>
          </div>
        `;
      }

      Swal.fire({
        title: 'การตรวจสอบไม่สำเร็จ',
        html: `
          <p class="text-sm text-warm-600">ไม่สามารถตรวจสอบไฟล์จากสหกรณ์ใดได้เลย กรุณาตรวจสอบสิทธิ์การเข้าถึง Google Drive หรือลองใหม่อีกครั้ง</p>
          ${failedNoticeHtml}
        `,
        icon: 'error',
        showCancelButton: true,
        confirmButtonText: '🔄 ลองใหม่อีกครั้ง',
        cancelButtonText: 'ปิด'
      }).then((res) => {
        if (res.isConfirmed) {
          handleCheckAllCoops();
        }
      });
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalHtml;
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }
}

async function startBulkImportAllCoops() {
  if (!allCoopsDupCheckResults || allCoopsDupCheckResults.length === 0) return;
  
  let userId = document.getElementById('import-user')?.value?.trim();
  if (!userId && appState.currentUser) {
    userId = appState.currentUser.UserID;
    if (document.getElementById('import-user')) {
      document.getElementById('import-user').value = userId;
    }
  }

  // ถ้ายังไม่มีผู้บันทึก ให้เด้งกล่องเลือกผู้บันทึกทันที เพื่อไม่ต้องรันตรวจใหม่
  if (!userId) {
    const userOptions = (appState.allUsers || []).map(u => 
      `<option value="${u.UserID}">${u.FullName} (${u.Role})</option>`
    ).join('');

    const { value: selectedUserId } = await Swal.fire({
      title: 'เลือกผู้บันทึก',
      html: `
        <p class="text-sm text-warm-600 mb-3 text-left">กรุณาระบุผู้บันทึกเพื่อนำเข้าไฟล์เข้าสู่ระบบ:</p>
        <select id="swal-bulk-import-user" class="border border-warm-200 rounded-md w-full px-3 py-2 text-sm focus:ring-accent focus:border-accent">
          <option value="">-- เลือกผู้บันทึก --</option>
          ${userOptions}
        </select>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'ดำเนินการนำเข้าต่อ',
      cancelButtonText: 'ยกเลิก',
      preConfirm: () => {
        const val = document.getElementById('swal-bulk-import-user').value;
        if (!val) {
          Swal.showValidationMessage('กรุณาเลือกผู้บันทึกก่อนดำเนินการ');
          return false;
        }
        return val;
      }
    });

    if (!selectedUserId) {
      const importAllBtn = document.getElementById('import-all-coops-btn');
      if (importAllBtn) importAllBtn.style.display = 'flex';
      return;
    }

    userId = selectedUserId;
    if (document.getElementById('import-user')) {
      document.getElementById('import-user').value = userId;
    }
    localStorage.setItem('datahub_last_import_user', userId);
  }

  document.getElementById('import-all-coops-btn').style.display = 'none';

  const coopsToImport = allCoopsDupCheckResults.filter(r => r.totalNew > 0 || r.totalUpdated > 0);
  
  if (coopsToImport.length === 0) {
    Swal.fire('เสร็จสิ้น', 'ไม่มีไฟล์ใหม่ให้ต้องนำเข้า', 'success');
    return;
  }

  Swal.fire({
    title: 'กำลังนำเข้าข้อมูลรวม...',
    html: `
      <div id="bulk-import-status" class="text-left text-sm mb-4">เตรียมการ...</div>
      <div class="w-full bg-warm-200 rounded-full h-4 mb-2">
        <div id="bulk-import-progress-bar" class="bg-accent h-4 rounded-md transition-all duration-300" style="width: 0%"></div>
      </div>
      <div id="bulk-import-progress-text" class="text-sm text-warm-600 font-medium text-center">0%</div>
    `,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false
  });

  let totalCoops = coopsToImport.length;
  let totalFilesToProcess = coopsToImport.reduce((sum, r) => sum + r.totalNew + r.totalUpdated, 0);

  for (let i = 0; i < totalCoops; i++) {
    const result = coopsToImport[i];
    const coop = result.coop;
    
    const sessionId = 'bulk_' + new Date().getTime() + '_' + i;
    let startIndex = 0;
    let isDone = false;
    
    // สร้าง skip list ในรูปแบบ key = "fileName_typeId" (ตรงตามที่ Backend คาดหวัง)
    const skipFileNames = result.existingFiles.map(f => `${f.fileName}_${f.typeId || ''}`.toLowerCase());
    
    // ส่ง replaceFiles เป็น object ที่มีข้อมูลครบ
    const replaceFiles = result.updatedFiles.map(f => ({
      fileName: f.fileName,
      typeId: f.typeId,
      systemFileId: f.systemFileId,
      systemDriveFileId: f.systemDriveFileId
    }));

    document.getElementById('bulk-import-status').innerHTML = `
      กำลังนำเข้าสหกรณ์ที่ ${i+1}/${totalCoops}:<br>
      <b>${coop.CoopName}</b>
    `;

    while (!isDone) {
      let batchSuccess = false;
      let retryBatchCount = 0;

      while (!batchSuccess && retryBatchCount < 3) {
        try {
          const importRes = await new Promise((resolve, reject) => {
            google.script.run
              .withSuccessHandler(resolve)
              .withFailureHandler(reject)
              .importFromDriveBatch(
                coop.GroupID,
                result.folderId,
                userId,
                coop.CoopID,
                sessionId,
                startIndex,
                'new_and_replace', 
                skipFileNames,
                replaceFiles
              );
          });

          if (importRes && importRes.success) {
            startIndex = importRes.nextIndex;
            isDone = importRes.done;
            
            let coopPct = importRes.percent || 0;
            if (isDone) coopPct = 100;
            
            let pct = Math.min(100, Math.round(((i * 100) + coopPct) / totalCoops));
            
            document.getElementById('bulk-import-progress-bar').style.width = `${pct}%`;
            document.getElementById('bulk-import-progress-text').textContent = `${pct}%`;
            batchSuccess = true;
          } else {
            retryBatchCount++;
            console.warn(`[Bulk Import] Batch error (${coop.CoopName}), retrying attempt ${retryBatchCount}...`, importRes);
            if (retryBatchCount < 3) await new Promise(r => setTimeout(r, 2000));
          }
        } catch (err) {
          retryBatchCount++;
          console.warn(`[Bulk Import] Network error (${coop.CoopName}), retrying attempt ${retryBatchCount}...`, err);
          if (retryBatchCount < 3) await new Promise(r => setTimeout(r, 2000));
        }
      }

      if (!batchSuccess) {
        console.error(`[Bulk Import] Failed to process batch for ${coop.CoopName} after 3 attempts, moving to next coop.`);
        isDone = true;
      }
    }
  }

  Swal.fire({
    title: 'นำเข้าข้อมูลรวมสำเร็จ! 🎉',
    text: `นำเข้าไฟล์ใหม่และอัปเดตไฟล์ ทั้งหมด ${totalFilesToProcess} ไฟล์ จาก ${totalCoops} สหกรณ์ เรียบร้อยแล้ว`,
    icon: 'success'
  }).then(() => {
    google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
  });
}

// =================================================================
// AUTO BULK IMPORT SETTINGS & SUMMARY LOGS (Server-side Trigger)
// =================================================================
function loadAutoBulkImportSettings(silent = false) {
  if (!appState.currentUser || appState.currentUser.Role !== 'admin') return;
  const badgeEl = document.getElementById('auto-import-status-badge');
  const liveEl = document.getElementById('auto-import-live-status');
  if (badgeEl && !silent) {
    badgeEl.className = 'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-warm-100 text-warm-600';
    badgeEl.textContent = 'กำลังโหลดสถานะ...';
  }

  google.script.run
    .withSuccessHandler(res => {
      if (!res || !res.success) {
        if (liveEl) {
          liveEl.innerHTML = `<span class="text-brick">ไม่สามารถโหลดสถานะได้: ${escapeHtml((res && res.message) || 'ไม่ทราบสาเหตุ')}</span>`;
        }
        if (badgeEl) {
          badgeEl.className = 'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-brick/10 text-brick';
          badgeEl.textContent = 'โหลดสถานะไม่สำเร็จ';
        }
        return;
      }

      const { config, activeTriggerExists, isRunning, runningState, lastRun } = res.data || {};
      const enabledEl = document.getElementById('auto-import-enabled');
      const intervalEl = document.getElementById('auto-import-interval');
      const hourEl = document.getElementById('auto-import-hour');
      const userEl = document.getElementById('auto-import-user');
      const runNowBtn = document.getElementById('auto-import-run-now-btn');

      if (enabledEl && config) enabledEl.checked = !!config.enabled;
      if (intervalEl && config && config.intervalDays) {
        const valStr = String(config.intervalDays);
        if (!Array.from(intervalEl.options).some(opt => opt.value === valStr)) {
          const customOpt = document.createElement('option');
          customOpt.value = valStr;
          customOpt.textContent = `ทุก ${valStr} วัน`;
          intervalEl.appendChild(customOpt);
        }
        intervalEl.value = valStr;
      }
      if (hourEl && config && typeof config.runHour !== 'undefined') {
        hourEl.value = String(config.runHour);
      }
      if (userEl && config) {
        const defaultDeptUser = (appState.allUsers || []).find(u => String(u.FullName || '').trim() === 'ฝ่ายบริหาร')
          || (appState.allUsers || []).find(u => String(u.FullName || '').includes('ฝ่ายบริหาร'));
        if (config.userId && Array.from(userEl.options).some(opt => String(opt.value) === String(config.userId))) {
          userEl.value = String(config.userId);
        } else if (defaultDeptUser && Array.from(userEl.options).some(opt => String(opt.value) === String(defaultDeptUser.UserID))) {
          userEl.value = String(defaultDeptUser.UserID);
        } else {
          userEl.value = '';
        }
      }

      if (runNowBtn) runNowBtn.disabled = !!isRunning;

      if (badgeEl) {
        if (isRunning) {
          badgeEl.className = 'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800';
          badgeEl.textContent = '⏳ กำลังทำงานเบื้องหลัง';
        } else if (config && config.enabled && activeTriggerExists) {
          badgeEl.className = 'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-sage/20 text-sage';
          badgeEl.textContent = `🟢 เปิดใช้งาน (ทุก ${config.intervalDays} วัน เวลา ${String(config.runHour).padStart(2, '0')}:00 น.)`;
        } else if (config && config.enabled && !activeTriggerExists) {
          badgeEl.className = 'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800';
          badgeEl.textContent = '⚠️ ยังไม่พบ Trigger (กดบันทึกอีกครั้ง)';
        } else {
          badgeEl.className = 'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-warm-100 text-warm-600';
          badgeEl.textContent = '⚪ ปิดใช้งานอยู่';
        }
      }

      if (liveEl) {
        if (isRunning && runningState) {
          liveEl.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="font-semibold text-amber-800">กำลังตรวจสอบและนำเข้าเบื้องหลัง (${runningState.triggerType === 'manual' ? 'สั่งรันเอง' : 'ตามตาราง'})</p>
                <p class="text-warm-600 mt-0.5">
                  เริ่มเมื่อ: ${escapeHtml(runningState.startedAt || '-')} |
                  ตรวจแล้ว: <b>${runningState.checkedCoops || 0}/${runningState.totalCoops || 0}</b> สหกรณ์ |
                  ไฟล์ใหม่: <b>${runningState.newFiles || 0}</b> |
                  อัปเดต: <b>${runningState.updatedFiles || 0}</b>${runningState.failedCount ? ` | ขัดข้อง: <b class="text-brick">${runningState.failedCount}</b>` : ''}
                </p>
              </div>
              <button type="button" onclick="cancelAutoBulkImportRun()"
                class="bg-brick/10 text-brick border border-brick/20 px-3 py-1.5 rounded-md text-xs font-medium hover:bg-brick/20 transition-colors">
                ⏹️ หยุดรอบนี้
              </button>
            </div>
          `;
        } else if (lastRun) {
          const statusMap = {
            completed: { label: 'สำเร็จ', cls: 'text-sage' },
            completed_with_errors: { label: 'สำเร็จ (มีบางรายการขัดข้อง)', cls: 'text-amber-700' },
            failed: { label: 'ล้มเหลว', cls: 'text-brick' },
            cancelled: { label: 'ยกเลิก', cls: 'text-warm-500' }
          };
          const st = statusMap[lastRun.Status] || { label: lastRun.Status || '-', cls: 'text-warm-600' };
          liveEl.innerHTML = `
            <div>
              <span class="font-semibold text-warm-700">ผลรันล่าสุด:</span>
              <span class="font-semibold ${st.cls}">${escapeHtml(st.label)}</span>
              <span class="text-warm-500"> (${escapeHtml(lastRun.FinishedAt || lastRun.StartedAt || '-')})</span>
              <p class="text-warm-600 mt-1">${escapeHtml(lastRun.Summary || '-')}</p>
            </div>
          `;
        } else {
          liveEl.innerHTML = '<span class="text-warm-500">ยังไม่มีประวัติการรันตรวจสอบและนำเข้าข้อมูลรวมอัตโนมัติ</span>';
        }
      }
    })
    .withFailureHandler(err => {
      if (liveEl) {
        liveEl.innerHTML = `<span class="text-brick">ไม่สามารถเชื่อมต่อเพื่อโหลดสถานะได้: ${escapeHtml((err && err.message) || String(err))}</span>`;
      }
      if (!silent) showToast('ไม่สามารถโหลดสถานะ Auto Import ได้', 'error');
    })
    .getAutoBulkImportSettings(appState.currentUser.UserID);
}

function saveAutoBulkImportConfig() {
  if (!appState.currentUser || appState.currentUser.Role !== 'admin') return;
  const settings = {
    enabled: !!document.getElementById('auto-import-enabled')?.checked,
    intervalDays: parseInt(document.getElementById('auto-import-interval')?.value || '3', 10),
    runHour: parseInt(document.getElementById('auto-import-hour')?.value || '2', 10),
    userId: document.getElementById('auto-import-user')?.value || ''
  };

  const saveBtn = document.getElementById('auto-import-save-btn');
  const originalText = saveBtn ? saveBtn.innerHTML : '';
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = 'กำลังบันทึก...';
  }

  google.script.run
    .withSuccessHandler(res => {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = originalText;
      }
      if (res && res.success) {
        showToast(res.message || 'บันทึกการตั้งค่าเรียบร้อยแล้ว', 'success');
        loadAutoBulkImportSettings(true);
      } else {
        Swal.fire('ไม่สำเร็จ', (res && res.message) || 'ไม่สามารถบันทึกการตั้งค่าได้', 'error');
      }
    })
    .withFailureHandler(err => {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = originalText;
      }
      Swal.fire('เกิดข้อผิดพลาด', (err && err.message) || String(err), 'error');
    })
    .saveAutoBulkImportSettings(settings, appState.currentUser.UserID);
}

function runAutoBulkImportNow() {
  if (!appState.currentUser || appState.currentUser.Role !== 'admin') return;
  Swal.fire({
    title: 'สั่งรันตรวจสอบและนำเข้าอัตโนมัติ?',
    text: 'ระบบจะทำงานเบื้องหลังบนเซิร์ฟเวอร์ (เพิ่มไฟล์ใหม่ + แทนที่เวอร์ชันใหม่) และสรุปผลลง Log โดยคุณสามารถปิดหน้าเว็บได้',
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: '▶️ เริ่มทำงานเลย',
    cancelButtonText: 'ยกเลิก'
  }).then(result => {
    if (!result.isConfirmed) return;
    google.script.run
      .withSuccessHandler(res => {
        if (res && res.success) {
          Swal.fire('เริ่มทำงานแล้ว', res.message || 'ระบบเริ่มตรวจสอบและนำเข้าเบื้องหลังแล้ว', 'success');
          loadAutoBulkImportSettings(true);
        } else {
          Swal.fire('ไม่สามารถเริ่มทำงานได้', (res && res.message) || 'กรุณาลองใหม่อีกครั้ง', 'warning');
        }
      })
      .withFailureHandler(err => {
        Swal.fire('เกิดข้อผิดพลาด', (err && err.message) || String(err), 'error');
      })
      .triggerAutoBulkImportNow(appState.currentUser.UserID);
  });
}

function cancelAutoBulkImportRun() {
  if (!appState.currentUser || appState.currentUser.Role !== 'admin') return;
  Swal.fire({
    title: 'หยุดรอบการทำงานอัตโนมัติ?',
    text: 'รายการที่นำเข้าแล้วจะยังคงอยู่ และระบบจะบันทึกสรุปเท่าที่ดำเนินการเสร็จลง Log',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: '⏹️ ยืนยันหยุด',
    confirmButtonColor: '#b45348',
    cancelButtonText: 'ยกเลิก'
  }).then(result => {
    if (!result.isConfirmed) return;
    google.script.run
      .withSuccessHandler(res => {
        if (res && res.success) {
          showToast(res.message || 'หยุดการทำงานแล้ว', 'success');
          loadAutoBulkImportSettings(true);
        } else {
          Swal.fire('ไม่สำเร็จ', (res && res.message) || 'ไม่สามารถหยุดรอบนี้ได้', 'error');
        }
      })
      .withFailureHandler(err => {
        Swal.fire('เกิดข้อผิดพลาด', (err && err.message) || String(err), 'error');
      })
      .cancelAutoBulkImport(appState.currentUser.UserID);
  });
}

function renderAutoImportSummaryLogs() {
  const tbody = document.getElementById('auto-import-logs-table-body');
  if (!tbody) return;
  if (!appState.currentUser || appState.currentUser.Role !== 'admin') {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-warm-500 text-sm">เฉพาะผู้ดูแลระบบเท่านั้น</td></tr>';
    return;
  }

  tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-warm-500 text-sm">กำลังโหลดข้อมูล...</td></tr>';

  google.script.run
    .withSuccessHandler(res => {
      if (!res || !res.success) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-brick text-sm">${escapeHtml((res && res.message) || 'ไม่สามารถโหลด Log สรุปอัตโนมัติได้')}</td></tr>`;
        return;
      }
      const rows = res.data || [];
      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center py-6 text-warm-500 text-sm">ยังไม่มีประวัติการรันอัตโนมัติ</td></tr>';
        return;
      }

      const statusBadges = {
        completed: '<span class="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-sage/20 text-sage">สำเร็จ</span>',
        completed_with_errors: '<span class="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">สำเร็จ (มีข้อขัดข้อง)</span>',
        failed: '<span class="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-brick/10 text-brick">ล้มเหลว</span>',
        cancelled: '<span class="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-warm-100 text-warm-600">ยกเลิก</span>'
      };

      tbody.innerHTML = rows.map(log => {
        const triggerLabel = log.TriggerType === 'manual' ? 'สั่งรันเอง' : 'ตามตาราง';
        const badgeHtml = statusBadges[log.Status] || `<span class="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-warm-100 text-warm-600">${escapeHtml(log.Status || '-')}</span>`;
        return `
          <tr class="hover:bg-warm-50/50">
            <td class="px-4 py-3 text-xs text-warm-700 whitespace-nowrap">
              <div>เริ่ม: ${escapeHtml(log.StartedAt || '-')}</div>
              <div class="text-warm-500">เสร็จ: ${escapeHtml(log.FinishedAt || '-')}</div>
            </td>
            <td class="px-4 py-3 text-xs text-warm-700 whitespace-nowrap">${triggerLabel}</td>
            <td class="px-4 py-3 text-xs whitespace-nowrap">${badgeHtml}</td>
            <td class="px-4 py-3 text-xs text-warm-700 whitespace-nowrap">
              <div>ตรวจ: <b>${escapeHtml(String(log.CheckedCoops ?? 0))}/${escapeHtml(String(log.TotalCoops ?? 0))}</b></div>
              <div class="text-warm-500">นำเข้า: ${escapeHtml(String(log.ImportedCoops ?? 0))}${Number(log.FailedCoops) > 0 ? ` | ขัดข้อง: <span class="text-brick font-medium">${escapeHtml(String(log.FailedCoops))}</span>` : ''}</div>
            </td>
            <td class="px-4 py-3 text-xs text-warm-700 whitespace-nowrap">
              <span class="text-sage font-medium">🟢 ${escapeHtml(String(log.NewFiles ?? 0))}</span> ·
              <span class="text-warning font-medium">🔄 ${escapeHtml(String(log.UpdatedFiles ?? 0))}</span> ·
              <span class="text-warm-500">⚪ ${escapeHtml(String(log.ExistingFiles ?? 0))}</span>
            </td>
            <td class="px-4 py-3 text-xs text-warm-700 whitespace-nowrap">${escapeHtml(log.UserName || '-')}</td>
            <td class="px-4 py-3 text-xs text-warm-600 max-w-md">${escapeHtml(log.Summary || '-')}</td>
          </tr>
        `;
      }).join('');
    })
    .withFailureHandler(err => {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-brick text-sm">${escapeHtml((err && err.message) || String(err))}</td></tr>`;
    })
    .getAutoBulkImportLogs(appState.currentUser.UserID, 50);
}

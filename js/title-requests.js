// =================================================================
// =================================================================
// ✅ TITLE EDIT REQUEST FUNCTIONS (ระบบเสนอแก้ไขชื่อเรื่อง)
// =================================================================

/**
 * อัปเดตข้อมูลพรีวิวของจริงใน Modal แบบเรียลไทม์ (Live Preview)
 */
function updateEditTitleLivePreview() {
  const titleVal = document.getElementById('edit-title-new').value.trim();
  const subtitleVal = document.getElementById('edit-title-new-subtitle').value.trim();
  const oldSubTitle = document.getElementById('edit-title-old-subtitle-display').textContent.trim();
  
  const holdTypeSel = document.getElementById('edit-title-new-holdtype').value;
  const holdTypeCustom = document.getElementById('edit-title-new-holdtype-custom').value.trim();
  const holdTypeVal = holdTypeSel === 'อื่นๆ' ? holdTypeCustom : holdTypeSel;
  
  const holdDateVal = document.getElementById('edit-title-new-holddate').value; // yyyy-mm-dd
  
  const previewMain = document.getElementById('edit-title-preview-main');
  const previewSub = document.getElementById('edit-title-preview-sub');
  const previewHold = document.getElementById('edit-title-preview-hold');
  
  if (previewMain) {
    previewMain.textContent = titleVal || '(กรุณากรอกชื่อเรื่องหลัก)';
    if (!titleVal) {
      previewMain.classList.add('text-red-500');
    } else {
      previewMain.classList.remove('text-red-500');
    }
  }
  
  if (previewSub) {
    if (subtitleVal) {
      previewSub.innerHTML = escapeHtml(subtitleVal);
      previewSub.className = 'file-subtitle break-words leading-snug text-warm-500 font-medium italic';
    } else if (oldSubTitle) {
      previewSub.innerHTML = `<span class="text-red-500 font-semibold italic text-[11px] flex items-center gap-1">
        <svg class="w-3.5 h-3.5 inline text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
        ขอลบชื่อเพิ่มเติมเดิมออก
      </span>`;
      previewSub.className = 'file-subtitle break-words leading-snug mt-1.5';
    } else {
      previewSub.textContent = '';
    }
  }

  if (previewHold) {
    if (holdDateVal) {
      const thaiDate = formatDateThaiJS(holdDateVal);
      const statusText = holdTypeVal ? holdTypeVal + ' ' : '';
      previewHold.textContent = `(${statusText}${thaiDate})`;
      previewHold.className = 'file-hold text-warm-500 text-xs mt-1';
    } else if (holdTypeVal) {
      previewHold.textContent = `(${holdTypeVal})`;
      previewHold.className = 'file-hold text-warm-500 text-xs mt-1';
    } else {
      previewHold.textContent = '';
    }
  }
}

/**
 * เปิด Modal เสนอแก้ไขชื่อเรื่อง
 * @param {string} fileId - FileID
 */
function openEditTitleModal(fileId) {
  const file = appState.allFiles.find(f => f.FileID === fileId);
  if (!file) {
    showToast('ไม่พบข้อมูลเอกสาร', 'error');
    return;
  }
  
  document.getElementById('edit-title-file-id').value = fileId;
  document.getElementById('edit-title-old-display').textContent = file.Title || '';
  
  const oldSubTitleWrapper = document.getElementById('edit-title-old-subtitle-wrapper');
  const oldSubTitleDisplay = document.getElementById('edit-title-old-subtitle-display');
  const subtitleHint = document.getElementById('edit-title-subtitle-hint');

  if (file.SubTitle) {
    if (oldSubTitleWrapper) oldSubTitleWrapper.style.display = 'block';
    if (oldSubTitleDisplay) oldSubTitleDisplay.textContent = file.SubTitle;
    if (subtitleHint) subtitleHint.style.display = 'flex';
  } else {
    if (oldSubTitleWrapper) oldSubTitleWrapper.style.display = 'none';
    if (oldSubTitleDisplay) oldSubTitleDisplay.textContent = '';
    if (subtitleHint) subtitleHint.style.display = 'none';
  }

  // Populate original status and date display
  const oldHoldDisplay = document.getElementById('edit-title-old-hold-display');
  const oldHoldWrapper = document.getElementById('edit-title-old-hold-wrapper');
  if (file.HoldType || file.HoldDate) {
    if (oldHoldWrapper) oldHoldWrapper.style.display = 'block';
    const formattedDate = file.HoldDate ? formatDateThaiJS(file.HoldDate) : '';
    const statusText = file.HoldType ? file.HoldType + ' ' : '';
    if (oldHoldDisplay) oldHoldDisplay.textContent = `(${statusText}${formattedDate})`.trim();
  } else {
    if (oldHoldWrapper) oldHoldWrapper.style.display = 'none';
    if (oldHoldDisplay) oldHoldDisplay.textContent = '-';
  }

  // ใส่ค่าเดิมเพื่อให้ผู้ใช้แก้ไขต่อได้ง่าย
  document.getElementById('edit-title-new').value = file.Title || '';
  document.getElementById('edit-title-new-subtitle').value = file.SubTitle || '';
  
  const holdTypeSelect = document.getElementById('edit-title-new-holdtype');
  const customWrapper = document.getElementById('edit-title-new-holdtype-custom-wrapper');
  const customInput = document.getElementById('edit-title-new-holdtype-custom');
  
  const standardHoldTypes = ["รับจดทะเบียน", "ถือใช้", "ลงวันที่", "ประกาศ ณ วันที่"];
  if (file.HoldType) {
    if (standardHoldTypes.includes(file.HoldType)) {
      if (holdTypeSelect) holdTypeSelect.value = file.HoldType;
      if (customWrapper) customWrapper.style.display = 'none';
      if (customInput) customInput.value = '';
    } else {
      if (holdTypeSelect) holdTypeSelect.value = 'อื่นๆ';
      if (customWrapper) customWrapper.style.display = 'block';
      if (customInput) customInput.value = file.HoldType;
    }
  } else {
    if (holdTypeSelect) holdTypeSelect.value = '';
    if (customWrapper) customWrapper.style.display = 'none';
    if (customInput) customInput.value = '';
  }

  // Parse date to yyyy-mm-dd for input type="date"
  const dateInput = document.getElementById('edit-title-new-holddate');
  if (file.HoldDate && dateInput) {
    let isoDate = '';
    if (file.HoldDate.includes('/')) {
      const parts = file.HoldDate.split('/');
      let dYear = parseInt(parts[2], 10);
      if (dYear > 2400) dYear -= 543;
      const dMonth = parts[1].padStart(2, '0');
      const dDay = parts[0].padStart(2, '0');
      isoDate = `${dYear}-${dMonth}-${dDay}`;
    } else {
      const parts = file.HoldDate.split('-');
      if (parts.length === 3) {
        let dYear = parseInt(parts[0], 10);
        if (dYear > 2400) dYear -= 543;
        isoDate = `${dYear}-${parts[1]}-${parts[2]}`;
      } else {
        isoDate = file.HoldDate;
      }
    }
    dateInput.value = isoDate;
  } else if (dateInput) {
    dateInput.value = '';
  }

  document.getElementById('edit-title-reason').value = '';

  const requesterWrap = document.getElementById('edit-title-requester-wrap');
  const requesterInput = document.getElementById('edit-title-requester');

  if (appState.currentUser && appState.currentUser.FullName) {
    requesterWrap.style.display = 'none';
    requesterInput.value = appState.currentUser.FullName;
  } else {
    requesterWrap.style.display = 'block';
    requesterInput.value = '';
  }

  // สั่งแสดงผล Live Preview ตั้งแต่เริ่ม
  updateEditTitleLivePreview();

  // ลงทะเบียน Event Listener สำหรับพรีวิวสด
  const elementsToBind = [
    { id: 'edit-title-new', event: 'input' },
    { id: 'edit-title-new-subtitle', event: 'input' },
    { id: 'edit-title-new-holdtype', event: 'change', callback: () => {
        if (holdTypeSelect && holdTypeSelect.value === 'อื่นๆ') {
          if (customWrapper) customWrapper.style.display = 'block';
          if (customInput) customInput.focus();
        } else {
          if (customWrapper) customWrapper.style.display = 'none';
          if (customInput) customInput.value = '';
        }
        updateEditTitleLivePreview();
      }
    },
    { id: 'edit-title-new-holdtype-custom', event: 'input' },
    { id: 'edit-title-new-holddate', event: 'input' }
  ];

  elementsToBind.forEach(item => {
    const el = document.getElementById(item.id);
    if (el && !el.dataset.listenerRegistered) {
      el.addEventListener(item.event, item.callback || updateEditTitleLivePreview);
      el.dataset.listenerRegistered = 'true';
    }
  });

  // Clear date button click listener
  const clearDateBtn = document.getElementById('edit-title-clear-date');
  if (clearDateBtn && !clearDateBtn.dataset.listenerRegistered) {
    clearDateBtn.addEventListener('click', () => {
      if (dateInput) dateInput.value = '';
      updateEditTitleLivePreview();
    });
    clearDateBtn.dataset.listenerRegistered = 'true';
  }

  document.getElementById('edit-title-modal').classList.add('flex');
  setTimeout(() => {
    document.getElementById('edit-title-new').focus();
  }, 100);
}

function closeEditTitleModal() {
  document.getElementById('edit-title-modal').classList.remove('flex');
}

/**
 * Submit คำขอแก้ไขชื่อเรื่อง (รวมถึง SubTitle, HoldType, HoldDate)
 */
function submitTitleEditRequest() {
  const fileId        = document.getElementById('edit-title-file-id').value;
  const file = appState.allFiles.find(f => f.FileID === fileId);
  if (!file) {
    showToast('ไม่พบข้อมูลเอกสาร', 'error');
    return;
  }

  const oldTitle      = file.Title || '';
  const newTitle      = document.getElementById('edit-title-new').value.trim();
  const oldSubTitle   = file.SubTitle || '';
  const newSubTitle   = document.getElementById('edit-title-new-subtitle').value.trim();
  
  const oldHoldType   = file.HoldType || '';
  const newHoldTypeSelect = document.getElementById('edit-title-new-holdtype').value;
  const newHoldTypeCustom = document.getElementById('edit-title-new-holdtype-custom').value.trim();
  const newHoldType   = newHoldTypeSelect === 'อื่นๆ' ? newHoldTypeCustom : newHoldTypeSelect;

  let oldHoldDate = '';
  if (file.HoldDate) {
    if (file.HoldDate.includes('/')) {
      const parts = file.HoldDate.split('/');
      let dYear = parseInt(parts[2], 10);
      if (dYear > 2400) dYear -= 543;
      const dMonth = parts[1].padStart(2, '0');
      const dDay = parts[0].padStart(2, '0');
      oldHoldDate = `${dYear}-${dMonth}-${dDay}`;
    } else {
      const parts = file.HoldDate.split('-');
      if (parts.length === 3) {
        let dYear = parseInt(parts[0], 10);
        if (dYear > 2400) dYear -= 543;
        oldHoldDate = `${dYear}-${parts[1]}-${parts[2]}`;
      } else {
        oldHoldDate = file.HoldDate;
      }
    }
  }
  
  const newHoldDate   = document.getElementById('edit-title-new-holddate').value; // YYYY-MM-DD
  const requesterName = document.getElementById('edit-title-requester').value.trim();
  const reason        = document.getElementById('edit-title-reason').value.trim();
  const userId        = appState.currentUser ? appState.currentUser.UserID : '';

  if (!newTitle) {
    showToast('กรุณากรอกชื่อเรื่อง', 'warning');
    document.getElementById('edit-title-new').focus();
    return;
  }

  const titleChanged    = newTitle !== oldTitle;
  const subTitleChanged = newSubTitle !== oldSubTitle;
  const holdTypeChanged = newHoldType !== oldHoldType;
  const holdDateChanged = newHoldDate !== oldHoldDate;

  if (!titleChanged && !subTitleChanged && !holdTypeChanged && !holdDateChanged) {
    showToast('กรุณาแก้ไขข้อมูลอย่างน้อย 1 รายการ', 'warning');
    document.getElementById('edit-title-new').focus();
    return;
  }
  if (!requesterName) {
    showToast('กรุณาระบุชื่อผู้เสนอแก้ไข', 'warning');
    document.getElementById('edit-title-requester').focus();
    return;
  }

  showLoading();
  google.script.run
    .withSuccessHandler(res => {
      hideLoading();
      if (res.success) {
        closeEditTitleModal();
        showToast(res.message, 'success');
        // อัปเดต local state เพื่อให้ badge แสดงทันที (ไม่ต้อง reload)
        appState.pendingTitleEditRequests[fileId] = newTitle;
        renderAll();
      } else {
        showToast(res.message, 'error');
      }
    })
    .withFailureHandler(err => {
      hideLoading();
      showToast('เกิดข้อผิดพลาด: ' + (err.message || err), 'error');
    })
    .requestTitleEdit(fileId, oldTitle, newTitle, oldSubTitle, newSubTitle, userId, requesterName, reason, oldHoldType, newHoldType, oldHoldDate, newHoldDate);
}

/**
 * Admin: โหลดและแสดงตารางคำขอแก้ไขชื่อเรื่อง
 */
function renderTitleRequestsTable() {
  // ซ่อนแผง Bulk Actions และเคลียร์ checkbox ทั้งหมดตั้งแต่เริ่มโหลด
  const bulkActions = document.getElementById('title-requests-bulk-actions');
  if (bulkActions) {
    bulkActions.classList.remove('flex');
    bulkActions.classList.add('hidden');
  }
  const selectAllCheckbox = document.getElementById('title-requests-select-all');
  if (selectAllCheckbox) selectAllCheckbox.checked = false;

  const tbody = document.getElementById('title-requests-table-body');
  const countEl = document.getElementById('title-requests-count');
  if (tbody) {
    tbody.innerHTML = `<tr><td colspan="9" class="text-center py-12 text-warm-400">
      <div class="flex flex-col items-center gap-2">
        <div class="animate-spin rounded-full h-8 w-8 border-2 border-accent border-t-transparent"></div>
        <span class="text-sm">กำลังโหลด...</span>
      </div></td></tr>`;
  }

  google.script.run
    .withSuccessHandler(res => {
      if (!tbody) return;
      tbody.innerHTML = '';

      if (!res.success) {
        tbody.innerHTML = `<tr><td colspan="9" class="text-center py-8 text-red-500">${escapeHtml(res.message || 'เกิดข้อผิดพลาด')}</td></tr>`;
        return;
      }

      const rows = res.data || [];
      // เก็บข้อมูลแถวคำขอที่โหลดล่าสุดไว้ใน appState
      appState.activeTitleRequests = rows;
      if (countEl) countEl.textContent = `พบ ${rows.length} รายการที่รออนุมัติ`;

      if (rows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="text-center py-12 text-warm-400">
          <div class="flex flex-col items-center gap-3">
            <div class="text-4xl">✅</div>
            <p class="font-medium">ไม่มีคำขอแก้ไขชื่อเรื่องที่รออนุมัติ</p>
          </div></td></tr>`;
        return;
      }

      rows.forEach((req, i) => {
        let oldHoldText = '';
        if (req.OldHoldType || req.OldHoldDate) {
          const formattedOldDate = req.OldHoldDate ? formatDateThaiJS(req.OldHoldDate) : '';
          const oldStatusText = req.OldHoldType ? req.OldHoldType + ' ' : '';
          oldHoldText = `(${oldStatusText}${formattedOldDate})`.trim();
        }

        let newHoldText = '';
        if (req.NewHoldType || req.NewHoldDate) {
          const formattedNewDate = req.NewHoldDate ? formatDateThaiJS(req.NewHoldDate) : '';
          const newStatusText = req.NewHoldType ? req.NewHoldType + ' ' : '';
          newHoldText = `(${newStatusText}${formattedNewDate})`.trim();
        }

        const tr = document.createElement('tr');
        tr.className = 'hover:bg-warm-50 transition-colors';
        tr.innerHTML = `
          <td class="px-4 py-3 text-sm">
            <input type="checkbox" name="title-request-check" value="${req.RequestID}" onchange="onTitleRequestCheckChange()" class="title-request-checkbox rounded border-warm-300 text-accent focus:ring-accent w-4 h-4 cursor-pointer">
          </td>
          <td class="px-4 py-3 text-sm text-warm-400">${i + 1}</td>
          <td class="px-4 py-3 text-sm text-warm-800 max-w-xs">
            <div class="font-medium leading-snug">${escapeHtml(req.OldTitle)}</div>
            ${req.OldSubTitle ? `<div class="text-xs text-warm-500 mt-1">${escapeHtml(req.OldSubTitle)}</div>` : ''}
            ${oldHoldText ? `<div class="text-xs text-warm-400 mt-1">${escapeHtml(oldHoldText)}</div>` : ''}
          </td>
          <td class="px-4 py-3 text-sm max-w-xs">
            <div class="font-semibold text-accent leading-snug">${escapeHtml(req.NewTitle)}</div>
            ${req.NewSubTitle ? `<div class="text-xs text-accent/80 mt-1">${escapeHtml(req.NewSubTitle)}</div>` : (req.OldSubTitle ? `<div class="text-xs text-red-500 mt-1 italic">(ลบชื่อเพิ่มเติม)</div>` : '')}
            ${newHoldText ? `<div class="text-xs text-accent/80 mt-1">${escapeHtml(newHoldText)}</div>` : (oldHoldText ? `<div class="text-xs text-red-500 mt-1 italic">(ลบสถานะ/วันที่)</div>` : '')}
          </td>
          <td class="px-4 py-3 text-sm text-warm-600">${escapeHtml(req.CoopName || '-')}</td>
          <td class="px-4 py-3 text-sm text-warm-700">${escapeHtml(req.RequesterName || '-')}</td>
          <td class="px-4 py-3 text-sm text-warm-500 max-w-xs">
            ${req.Reason ? `<span class="italic">${escapeHtml(req.Reason)}</span>` : '<span class="text-warm-300">-</span>'}
          </td>
          <td class="px-4 py-3 text-sm text-warm-500">${escapeHtml(req.RequestDate || '-')}</td>
          <td class="px-4 py-3 text-center">
            <div class="flex items-center justify-center gap-2">
              <button onclick="approveTitleEdit('${req.RequestID}')"
                class="px-3 py-1.5 bg-sage/90 hover:bg-sage text-white text-xs font-semibold rounded-lg transition-smooth flex items-center gap-1.5 shadow-sm active:scale-[0.98]">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                อนุมัติ
              </button>
              <button onclick="rejectTitleEdit('${req.RequestID}')"
                class="px-3 py-1.5 bg-brick/80 hover:bg-brick text-white text-xs font-semibold rounded-lg transition-smooth flex items-center gap-1.5 shadow-sm active:scale-[0.98]">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"/></svg>
                ปฏิเสธ
              </button>
            </div>
          </td>`;
        tbody.appendChild(tr);
      });
    })
    .withFailureHandler(err => {
      if (tbody) tbody.innerHTML = `<tr><td colspan="9" class="text-center py-8 text-red-500">เชื่อมต่อไม่ได้: ${escapeHtml(err.message || '')}</td></tr>`;
    })
    .getTitleEditRequests();
}

/**
 * Admin: อนุมัติคำขอแก้ไขชื่อเรื่อง
 */
function approveTitleEdit(requestId) {
  if (!appState.currentUser || appState.currentUser.Role !== 'admin') {
    showToast('เฉพาะผู้ดูแลระบบเท่านั้น', 'error');
    return;
  }
  
  const req = (appState.activeTitleRequests || []).find(r => r.RequestID === requestId);
  if (!req) {
    showToast('ไม่พบข้อมูลคำเสนอแก้ไข', 'error');
    return;
  }

  const fileId = req.FileID;
  const oldTitle = req.OldTitle;
  const newTitle = req.NewTitle;
  const oldSubTitle = req.OldSubTitle || '';
  const newSubTitle = req.NewSubTitle || '';
  const oldHoldType = req.OldHoldType || '';
  const newHoldType = req.NewHoldType || '';
  const oldHoldDate = req.OldHoldDate || '';
  const newHoldDate = req.NewHoldDate || '';

  let oldHoldText = '';
  if (oldHoldType || oldHoldDate) {
    const formattedOldDate = oldHoldDate ? formatDateThaiJS(oldHoldDate) : '';
    const oldStatusText = oldHoldType ? oldHoldType + ' ' : '';
    oldHoldText = `(${oldStatusText}${formattedOldDate})`.trim();
  }

  let newHoldText = '';
  if (newHoldType || newHoldDate) {
    const formattedNewDate = newHoldDate ? formatDateThaiJS(newHoldDate) : '';
    const newStatusText = newHoldType ? newHoldType + ' ' : '';
    newHoldText = `(${newStatusText}${formattedNewDate})`.trim();
  }

  Swal.fire({
    title: 'อนุมัติการแก้ไข?',
    html: `<div class="text-left text-sm space-y-3 mt-2">
      <div><span class="text-warm-400 block mb-1">ข้อมูลเดิม:</span>
           <div class="font-medium text-warm-700 leading-snug">${escapeHtml(oldTitle)}</div>
           ${oldSubTitle ? `<div class="text-xs text-warm-500 mt-0.5">${escapeHtml(oldSubTitle)}</div>` : ''}
           ${oldHoldText ? `<div class="text-xs text-warm-400 mt-0.5">${escapeHtml(oldHoldText)}</div>` : ''}
      </div>
      <div class="flex items-center justify-center text-xl text-warm-400">↓</div>
      <div><span class="text-warm-400 block mb-1">ข้อมูลใหม่ที่เสนอ:</span>
           <div class="font-bold text-accent leading-snug">${escapeHtml(newTitle)}</div>
           ${newSubTitle ? `<div class="text-xs text-accent/80 mt-0.5">${escapeHtml(newSubTitle)}</div>` : (oldSubTitle ? `<div class="text-xs text-red-500 mt-0.5 italic">(ลบชื่อเพิ่มเติม)</div>` : '')}
           ${newHoldText ? `<div class="text-xs text-accent/80 mt-0.5">${escapeHtml(newHoldText)}</div>` : (oldHoldText ? `<div class="text-xs text-red-500 mt-0.5 italic">(ลบสถานะ/วันที่)</div>` : '')}
      </div>
    </div>`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: '✅ อนุมัติ',
    cancelButtonText: 'ยกเลิก',
    confirmButtonColor: '#5a7c5a',
    allowOutsideClick: false,
  }).then(result => {
    if (!result.isConfirmed) return;
    showLoading();
    google.script.run
      .withSuccessHandler(res => {
        hideLoading();
        if (res.success) {
          showToast(res.message, 'success');
          // อัปเดต allFiles local
          if (fileId) {
            const f = appState.allFiles.find(f => f.FileID === fileId);
            if (f) {
              f.Title = newTitle;
              f.SubTitle = newSubTitle;
              f.HoldType = newHoldType;
              f.HoldDate = newHoldDate;
            }
            delete appState.pendingTitleEditRequests[fileId];
          }
          renderTitleRequestsTable();
          // Update display in other tables if they are visible
          renderAll();
        } else {
          showToast(res.message, 'error');
        }
      })
      .withFailureHandler(err => {
        hideLoading();
        showToast('เกิดข้อผิดพลาด: ' + (err.message || err), 'error');
      })
      .approveTitleEditRequest(requestId, appState.currentUser.UserID);
  });
}

/**
 * Admin: ปฏิเสธคำขอแก้ไขชื่อเรื่อง
 */
function rejectTitleEdit(requestId) {
  if (!appState.currentUser || appState.currentUser.Role !== 'admin') {
    showToast('เฉพาะผู้ดูแลระบบเท่านั้น', 'error');
    return;
  }

  Swal.fire({
    title: 'ปฏิเสธคำขอแก้ไขชื่อเรื่อง?',
    text: 'คำขอนี้จะถูกปฏิเสธและไม่สามารถเรียกคืนได้',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: '❌ ปฏิเสธ',
    cancelButtonText: 'ยกเลิก',
    confirmButtonColor: '#b85c5c',
    allowOutsideClick: false,
  }).then(result => {
    if (!result.isConfirmed) return;
    showLoading();
    google.script.run
      .withSuccessHandler(res => {
        hideLoading();
        if (res.success) {
          showToast(res.message, 'success');
          const req = (appState.activeTitleRequests || []).find(r => r.RequestID === requestId);
          if (req) {
            delete appState.pendingTitleEditRequests[req.FileID];
          }
          renderTitleRequestsTable();
          renderAll();
        } else {
          showToast(res.message, 'error');
        }
      })
      .withFailureHandler(err => {
        hideLoading();
        showToast('เกิดข้อผิดพลาด: ' + (err.message || err), 'error');
      })
      .rejectTitleEditRequest(requestId, appState.currentUser.UserID);
  });
}

/**
 * เลือก/ยกเลิกเลือก กล่อง Checkbox ทั้งตาราง
 */
function toggleSelectAllTitleRequests(master) {
  const checkboxes = document.querySelectorAll('.title-request-checkbox');
  checkboxes.forEach(cb => {
    cb.checked = master.checked;
  });
  onTitleRequestCheckChange();
}

/**
 * ตรวจจับการเปลี่ยนแปลงของการเลือก Checkbox เพื่อเปิด/ปิดปุ่ม Bulk Actions
 */
function onTitleRequestCheckChange() {
  const checkboxes = document.querySelectorAll('.title-request-checkbox');
  const checkedBoxes = Array.from(checkboxes).filter(cb => cb.checked);

  const bulkActions = document.getElementById('title-requests-bulk-actions');
  const countLabel = document.getElementById('title-requests-selected-count');
  const selectAllCheckbox = document.getElementById('title-requests-select-all');

  if (checkedBoxes.length > 0) {
    if (bulkActions) {
      bulkActions.classList.remove('hidden');
      bulkActions.classList.add('flex');
    }
    if (countLabel) countLabel.textContent = checkedBoxes.length;
  } else {
    if (bulkActions) {
      bulkActions.classList.remove('flex');
      bulkActions.classList.add('hidden');
    }
  }

  // ปรับปรุงปุ่ม Select All ให้สะท้อนความเป็นจริง
  if (selectAllCheckbox) {
    selectAllCheckbox.checked = checkedBoxes.length === checkboxes.length && checkboxes.length > 0;
  }
}

/**
 * อนุมัติรายการที่เลือกทั้งหมดแบบกลุ่ม
 */
function approveSelectedTitleRequests() {
  if (!appState.currentUser || appState.currentUser.Role !== 'admin') {
    showToast('เฉพาะผู้ดูแลระบบเท่านั้น', 'error');
    return;
  }

  const checkboxes = document.querySelectorAll('.title-request-checkbox');
  const checkedBoxes = Array.from(checkboxes).filter(cb => cb.checked);
  const requestIds = checkedBoxes.map(cb => cb.value);

  if (requestIds.length === 0) {
    showToast('กรุณาเลือกรายการที่ต้องการอนุมัติ', 'warning');
    return;
  }

  // ดึงรายละเอียดข้อมูลที่เลือกเพื่อแสดงสรุปให้ผู้ใช้
  const selectedReqs = (appState.activeTitleRequests || []).filter(r => requestIds.includes(r.RequestID));
  const summaryHtml = selectedReqs.map(r => {
    let oldHoldText = '';
    if (r.OldHoldType || r.OldHoldDate) {
      const formattedOldDate = r.OldHoldDate ? formatDateThaiJS(r.OldHoldDate) : '';
      const oldStatusText = r.OldHoldType ? r.OldHoldType + ' ' : '';
      oldHoldText = ` (${oldStatusText}${formattedOldDate})`.trim();
    }
    let newHoldText = '';
    if (r.NewHoldType || r.NewHoldDate) {
      const formattedNewDate = r.NewHoldDate ? formatDateThaiJS(r.NewHoldDate) : '';
      const newStatusText = r.NewHoldType ? r.NewHoldType + ' ' : '';
      newHoldText = ` (${newStatusText}${formattedNewDate})`.trim();
    }

    return `<div class="p-2 border-b border-warm-100 text-left text-xs">
      <div class="font-semibold text-warm-700 leading-tight">${escapeHtml(r.OldTitle)}${oldHoldText ? `<span class="text-warm-400 font-normal"> ${escapeHtml(oldHoldText)}</span>` : ''}</div>
      <div class="text-accent font-semibold mt-1 flex items-center gap-1">
        <svg class="w-3 h-3 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 5l7 7-7 7M5 5l7 7-7 7"/></svg>
        ${escapeHtml(r.NewTitle)}${newHoldText ? `<span class="text-accent/80 font-normal"> ${escapeHtml(newHoldText)}</span>` : (oldHoldText ? `<span class="text-red-500 font-normal italic"> (ลบสถานะ/วันที่)</span>` : '')}
      </div>
    </div>`;
  }).join('');

  Swal.fire({
    title: `อนุมัติคำขอที่เลือก ${requestIds.length} รายการ?`,
    html: `<div class="max-h-60 overflow-y-auto border border-warm-200 rounded-lg divide-y bg-warm-50/30 mb-2">${summaryHtml}</div>
           <p class="text-xs text-warm-500 text-left mt-2">ระบบจะนำไปปรับปรุงชื่อไฟล์ในคลังเอกสารทันที</p>`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: '✅ อนุมัติทั้งหมด',
    cancelButtonText: 'ยกเลิก',
    confirmButtonColor: '#5a7c5a',
    allowOutsideClick: false,
  }).then(result => {
    if (!result.isConfirmed) return;
    showLoading();
    google.script.run
      .withSuccessHandler(res => {
        hideLoading();
        if (res.success) {
          showToast(res.message, 'success');

          // อัปเดตข้อมูลไฟล์และ pending requests ใน state ทันที
          selectedReqs.forEach(r => {
            const f = appState.allFiles.find(file => file.FileID === r.FileID);
            if (f) {
              f.Title = r.NewTitle;
              f.SubTitle = r.NewSubTitle;
              f.HoldType = r.NewHoldType;
              f.HoldDate = r.NewHoldDate;
            }
            delete appState.pendingTitleEditRequests[r.FileID];
          });

          renderTitleRequestsTable();
          renderAll(); // อัปเดตตารางไฟล์และตัวเลขหน้ารวม
        } else {
          showToast(res.message, 'error');
        }
      })
      .withFailureHandler(err => {
        hideLoading();
        showToast('เกิดข้อผิดพลาด: ' + (err.message || err), 'error');
      })
      .approveTitleEditRequestsBatch(requestIds, appState.currentUser.UserID);
  });
}

/**
 * ปฏิเสธรายการที่เลือกทั้งหมดแบบกลุ่ม
 */
function rejectSelectedTitleRequests() {
  if (!appState.currentUser || appState.currentUser.Role !== 'admin') {
    showToast('เฉพาะผู้ดูแลระบบเท่านั้น', 'error');
    return;
  }

  const checkboxes = document.querySelectorAll('.title-request-checkbox');
  const checkedBoxes = Array.from(checkboxes).filter(cb => cb.checked);
  const requestIds = checkedBoxes.map(cb => cb.value);

  if (requestIds.length === 0) {
    showToast('กรุณาเลือกรายการที่ต้องการปฏิเสธ', 'warning');
    return;
  }

  const selectedReqs = (appState.activeTitleRequests || []).filter(r => requestIds.includes(r.RequestID));
  const summaryHtml = selectedReqs.map(r => {
    return `<div class="p-2 border-b border-warm-100 text-left text-xs">
      <div class="font-medium text-warm-600 leading-tight">${escapeHtml(r.OldTitle)}</div>
    </div>`;
  }).join('');

  Swal.fire({
    title: `ปฏิเสธคำขอที่เลือก ${requestIds.length} รายการ?`,
    html: `<div class="max-h-60 overflow-y-auto border border-warm-200 rounded-lg divide-y bg-warm-50/30 mb-2">${summaryHtml}</div>
           <p class="text-xs text-red-500 text-left mt-2">คำขอเสนอแก้ไขที่เลือกทั้งหมดนี้จะถูกปฏิเสธและไม่นำไปแก้ไข</p>`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: '❌ ปฏิเสธทั้งหมด',
    cancelButtonText: 'ยกเลิก',
    confirmButtonColor: '#b85c5c',
    allowOutsideClick: false,
  }).then(result => {
    if (!result.isConfirmed) return;
    showLoading();
    google.script.run
      .withSuccessHandler(res => {
        hideLoading();
        if (res.success) {
          showToast(res.message, 'success');
          selectedReqs.forEach(r => {
            delete appState.pendingTitleEditRequests[r.FileID];
          });
          renderTitleRequestsTable();
          renderAll();
        } else {
          showToast(res.message, 'error');
        }
      })
      .withFailureHandler(err => {
        hideLoading();
        showToast('เกิดข้อผิดพลาด: ' + (err.message || err), 'error');
      })
      .rejectTitleEditRequestsBatch(requestIds, appState.currentUser.UserID);
  });
}

// ✅ ADMIN: Render Delete Requests Table (อัปเดต auto-refresh หลังอนุมัติ)
// =================================================================
function renderDeleteRequestsTable() {
  showLoading();
  google.script.run
    .withSuccessHandler(res => {
      hideLoading();
      const tbody = document.getElementById('delete-requests-table-body');
      tbody.innerHTML = '';

      if (!res.success || res.data.length === 0) {
        tbody.innerHTML = `
 <tr>
  <td colspan="6" class="text-center py-6 text-warm-500">
   ไม่มีคำขอ
  </td>
 </tr>`;
        return;
      }

      tbody.innerHTML = res.data.map(req => {
        const user = appState.allUsers.find(u => u.UserID === req.UserID);
        const file = appState.allFiles.find(f => f.FileID === req.FileID);

        const row = `
 <tr>
  <td class="px-4 py-2">${file ? file.Title : '(ไม่พบไฟล์ในระบบ)'}</td>
  <td class="px-4 py-2">${user ? user.FullName : '-'}</td>
  <td class="px-4 py-2">${req.Reason || '-'}</td>
  <td class="px-4 py-2">${req.RequestDate || '-'}</td>
  <td class="px-4 py-2 text-center">
   <span class="inline-block px-2 py-1 rounded text-xs font-medium ${req.Status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
            req.Status === 'approved' ? 'bg-sage/10 text-warm-600' :
              req.Status === 'rejected' ? 'bg-brick/10 text-brick' :
                'bg-warm-100 text-warm-800'
          }">${req.Status}</span>
  </td>
  <td class="px-4 py-2 text-center">
   ${req.Status === 'pending'
            ? `
      <button class="approve-btn text-sage hover:text-green-900 mr-3 font-medium" data-id="${req.RequestID}">
       ✅ อนุมัติ
      </button>
      <button class="reject-btn text-brick hover:text-brick font-medium" data-id="${req.RequestID}">
       ❌ ปฏิเสธ
      </button>`
            : '-'
          }
  </td>
 </tr>`;
        return row;
      }).join('');
    })
    .withFailureHandler(onFailure)
    .getDeleteRequests();
}


// =================================================================
// ✅ ADMIN: Recycle Bin Functions
// =================================================================

function renderRecycleBinTable() {
  showLoading();
  google.script.run
    .withSuccessHandler(res => {
      hideLoading();
      // Security: console logs removed
      const tbody = document.getElementById('recycle-bin-table-body');
      tbody.innerHTML = '';

      // Safe check for response
      if (!res || !res.success || !res.data || res.data.length === 0) {
        // Security: console log removed
        tbody.innerHTML = `
          <tr>
            <td colspan="8" class="text-center py-8 text-warm-500">
              <div class="flex flex-col items-center">
                <span class="text-4xl mb-2">🗑️</span>
                <p>ถังขยะว่างเปล่า</p>
                ${res && res.message ? `<p class="text-brick text-sm mt-2">${res.message}</p>` : ''}
              </div>
            </td>
          </tr>`;
        return;
      }

      tbody.innerHTML = res.data.map(file => {
        const sourceLabels = {
          'manual': 'ลบด้วยตนเอง',
          'auto_delete': 'Auto Delete',
          'request_approve': 'อนุมัติคำขอ'
        };
        const sourceLabel = sourceLabels[file.DeleteSource] || file.DeleteSource;

        const daysRemaining = file.DaysRemaining;
        let expiryBadge = '';
        if (daysRemaining <= 30) {
          expiryBadge = `<span class="px-2 py-1 text-xs font-medium bg-brick/10 text-brick rounded">⚠️ อีก ${daysRemaining} วัน</span>`;
        } else if (daysRemaining <= 90) {
          expiryBadge = `<span class="px-2 py-1 text-xs font-medium bg-yellow-100 text-yellow-800 rounded">📅 อีก ${daysRemaining} วัน</span>`;
        } else {
          expiryBadge = `<span class="px-2 py-1 text-xs font-medium bg-sage/10 text-warm-600 rounded">📅 อีก ${daysRemaining} วัน</span>`;
        }

        const row = `
          <tr class="hover:bg-brick/10 border-b">
            <td class="px-3 py-3">
              <input type="checkbox" class="recycle-checkbox w-4 h-4 text-brick border-warm-200 rounded" 
                value="${file.RecycleID}" onchange="updateRecycleBulkButtons()">
            </td>
            <td class="px-4 py-3">
              <div class="font-medium text-warm-700">${file.Title}</div>
              ${file.SubTitle ? `<div class="text-sm text-warm-500">${file.SubTitle}</div>` : ''}
            </td>
            <td class="px-4 py-3 text-sm text-warm-600">${file.GroupName || '-'}</td>
            <td class="px-4 py-3 text-sm text-warm-600">${file.DeletedBy || '-'}</td>
            <td class="px-4 py-3 text-sm text-warm-600">${file.DeletedDate || '-'}</td>
            <td class="px-4 py-3">
              <span class="px-2 py-1 text-xs font-medium ${file.DeleteSource === 'auto_delete' ? 'bg-accent-muted text-blue-800' : 'bg-warm-100 text-warm-800'} rounded">${sourceLabel}</span>
            </td>
            <td class="px-4 py-3 text-center">${expiryBadge}</td>
            <td class="px-4 py-3 text-center">
              <button onclick="handleRestoreFile('${file.RecycleID}')" 
                class="text-sage hover:text-warm-600 font-medium mr-3" title="กู้คืน">
                🔄 กู้คืน
              </button>
              <button onclick="handlePermanentDelete('${file.RecycleID}')" 
                class="text-brick hover:text-brick font-medium" title="ลบถาวร">
                ❌ ลบถาวร
              </button>
            </td>
          </tr>`;
        return row;
      }).join('');
    })
    .withFailureHandler(onFailure)
    .getRecycleBinFiles();
}

function toggleSelectAllRecycle(checkbox) {
  const checkboxes = document.querySelectorAll('.recycle-checkbox');
  checkboxes.forEach(cb => cb.checked = checkbox.checked);
  updateRecycleBulkButtons();
}

function updateRecycleBulkButtons() {
  const checked = document.querySelectorAll('.recycle-checkbox:checked');
  const count = checked.length;

  const restoreBtn = document.getElementById('restore-selected-btn');
  const deleteBtn = document.getElementById('delete-selected-btn');

  if (count > 0) {
    restoreBtn.classList.remove('hidden');
    deleteBtn.classList.remove('hidden');
    document.getElementById('restore-selected-count').textContent = count;
    document.getElementById('delete-selected-count').textContent = count;
  } else {
    restoreBtn.classList.add('hidden');
    deleteBtn.classList.add('hidden');
  }
}

function handleRestoreFile(recycleId) {
  Swal.fire({
    title: 'กู้คืนไฟล์นี้?',
    text: 'ไฟล์จะถูกย้ายกลับไปยังรายการไฟล์หลัก',
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#16a34a',
    cancelButtonColor: '#6b7280',
    confirmButtonText: 'กู้คืน',
    cancelButtonText: 'ยกเลิก'
  }).then(result => {
    if (result.isConfirmed) {
      showLoading();
      google.script.run
        .withSuccessHandler(res => {
          hideLoading();
          showToast(res.message, res.success ? 'success' : 'error');
          if (res.success) {
            renderRecycleBinTable();
            google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
          }
        })
        .withFailureHandler(onFailure)
        .restoreFile(recycleId, appState.currentUser.UserID);
    }
  });
}

function handlePermanentDelete(recycleId) {
  Swal.fire({
    title: 'ลบไฟล์ถาวร?',
    text: 'การกระทำนี้ไม่สามารถย้อนกลับได้!',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#6b7280',
    confirmButtonText: 'ลบถาวร',
    cancelButtonText: 'ยกเลิก'
  }).then(result => {
    if (result.isConfirmed) {
      showLoading();
      google.script.run
        .withSuccessHandler(res => {
          hideLoading();
          showToast(res.message, res.success ? 'success' : 'error');
          if (res.success) {
            renderRecycleBinTable();
          }
        })
        .withFailureHandler(onFailure)
        .permanentDeleteFile(recycleId, appState.currentUser.UserID);
    }
  });
}

function handleBulkRestore() {
  const checked = document.querySelectorAll('.recycle-checkbox:checked');
  if (checked.length === 0) return;

  const recycleIds = Array.from(checked).map(cb => cb.value);

  Swal.fire({
    title: `กู้คืน ${recycleIds.length} รายการ?`,
    text: 'ไฟล์ทั้งหมดจะถูกย้ายกลับไปยังรายการไฟล์หลัก',
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#16a34a',
    cancelButtonColor: '#6b7280',
    confirmButtonText: 'กู้คืนทั้งหมด',
    cancelButtonText: 'ยกเลิก'
  }).then(result => {
    if (result.isConfirmed) {
      showLoading();
      google.script.run
        .withSuccessHandler(res => {
          hideLoading();
          showToast(res.message, res.success ? 'success' : 'error');
          if (res.success) {
            renderRecycleBinTable();
            google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
          }
        })
        .withFailureHandler(onFailure)
        .restoreMultipleFiles(recycleIds, appState.currentUser.UserID);
    }
  });
}

function handleBulkPermanentDelete() {
  const checked = document.querySelectorAll('.recycle-checkbox:checked');
  if (checked.length === 0) return;

  const recycleIds = Array.from(checked).map(cb => cb.value);

  Swal.fire({
    title: `ลบถาวร ${recycleIds.length} รายการ?`,
    text: 'การกระทำนี้ไม่สามารถย้อนกลับได้!',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#6b7280',
    confirmButtonText: 'ลบถาวรทั้งหมด',
    cancelButtonText: 'ยกเลิก'
  }).then(result => {
    if (result.isConfirmed) {
      showLoading();
      google.script.run
        .withSuccessHandler(res => {
          hideLoading();
          showToast(res.message, res.success ? 'success' : 'error');
          if (res.success) {
            renderRecycleBinTable();
          }
        })
        .withFailureHandler(onFailure)
        .permanentDeleteMultipleFiles(recycleIds, appState.currentUser.UserID);
    }
  });
}

function handleEmptyRecycleBin() {
  Swal.fire({
    title: 'ล้างถังขยะทั้งหมด?',
    text: 'ไฟล์ทั้งหมดในถังขยะจะถูกลบถาวร! การกระทำนี้ไม่สามารถย้อนกลับได้!',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#6b7280',
    confirmButtonText: 'ล้างทั้งหมด',
    cancelButtonText: 'ยกเลิก'
  }).then(result => {
    if (result.isConfirmed) {
      // Double confirm
      Swal.fire({
        title: 'ยืนยันอีกครั้ง',
        text: 'คุณแน่ใจหรือไม่ว่าต้องการลบไฟล์ทั้งหมดในถังขยะ?',
        icon: 'error',
        showCancelButton: true,
        confirmButtonColor: '#dc2626',
        cancelButtonColor: '#6b7280',
        confirmButtonText: 'ยืนยัน ลบทั้งหมด',
        cancelButtonText: 'ยกเลิก'
      }).then(confirmResult => {
        if (confirmResult.isConfirmed) {
          showLoading();
          google.script.run
            .withSuccessHandler(res => {
              hideLoading();
              showToast(res.message, res.success ? 'success' : 'error');
              if (res.success) {
                renderRecycleBinTable();
              }
            })
            .withFailureHandler(onFailure)
            .emptyRecycleBin(appState.currentUser.UserID);
        }
      });
    }
  });
}

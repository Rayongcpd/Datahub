// =================================================================
// STANDARD TEMPLATES HUB FUNCTIONS
// =================================================================
appState.templates = [];
appState.selectedTemplateFile = null;

/**
 * ดึงข้อมูลและเรนเดอร์หน้าคลังแม่แบบเอกสารมาตรฐาน
 */
function renderTemplatesHub() {
  // 1. จัดการสิทธิ์การแสดงปุ่มการเพิ่ม/แก้ไขแม่แบบ (เฉพาะ admin, subadmin)
  const adminActions = document.getElementById('template-admin-actions');
  if (appState.currentUser && ['admin', 'subadmin'].includes(appState.currentUser.Role)) {
    if (adminActions) adminActions.classList.remove('hidden');
  } else {
    if (adminActions) adminActions.classList.add('hidden');
  }

  const container = document.getElementById('templates-container');
  if (!container) return;

  container.innerHTML = `
    <div class="col-span-full text-center py-16 text-warm-400 bg-white rounded-xl border border-warm-100 shadow-sm">
      <div class="animate-spin rounded-full h-8 w-8 border-2 border-accent border-t-transparent mx-auto mb-4"></div>
      <span>กำลังโหลดข้อมูลแม่แบบเอกสาร...</span>
    </div>
  `;

  // ดึงข้อมูลแม่แบบจากเซิร์ฟเวอร์
  google.script.run
    .withSuccessHandler(response => {
      if (response.success) {
        appState.templates = response.data || [];
        displayTemplates(appState.templates);
      } else {
        container.innerHTML = `<div class="col-span-full text-center py-12 text-brick">${response.message}</div>`;
      }
    })
    .withFailureHandler(err => {
      container.innerHTML = `<div class="col-span-full text-center py-12 text-brick">ไม่สามารถเชื่อมต่ออินเทอร์เน็ตหรือบริการหลังบ้านได้: ${err.message}</div>`;
    })
    .getTemplates();
}

/**
 * เรนเดอร์การ์ดรายการแม่แบบเอกสาร
 */
function displayTemplates(templatesList) {
  const container = document.getElementById('templates-container');
  if (!container) return;

  if (!templatesList || templatesList.length === 0) {
    container.innerHTML = `
      <div class="col-span-full text-center py-16 text-warm-400 bg-white rounded-xl border border-warm-100 shadow-sm">
        <i data-lucide="folder-open" class="w-12 h-12 mx-auto mb-4 text-warm-300"></i>
        <p>ไม่พบแม่แบบเอกสารในคลังขณะนี้</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  // หมวดหมู่และสี Badge
  const categoryColors = {
    'ข้อบังคับสหกรณ์': 'bg-sage text-white',
    'ระเบียบสหกรณ์': 'bg-brick text-white'
  };

  container.innerHTML = '';
  templatesList.forEach(tpl => {
    const catColor = categoryColors[tpl.Category] || 'bg-warm-100 text-warm-700';
    const fileBadge = getFileBadgeHTML(`file.${tpl.FileType.toLowerCase()}`);
    
    // ตรวจสอบสิทธิ์สำหรับปุ่มจัดการ
    const isManager = appState.currentUser && ['admin', 'subadmin'].includes(appState.currentUser.Role);
    const managerButtons = isManager ? `
      <div class="flex gap-1.5 border-t border-warm-100 pt-3 mt-3">
        <button onclick="editTemplate('${tpl.TemplateID}')" class="flex-1 py-1.5 px-2 bg-warm-50 hover:bg-warm-100 text-warm-700 text-xs font-semibold rounded border border-warm-200 flex items-center justify-center gap-1 transition-smooth">
          <i data-lucide="edit" class="w-3.5 h-3.5"></i> แก้ไข
        </button>
        <button onclick="confirmDeleteTemplate('${tpl.TemplateID}', '${tpl.Title}')" class="flex-1 py-1.5 px-2 bg-brick/10 hover:bg-brick/20 text-brick text-xs font-semibold rounded flex items-center justify-center gap-1 transition-smooth">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i> ลบ
        </button>
      </div>
    ` : '';

    const card = `
      <div class="bg-white rounded-xl border border-warm-200 p-5 shadow-sm hover:shadow-md hover:border-accent/30 transition-all duration-300 flex flex-col justify-between">
        <div>
          <div class="flex justify-between items-start mb-3 gap-2">
            <span class="px-2.5 py-0.5 rounded-full text-xs font-medium ${catColor}">${tpl.Category.split('. ').pop()}</span>
            ${fileBadge}
          </div>
          <h3 class="text-lg font-bold text-warm-800 leading-snug mb-2 font-serif">${escapeHtml(tpl.Title)}</h3>
          <p class="text-warm-600 text-sm font-light mb-4 line-clamp-3 leading-relaxed">${escapeHtml(tpl.Description)}</p>
        </div>
        
        <div>
          <div class="flex items-center justify-between text-xs text-warm-400 mb-4">
            <span>อัปเดต: ${tpl.LastUpdated || 'ไม่มีข้อมูล'}</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button onclick="downloadTemplateFile('${tpl.DriveFileID}', '${escapeHtml(tpl.Title)}', '${tpl.FileType}')" class="py-2.5 px-2 bg-accent hover:bg-accent-hover text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 shadow-sm text-center transition-smooth">
              <i data-lucide="download" class="w-4 h-4"></i>
              <span>ดาวน์โหลด</span>
            </button>
            <button onclick="previewTemplateFile('${tpl.DriveFileID}', '${escapeHtml(tpl.Title)}', '${tpl.TemplateID}')" class="py-2.5 px-2 bg-warm-100 hover:bg-warm-200 text-warm-800 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 text-center transition-smooth">
              <i data-lucide="eye" class="w-4 h-4"></i>
              <span>ดูตัวอย่าง</span>
            </button>
          </div>
          ${managerButtons}
        </div>
      </div>
    `;
    container.innerHTML += card;
  });
  lucide.createIcons();
}

/**
 * ค้นหาและกรองข้อมูลแม่แบบเอกสารหน้าจอ
 */
function filterTemplates() {
  const search = (document.getElementById('template-search-input')?.value || '').toLowerCase();
  const cat = document.getElementById('template-category-filter')?.value || 'all';

  const filtered = appState.templates.filter(t => {
    const matchesSearch = t.Title.toLowerCase().includes(search) || t.Description.toLowerCase().includes(search);
    const matchesCategory = cat === 'all' || t.Category === cat;
    return matchesSearch && matchesCategory;
  });

  displayTemplates(filtered);
}

/**
 * ดูตัวอย่างแม่แบบเอกสารผ่าน Modal
 */
function previewTemplateFile(driveFileId, title, templateId) {
  if (!driveFileId) {
    showToast('ไม่พบรหัสไฟล์ในระบบ Google Drive', 'warning');
    return;
  }
  openPreviewModal(driveFileId, title, templateId);
}

/**
 * ดาวน์โหลดไฟล์แม่แบบเอกสารโดยตรง
 */
function downloadTemplateFile(driveFileId, title, fileType) {
  if (!driveFileId) {
    showToast('ไม่พบรหัสไฟล์สำหรับดาวน์โหลด', 'warning');
    return;
  }

  showToast('กำลังเตรียมไฟล์ดาวน์โหลด...', 'info');

  google.script.run
    .withSuccessHandler(response => {
      if (response && response.success && response.data) {
        try {
          let fileName = response.fileName || title || 'template';
          const extMap = {
            'Word': '.docx',
            'PDF': '.pdf',
            'Excel': '.xlsx',
            'PowerPoint': '.pptx'
          };
          if (fileType && extMap[fileType] && !fileName.toLowerCase().endsWith(extMap[fileType].toLowerCase()) && !fileName.includes('.')) {
            fileName += extMap[fileType];
          }

          const byteCharacters = atob(response.data);
          const byteNumbers = new Array(byteCharacters.length);
          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }
          const byteArray = new Uint8Array(byteNumbers);
          const blob = new Blob([byteArray], { type: response.mimeType || 'application/octet-stream' });
          const blobUrl = URL.createObjectURL(blob);
          
          const link = document.createElement('a');
          link.href = blobUrl;
          link.download = fileName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);

          showToast('ดาวน์โหลดไฟล์สำเร็จ!', 'success');
        } catch (err) {
          console.error('Download blob error:', err);
          window.open(`https://drive.google.com/file/d/${driveFileId}/view?usp=sharing`, '_blank');
        }
      } else {
        window.open(`https://drive.google.com/file/d/${driveFileId}/view?usp=sharing`, '_blank');
      }
    })
    .withFailureHandler(err => {
      console.warn('Backend download template failed, opening fallback link:', err);
      window.open(`https://drive.google.com/file/d/${driveFileId}/view?usp=sharing`, '_blank');
    })
    .downloadTemplate(driveFileId);
}

/**
 * เปิดหน้าต่างแชร์ QR Code แม่แบบเอกสาร
 */
function shareQRTemplate(driveFileId, title) {
  const url = `https://drive.google.com/file/d/${driveFileId}/view?usp=sharing`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`;
  
  document.getElementById('qr-title').textContent = title;
  document.getElementById('qr-url').value = url;
  
  // ซ่อนรูปเก่า แสดง Loading
  const img = document.getElementById('qr-image');
  img.classList.add('hidden');
  img.src = qrImageUrl;
  document.getElementById('qr-loading').style.display = 'flex';
  
  document.getElementById('qr-modal').classList.add('flex');
}

function closeQRModal() {
  document.getElementById('qr-modal').classList.remove('flex');
}

function copyQRUrl() {
  const copyText = document.getElementById('qr-url');
  copyText.select();
  copyText.setSelectionRange(0, 99999);
  navigator.clipboard.writeText(copyText.value);
  showToast('คัดลอกลิงก์เรียบร้อยแล้ว!', 'success');
}

/**
 * ฟังก์ชันฟอร์มอัปโหลด/แก้ไขเอกสารแม่แบบ
 */
function openAddTemplateModal() {
  document.getElementById('template-modal-title').textContent = 'เพิ่มแม่แบบเอกสารมาตรฐานใหม่';
  document.getElementById('template-id').value = '';
  document.getElementById('template-form').reset();
  document.getElementById('template-file-name').textContent = 'เลือกไฟล์เอกสาร (สูงสุด 20MB)';
  document.getElementById('template-file-upload-section').style.display = 'block';
  document.getElementById('template-file').required = true;
  appState.selectedTemplateFile = null;
  document.getElementById('template-modal').classList.add('flex');
}

function closeTemplateModal() {
  document.getElementById('template-modal').classList.remove('flex');
}

function handleTemplateFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;

  if (file.size > 20 * 1024 * 1024) {
    showToast('ไฟล์มีขนาดเกิน 20MB! กรุณาเลือกไฟล์ที่เล็กลง', 'warning');
    event.target.value = '';
    return;
  }

  document.getElementById('template-file-name').textContent = `${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)`;

  const reader = new FileReader();
  reader.onload = function(e) {
    const base64Data = e.target.result.split(',')[1];
    appState.selectedTemplateFile = {
      name: file.name,
      mimeType: file.type,
      data: base64Data
    };
  };
  reader.readAsDataURL(file);
}

function editTemplate(templateId) {
  const tpl = appState.templates.find(t => t.TemplateID === templateId);
  if (!tpl) return;

  document.getElementById('template-modal-title').textContent = 'แก้ไขแม่แบบเอกสาร';
  document.getElementById('template-id').value = tpl.TemplateID;
  document.getElementById('template-category').value = tpl.Category;
  document.getElementById('template-title').value = tpl.Title;
  document.getElementById('template-description').value = tpl.Description;
  document.getElementById('template-filetype').value = tpl.FileType;
  
  // โหมดแก้ไข ไม่บังคับอัปโหลดไฟล์ใหม่ (จะใช้ไฟล์เดิมหากไม่อัปโหลด)
  document.getElementById('template-file-name').textContent = 'เลือกไฟล์ใหม่เพื่อเขียนทับ (ปล่อยว่างเพื่อใช้ไฟล์เดิม)';
  document.getElementById('template-file').required = false;
  document.getElementById('template-file').value = '';
  appState.selectedTemplateFile = null;

  document.getElementById('template-modal').classList.add('flex');
}

function handleTemplateSubmit(event) {
  event.preventDefault();
  
  const templateId = document.getElementById('template-id').value;
  const category = document.getElementById('template-category').value;
  const title = document.getElementById('template-title').value;
  const description = document.getElementById('template-description').value;
  const fileType = document.getElementById('template-filetype').value;

  const templateData = {
    TemplateID: templateId,
    Category: category,
    Title: title,
    Description: description,
    FileType: fileType
  };

  if (templateId) {
    const existingTpl = appState.templates.find(t => t.TemplateID === templateId);
    if (existingTpl && existingTpl.DriveFileID) {
      templateData.DriveFileID = existingTpl.DriveFileID;
    }
  }

  if (appState.selectedTemplateFile) {
    templateData.file = appState.selectedTemplateFile;
  } else if (!templateId) {
    showToast('กรุณาเลือกไฟล์แม่แบบที่จะอัปโหลด!', 'warning');
    return;
  }

  showLoading();
  
  google.script.run
    .withSuccessHandler(response => {
      hideLoading();
      if (response.success) {
        Swal.fire({
          title: 'สำเร็จ!',
          text: response.message,
          icon: 'success',
          confirmButtonText: 'ตกลง'
        });
        closeTemplateModal();
        renderTemplatesHub();
      } else {
        Swal.fire({
          title: 'ไม่สำเร็จ!',
          text: response.message,
          icon: 'error',
          confirmButtonText: 'ลองใหม่'
        });
      }
    })
    .withFailureHandler(err => {
      hideLoading();
      Swal.fire({
        title: 'ผิดพลาด!',
        text: err.message,
        icon: 'error',
        confirmButtonText: 'ตกลง'
      });
    })
    .saveTemplate(templateData, appState.currentUser ? appState.currentUser.UserID : '');
}

function confirmDeleteTemplate(templateId, title) {
  Swal.fire({
    title: 'ยืนยันการลบแม่แบบ?',
    text: `คุณแน่ใจว่าต้องการลบแม่แบบเอกสาร "${title}" หรือไม่? การลบนี้จะไม่สามารถยกเลิกได้`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#d33',
    cancelButtonColor: '#3085d6',
    confirmButtonText: 'ยืนยันการลบ',
    cancelButtonText: 'ยกเลิก'
  }).then((result) => {
    if (result.isConfirmed) {
      showLoading();
      google.script.run
        .withSuccessHandler(response => {
          hideLoading();
          if (response.success) {
            Swal.fire('ลบแล้ว!', response.message, 'success');
            renderTemplatesHub();
          } else {
            Swal.fire('ไม่สำเร็จ!', response.message, 'error');
          }
        })
        .withFailureHandler(err => {
          hideLoading();
          Swal.fire('ผิดพลาด!', err.message, 'error');
        })
        .deleteTemplate(templateId, appState.currentUser ? appState.currentUser.UserID : '');
    }
  });
}

// State สำหรับ CPD Import
appState.cpdDrafts = [];

/**
 * เปิด CPD Import Modal และดึงข้อมูลจากกรมส่งเสริมสหกรณ์
 */
function openCpdImportModal() {
  const modal = document.getElementById('cpd-import-modal');
  if (!modal) return;
  modal.classList.add('flex');

  // Reset filters
  const searchInput = document.getElementById('cpd-search-input');
  const catFilter = document.getElementById('cpd-category-filter');
  const typeFilter = document.getElementById('cpd-filetype-filter');
  if (searchInput) searchInput.value = '';
  if (catFilter) catFilter.value = 'all';
  if (typeFilter) typeFilter.value = 'all';

  // Show loading
  const container = document.getElementById('cpd-drafts-container');
  container.innerHTML = `
    <div class="flex flex-col items-center justify-center py-16 text-warm-400">
      <div class="animate-spin rounded-full h-10 w-10 border-2 border-sage border-t-transparent mb-4"></div>
      <span class="font-medium">กำลังเชื่อมต่อกรมส่งเสริมสหกรณ์...</span>
      <span class="text-xs mt-1">กำลังดึงข้อมูลร่างระเบียบและข้อบังคับ อาจใช้เวลา 5-15 วินาที</span>
    </div>
  `;
  document.getElementById('cpd-stats-text').textContent = 'กำลังโหลด...';

  lucide.createIcons();

  // Fetch data from backend
  google.script.run
    .withSuccessHandler(response => {
      if (response.success) {
        appState.cpdDrafts = response.data || [];
        renderCpdDrafts(appState.cpdDrafts);
      } else {
        container.innerHTML = `
          <div class="flex flex-col items-center justify-center py-16 text-red-400">
            <i data-lucide="alert-triangle" class="w-12 h-12 mb-3"></i>
            <span class="font-medium text-red-600">ไม่สามารถดึงข้อมูลได้</span>
            <span class="text-sm text-warm-500 mt-1">${response.message || 'โปรดลองอีกครั้งภายหลัง'}</span>
            <button onclick="openCpdImportModal()" class="mt-4 px-4 py-2 bg-sage text-white rounded-lg text-sm hover:bg-sage/90 transition-smooth">
              <i data-lucide="refresh-cw" class="w-4 h-4 inline-block mr-1"></i> ลองอีกครั้ง
            </button>
          </div>
        `;
        document.getElementById('cpd-stats-text').textContent = 'เกิดข้อผิดพลาด';
        lucide.createIcons();
      }
    })
    .withFailureHandler(err => {
      container.innerHTML = `
        <div class="flex flex-col items-center justify-center py-16 text-red-400">
          <i data-lucide="wifi-off" class="w-12 h-12 mb-3"></i>
          <span class="font-medium text-red-600">เชื่อมต่อไม่สำเร็จ</span>
          <span class="text-sm text-warm-500 mt-1">${err.message || 'ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต'}</span>
          <button onclick="openCpdImportModal()" class="mt-4 px-4 py-2 bg-sage text-white rounded-lg text-sm hover:bg-sage/90 transition-smooth">
            <i data-lucide="refresh-cw" class="w-4 h-4 inline-block mr-1"></i> ลองอีกครั้ง
          </button>
        </div>
      `;
      document.getElementById('cpd-stats-text').textContent = 'เกิดข้อผิดพลาด';
      lucide.createIcons();
    })
    .fetchCpdDrafts();
}

/**
 * ปิด CPD Import Modal
 */
function closeCpdImportModal() {
  const modal = document.getElementById('cpd-import-modal');
  if (modal) modal.classList.remove('flex');
}

/**
 * กรองรายการแบบร่างตาม search, category และ filetype
 */
function filterCpdDrafts() {
  const search = (document.getElementById('cpd-search-input')?.value || '').toLowerCase();
  const cat = document.getElementById('cpd-category-filter')?.value || 'all';
  const fileType = document.getElementById('cpd-filetype-filter')?.value || 'all';

  const filtered = appState.cpdDrafts.filter(d => {
    const matchSearch = d.title.toLowerCase().includes(search);
    const matchCat = cat === 'all' || d.category === cat;
    const matchType = fileType === 'all' || d.fileType === fileType;
    return matchSearch && matchCat && matchType;
  });

  renderCpdDrafts(filtered);
}

/**
 * เรนเดอร์รายการแบบร่างจากกรมส่งเสริมสหกรณ์
 * @param {Array} drafts - รายการแบบร่างที่ผ่านการกรองแล้ว
 */
function renderCpdDrafts(drafts) {
  const container = document.getElementById('cpd-drafts-container');
  if (!container) return;

  // อัปเดตสถิติ
  const total = appState.cpdDrafts.length;
  const imported = appState.cpdDrafts.filter(d => d.alreadyImported).length;
  const regs = drafts.filter(d => d.category === 'ระเบียบสหกรณ์').length;
  const rules = drafts.filter(d => d.category === 'ข้อบังคับสหกรณ์').length;

  document.getElementById('cpd-stats-text').innerHTML = `
    <span class="inline-flex items-center gap-1"><i data-lucide="file-text" class="w-3.5 h-3.5"></i> ทั้งหมด <strong>${total}</strong> รายการ</span>
    <span class="text-warm-300">|</span>
    <span>แสดง <strong>${drafts.length}</strong> รายการ</span>
    <span class="text-warm-300">|</span>
    <span class="text-green-600">นำเข้าแล้ว <strong>${imported}</strong></span>
    <span class="text-warm-300">|</span>
    <span>ระเบียบ <strong>${regs}</strong> • ข้อบังคับ <strong>${rules}</strong></span>
  `;

  if (drafts.length === 0) {
    container.innerHTML = `
      <div class="flex flex-col items-center justify-center py-16 text-warm-400">
        <i data-lucide="search-x" class="w-12 h-12 mb-3"></i>
        <span class="font-medium">ไม่พบเอกสารที่ตรงกับเงื่อนไข</span>
        <span class="text-xs mt-1">ลองปรับเงื่อนไขการค้นหา</span>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  let html = '<div class="space-y-3">';
  drafts.forEach((draft) => {
    // ค้นหาดัชนีที่แท้จริงใน appState.cpdDrafts เพื่อป้องกัน index คลาดเคลื่อนเมื่อมีการค้นหาหรือกรอง
    const origIdx = appState.cpdDrafts.findIndex(d => (d.fileId && d.fileId === draft.fileId) || d === draft);
    const idx = origIdx !== -1 ? origIdx : appState.cpdDrafts.indexOf(draft);
    const isImported = draft.alreadyImported;
    const fileIcon = draft.fileType === 'PDF' ? 'file-text' : 'file-edit';
    const fileColor = draft.fileType === 'PDF' ? 'text-red-500 bg-red-50' : 'text-blue-500 bg-blue-50';
    const catColor = draft.category === 'ข้อบังคับสหกรณ์' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700';

    html += `
      <div id="cpd-draft-${idx}" class="border border-warm-200 rounded-xl p-4 hover:shadow-md transition-smooth ${isImported ? 'bg-green-50/50 border-green-200' : 'bg-white'}">
        <div class="flex flex-col md:flex-row md:items-center gap-3">
          <!-- Icon & Info -->
          <div class="flex items-start gap-3 flex-1 min-w-0">
            <div class="flex-shrink-0 w-10 h-10 rounded-lg ${fileColor} flex items-center justify-center">
              <i data-lucide="${fileIcon}" class="w-5 h-5"></i>
            </div>
            <div class="flex-1 min-w-0">
              <h4 class="font-medium text-warm-800 text-sm leading-snug line-clamp-2">${escapeHtml(draft.title)}</h4>
              <div class="flex flex-wrap gap-1.5 mt-1.5">
                <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${catColor}">
                  ${draft.category}
                </span>
                <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-warm-100 text-warm-600">
                  ${draft.fileType}
                </span>
                ${isImported ? '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-green-100 text-green-700">✓ นำเข้าแล้ว</span>' : ''}
              </div>
            </div>
          </div>

          <!-- Actions -->
          <div class="flex items-center gap-2 flex-shrink-0">
            <a href="${draft.url}" target="_blank" rel="noopener noreferrer"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-warm-100 hover:bg-warm-200 text-warm-700 text-xs font-medium rounded-lg transition-smooth">
              <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
              ดูต้นฉบับ
            </a>
            ${isImported
              ? `<button disabled class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-100 text-green-600 text-xs font-medium rounded-lg cursor-not-allowed">
                  <i data-lucide="check-circle" class="w-3.5 h-3.5"></i>
                  นำเข้าแล้ว
                </button>`
              : `<button onclick="importSingleCpdDraft(${idx})" id="cpd-import-btn-${idx}"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sage hover:bg-sage/90 text-white text-xs font-medium rounded-lg transition-smooth shadow-sm">
                  <i data-lucide="download" class="w-3.5 h-3.5"></i>
                  นำเข้าระบบ
                </button>`
            }
          </div>
        </div>
      </div>
    `;
  });
  html += '</div>';
  container.innerHTML = html;
  lucide.createIcons();
}


/**
 * นำเข้าแบบร่างรายการเดียวจากกรมส่งเสริมสหกรณ์
 * @param {number} idx - ดัชนีของ draft ใน appState.cpdDrafts
 */
function importSingleCpdDraft(idx) {
  const draft = appState.cpdDrafts[idx];
  if (!draft) return;

  // เปลี่ยนปุ่มเป็นสถานะ Loading
  const btn = document.getElementById(`cpd-import-btn-${idx}`);
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `
      <div class="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent"></div>
      กำลังนำเข้า...
    `;
    btn.classList.remove('bg-sage', 'hover:bg-sage/90');
    btn.classList.add('bg-warm-400', 'cursor-wait');
  }

  const cpdData = {
    fileId: draft.fileId,
    title: draft.title,
    category: draft.category,
    fileType: draft.fileType,
    url: draft.url,
    source: draft.source
  };

  google.script.run
    .withSuccessHandler(response => {
      if (response.success) {
        // อัปเดตสถานะใน state
        draft.alreadyImported = true;

        // เปลี่ยน UI ของรายการนี้เป็น "นำเข้าแล้ว"
        const card = document.getElementById(`cpd-draft-${idx}`);
        if (card) {
          card.classList.add('bg-green-50/50', 'border-green-200');
        }
        if (btn) {
          btn.disabled = true;
          btn.innerHTML = `<i data-lucide="check-circle" class="w-3.5 h-3.5"></i> นำเข้าแล้ว`;
          btn.classList.remove('bg-warm-400', 'cursor-wait');
          btn.classList.add('bg-green-100', 'text-green-600', 'cursor-not-allowed');
          btn.classList.remove('text-white');
          lucide.createIcons();
        }

        // อัปเดต stats
        const imported = appState.cpdDrafts.filter(d => d.alreadyImported).length;
        const statsEl = document.getElementById('cpd-stats-text');
        if (statsEl) {
          const strongEl = statsEl.querySelector('span.text-green-600 strong');
          if (strongEl) strongEl.textContent = imported;
        }

        showToast('นำเข้า "' + draft.title + '" สำเร็จ!', 'success');
      } else {
        // คืนสถานะปุ่มกลับ
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = `<i data-lucide="download" class="w-3.5 h-3.5"></i> นำเข้าระบบ`;
          btn.classList.remove('bg-warm-400', 'cursor-wait');
          btn.classList.add('bg-sage', 'hover:bg-sage/90');
          lucide.createIcons();
        }
        showToast(response.message || 'ไม่สามารถนำเข้าได้', 'error');
      }
    })
    .withFailureHandler(err => {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<i data-lucide="download" class="w-3.5 h-3.5"></i> นำเข้าระบบ`;
        btn.classList.remove('bg-warm-400', 'cursor-wait');
        btn.classList.add('bg-sage', 'hover:bg-sage/90');
        lucide.createIcons();
      }
      showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
    })
    .importCpdTemplate(cpdData, appState.currentUser ? appState.currentUser.UserID : '');
}

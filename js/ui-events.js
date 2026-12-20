    // =================================================================
    // HELPER & UTILITY FUNCTIONS
    // =================================================================
    function showLoading() { document.getElementById('loading-overlay').classList.remove('hidden'); }
    function hideLoading() { document.getElementById('loading-overlay').classList.add('hidden'); }

    function showToast(message, type = 'success') {
      // หากมี Modal แบบ Loading/Progress กำลังทำงานอยู่จริง ไม่ให้ Toast ไปปิดทับ Modal
      const popup = typeof Swal !== 'undefined' && typeof Swal.getPopup === 'function' ? Swal.getPopup() : null;
      const isModal = popup && !popup.classList.contains('swal2-toast') && !popup.classList.contains('swal2-hide');
      if (typeof Swal !== 'undefined' && Swal.isVisible && Swal.isVisible() && isModal && Swal.isLoading()) {
        console.log(`[Toast ${type} (Modal active)]`, message);
        return;
      }
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: type,
        title: message,
        showConfirmButton: false,
        timer: 3000,
        timerProgressBar: true
      });
    }

    function populateGroupFilters() {
      const selects = [document.getElementById('home-group-filter'), document.getElementById('admin-group-filter')];
      selects.forEach(select => {
        if (!select) return;
        select.innerHTML = '<option value="all">ทุกกลุ่มงาน</option>';
        appState.allGroups.forEach(group => {
          select.innerHTML += `<option value="${group.GroupID}">${group.GroupName}</option>`;
        });
      });
    }

    function populateTypeFilters() {
      const selects = [
        document.getElementById('home-type-filter'),
        document.getElementById('group-type-filter'),
        document.getElementById('admin-type-filter') // ✅ เพิ่ม admin filter
      ];
      selects.forEach(select => {
        if (!select) return;
        select.innerHTML = '<option value="all">ทุกประเภทเอกสาร</option>';
        appState.allTypes.forEach(type => {
          select.innerHTML += `<option value="${type.ID}">${type.ประเภท}</option>`;
        });
      });
    }

    function populateGroupDropdown(selectElement) {
      if (!selectElement) return;
      selectElement.innerHTML = '<option value="">-- เลือกกลุ่มงาน --</option>';
      appState.allGroups.forEach(group => {
        selectElement.innerHTML += `<option value="${group.GroupID}">${group.GroupName}</option>`;
      });
    }

    function populateTypeDropdown(selectElement) {
      if (!selectElement) return;
      selectElement.innerHTML = '<option value="">-- เลือกประเภทเอกสาร --</option>';

      // ✅ ถ้าเป็น officer ให้ filter ตามประเภทเอกสารที่ user นั้นดูแล
      if (appState.currentUser && appState.currentUser.Role === 'officer') {
        const userId = appState.currentUser.UserID;
        const allowedTypes = appState.userTypeMap
          .filter(map => map.UserID === userId)
          .map(map => map.TypeID);

        appState.allTypes
          .filter(type => allowedTypes.includes(type.ID))
          .forEach(type => {
            selectElement.innerHTML += `<option value="${type.ID}">${type.ประเภท}</option>`;
          });
        return;
      }

      // ✅ ถ้าเป็น admin ให้เห็นทุกประเภท
      appState.allTypes.forEach(type => {
        selectElement.innerHTML += `<option value="${type.ID}">${type.ประเภท}</option>`;
      });
    }

    function renderPagination(containerId, currentPage, totalPages, tableKey) {
      const container = document.getElementById(containerId);
      if (!container) return;
      let html = '';
      if (totalPages > 1) {
        html += `<button data-page="${currentPage - 1}" data-table="${tableKey}" class="pagination-btn px-3 py-1 border rounded ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : ''}" ${currentPage === 1 ? 'disabled' : ''}>ก่อนหน้า</button>`;
        html += `<span class="px-4">หน้า ${currentPage} จาก ${totalPages}</span>`;
        html += `<button data-page="${currentPage + 1}" data-table="${tableKey}" class="pagination-btn px-3 py-1 border rounded ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : ''}" ${currentPage === totalPages ? 'disabled' : ''}>ถัดไป</button>`;
      }
      container.innerHTML = html;
    }

    // =================================================================
    // EVENT LISTENERS
    // =================================================================
    function setupEventListeners() {
      // Theme Toggle Click Handler
      const themeToggleBtn = document.getElementById('theme-toggle-btn');
      if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
          const currentTheme = document.body.getAttribute('data-theme') === 'dark' ? 'dark' : 'none';
          const newTheme = currentTheme === 'dark' ? 'none' : 'dark';
          localStorage.setItem('user-theme', newTheme);
          initTheme(newTheme);
          
          // Re-render statistics charts with new theme colors if on stats page
          if (appState.currentPage === 'stats' && appState.lastStatsData) {
            const data = appState.lastStatsData;
            renderFilesPerGroupChart(data.filesPerGroup);
            renderSatisfactionChart(data.satisfaction);
            if (data.filesPerCoop && data.filesPerCoop.length > 0) {
              renderFilesPerCoopChart(data.filesPerCoop.slice(0, 10));
              renderDownloadsPerCoopChart(data.filesPerCoop);
            }
          }
        });
      }

      // ✅ Dynamic validation for Central group
      const subadminCoopInput = document.getElementById('subadmin-file-coop');
      const subadminGroupSelect = document.getElementById('subadmin-file-group');
      if (subadminCoopInput && subadminGroupSelect) {
        subadminCoopInput.addEventListener('input', (e) => {
          subadminGroupSelect.required = (e.target.value !== 'ส่วนกลาง');
        });
      }
      
      const fileCoopInput = document.getElementById('file-coop');
      const fileGroupSelect = document.getElementById('file-group');
      if (fileCoopInput && fileGroupSelect) {
        fileCoopInput.addEventListener('input', (e) => {
          fileGroupSelect.required = (e.target.value !== 'ส่วนกลาง');
        });
      }

      // Helper to close all open nav dropdowns
      function closeAllNavDropdowns() {
        document.querySelectorAll('.nav-dropdown.is-open').forEach(dd => {
          dd.classList.remove('is-open');
          const btn = dd.querySelector('.nav-dropdown-trigger');
          if (btn) btn.setAttribute('aria-expanded', 'false');
        });
      }

      // Brand logo click -> return home / dashboard
      document.getElementById('brand-logo')?.addEventListener('click', (e) => {
        e.preventDefault();
        closeAllNavDropdowns();
        if (appState.currentUser) {
          const role = appState.currentUser.Role;
          renderPageContent(role === 'admin' ? 'admin-dashboard' : role === 'subadmin' ? 'subadmin-dashboard' : 'officer-dashboard');
        } else {
          renderPageContent('home');
        }
      });

      // Navigation
      document.body.addEventListener('click', (e) => {
        // Dropdown trigger toggle (click / keyboard accessible)
        const dropdownTrigger = e.target.closest('.nav-dropdown-trigger');
        if (dropdownTrigger) {
          e.preventDefault();
          const dropdown = dropdownTrigger.closest('.nav-dropdown');
          const willOpen = !dropdown.classList.contains('is-open');
          closeAllNavDropdowns();
          if (willOpen) {
            dropdown.classList.add('is-open');
            dropdownTrigger.setAttribute('aria-expanded', 'true');
          }
          return;
        }

        // Close dropdowns when clicking outside
        if (!e.target.closest('.nav-dropdown')) {
          closeAllNavDropdowns();
        }

        // Main navigation
        const navLink = e.target.closest('.nav-link');
        if (navLink && navLink.dataset.page) {
          e.preventDefault();
          const page = navLink.dataset.page;
          const groupId = navLink.dataset.groupid;
          closeAllNavDropdowns();
          document.getElementById('mobile-menu')?.classList.add('hidden');
          renderPageContent(page, { groupId });
        }

        // Mobile menu toggle
        const mobileMenuButton = e.target.closest('#mobile-menu-button');
        if (mobileMenuButton) {
          const mobileMenu = document.getElementById('mobile-menu');
          mobileMenu.classList.toggle('hidden');
        }

        // Pagination
        const paginationBtn = e.target.closest('.pagination-btn');
        if (paginationBtn) {
          const page = parseInt(paginationBtn.dataset.page, 10);
          const tableKey = paginationBtn.dataset.table;
          appState.tablePagination[tableKey].currentPage = page;
          if (tableKey === 'home') renderHomeTable();
          if (tableKey === 'group') renderGroupPage(appState.currentOptions.groupId);
          if (tableKey === 'adminFiles') renderAdminFilesTable();    // ✅ เพิ่ม
          if (tableKey === 'officerFiles') renderofficerFilesTable();
          if (tableKey === 'subadminFiles') renderSubadminFilesTable();  // ✅ เพิ่ม
        }
      });

      // Auth Buttons (delegated with .closest so icon/span clicks work)
      document.body.addEventListener('click', (e) => {
        if (e.target.closest('#login-btn, #mobile-login-btn')) {
          document.getElementById('login-modal').classList.add('flex');
          setTimeout(() => document.getElementById('username')?.focus(), 50);
        }
        if (e.target.closest('#logout-btn, #mobile-logout-btn')) {
          handleLogout();
        }
      });

      // Login Modal close / backdrop / Escape / password toggle
      const loginModalEl = document.getElementById('login-modal');
      document.getElementById('close-login-modal')?.addEventListener('click', () => {
        loginModalEl.classList.remove('flex');
      });
      document.getElementById('close-login-modal-x')?.addEventListener('click', () => {
        loginModalEl.classList.remove('flex');
      });
      loginModalEl?.addEventListener('click', (e) => {
        if (e.target === loginModalEl) loginModalEl.classList.remove('flex');
      });
      document.getElementById('toggle-login-password')?.addEventListener('click', (e) => {
        const pwd = document.getElementById('password');
        if (!pwd) return;
        const show = pwd.type === 'password';
        pwd.type = show ? 'text' : 'password';
        const btn = e.currentTarget;
        btn.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
        if (typeof lucide !== 'undefined') lucide.createIcons();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closeAllNavDropdowns();
          loginModalEl?.classList.remove('flex');
        }
      });
      document.getElementById('login-form').addEventListener('submit', handleLogin);

      // Filters
      // ✅ Home Page Filters
      document.getElementById('home-search-input').addEventListener('input', () => {
        appState.tablePagination.home.currentPage = 1; // reset page
        renderHomeTable();
      });
      document.getElementById('home-search-clear')?.addEventListener('click', () => {
        const input = document.getElementById('home-search-input');
        if (input) {
          input.value = '';
          input.focus();
        }
        appState.tablePagination.home.currentPage = 1;
        renderHomeTable();
      });
      document.getElementById('home-reset-filters')?.addEventListener('click', () => {
        const searchEl = document.getElementById('home-search-input');
        const groupEl = document.getElementById('home-group-filter');
        const typeEl = document.getElementById('home-type-filter');
        if (searchEl) searchEl.value = '';
        if (groupEl) {
          groupEl.value = 'all';
          groupEl.dispatchEvent(new Event('change'));
        }
        if (typeEl) {
          typeEl.value = 'all';
          typeEl.dispatchEvent(new Event('change'));
        }
        appState.tablePagination.home.currentPage = 1;
        renderHomeTable();
      });
      document.getElementById('home-group-filter').addEventListener('change', () => {
        appState.tablePagination.home.currentPage = 1;
        renderHomeTable();
      });
      document.getElementById('home-type-filter')?.addEventListener('change', () => {
        appState.tablePagination.home.currentPage = 1;
        renderHomeTable();
      });

      // ✅ Group Page Filters
      document.getElementById('group-search-input').addEventListener('input', () => {
        appState.tablePagination.group.currentPage = 1;
        renderGroupPage(appState.currentOptions.groupId);
      });
      document.getElementById('group-search-clear')?.addEventListener('click', () => {
        const input = document.getElementById('group-search-input');
        if (input) {
          input.value = '';
          input.focus();
        }
        appState.tablePagination.group.currentPage = 1;
        renderGroupPage(appState.currentOptions.groupId);
      });
      document.getElementById('group-reset-filters')?.addEventListener('click', () => {
        const searchEl = document.getElementById('group-search-input');
        const typeEl = document.getElementById('group-type-filter');
        if (searchEl) searchEl.value = '';
        if (typeEl) typeEl.value = 'all';
        appState.tablePagination.group.currentPage = 1;
        renderGroupPage(appState.currentOptions.groupId);
      });
      document.getElementById('group-type-filter')?.addEventListener('change', () => {
        appState.tablePagination.group.currentPage = 1;
        renderGroupPage(appState.currentOptions.groupId);
      });

      // ✅ Admin Files
      document.getElementById('admin-search-input').addEventListener('input', () => {
        appState.tablePagination.adminFiles.currentPage = 1;
        renderAdminFilesTable();
      });
      document.getElementById('admin-group-filter').addEventListener('change', () => {
        appState.tablePagination.adminFiles.currentPage = 1;
        renderAdminFilesTable();
      });
      document.getElementById('admin-type-filter')?.addEventListener('change', () => { // ✅
        appState.tablePagination.adminFiles.currentPage = 1;
        renderAdminFilesTable();
      });

      // ✅ Officer Page Filters
      document.getElementById('officer-search-input')?.addEventListener('input', () => {
        appState.tablePagination.officerFiles.currentPage = 1;
        renderofficerFilesTable();
      });
      document.getElementById('officer-group-filter')?.addEventListener('change', () => {
        appState.tablePagination.officerFiles.currentPage = 1;
        renderofficerFilesTable();
      });
      document.getElementById('officer-type-filter')?.addEventListener('change', () => {
        appState.tablePagination.officerFiles.currentPage = 1;
        renderofficerFilesTable();
      });

      // ✅ Subadmin Page Filters
      document.getElementById('subadmin-search-input')?.addEventListener('input', () => {
        appState.tablePagination.subadminFiles.currentPage = 1;
        renderSubadminFilesTable();
      });
      document.getElementById('subadmin-group-filter')?.addEventListener('change', () => {
        appState.tablePagination.subadminFiles.currentPage = 1;
        renderSubadminFilesTable();
      });
      document.getElementById('subadmin-type-filter')?.addEventListener('change', () => {
        appState.tablePagination.subadminFiles.currentPage = 1;
        renderSubadminFilesTable();
      });

      // ✅ File Preview
      document.body.addEventListener('click', (e) => {
        const previewBtn = e.target.closest('.preview-btn');
        if (previewBtn) {
          e.preventDefault();
          e.stopPropagation();
          const driveFileId = previewBtn.dataset.drivefileid;
          const fileName = previewBtn.dataset.filename || 'ไฟล์';
          const fileId = previewBtn.dataset.fileid;
          openPreviewModal(driveFileId, fileName, fileId);
        }
      });

      // Download & Satisfaction
      document.body.addEventListener('click', (e) => {
        const downloadBtn = e.target.closest('.download-btn');
        if (downloadBtn) {
          const fileId = downloadBtn.dataset.fileid;

          // ✅ Check if file is pending deletion
          const isPending = appState.pendingDeleteFileIds.includes(fileId); // ID is string usually, check type consistency
          const isAdmin = appState.currentUser && appState.currentUser.Role === 'admin';

          if (isPending && !isAdmin) {
            Swal.fire({
              icon: 'warning',
              title: 'ไม่สามารถดาวน์โหลดได้',
              text: 'ไฟล์นี้อยู่ระหว่างรอการอนุมัติลบ',
              confirmButtonText: 'ตกลง',
              confirmButtonColor: '#f59e0b'
            });
            return;
          }

          appState.fileToDownload = {
            fileId: fileId,
            driveFileId: downloadBtn.dataset.drivefileid
          };
          document.getElementById('satisfaction-modal').classList.add('flex');
        }
      });
      document.getElementById('satisfaction-modal').addEventListener('click', (e) => {
        const emoji = e.target.closest('.satisfaction-emoji');
        if (emoji) {
          handleSatisfaction(parseInt(emoji.dataset.score, 10));
        }
        if (e.target.id === 'skip-satisfaction-btn') {
          handleSatisfaction(0);
        }
      });

      // Admin: User Management
      document.getElementById('add-user-btn').addEventListener('click', handleAddUserClick);
      document.getElementById('close-user-modal').addEventListener('click', () => document.getElementById('user-modal').classList.remove('flex'));
      document.getElementById('user-form').addEventListener('submit', handleSaveUser);
      document.getElementById('users-table-body').addEventListener('click', e => {
        const editBtn = e.target.closest('.edit-user-btn');
        if (editBtn) handleEditUserClick(editBtn.dataset.userid);
        const deleteBtn = e.target.closest('.delete-user-btn');
        if (deleteBtn) handleDeleteUser(deleteBtn.dataset.userid);
      });

      // Admin: Group Management
      document.getElementById('add-group-btn').addEventListener('click', handleAddGroupClick);
      document.getElementById('close-group-modal').addEventListener('click', () => document.getElementById('group-modal').classList.remove('flex'));
      document.getElementById('group-form').addEventListener('submit', handleSaveGroup);
      document.getElementById('groups-table-body').addEventListener('click', e => {
        const editBtn = e.target.closest('.edit-group-btn');
        if (editBtn) handleEditGroupClick(editBtn.dataset.groupid);
        const deleteBtn = e.target.closest('.delete-group-btn');
        if (deleteBtn) handleDeleteGroup(deleteBtn.dataset.groupid);
      });

      // Admin: All Files
      document.getElementById('admin-files-table-body').addEventListener('click', e => {
        const deleteBtn = e.target.closest('.delete-file-btn');
        if (deleteBtn) handleDeleteFile(deleteBtn.dataset.fileid);
      });

      // ✅ Bulk Delete Handler
      document.getElementById('bulk-delete-btn').addEventListener('click', handleBulkDelete);

      // ✅ Setup logic for checkboxes
      document.getElementById('page-admin-files').addEventListener('change', e => {
        if (e.target.id === 'select-all-files') {
          const checkboxes = document.querySelectorAll('.file-checkbox');
          checkboxes.forEach(cb => cb.checked = e.target.checked);
          updateBulkDeleteButton();
        } else if (e.target.classList.contains('file-checkbox')) {
          updateBulkDeleteButton();
          // Update main checkbox state
          const all = document.querySelectorAll('.file-checkbox');
          const checked = document.querySelectorAll('.file-checkbox:checked');
          const selectAll = document.getElementById('select-all-files');
          if (selectAll) {
            selectAll.checked = all.length > 0 && all.length === checked.length;
            selectAll.indeterminate = checked.length > 0 && checked.length < all.length;
          }
        }
      });

      // officer: Profile
      document.getElementById('profile-form').addEventListener('submit', handleSaveProfile);

      // officer: File Management
      document.getElementById('file-form').addEventListener('submit', handleSaveFile);
      document.getElementById('cancel-edit-file-btn').addEventListener('click', resetFileForm);
      document.getElementById('officer-files-table-body').addEventListener('click', e => {
        const editBtn = e.target.closest('.edit-file-btn');
        if (editBtn) {
          const fileId = editBtn.dataset.fileid;
          // ✅ Check if pending delete
          if (appState.pendingDeleteFileIds.includes(fileId)) {
            Swal.fire({
              icon: 'warning',
              title: 'เอกสารรออนุมัติลบ',
              text: 'ไม่สามารถแก้ไขเอกสารที่อยู่ระหว่างการรออนุมัติลบได้',
              confirmButtonText: 'ตกลง',
              confirmButtonColor: '#fbbf24' // Amber/Yellow color
            });
            return;
          }
          handleEditFileClick(fileId);
        }
        const deleteBtn = e.target.closest('.delete-file-btn');
        if (deleteBtn) handleDeleteFile(deleteBtn.dataset.fileid);
        const requestDeleteBtn = e.target.closest('.request-delete-btn');
        if (requestDeleteBtn) {
          const fileId = requestDeleteBtn.dataset.fileid;
          if (appState.pendingDeleteFileIds.includes(fileId)) {
            Swal.fire({
              icon: 'warning',
              title: 'เอกสารรออนุมัติลบ',
              text: 'เอกสารนี้อยู่ระหว่างการรออนุมัติลบแล้ว',
              confirmButtonText: 'ตกลง',
              confirmButtonColor: '#fbbf24'
            });
            return;
          }
          handleRequestDelete(fileId);
        }
      });

      // ✅ Subadmin: File Management (separate table body)
      document.getElementById('subadmin-files-table-body')?.addEventListener('click', e => {
        const editBtn = e.target.closest('.subadmin-edit-file-btn');
        if (editBtn) {
          const fileId = editBtn.dataset.fileid;
          // Check if pending delete
          if (appState.pendingDeleteFileIds.includes(fileId)) {
            Swal.fire({
              icon: 'warning',
              title: 'เอกสารรออนุมัติลบ',
              text: 'ไม่สามารถแก้ไขเอกสารที่อยู่ระหว่างการรออนุมัติลบได้',
              confirmButtonText: 'ตกลง',
              confirmButtonColor: '#fbbf24'
            });
            return;
          }
          handleSubadminEditFileClick(fileId);
        }

        const deleteBtn = e.target.closest('.subadmin-request-delete-btn');
        if (deleteBtn) {
          const fileId = deleteBtn.dataset.fileid;
          if (appState.pendingDeleteFileIds.includes(fileId)) {
            Swal.fire({
              icon: 'warning',
              title: 'เอกสารรออนุมัติลบ',
              text: 'เอกสารนี้อยู่ระหว่างการรออนุมัติลบแล้ว',
              confirmButtonText: 'ตกลง',
              confirmButtonColor: '#fbbf24'
            });
            return;
          }
          handleRequestDelete(fileId);
        }
      });

      // ✅ Subadmin: Form event listeners
      document.getElementById('subadmin-file-form')?.addEventListener('submit', handleSubadminSaveFile);
      document.getElementById('cancel-subadmin-edit-btn')?.addEventListener('click', resetSubadminFileForm);
      document.getElementById('toggle-subadmin-file-form-btn')?.addEventListener('click', () => {
        const formContainer = document.getElementById('subadmin-file-form-container');
        const toggleBtn = document.getElementById('toggle-subadmin-file-form-btn');
        if (formContainer && toggleBtn) {
          const isHidden = formContainer.classList.contains('hidden');
          formContainer.classList.toggle('hidden');
          const label = toggleBtn.querySelector('span');
          const icon = toggleBtn.querySelector('i');
          if (isHidden) {
            if (label) label.textContent = 'ซ่อนฟอร์มแก้ไข';
            if (icon) icon.setAttribute('data-lucide', 'chevron-up');
          } else {
            if (label) label.textContent = 'เปิดฟอร์มแก้ไขไฟล์';
            if (icon) icon.setAttribute('data-lucide', 'chevron-down');
          }
          lucide.createIcons();
        }
      });

      // ✅ Subadmin Upload Form event listeners
      document.getElementById('toggle-subadmin-upload-form-btn')?.addEventListener('click', () => {
        const formContainer = document.getElementById('subadmin-upload-form-container');
        const toggleBtn = document.getElementById('toggle-subadmin-upload-form-btn');
        if (formContainer && toggleBtn) {
          const isHidden = formContainer.classList.contains('hidden');
          formContainer.classList.toggle('hidden');
          const label = toggleBtn.querySelector('span');
          const icon = toggleBtn.querySelector('i');
          if (isHidden) {
            if (label) label.textContent = 'ซ่อนฟอร์มเพิ่มไฟล์';
            if (icon) icon.setAttribute('data-lucide', 'chevron-up');
            // Populate type dropdown
            populateTypeDropdown(document.getElementById('subadmin-upload-type'));
          } else {
            if (label) label.textContent = 'เปิดฟอร์มเพิ่มไฟล์';
            if (icon) icon.setAttribute('data-lucide', 'plus');
          }
          lucide.createIcons();
        }
      });
      document.getElementById('subadmin-upload-form')?.addEventListener('submit', handleSubadminUpload);
      document.getElementById('subadmin-upload-file')?.addEventListener('change', (e) => {
        const files = Array.from(e.target.files);
        filesToUploadSubadmin = filesToUploadSubadmin.concat(files);
        updateSubadminFileList();
      });
      const subadminDropZone = document.getElementById('subadmin-drop-zone');
      if (subadminDropZone) {
        subadminDropZone.addEventListener('click', () => document.getElementById('subadmin-upload-file').click());
        subadminDropZone.addEventListener('dragover', (e) => { e.preventDefault(); subadminDropZone.classList.add('drop-zone--over'); });
        subadminDropZone.addEventListener('dragleave', () => subadminDropZone.classList.remove('drop-zone--over'));
        subadminDropZone.addEventListener('drop', (e) => {
          e.preventDefault();
          subadminDropZone.classList.remove('drop-zone--over');
          const files = Array.from(e.dataTransfer.files);
          filesToUploadSubadmin = filesToUploadSubadmin.concat(files);
          updateSubadminFileList();
        });
      }
      // HoldType custom for upload
      document.getElementById('subadmin-upload-holdtype')?.addEventListener('change', (e) => {
        const customInput = document.getElementById('subadmin-upload-holdtype-custom');
        if (e.target.value === 'อื่นๆ') {
          customInput.classList.remove('hidden');
        } else {
          customInput.classList.add('hidden');
        }
      });

      setupDragAndDrop();

      // ✅ Handle Custom Hold Type Visibility
      document.getElementById('file-holdtype')?.addEventListener('change', (e) => {
        const customInput = document.getElementById('file-holdtype-custom');
        if (e.target.value === 'อื่นๆ') {
          customInput.classList.remove('hidden');
          customInput.focus();
        } else {
          customInput.classList.add('hidden');
          customInput.value = '';
        }
      });

      // ✅ Handle Custom Hold Type Visibility - Subadmin
      document.getElementById('subadmin-file-holdtype')?.addEventListener('change', (e) => {
        const customInput = document.getElementById('subadmin-file-holdtype-custom');
        if (e.target.value === 'อื่นๆ') {
          customInput.classList.remove('hidden');
          customInput.focus();
        } else {
          customInput.classList.add('hidden');
          customInput.value = '';
        }
      });
    }

    // ✅ Toggle Add/Edit File Form (เวอร์ชันป้องกัน error)
    const toggleBtn = document.getElementById('toggle-file-form-btn');
    const formContainer = document.getElementById('file-form-container');

    if (toggleBtn && formContainer) {
      toggleBtn.addEventListener('click', () => {
        const isHidden = formContainer.classList.contains('hidden');
        formContainer.classList.toggle('hidden', !isHidden);

        // ✅ ปลอดภัยทุกกรณี
        const label = toggleBtn.querySelector('span');
        const icon = toggleBtn.querySelector('i');

        if (label) {
          label.textContent = isHidden ? 'ซ่อนฟอร์มเพิ่มไฟล์' : 'เปิดฟอร์มเพิ่มไฟล์';
        }
        if (icon) {
          icon.setAttribute('data-lucide', isHidden ? 'chevron-up' : 'chevron-down');
          lucide.createIcons();
        }
      });
    }



    // ✅ Auto-select Group when Cooperative is chosen
    document.getElementById('file-coop')?.addEventListener('change', () => {
      const selectedCoopName = document.getElementById('file-coop').value.trim();
      const coop = appState.allCoops.find(c => c.CoopName === selectedCoopName);
      if (coop && coop.GroupID) {
        document.getElementById('file-group').value = coop.GroupID;
      }
    });

    function updateLinkUI(hasLink) {
      const input = document.getElementById('import-folder-url');
      const saveBtn = document.getElementById('save-link-btn');
      const editBtn = document.getElementById('edit-link-btn');
      const deleteBtn = document.getElementById('delete-link-btn');
      
      if (hasLink) {
        input.readOnly = true;
        input.classList.add('bg-warm-100', 'text-warm-500');
        saveBtn.style.display = 'none';
        editBtn.style.display = 'flex';
        deleteBtn.style.display = 'flex';
      } else {
        input.readOnly = false;
        input.classList.remove('bg-warm-100', 'text-warm-500');
        saveBtn.style.display = 'flex';
        editBtn.style.display = 'none';
        deleteBtn.style.display = 'none';
      }
    }

    document.getElementById('import-coop-name')?.addEventListener('change', () => {
      const selectedCoopName = document.getElementById('import-coop-name').value.trim();
      const coop = appState.allCoops.find(c => c.CoopName === selectedCoopName);
      if (coop && coop.GroupID) {
        document.getElementById('import-group').value = coop.GroupID;
      }
      
      // โหลดลิงก์ที่เคยบันทึกไว้
      if (coop && coop.FolderURL) {
        document.getElementById('import-folder-url').value = coop.FolderURL;
        updateLinkUI(true);
      } else if (selectedCoopName) {
        const savedLink = localStorage.getItem('drive_link_' + selectedCoopName);
        if (savedLink) {
          document.getElementById('import-folder-url').value = savedLink;
          updateLinkUI(true);
        } else {
          document.getElementById('import-folder-url').value = '';
          updateLinkUI(false);
        }
      } else {
        document.getElementById('import-folder-url').value = '';
        updateLinkUI(false);
      }
    });

    function editDriveLink() {
      updateLinkUI(false);
      document.getElementById('import-folder-url').focus();
    }

    function deleteDriveLink() {
      const selectedCoopName = document.getElementById('import-coop-name').value.trim();
      if (!selectedCoopName) return;

      Swal.fire({
        title: 'ยืนยันการลบลิงก์?',
        text: `คุณต้องการลบลิงก์ของ "${selectedCoopName}" หรือไม่?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#6b6560',
        confirmButtonText: 'ลบลิงก์',
        cancelButtonText: 'ยกเลิก'
      }).then((result) => {
        if (result.isConfirmed) {
          const deleteBtn = document.getElementById('delete-link-btn');
          const originalHtml = deleteBtn.innerHTML;
          deleteBtn.innerHTML = '<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i>';
          deleteBtn.disabled = true;

          google.script.run
            .withSuccessHandler(response => {
              deleteBtn.innerHTML = originalHtml;
              deleteBtn.disabled = false;
              lucide.createIcons();

              if (response.success || response.message === 'ไม่พบข้อมูลสหกรณ์ในระบบ') {
                showToast('ลบลิงก์เรียบร้อยแล้ว', 'success');
                
                // อัปเดต state ทันที
                const coop = appState.allCoops.find(c => c.CoopName === selectedCoopName);
                if (coop) {
                  coop.FolderURL = '';
                }
                
                document.getElementById('import-folder-url').value = '';
                updateLinkUI(false);
              } else {
                showToast(response.message || 'ลบไม่สำเร็จ', 'error');
              }
            })
            .withFailureHandler(error => {
              deleteBtn.innerHTML = originalHtml;
              deleteBtn.disabled = false;
              lucide.createIcons();
              showToast('การเชื่อมต่อมีปัญหา', 'error');
            })
            .saveCoopDriveLink(selectedCoopName, "");
        }
      });
    }

    // ฟังก์ชันบันทึกลิงก์ Google Drive ลง Google Sheets
    function saveDriveLink() {
      const selectedCoopName = document.getElementById('import-coop-name').value.trim();
      const folderUrl = document.getElementById('import-folder-url').value.trim();
      
      if (!selectedCoopName) {
        showToast('กรุณาระบุชื่อสหกรณ์ก่อนบันทึกลิงก์', 'warning');
        return;
      }
      
      if (!folderUrl) {
        showToast('กรุณาระบุลิงก์โฟลเดอร์', 'warning');
        return;
      }
      
      const saveBtn = document.getElementById('save-link-btn');
      const originalHtml = saveBtn.innerHTML;
      saveBtn.innerHTML = '<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> <span>กำลังบันทึก...</span>';
      saveBtn.disabled = true;

      google.script.run
        .withSuccessHandler(response => {
          saveBtn.innerHTML = originalHtml;
          saveBtn.disabled = false;
          lucide.createIcons();

          if (response.success) {
            showToast(response.message, 'success');
            
            // อัปเดต state ทันที
            const coop = appState.allCoops.find(c => c.CoopName === selectedCoopName);
            if (coop) {
              coop.FolderURL = folderUrl;
            }
            
            localStorage.removeItem('drive_link_' + selectedCoopName);
            updateLinkUI(true);
          } else {
            showToast(response.message || 'บันทึกไม่สำเร็จ', 'error');
          }
        })
        .withFailureHandler(error => {
          saveBtn.innerHTML = originalHtml;
          saveBtn.disabled = false;
          lucide.createIcons();
          showToast('การเชื่อมต่อมีปัญหา', 'error');
        })
        .saveCoopDriveLink(selectedCoopName, folderUrl);
    }


    // =================================================================
    // EVENT HANDLERS
    // =================================================================
    function handleLogin(e) {
      e.preventDefault();
      showLoading();
      const credentials = {
        username: document.getElementById('username').value,
        password: document.getElementById('password').value
      };
      google.script.run
        .withSuccessHandler(response => {
          hideLoading();
          if (response.success) {
            appState.currentUser = response.user;
            localStorage.setItem('datahub_user', JSON.stringify(response.user));
            document.getElementById('login-modal').classList.remove('flex');
            document.getElementById('login-form').reset();
            showToast('เข้าสู่ระบบสำเร็จ!', 'success');

            // Set the new current page BEFORE rendering everything
            const role = appState.currentUser.Role;
            if (role === 'admin') {
              appState.currentPage = 'admin-dashboard';
            } else if (role === 'subadmin') {
              appState.currentPage = 'subadmin-dashboard';
            } else if (role === 'officer') {
              appState.currentPage = 'officer-dashboard';
            }

            renderAll(); // Now renderAll will render the correct dashboard page
          } else {
            showToast(response.message, 'error');
          }
        })
        .withFailureHandler(onFailure)
        .login(credentials);
    }

    function handleLogout() {
      Swal.fire({
        title: 'ยืนยันการออกจากระบบ?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#3085d6',
        cancelButtonColor: '#d33',
        confirmButtonText: 'ใช่, ออกจากระบบ',
        cancelButtonText: 'ยกเลิก'
      }).then((result) => {
        if (result.isConfirmed) {
          appState.currentUser = null;
          localStorage.removeItem('datahub_user');
          appState.currentPage = 'home'; // Reset to home page on logout
          showToast('ออกจากระบบแล้ว', 'info');
          renderAll();
        }
      });
    }

    // =================================================================
    // FILE PREVIEW FUNCTIONS
    // =================================================================
    // Preview timeout tracker
    let previewTimeoutId = null;
    let currentPreviewDownloadUrl = null;
    let currentPreviewDriveFileId = null;

    function setPreviewLoading(text, percent) {
      const loadingEl = document.getElementById('preview-loading');
      const loadingText = document.getElementById('preview-loading-text');
      const progressBar = document.getElementById('preview-progress-bar');
      if (loadingEl) loadingEl.style.display = 'flex';
      if (loadingText) loadingText.textContent = text;
      if (progressBar) progressBar.style.width = percent + '%';
    }

    function hidePreviewLoading() {
      const loadingEl = document.getElementById('preview-loading');
      if (loadingEl) loadingEl.style.display = 'none';
    }

    function openPreviewModal(driveFileId, fileName, fileId) {
      const modal = document.getElementById('file-preview-modal');
      const iframe = document.getElementById('preview-iframe');
      const img = document.getElementById('preview-image');
      const fileNameEl = document.getElementById('preview-file-name');
      const downloadBtn = document.getElementById('preview-download-btn');

      // แสดงชื่อไฟล์
      fileNameEl.textContent = fileName || 'ดูตัวอย่างไฟล์';

      // ล้างและซ่อนทั้งสองก่อน
      iframe.src = '';
      iframe.style.display = 'none';
      img.src = '';
      img.style.display = 'none';
      currentPreviewDownloadUrl = null;
      currentPreviewDriveFileId = driveFileId;

      // แสดง loading
      setPreviewLoading('กำลังเชื่อมต่อ...', 10);

      // เปิด modal
      modal.classList.add('flex');

      // ล้าง timeout เดิม
      if (previewTimeoutId) clearTimeout(previewTimeoutId);

      // ตั้ง timeout 30 วินาที — ถ้ายังโหลดไม่เสร็จ แสดงข้อความค้าง
      previewTimeoutId = setTimeout(function () {
        setPreviewLoading('⚠️ โหลดนานเกินไป - ลองปิดแล้วเปิดใหม่', 100);
        document.getElementById('preview-progress-bar').classList.remove('bg-accent');
        document.getElementById('preview-progress-bar').classList.add('bg-warning');
      }, 30000);

      // เรียก API เพื่อ set sharing permission และรับ preview URL
      setPreviewLoading('กำลังเตรียมไฟล์...', 30);

      google.script.run
        .withSuccessHandler(function (result) {
          if (result.success) {
            // เก็บ downloadUrl สำหรับใช้พิมพ์
            if (result.downloadUrl) {
              currentPreviewDownloadUrl = result.downloadUrl;
            }

            // อัปเดตชื่อไฟล์
            if (result.fileName) {
              fileNameEl.textContent = result.fileName;
            }

            setPreviewLoading('กำลังโหลดเนื้อหา...', 60);

            // แสดงตามประเภทไฟล์
            if (result.previewType === 'image') {
              // ภาพ: ใช้ <img> + base64
              img.onload = function () {
                hidePreviewLoading();
                if (previewTimeoutId) clearTimeout(previewTimeoutId);
              };
              img.onerror = function () {
                setPreviewLoading('❌ ไม่สามารถโหลดภาพได้', 100);
                if (previewTimeoutId) clearTimeout(previewTimeoutId);
              };
              img.style.display = 'block';
              img.src = result.previewData;
            } else if (result.previewType === 'pdf' && result.pdfBase64) {
              // PDF (รวมถึง DOC/XLS/PPT ที่แปลงเป็น PDF): สร้าง Blob URL
              try {
                const byteCharacters = atob(result.pdfBase64);
                const byteNumbers = new Array(byteCharacters.length);
                for (let i = 0; i < byteCharacters.length; i++) {
                  byteNumbers[i] = byteCharacters.charCodeAt(i);
                }
                const byteArray = new Uint8Array(byteNumbers);
                const pdfBlob = new Blob([byteArray], { type: 'application/pdf' });
                const blobUrl = URL.createObjectURL(pdfBlob);
                
                // ตรวจจับ iOS: iOS Safari ไม่รองรับ PDF ใน iframe 
                const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || 
                              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
                
                if (isIOS) {
                  // iOS: เปิด PDF โดยตรงในแท็บใหม่ (native PDF viewer)
                  hidePreviewLoading();
                  if (previewTimeoutId) clearTimeout(previewTimeoutId);
                  
                  const previewArea = iframe.parentElement;
                  const iosFallback = document.createElement('div');
                  iosFallback.id = 'ios-pdf-fallback';
                  iosFallback.className = 'flex flex-col items-center justify-center gap-4 p-6 text-center';
                  iosFallback.innerHTML = `
                    <svg class="w-16 h-16 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                    </svg>
                    <p class="text-warm-600 text-sm">ไฟล์ PDF พร้อมแล้ว (${(byteArray.length / (1024*1024)).toFixed(1)} MB)</p>
                    <button onclick="window.open('${blobUrl}', '_blank')" 
                      class="px-6 py-3 bg-accent text-white rounded-xl font-bold text-base hover:bg-accent-hover transition-smooth shadow-lg">
                      📄 เปิดดูเอกสาร
                    </button>
                    <p class="text-warm-400 text-xs">เอกสารจะเปิดในแท็บใหม่พร้อมแสดงครบทุกหน้า</p>
                  `;
                  previewArea.appendChild(iosFallback);
                  iframe.dataset.blobUrl = blobUrl;
                } else {
                  // Desktop / Android: แสดงใน iframe ได้ปกติ
                  iframe.onload = function () {
                    setPreviewLoading('แสดงผลสำเร็จ ✓', 100);
                    setTimeout(hidePreviewLoading, 500);
                    if (previewTimeoutId) clearTimeout(previewTimeoutId);
                  };
                  iframe.style.display = 'block';
                  iframe.src = blobUrl;
                  iframe.dataset.blobUrl = blobUrl;
                }
              } catch (pdfErr) {
                console.error('PDF Blob creation failed:', pdfErr);
                setPreviewLoading('❌ ไม่สามารถแสดงตัวอย่าง PDF ได้', 100);
                if (previewTimeoutId) clearTimeout(previewTimeoutId);
              }
            } else if (result.previewType === 'document') {
              // Fallback: เอกสาร ใช้ <iframe> + Google Drive Embed
              iframe.onload = function () {
                setPreviewLoading('แสดงผลสำเร็จ ✓', 100);
                setTimeout(hidePreviewLoading, 500);
                if (previewTimeoutId) clearTimeout(previewTimeoutId);
              };
              iframe.style.display = 'block';
              iframe.src = result.previewData;
            } else {
              if (previewTimeoutId) clearTimeout(previewTimeoutId);
              Swal.fire({
                icon: 'info',
                title: 'ไม่รองรับการดูตัวอย่าง',
                text: 'ไฟล์ประเภทนี้ไม่รองรับการดูตัวอย่าง',
                confirmButtonColor: '#3b82f6'
              });
              closePreviewModal();
            }
          } else {
            if (previewTimeoutId) clearTimeout(previewTimeoutId);
            Swal.fire({
              icon: 'error',
              title: 'ไม่สามารถดูตัวอย่างได้',
              text: result.message || 'เกิดข้อผิดพลาด',
              confirmButtonColor: '#3b82f6'
            });
            closePreviewModal();
          }
        })
        .withFailureHandler(function (error) {
          if (previewTimeoutId) clearTimeout(previewTimeoutId);
          Swal.fire({
            icon: 'error',
            title: 'เกิดข้อผิดพลาด',
            text: error.message || 'ไม่สามารถเชื่อมต่อได้',
            confirmButtonColor: '#3b82f6'
          });
          closePreviewModal();
        })
        .previewFile(driveFileId);

      // ตั้งค่าปุ่ม Download
      downloadBtn.onclick = function () {
        closePreviewModal();
        if (fileId && String(fileId).startsWith('T-')) {
          downloadTemplateFile(driveFileId, fileName);
          return;
        }
        appState.fileToDownload = {
          fileId: fileId,
          driveFileId: driveFileId
        };
        document.getElementById('satisfaction-modal').classList.add('flex');
      };
    }

    function closePreviewModal() {
      const modal = document.getElementById('file-preview-modal');
      const iframe = document.getElementById('preview-iframe');
      const img = document.getElementById('preview-image');
      if (previewTimeoutId) { clearTimeout(previewTimeoutId); previewTimeoutId = null; }
      modal.classList.remove('flex');
      // Revoke Blob URL ถ้ามี เพื่อป้องกัน memory leak
      if (iframe.dataset.blobUrl) {
        URL.revokeObjectURL(iframe.dataset.blobUrl);
        delete iframe.dataset.blobUrl;
      }
      iframe.src = '';
      iframe.style.display = 'none';
      img.src = '';
      img.style.display = 'none';
      // ลบ iOS PDF fallback div ถ้ามี
      const iosFallback = document.getElementById('ios-pdf-fallback');
      if (iosFallback) iosFallback.remove();
      currentPreviewDownloadUrl = null;
      currentPreviewDriveFileId = null;
      hidePreviewLoading();
      // Reset progress bar color
      const pb = document.getElementById('preview-progress-bar');
      if (pb) { pb.classList.remove('bg-warning'); pb.classList.add('bg-accent'); pb.style.width = '0%'; }
    }

    function openPreviewInNewTab() {
      if (currentPreviewDriveFileId) {
        window.open(`https://drive.google.com/file/d/${currentPreviewDriveFileId}/view?usp=sharing`, '_blank');
      } else if (currentPreviewDownloadUrl) {
        window.open(currentPreviewDownloadUrl, '_blank');
      } else {
        showToast('ไม่พบที่อยู่ไฟล์สำหรับเปิดแท็บใหม่', 'warning');
      }
    }

    function printPreview() {
      const iframe = document.getElementById('preview-iframe');
      const img = document.getElementById('preview-image');
      const fileName = document.getElementById('preview-file-name').textContent || 'ไฟล์';

      if (iframe.style.display !== 'none' && iframe.src) {
        // สำหรับเอกสาร — ดึงไฟล์จาก backend เป็น base64 แล้วพิมพ์จาก blob (ไม่เปิด Google Drive UI)
        const driveId = currentPreviewDriveFileId;
        if (!driveId) {
          showToast('ไม่พบข้อมูลไฟล์สำหรับพิมพ์', 'warning');
          return;
        }

        showToast('กำลังเตรียมเอกสารสำหรับพิมพ์...', 'info');

        google.script.run
          .withSuccessHandler(function (result) {
            if (result.success) {
              try {
                // แปลง base64 เป็น Blob
                const byteCharacters = atob(result.data);
                const byteNumbers = new Array(byteCharacters.length);
                for (let i = 0; i < byteCharacters.length; i++) {
                  byteNumbers[i] = byteCharacters.charCodeAt(i);
                }
                const byteArray = new Uint8Array(byteNumbers);
                const blob = new Blob([byteArray], { type: result.mimeType || 'application/pdf' });
                const blobUrl = URL.createObjectURL(blob);

                // เปิดหน้าต่างใหม่ที่มี iframe แสดง PDF แล้วสั่ง print
                const printWindow = window.open('', '_blank');
                if (printWindow) {
                  printWindow.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                      <title>พิมพ์ - ${fileName}</title>
                      <style>
                        body { margin: 0; padding: 0; }
                        iframe { width: 100%; height: 100vh; border: none; }
                      
    /* Dropdown Enhancements */
    #group-dropdown {
      background: white !important;
      border: 1px solid var(--border-subtle) !important;
      box-shadow: 0 10px 25px rgba(45, 42, 38, 0.1) !important;
      border-radius: 12px !important;
      padding: 8px !important;
      min-width: 220px !important;
    }

    #group-dropdown a {
      color: var(--text-primary) !important;
      padding: 10px 16px !important;
      border-radius: 8px !important;
      transition: all 0.2s ease !important;
      font-size: 0.925rem !important;
      display: block !important;
    }

    #group-dropdown a:hover {
      background-color: var(--bg-muted) !important;
      color: var(--accent) !important;
      padding-left: 20px !important;
    }
  </style>
                    </head>
                    <body>
                      <iframe src="${blobUrl}" onload="setTimeout(function(){ window.print(); }, 500);"></iframe>
                    </body>
                    </html>
                  `);
                  printWindow.document.close();
                } else {
                  showToast('ไม่สามารถเปิดหน้าต่างใหม่ได้ กรุณาอนุญาต popup', 'warning');
                  URL.revokeObjectURL(blobUrl);
                }
              } catch (e) {
                showToast('เกิดข้อผิดพลาดในการเตรียมเอกสาร: ' + e.message, 'error');
              }
            } else {
              showToast(result.message || 'ไม่สามารถเตรียมเอกสารสำหรับพิมพ์ได้', 'error');
            }
          })
          .withFailureHandler(function (error) {
            showToast('เกิดข้อผิดพลาด: ' + (error.message || 'ไม่สามารถเชื่อมต่อได้'), 'error');
          })
          .getFileForPrint(driveId);
      } else if (img.style.display !== 'none' && img.src) {
        // สำหรับรูปภาพ — สร้างหน้าต่างใหม่แล้วสั่ง print
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
              <title>พิมพ์ - ${fileName}</title>
              <style>
                @page { margin: 1cm; }
                body {
                  margin: 0; padding: 0;
                  display: flex; justify-content: center; align-items: center;
                  min-height: 100vh;
                }
                img {
                  max-width: 100%; max-height: 100vh;
                  object-fit: contain;
                }
              
    /* Dropdown Enhancements */
    #group-dropdown {
      background: white !important;
      border: 1px solid var(--border-subtle) !important;
      box-shadow: 0 10px 25px rgba(45, 42, 38, 0.1) !important;
      border-radius: 12px !important;
      padding: 8px !important;
      min-width: 220px !important;
    }

    #group-dropdown a {
      color: var(--text-primary) !important;
      padding: 10px 16px !important;
      border-radius: 8px !important;
      transition: all 0.2s ease !important;
      font-size: 0.925rem !important;
      display: block !important;
    }

    #group-dropdown a:hover {
      background-color: var(--bg-muted) !important;
      color: var(--accent) !important;
      padding-left: 20px !important;
    }
  </style>
            </head>
            <body>
              <img src="${img.src}" onload="window.print(); window.close();" />
            </body>
            </html>
          `);
          printWindow.document.close();
        }
      } else {
        showToast('ไม่มีเนื้อหาในการพิมพ์', 'warning');
      }
    }

    function handleSatisfaction(score) {
      document.getElementById('satisfaction-modal').classList.remove('flex');
      if (!appState.fileToDownload) return;

      showLoading();
      const { fileId, driveFileId } = appState.fileToDownload;
      google.script.run
        .withSuccessHandler(response => {
          hideLoading();
          if (response.success) {
            window.open(response.url, '_blank');
            // Refresh data to show updated download count
            google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
          } else {
            showToast(response.message, 'error');
          }
          appState.fileToDownload = null;
        })
        .withFailureHandler(onFailure)
        .recordDownloadAndGetFileUrl(fileId, driveFileId, score);
    }

    // User Handlers
    function handleAddUserClick() {
      document.getElementById('user-form').reset();
      document.getElementById('user-id').value = '';
      document.getElementById('user-modal-title').textContent = 'เพิ่มผู้ใช้ใหม่';
      document.getElementById('user-password').setAttribute('required', 'required');
      document.getElementById('user-modal').classList.add('flex');
    }

    function handleEditUserClick(userId) {
      const user = appState.allUsers.find(u => u.UserID === userId);
      if (user) {
        document.getElementById('user-form').reset();
        document.getElementById('user-id').value = user.UserID;
        document.getElementById('user-fullname').value = user.FullName;
        document.getElementById('user-username').value = user.Username;
        document.getElementById('user-role').value = user.Role;
        document.getElementById('user-modal-title').textContent = 'แก้ไขข้อมูลผู้ใช้';
        document.getElementById('user-password').removeAttribute('required');
        document.getElementById('user-modal').classList.add('flex');
      }
    }

    function handleSaveUser(e) {
      e.preventDefault();
      showLoading();
      const userData = {
        UserID: document.getElementById('user-id').value,
        FullName: document.getElementById('user-fullname').value,
        Username: document.getElementById('user-username').value,
        Password: document.getElementById('user-password').value,
        Role: document.getElementById('user-role').value,
      };
      google.script.run
        .withSuccessHandler(response => {
          hideLoading();
          showToast(response.message, response.success ? 'success' : 'error');
          if (response.success) {
            document.getElementById('user-modal').classList.remove('flex');
            renderUsersTable();
          }
        })
        .withFailureHandler(onFailure)
        .saveUser(userData, appState.currentUser.UserID);
    }

    function handleDeleteUser(userId) {
      Swal.fire({
        title: 'ต้องการลบผู้ใช้นี้?',
        text: "การกระทำนี้ไม่สามารถย้อนกลับได้!",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#6b6560',
        confirmButtonText: 'ใช่, ลบเลย!',
        cancelButtonText: 'ยกเลิก'
      }).then((result) => {
        if (result.isConfirmed) {
          showLoading();
          google.script.run
            .withSuccessHandler(response => {
              hideLoading();
              showToast(response.message, response.success ? 'success' : 'error');
              if (response.success) {
                renderUsersTable();
              }
            })
            .withFailureHandler(onFailure)
            .deleteUser(userId, appState.currentUser.UserID);
        }
      });
    }

    // Group Handlers
    function handleAddGroupClick() {
      document.getElementById('group-form').reset();
      document.getElementById('group-id').value = '';
      document.getElementById('group-modal-title').textContent = 'เพิ่มกลุ่มงานใหม่';
      document.getElementById('group-modal').classList.add('flex');
    }

    function handleEditGroupClick(groupId) {
      const group = appState.allGroups.find(g => g.GroupID === groupId);
      if (group) {
        document.getElementById('group-form').reset();
        document.getElementById('group-id').value = group.GroupID;
        document.getElementById('group-name').value = group.GroupName;
        document.getElementById('group-modal-title').textContent = 'แก้ไขชื่อกลุ่มงาน';
        document.getElementById('group-modal').classList.add('flex');
      }
    }

    function handleSaveGroup(e) {
      e.preventDefault();
      showLoading();
      const groupData = {
        GroupID: document.getElementById('group-id').value,
        GroupName: document.getElementById('group-name').value,
      };
      google.script.run
        .withSuccessHandler(response => {
          hideLoading();
          showToast(response.message, response.success ? 'success' : 'error');
          if (response.success) {
            document.getElementById('group-modal').classList.remove('flex');
            // Refresh all data as groups affect menus
            google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
          }
        })
        .withFailureHandler(onFailure)
        .saveGroup(groupData, appState.currentUser.UserID);
    }

    function handleDeleteGroup(groupId) {
      Swal.fire({
        title: 'ต้องการลบกลุ่มงานนี้?',
        text: "คุณจะสามารถลบได้ก็ต่อเมื่อไม่มีไฟล์อยู่ในกลุ่มงานนี้แล้ว",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#6b6560',
        confirmButtonText: 'ใช่, ลบเลย!',
        cancelButtonText: 'ยกเลิก'
      }).then((result) => {
        if (result.isConfirmed) {
          showLoading();
          google.script.run
            .withSuccessHandler(response => {
              hideLoading();
              showToast(response.message, response.success ? 'success' : 'error');
              if (response.success) {
                google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
              }
            })
            .withFailureHandler(onFailure)
            .deleteGroup(groupId, appState.currentUser.UserID);
        }
      });
    }

    // Profile Handler
    function handleSaveProfile(e) {
      e.preventDefault();
      showLoading();
      const userData = {
        UserID: document.getElementById('profile-userid').value,
        FullName: document.getElementById('profile-fullname').value,
        Username: document.getElementById('profile-username').value,
        Password: document.getElementById('profile-password').value,
        Role: appState.currentUser.Role // Role cannot be changed here
      };
      google.script.run
        .withSuccessHandler(response => {
          hideLoading();
          showToast(response.message, response.success ? 'success' : 'error');
          if (response.success) {
            // Update local user data
            appState.currentUser.FullName = userData.FullName;
            appState.currentUser.Username = userData.Username;
            renderAuthButtons();
          }
        })
        .withFailureHandler(onFailure)
        .saveUser(userData, appState.currentUser.UserID);
    }

    // File Handlers
    let filesToUpload = [];

    function setupDragAndDrop() {
      const dropZoneElement = document.getElementById("officer-drop-zone");
      const inputElement = document.getElementById("file-upload");

      // ตรวจสอบว่า elements มีอยู่จริง
      if (!dropZoneElement || !inputElement) {
        console.log("Officer drop-zone or file-upload input not found");
        return;
      }

      dropZoneElement.addEventListener("click", (e) => {
        // เปลี่ยนจากการ block default/bubbling เป็นการเช็คว่าถ้ายังไม่ได้กดที่ตัว input ให้ไปกระตุ้น input
        if (e.target !== inputElement) {
          inputElement.click();
        }
      });
      inputElement.addEventListener("change", () => {
        if (inputElement.files.length) {
          updateThumbnail(Array.from(inputElement.files));
        }
      });

      dropZoneElement.addEventListener("dragover", e => {
        e.preventDefault();
        e.stopPropagation();
        dropZoneElement.classList.add("drop-zone--over");
      });

      dropZoneElement.addEventListener("dragenter", e => {
        e.preventDefault();
        e.stopPropagation();
        dropZoneElement.classList.add("drop-zone--over");
      });

      ["dragleave", "dragend"].forEach(type => {
        dropZoneElement.addEventListener(type, () => {
          dropZoneElement.classList.remove("drop-zone--over");
        });
      });

      dropZoneElement.addEventListener("drop", e => {
        e.preventDefault();
        e.stopPropagation();
        const droppedFiles = e.dataTransfer.files;
        if (droppedFiles && droppedFiles.length) {
          filesToUpload = Array.from(droppedFiles);
          updateThumbnail(filesToUpload);
        }
        dropZoneElement.classList.remove("drop-zone--over");
      });
    }

    function updateThumbnail(selectedFiles) {
      const fileListContainer = document.getElementById("file-list");
      if (!fileListContainer) return;

      // ตรวจสอบขนาดไฟล์รวมทั้งหมดไม่เกิน 30 MB
      const MAX_TOTAL_SIZE = 30 * 1024 * 1024; // 30 MB
      const totalSize = selectedFiles.reduce((sum, f) => sum + f.size, 0);

      if (totalSize > MAX_TOTAL_SIZE) {
        Swal.fire({
          icon: 'warning',
          title: 'ไฟล์มีขนาดใหญ่เกินไป',
          text: 'ขนาดไฟล์รวมทั้งหมดต้องไม่เกิน 30 MB (เนื่องจากข้อจำกัดในการส่งข้อมูลไปยัง Google Apps Script)',
          confirmButtonColor: '#c27b53'
        });
        const inputElement = document.getElementById("file-upload");
        if (inputElement) inputElement.value = '';
        filesToUpload = [];
        fileListContainer.innerHTML = '';
        return;
      }

      fileListContainer.innerHTML = '';
      filesToUpload = selectedFiles;

      if (filesToUpload.length > 0) {
        fileListContainer.innerHTML = filesToUpload.map((file, i) => {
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
              <button type="button" class="file-item-remove" onclick="removeOfficerFile(${i})" title="ลบไฟล์">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                </svg>
              </button>
            </div>
          `;
        }).join('');
      }
    }

    window.removeOfficerFile = function(index) {
      filesToUpload.splice(index, 1);
      updateThumbnail(filesToUpload);
    };

    function handleSaveFile(e) {
      e.preventDefault();
      if (filesToUpload.length === 0 && !document.getElementById('file-id').value) {
        showToast('กรุณาเลือกไฟล์อย่างน้อย 1 ไฟล์', 'warning');
        return;
      }

      // ตรวจสอบขนาดไฟล์รวมทั้งหมดไม่เกิน 30 MB
      const MAX_TOTAL_SIZE = 30 * 1024 * 1024; // 30 MB
      const totalSize = filesToUpload.reduce((sum, f) => sum + f.size, 0);
      if (totalSize > MAX_TOTAL_SIZE) {
        Swal.fire({
          icon: 'warning',
          title: 'ไฟล์มีขนาดใหญ่เกินไป',
          text: 'ขนาดไฟล์รวมทั้งหมดต้องไม่เกิน 30 MB (เนื่องจากข้อจำกัดในการส่งข้อมูลไปยัง Google Apps Script)',
          confirmButtonColor: '#c27b53'
        });
        return;
      }

      showLoading();

      const filePromises = filesToUpload.map(file => {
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

      Promise.all(filePromises)
        .then(fileData => {
          // หา coopId จากชื่อที่ user พิมพ์/เลือก
          const selectedCoopName = document.getElementById('file-coop').value.trim();
          const selectedCoop = appState.allCoops.find(c => c.CoopName === selectedCoopName);
          const coopId = selectedCoop ? selectedCoop.CoopID : '';

          // ✅ Handle Custom Hold Type
          let holdType = document.getElementById('file-holdtype').value;
          if (holdType === 'อื่นๆ') {
            holdType = document.getElementById('file-holdtype-custom').value.trim();
            if (!holdType) {
              hideLoading();
              showToast('กรุณาระบุสถานะเอกสาร (อื่นๆ)', 'warning');
              return;
            }
          }

          // สร้าง formObject และส่ง CoopID แทนชื่อ
          const formObject = {
            FileID: document.getElementById('file-id').value,
            Title: document.getElementById('file-title').value,
            SubTitle: document.getElementById('file-subtitle').value,
            GroupID: document.getElementById('file-group').value,
            TypeID: document.getElementById('file-type').value,
            CoopID: coopId,
            CoopName: selectedCoopName,
            UserID: appState.currentUser.UserID,
            SendLine: document.getElementById('file-send-line').checked,
            files: fileData,
            HoldType: holdType || '',
            HoldDate: document.getElementById('file-holddate').value || ''
          };
          if (!coopId) {
            hideLoading();
            showToast('ไม่พบสหกรณ์ที่เลือก กรุณาเลือกชื่อจากรายการ', 'warning');
            return;
          }
          google.script.run
            .withSuccessHandler(response => {
              hideLoading();
              showToast(response.message, response.success ? 'success' : 'error');
              if (response.success) {
                resetFileForm();
                google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
              }
            })
            .withFailureHandler(onFailure)
            .uploadFiles(formObject);
        })
        .catch(err => {
          hideLoading();
          onFailure(err);
        });
    }

    function handleEditFileClick(fileId) {
      const file = appState.allFiles.find(f => f.FileID === fileId);
      if (file) {
        document.getElementById('file-form-title').textContent = 'แก้ไขข้อมูล และ/หรือ เพิ่มไฟล์แนบ';
        document.getElementById('file-id').value = file.FileID;
        document.getElementById('file-title').value = file.Title;
        document.getElementById('file-subtitle').value = file.SubTitle || '';
        document.getElementById('file-group').value = file.GroupID;
        document.getElementById('file-type').value = file.TypeID || '';

        // ✅ Handle Edit Mode for Custom Hold Type
        const holdTypeSelect = document.getElementById('file-holdtype');
        const customInput = document.getElementById('file-holdtype-custom');
        // Standard values provided in the HTML options (excluding 'อื่นๆ' to handle it as custom)
        const standardValues = ["", "รับจดทะเบียน", "ถือใช้", "ลงวันที่", "ประกาศ ณ วันที่"];

        if (standardValues.includes(file.HoldType)) {
          holdTypeSelect.value = file.HoldType;
          customInput.classList.add('hidden');
          customInput.value = '';
        } else if (file.HoldType) {
          // If value exists but not in standard list -> It's a custom value
          holdTypeSelect.value = 'อื่นๆ';
          customInput.classList.remove('hidden');
          customInput.value = file.HoldType;
        } else {
          holdTypeSelect.value = '';
          customInput.classList.add('hidden');
          customInput.value = '';
        }
        // file.HoldDate น่าจะเป็น formatted string เพราะ getSheetData() format ไว้
        // แต่ถ้าเป็น formatted 'dd/MM/yyyy HH:mm' เราต้องแปลงกลับเป็น ISO yyyy-MM-dd เพื่อเติม <input type="date">
        if (file.HoldDate) {
          try {
            if (file.HoldDate.includes('/')) {
              const parts = file.HoldDate.split(' ')[0].split('/');
              const day = parts[0].padStart(2, '0');
              const month = parts[1].padStart(2, '0');
              let year = parseInt(parts[2], 10);
              if (year > 2400) year -= 543;
              document.getElementById('file-holddate').value = `${year}-${month}-${day}`; // yyyy-mm-dd
            } else {
              const parts = file.HoldDate.split('-');
              if (parts.length === 3) {
                let year = parseInt(parts[0], 10);
                if (year > 2400) year -= 543;
                document.getElementById('file-holddate').value = `${year}-${parts[1]}-${parts[2]}`;
              } else {
                document.getElementById('file-holddate').value = file.HoldDate;
              }
            }
          } catch (err) {
            document.getElementById('file-holddate').value = '';
          }
        } else {
          document.getElementById('file-holddate').value = '';
        }

        // ✅ ดึงชื่อสหกรณ์ขึ้นมาด้วย
        const coopName = file.CoopName || '';
        document.getElementById('file-coop').value = coopName;
        document.getElementById('file-group').required = (coopName !== 'ส่วนกลาง');
        
        document.getElementById('cancel-edit-file-btn').classList.remove('hidden');

        // ✅ เปิดฟอร์มอัตโนมัติถ้ายังซ่อนอยู่
        const formContainer = document.getElementById('file-form-container');
        if (formContainer && formContainer.classList.contains('hidden')) {
          formContainer.classList.remove('hidden');

          const toggleBtn = document.getElementById('toggle-file-form-btn');
          if (toggleBtn) {
            const label = toggleBtn.querySelector('span');
            const icon = toggleBtn.querySelector('i');
            if (label) label.textContent = 'ซ่อนฟอร์มเพิ่มไฟล์';
            if (icon) icon.setAttribute('data-lucide', 'chevron-up');
            lucide.createIcons();
          }
        }
        window.scrollTo(0, 0);
      }
    }

    function resetFileForm() {
      document.getElementById('file-form').reset();
      document.getElementById('file-form-title').textContent = 'เพิ่มไฟล์ใหม่';
      document.getElementById('file-id').value = '';
      document.getElementById('cancel-edit-file-btn').classList.add('hidden');
      // ✅ ซ่อนฟอร์มกลับ
      const formContainer = document.getElementById('file-form-container');
      if (formContainer && !formContainer.classList.contains('hidden')) {
        formContainer.classList.add('hidden');

        const toggleBtn = document.getElementById('toggle-file-form-btn');
        if (toggleBtn) {
          const label = toggleBtn.querySelector('span');
          const icon = toggleBtn.querySelector('i');
          if (label) label.textContent = 'เปิดฟอร์มเพิ่มไฟล์';
          if (icon) icon.setAttribute('data-lucide', 'chevron-down');
          lucide.createIcons();
        }
      }
      filesToUpload = [];
      filesToUpload = [];
      document.getElementById("file-list").innerHTML = '';

      // Reset Custom Input
      document.getElementById('file-holdtype-custom').classList.add('hidden');
      document.getElementById('file-holdtype-custom').value = '';
    }

    function handleDeleteFile(fileId) {
      Swal.fire({
        title: 'ย้ายไฟล์ไปถังขยะ?',
        text: "ไฟล์จะถูกย้ายไปถังขยะ สามารถกู้คืนได้ภายใน 1 ปี",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#c27b53',
        cancelButtonColor: '#6b6560',
        confirmButtonText: '🗑️ ย้ายไปถังขยะ',
        cancelButtonText: 'ยกเลิก'
      }).then((result) => {
        if (result.isConfirmed) {
          showLoading();
          google.script.run
            .withSuccessHandler(response => {
              hideLoading();
              showToast(response.message, response.success ? 'success' : 'error');
              if (response.success) {
                google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
              }
            })
            .withFailureHandler(onFailure)
            .deleteFile(fileId, appState.currentUser.FullName, appState.currentUser.UserID);
        }
      });
    }

    // ✅ Bulk Delete Logic
    function updateBulkDeleteButton() {
      const checked = document.querySelectorAll('.file-checkbox:checked');
      const btn = document.getElementById('bulk-delete-btn');
      const countSpan = document.getElementById('selected-count');

      if (checked.length > 0) {
        btn.classList.remove('hidden');
        countSpan.textContent = checked.length;
      } else {
        btn.classList.add('hidden');
      }
    }

    // This helper is called after table render to ensure events work (though we used delegated events on container)
    function bindCheckboxEvents() {
      // Reset header checkbox
      const selectAll = document.getElementById('select-all-files');
      if (selectAll) {
        selectAll.checked = false;
        selectAll.indeterminate = false;
      }
      updateBulkDeleteButton();
    }

    function handleBulkDelete() {
      const checked = document.querySelectorAll('.file-checkbox:checked');
      if (checked.length === 0) return;

      const fileIds = Array.from(checked).map(cb => cb.value);

      Swal.fire({
        title: `ย้าย ${fileIds.length} รายการไปถังขยะ?`,
        text: "ไฟล์ทั้งหมดจะถูกย้ายไปถังขยะ สามารถกู้คืนได้ภายใน 1 ปี",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#c27b53',
        cancelButtonColor: '#6b6560',
        confirmButtonText: '🗑️ ย้ายไปถังขยะ',
        cancelButtonText: 'ยกเลิก'
      }).then((result) => {
        if (result.isConfirmed) {
          showLoading();
          google.script.run
            .withSuccessHandler(response => {
              hideLoading();
              showToast(response.message, response.success ? 'success' : 'error');
              if (response.success) {
                google.script.run.withSuccessHandler(onInitialDataSuccess).getInitialData();
                // Reset button
                document.getElementById('bulk-delete-btn').classList.add('hidden');
              }
            })
            .withFailureHandler(onFailure)
            .deleteMultipleFiles(fileIds, appState.currentUser.FullName, appState.currentUser.UserID);
        }
      });
    }

    function handleRequestDelete(fileId) {
      Swal.fire({
        title: 'ขอลบไฟล์นี้?',
        input: 'text',
        inputLabel: 'กรุณาระบุเหตุผลในการลบ',
        inputPlaceholder: 'เช่น ข้อมูลซ้ำ หรือข้อมูลไม่ถูกต้อง...',
        showCancelButton: true,
        confirmButtonText: 'ส่งคำขอ',
        cancelButtonText: 'ยกเลิก',
        preConfirm: (reason) => {
          if (!reason) Swal.showValidationMessage('กรุณาระบุเหตุผล');
          return reason;
        }
      }).then(result => {
        if (result.isConfirmed) {
          showLoading();
          google.script.run
            .withSuccessHandler(response => {
              hideLoading();
              showToast(response.message, response.success ? 'success' : 'error');
              if (response.success) {
                // ✅ Update local state immediately
                if (!appState.pendingDeleteFileIds.includes(fileId)) {
                  appState.pendingDeleteFileIds.push(fileId);
                }
                renderofficerFilesTable();
              }
            })
            .withFailureHandler(onFailure)
            .requestDeleteFile(fileId, appState.currentUser.UserID, result.value);
        }
      });
    }

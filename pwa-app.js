/**
 * Native-like PWA Shell Controller for Datahub (ระบบคลังไฟล์เอกสารสหกรณ์)
 * Role-Aware Bottom Navigation, Swipeable Bottom Sheets, History/Back Stack,
 * Pull-to-Refresh, Web Share API, Instant-Boot SWR Sync, and Smart Install UX.
 */
(function () {
  'use strict';

  // Skip Native Shell chrome if running inside legacy Google Apps Script iframe
  if (typeof isNativeGAS !== 'undefined' && isNativeGAS) {
    return;
  }

  const THEME_COLORS = {
    light: '#faf8f5',
    dark: '#1a1816'
  };

  let deferredInstallPrompt = null;
  let waitingServiceWorker = null;
  let isApplyingPopState = false;
  let pendingSyntheticPops = 0;
  const pageHistoryStack = ['home'];

  function haptic(ms = 8) {
    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch (_) {}
  }

  function isStandaloneMode() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: window-controls-overlay)').matches ||
      window.navigator.standalone === true
    );
  }

  function isIOSDevice() {
    const ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function escapeSafe(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // =========================================================================
  // 1. DYNAMIC STATUS BAR THEME COLOR
  // =========================================================================
  function syncMetaThemeColor() {
    const isDark = document.body.getAttribute('data-theme') === 'dark';
    const color = isDark ? THEME_COLORS.dark : THEME_COLORS.light;
    let meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', color);
  }

  // =========================================================================
  // 2. INLINE SVG ICONS FOR NATIVE BOTTOM NAVIGATION
  // =========================================================================
  function svgIcon(name, size = 21) {
    const paths = {
      home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
      folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
      templates: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="8" x2="16" y1="13" y2="13"/><line x1="8" x2="13" y1="17" y2="17"/>',
      stats: '<line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/>',
      user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
      upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
      inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
      bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
      dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
      clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
      grid: '<circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/><circle cx="5" cy="12" r="1.5"/>',
      plus: '<line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/>',
      filter: '<line x1="4" x2="20" y1="6" y2="6"/><line x1="7" x2="17" y1="12" y2="12"/><line x1="10" x2="14" y1="18" y2="18"/>',
      share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
      download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>'
    };
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.home}</svg>`;
  }

  // =========================================================================
  // 3. INJECT NATIVE SHELL CHROME
  // =========================================================================
  function injectShellElements() {
    // 3.1 Top Offline Banner
    if (!document.getElementById('pwa-offline-bar')) {
      const offlineBar = document.createElement('div');
      offlineBar.id = 'pwa-offline-bar';
      offlineBar.className = 'pwa-offline-bar';
      offlineBar.innerHTML = `
        <span>⚡ โหมดออฟไลน์ — แสดงข้อมูลล่าสุดจากแคชในเครื่อง (ค้นหาเอกสารได้ปกติ)</span>
      `;
      document.body.insertBefore(offlineBar, document.body.firstChild);
    }

    // 3.2 Sync Status Chip & Install Button inside Header
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn && themeBtn.parentElement && !document.getElementById('pwa-sync-chip')) {
      const rightGroup = themeBtn.parentElement;

      const syncChip = document.createElement('button');
      syncChip.type = 'button';
      syncChip.id = 'pwa-sync-chip';
      syncChip.className = 'pwa-sync-chip is-hidden';
      syncChip.title = 'สถานะการซิงค์ข้อมูลคลังไฟล์';
      syncChip.innerHTML = `<span class="pwa-sync-dot"></span><span id="pwa-sync-text">ซิงค์ข้อมูล...</span>`;
      syncChip.addEventListener('click', () => triggerManualRefresh());

      const installBtn = document.createElement('button');
      installBtn.type = 'button';
      installBtn.id = 'pwa-header-install-btn';
      installBtn.className = 'pwa-install-header-btn';
      installBtn.innerHTML = `${svgIcon('download', 15)}<span>ติดตั้งแอป</span>`;
      installBtn.addEventListener('click', () => openInstallSheet());

      rightGroup.insertBefore(syncChip, themeBtn);
      rightGroup.insertBefore(installBtn, themeBtn);
    }

    // 3.3 Compact Filter Button next to #home-search-input on Mobile
    const homeSearch = document.getElementById('home-search-input');
    if (homeSearch && !document.getElementById('pwa-home-filter-btn')) {
      const searchAnchor = homeSearch.closest('.search-input-wrap') || homeSearch;
      const wrap = searchAnchor.parentElement;
      if (wrap) {
        wrap.classList.remove('flex-col');
        wrap.classList.add('flex-row', 'flex-wrap', 'md:flex-nowrap');
        searchAnchor.classList.add('flex-1', 'min-w-0');

        const filterBtn = document.createElement('button');
        filterBtn.type = 'button';
        filterBtn.id = 'pwa-home-filter-btn';
        filterBtn.className = 'pwa-mobile-filter-btn';
        filterBtn.innerHTML = `
          ${svgIcon('filter', 16)}
          <span>ตัวกรอง</span>
          <span id="pwa-home-filter-badge" class="pwa-filter-count-badge" style="display:none;">0</span>
        `;
        filterBtn.addEventListener('click', () => openFilterSheet());
        searchAnchor.insertAdjacentElement('afterend', filterBtn);
      }
    }

    // 3.4 Native Web Share Button inside #file-preview-modal
    const previewOpenTabBtn = document.getElementById('preview-open-tab-btn');
    if (previewOpenTabBtn && previewOpenTabBtn.parentElement && !document.getElementById('preview-share-btn')) {
      const shareBtn = document.createElement('button');
      shareBtn.type = 'button';
      shareBtn.id = 'preview-share-btn';
      shareBtn.className = 'flex items-center gap-2 bg-accent-muted text-accent px-4 py-2 rounded-lg hover:opacity-90 transition-colors font-medium text-sm';
      shareBtn.innerHTML = `${svgIcon('share', 16)}<span>แชร์</span>`;
      shareBtn.addEventListener('click', handleShareCurrentPreview);
      previewOpenTabBtn.insertAdjacentElement('afterend', shareBtn);
    }

    // 3.5 Pull-to-Refresh Indicator
    if (!document.getElementById('pwa-ptr-indicator')) {
      const ptr = document.createElement('div');
      ptr.id = 'pwa-ptr-indicator';
      ptr.className = 'pwa-ptr-indicator';
      ptr.innerHTML = `<div class="pwa-ptr-spinner"></div><span id="pwa-ptr-text">ดึงลงเพื่อซิงค์ข้อมูลใหม่</span>`;
      document.body.appendChild(ptr);
    }

    // 3.6 Floating Action Button (FAB)
    if (!document.getElementById('pwa-fab')) {
      const fab = document.createElement('button');
      fab.type = 'button';
      fab.id = 'pwa-fab';
      fab.className = 'pwa-fab';
      fab.addEventListener('click', handleFabClick);
      document.body.appendChild(fab);
    }

    // 3.7 Role-Aware Bottom Tab Bar
    if (!document.getElementById('pwa-bottom-nav')) {
      const nav = document.createElement('nav');
      nav.id = 'pwa-bottom-nav';
      nav.className = 'pwa-bottom-nav';
      nav.setAttribute('aria-label', 'แถบนำทางหลักบนมือถือ');
      document.body.appendChild(nav);
    }

    // 3.8 Reusable Swipeable Bottom Sheet
    if (!document.getElementById('pwa-sheet-backdrop')) {
      const backdrop = document.createElement('div');
      backdrop.id = 'pwa-sheet-backdrop';
      backdrop.className = 'pwa-sheet-backdrop';
      backdrop.innerHTML = `
        <div id="pwa-sheet-panel" class="pwa-sheet-panel" role="dialog" aria-modal="true">
          <div id="pwa-sheet-handle-area" class="pwa-sheet-handle-area">
            <div class="pwa-sheet-handle"></div>
          </div>
          <div class="pwa-sheet-header">
            <h3 id="pwa-sheet-title" class="text-base font-bold">เมนู</h3>
            <button type="button" id="pwa-sheet-close" class="px-3 py-1 rounded-lg text-xs font-semibold bg-warm-100 text-warm-700">ปิด</button>
          </div>
          <div id="pwa-sheet-body" class="pwa-sheet-body"></div>
        </div>
      `;
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeBottomSheet();
      });
      document.body.appendChild(backdrop);
      document.getElementById('pwa-sheet-close').addEventListener('click', () => closeBottomSheet());
      initSheetSwipeGesture();
    }

    // 3.9 App Update Available Toast
    if (!document.getElementById('pwa-update-toast')) {
      const toast = document.createElement('div');
      toast.id = 'pwa-update-toast';
      toast.className = 'pwa-update-toast';
      toast.innerHTML = `
        <span>✨ มีอัปเดตเวอร์ชันใหม่ของแอปคลังไฟล์</span>
        <button type="button" id="pwa-update-apply-btn" class="px-3 py-1.5 rounded-lg text-xs font-bold text-white" style="background: var(--accent);">อัปเดตเลย</button>
      `;
      document.body.appendChild(toast);
      document.getElementById('pwa-update-apply-btn').addEventListener('click', () => {
        if (waitingServiceWorker) {
          waitingServiceWorker.postMessage({ type: 'SKIP_WAITING' });
        } else {
          window.location.reload();
        }
      });
    }

    document.body.classList.add('pwa-shell-ready');
  }

  // =========================================================================
  // 4. SWIPEABLE BOTTOM SHEET ENGINE
  // =========================================================================
  function openBottomSheet(title, htmlContent, onReady) {
    const backdrop = document.getElementById('pwa-sheet-backdrop');
    const panel = document.getElementById('pwa-sheet-panel');
    const titleEl = document.getElementById('pwa-sheet-title');
    const bodyEl = document.getElementById('pwa-sheet-body');
    if (!backdrop || !panel || !bodyEl) return;

    haptic(8);
    titleEl.textContent = title;
    bodyEl.innerHTML = htmlContent;
    panel.style.transform = '';
    const wasOpen = backdrop.classList.contains('is-open');
    backdrop.classList.add('is-open');

    if (!wasOpen && !isApplyingPopState) {
      history.pushState({ pwaSheet: true, page: appState.currentPage }, '');
    }

    if (typeof onReady === 'function') {
      onReady(bodyEl);
    }
  }

  function closeBottomSheet(fromPopState = false) {
    const backdrop = document.getElementById('pwa-sheet-backdrop');
    if (!backdrop || !backdrop.classList.contains('is-open')) return;
    backdrop.classList.remove('is-open');
    if (!fromPopState && history.state && history.state.pwaSheet) {
      pendingSyntheticPops++;
      history.back();
    }
  }

  function navigateFromSheet(pageId, options = {}) {
    const backdrop = document.getElementById('pwa-sheet-backdrop');
    if (backdrop) {
      backdrop.classList.remove('is-open');
    }
    const prevPage = typeof appState !== 'undefined' ? appState.currentPage : null;
    const prevGroupId = typeof appState !== 'undefined' && appState.currentOptions ? appState.currentOptions.groupId : null;
    const nextGroupId = options && options.groupId ? options.groupId : null;
    const isSameDestination = prevPage === pageId && (pageId !== 'group' || prevGroupId === nextGroupId);

    if (isSameDestination) {
      // Same page: pop the sheet history entry cleanly without triggering page-back
      if (history.state && history.state.pwaSheet) {
        pendingSyntheticPops++;
        history.back();
      }
      renderPageContent(pageId, options);
      return;
    }

    // Different page: renderPageContent wrapper will replaceState over the { pwaSheet: true } entry
    renderPageContent(pageId, options);
  }

  function initSheetSwipeGesture() {
    const panel = document.getElementById('pwa-sheet-panel');
    const handle = document.getElementById('pwa-sheet-handle-area');
    if (!panel || !handle) return;

    let startY = 0;
    let currentDeltaY = 0;
    let dragging = false;

    handle.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      currentDeltaY = 0;
      dragging = true;
      panel.style.transition = 'none';
    }, { passive: true });

    handle.addEventListener('touchmove', (e) => {
      if (!dragging) return;
      const dy = e.touches[0].clientY - startY;
      if (dy > 0) {
        currentDeltaY = dy;
        panel.style.transform = `translateY(${dy}px)`;
      }
    }, { passive: true });

    handle.addEventListener('touchend', () => {
      if (!dragging) return;
      dragging = false;
      panel.style.transition = 'transform 0.22s ease';
      if (currentDeltaY > 95) {
        panel.style.transform = 'translateY(100%)';
        setTimeout(() => {
          panel.style.transform = '';
          closeBottomSheet();
        }, 180);
      } else {
        panel.style.transform = '';
      }
    });
  }

  // =========================================================================
  // 5. SPECIFIC NATIVE SHEETS (FILTER, GROUPS, APPROVALS, MORE, INSTALL)
  // =========================================================================
  function syncHomeFilterBadge() {
    const groupSel = document.getElementById('home-group-filter');
    const typeSel = document.getElementById('home-type-filter');
    const btn = document.getElementById('pwa-home-filter-btn');
    const badge = document.getElementById('pwa-home-filter-badge');
    if (!btn || !badge) return;

    let count = 0;
    if (groupSel && groupSel.value && groupSel.value !== 'all') count++;
    if (typeSel && typeSel.value && typeSel.value !== 'all') count++;

    if (count > 0) {
      btn.classList.add('has-filters');
      badge.style.display = 'inline-flex';
      badge.textContent = String(count);
    } else {
      btn.classList.remove('has-filters');
      badge.style.display = 'none';
    }
  }

  function openFilterSheet() {
    const groupSel = document.getElementById('home-group-filter');
    const typeSel = document.getElementById('home-type-filter');
    if (!groupSel) return;

    const groupOpts = Array.from(groupSel.options).map(o => ({
      value: o.value,
      label: o.textContent.trim()
    }));
    const typeOpts = typeSel
      ? Array.from(typeSel.options).map(o => ({ value: o.value, label: o.textContent.trim() }))
      : [];

    const curGroup = groupSel.value || 'all';
    const curType = typeSel ? (typeSel.value || 'all') : 'all';

    const html = `
      <div class="space-y-5">
        <div>
          <label class="block text-xs font-bold uppercase tracking-wider text-warm-500 mb-2">กลุ่มงาน</label>
          <select id="sheet-group-select" class="form-input-premium w-full">
            ${groupOpts.map(o => `<option value="${escapeSafe(o.value)}" ${o.value === curGroup ? 'selected' : ''}>${escapeSafe(o.label)}</option>`).join('')}
          </select>
        </div>
        ${typeOpts.length > 0 ? `
        <div>
          <label class="block text-xs font-bold uppercase tracking-wider text-warm-500 mb-2">ประเภทเอกสาร</label>
          <select id="sheet-type-select" class="form-input-premium w-full">
            ${typeOpts.map(o => `<option value="${escapeSafe(o.value)}" ${o.value === curType ? 'selected' : ''}>${escapeSafe(o.label)}</option>`).join('')}
          </select>
        </div>` : ''}
        <div class="grid grid-cols-2 gap-3 pt-2">
          <button type="button" id="sheet-filter-reset" class="btn-secondary py-3 font-semibold text-sm">ล้างตัวกรอง</button>
          <button type="button" id="sheet-filter-apply" class="btn-primary py-3 font-semibold text-sm">แสดงผลลัพธ์</button>
        </div>
      </div>
    `;

    openBottomSheet('ตัวกรองเอกสาร', html, (body) => {
      body.querySelector('#sheet-filter-reset')?.addEventListener('click', () => {
        groupSel.value = 'all';
        if (typeSel) typeSel.value = 'all';
        groupSel.dispatchEvent(new Event('change'));
        if (typeSel) typeSel.dispatchEvent(new Event('change'));
        syncHomeFilterBadge();
        closeBottomSheet();
      });

      body.querySelector('#sheet-filter-apply')?.addEventListener('click', () => {
        const gVal = body.querySelector('#sheet-group-select')?.value || 'all';
        const tVal = body.querySelector('#sheet-type-select')?.value || 'all';
        groupSel.value = gVal;
        if (typeSel) typeSel.value = tVal;
        groupSel.dispatchEvent(new Event('change'));
        if (typeSel) typeSel.dispatchEvent(new Event('change'));
        syncHomeFilterBadge();
        closeBottomSheet();
      });
    });
  }

  function openGroupsSheet() {
    const groups = (typeof appState !== 'undefined' && Array.isArray(appState.allGroups)) ? appState.allGroups : [];
    const activeGroupId = (appState.currentPage === 'group' && appState.currentOptions) ? appState.currentOptions.groupId : null;

    const html = `
      <div class="space-y-2">
        ${groups.length === 0 ? `<p class="text-sm text-center py-6 text-warm-400">ยังไม่มีข้อมูลกลุ่มงาน</p>` : groups.map(g => `
          <button type="button" data-gid="${escapeSafe(g.GroupID)}" class="pwa-sheet-item ${activeGroupId === g.GroupID ? 'is-selected' : ''}">
            <span class="truncate">${escapeSafe(g.GroupName)}</span>
            <span class="text-xs font-bold" style="color: var(--accent);">เปิดดู →</span>
          </button>
        `).join('')}
      </div>
    `;

    openBottomSheet('เลือกกลุ่มงาน', html, (body) => {
      body.querySelectorAll('[data-gid]').forEach(btn => {
        btn.addEventListener('click', () => {
          const gid = btn.getAttribute('data-gid');
          navigateFromSheet('group', { groupId: gid });
        });
      });
    });
  }

  function openApprovalsSheet() {
    const delCount = Array.isArray(appState.pendingDeleteFileIds) ? appState.pendingDeleteFileIds.length : 0;
    const titleCount = appState.pendingTitleEditRequests ? Object.keys(appState.pendingTitleEditRequests).length : 0;

    const html = `
      <div class="space-y-2.5">
        <button type="button" data-nav="admin-delete-requests" class="pwa-sheet-item ${appState.currentPage === 'admin-delete-requests' ? 'is-selected' : ''}">
          <div>
            <div class="font-bold">🗑️ คำขอลบไฟล์เอกสาร</div>
            <div class="text-xs text-warm-500 mt-0.5">ตรวจสอบและอนุมัติคำขอลบไฟล์จากเจ้าหน้าที่</div>
          </div>
          <span class="px-2.5 py-1 rounded-full text-xs font-bold ${delCount > 0 ? 'bg-brick text-white' : 'bg-warm-100 text-warm-600'}">${delCount} รายการ</span>
        </button>
        <button type="button" data-nav="admin-title-requests" class="pwa-sheet-item ${appState.currentPage === 'admin-title-requests' ? 'is-selected' : ''}">
          <div>
            <div class="font-bold">✏️ คำขอแก้ไขชื่อเรื่อง</div>
            <div class="text-xs text-warm-500 mt-0.5">ตรวจสอบข้อเสนอแก้ไขชื่อเรื่องและวันที่เอกสาร</div>
          </div>
          <span class="px-2.5 py-1 rounded-full text-xs font-bold ${titleCount > 0 ? 'bg-accent text-white' : 'bg-warm-100 text-warm-600'}">${titleCount} รายการ</span>
        </button>
      </div>
    `;

    openBottomSheet('รายการรออนุมัติ', html, (body) => {
      body.querySelectorAll('[data-nav]').forEach(btn => {
        btn.addEventListener('click', () => {
          const target = btn.getAttribute('data-nav');
          navigateFromSheet(target);
        });
      });
    });
  }

  function openRoleMoreSheet() {
    const user = appState.currentUser;
    if (!user) {
      openLoginModal();
      return;
    }

    const role = user.Role;
    let items = [];

    if (role === 'admin') {
      items = [
        { page: 'home', label: '🏠 หน้าคลังไฟล์สาธารณะ' },
        { page: 'admin-users', label: '👥 จัดการผู้ใช้งานระบบ' },
        { page: 'admin-groups', label: '🗂️ จัดการกลุ่มงาน' },
        { page: 'admin-recycle-bin', label: '♻️ ถังขยะ (Recycle Bin)' },
        { page: 'admin-activity-log', label: '📜 ประวัติการใช้งาน (Activity Log)' },
        { page: 'templates-hub', label: '📄 คลังแม่แบบเอกสารมาตรฐาน' },
        { page: 'stats', label: '📊 สถิติภาพรวมคลังไฟล์' },
        { page: 'user-guide', label: '📖 คู่มือแนะนำการใช้งาน' }
      ];
    } else if (role === 'subadmin') {
      items = [
        { page: 'home', label: '🏠 หน้าคลังไฟล์สาธารณะ' },
        { page: 'templates-hub', label: '📄 คลังแม่แบบเอกสารมาตรฐาน' },
        { page: 'stats', label: '📊 สถิติภาพรวมคลังไฟล์' },
        { page: 'user-guide', label: '📖 คู่มือแนะนำการใช้งาน' }
      ];
    } else {
      items = [
        { page: 'officer-profile', label: '👤 ข้อมูลส่วนตัวและรหัสผ่าน' },
        { page: 'officer-dashboard', label: '📊 แดชบอร์ดของฉัน' },
        { page: 'stats', label: '📈 สถิติคลังไฟล์สหกรณ์' },
        { page: 'user-guide', label: '📖 คู่มือแนะนำการใช้งาน' }
      ];
    }

    const canShowInstall = !isStandaloneMode() && (deferredInstallPrompt || isIOSDevice());

    const html = `
      <div class="space-y-3">
        <div class="p-3.5 rounded-2xl border border-warm-200 bg-warm-50 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="text-sm font-bold truncate">${escapeSafe(user.FullName || user.Username || 'ผู้ใช้งาน')}</div>
            <div class="text-xs text-warm-500 uppercase tracking-wide mt-0.5">สิทธิ์: ${escapeSafe(role)}</div>
          </div>
          <button type="button" id="sheet-logout-btn" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-brick text-white">ออกจากระบบ</button>
        </div>

        ${canShowInstall ? `
          <button type="button" id="sheet-install-app-btn" class="pwa-sheet-item" style="border-color: var(--accent);">
            <span class="font-bold" style="color: var(--accent);">📲 ติดตั้งแอปลงหน้าจอมือถือ</span>
            <span class="text-xs font-bold" style="color: var(--accent);">ติดตั้ง →</span>
          </button>
        ` : ''}

        <div class="space-y-2">
          ${items.map(item => `
            <button type="button" data-nav="${item.page}" class="pwa-sheet-item ${appState.currentPage === item.page ? 'is-selected' : ''}">
              <span>${item.label}</span>
              <span class="text-xs text-warm-400">→</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;

    openBottomSheet('เมนูและบัญชีผู้ใช้', html, (body) => {
      body.querySelector('#sheet-logout-btn')?.addEventListener('click', () => {
        closeBottomSheet();
        handleLogout();
      });
      body.querySelector('#sheet-install-app-btn')?.addEventListener('click', () => {
        if (deferredInstallPrompt) {
          closeBottomSheet();
          openInstallSheet();
        } else {
          openInstallSheet();
        }
      });
      body.querySelectorAll('[data-nav]').forEach(btn => {
        btn.addEventListener('click', () => {
          const target = btn.getAttribute('data-nav');
          navigateFromSheet(target);
        });
      });
    });
  }

  function openInstallSheet() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then((choice) => {
        if (choice && choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
          updateInstallButtonsVisibility();
          if (typeof showToast === 'function') {
            showToast('ติดตั้งแอปคลังไฟล์สหกรณ์เรียบร้อยแล้ว!', 'success');
          }
        }
      });
      return;
    }

    const ios = isIOSDevice();
    const html = ios
      ? `
        <div class="space-y-4 text-sm">
          <div class="flex items-center gap-3 p-3.5 rounded-2xl bg-warm-50 border border-warm-200">
            <img src="./icons/apple-touch-icon.png" alt="App Icon" class="w-14 h-14 rounded-2xl shadow-sm shrink-0">
            <div>
              <div class="font-bold text-base">คลังไฟล์สหกรณ์</div>
              <div class="text-xs text-warm-500">ติดตั้งลงหน้าจอโฮมเพื่อเปิดใช้งานเต็มจอแบบแอปจริง</div>
            </div>
          </div>
          <div class="space-y-2.5">
            <div class="p-3.5 rounded-xl border border-warm-200 flex items-start gap-3">
              <span class="w-6 h-6 rounded-full bg-accent text-white text-xs font-bold flex items-center justify-center shrink-0">1</span>
              <div>แตะปุ่ม <strong>แชร์ (Share)</strong> ไอคอนสี่เหลี่ยมมีลูกศรชี้ขึ้น บนแถบเครื่องมือของ Safari</div>
            </div>
            <div class="p-3.5 rounded-xl border border-warm-200 flex items-start gap-3">
              <span class="w-6 h-6 rounded-full bg-accent text-white text-xs font-bold flex items-center justify-center shrink-0">2</span>
              <div>เลื่อนเมนูลงมาแล้วแตะ <strong>"เพิ่มไปยังหน้าจอโฮม" (Add to Home Screen)</strong> จากนั้นกด <strong>เพิ่ม</strong></div>
            </div>
          </div>
        </div>
      `
      : `
        <div class="space-y-3 text-sm">
          <div class="flex items-center gap-3 p-3.5 rounded-2xl bg-warm-50 border border-warm-200">
            <img src="./icons/icon-192.png" alt="App Icon" class="w-14 h-14 rounded-2xl shadow-sm shrink-0">
            <div>
              <div class="font-bold text-base">คลังไฟล์สหกรณ์</div>
              <div class="text-xs text-warm-500">รองรับการติดตั้งลงเครื่องผ่าน Chrome, Edge และเบราว์เซอร์มือถือ</div>
            </div>
          </div>
          <p class="text-xs text-warm-600 leading-relaxed">
            คุณสามารถกดเมนูมุมขวาบนของเบราว์เซอร์ (⋮) แล้วเลือก <strong>"ติดตั้งแอป" (Install app)</strong> หรือ <strong>"เพิ่มลงในหน้าจอหลัก"</strong> เพื่อเปิดใช้งานแบบเต็มหน้าจอได้ทันที
          </p>
        </div>
      `;

    openBottomSheet('ติดตั้งแอปลงอุปกรณ์', html);
  }

  // =========================================================================
  // 6. ROLE-AWARE BOTTOM NAVIGATION & FAB RENDERER
  // =========================================================================
  function getTabsForCurrentUser() {
    const user = (typeof appState !== 'undefined') ? appState.currentUser : null;
    if (!user) {
      return [
        { id: 'home', label: 'หน้าแรก', icon: 'home', action: () => renderPageContent('home'), match: ['home'] },
        { id: 'groups', label: 'กลุ่มงาน', icon: 'folder', action: () => openGroupsSheet(), match: ['group'] },
        { id: 'templates', label: 'แม่แบบ', icon: 'templates', action: () => renderPageContent('templates-hub'), match: ['templates-hub'] },
        { id: 'stats', label: 'สถิติ', icon: 'stats', action: () => renderPageContent('stats'), match: ['stats'] },
        { id: 'login', label: 'เข้าสู่ระบบ', icon: 'user', action: () => openLoginModal(), match: [] }
      ];
    }

    const role = user.Role;
    if (role === 'admin') {
      const approvalTotal =
        (Array.isArray(appState.pendingDeleteFileIds) ? appState.pendingDeleteFileIds.length : 0) +
        (appState.pendingTitleEditRequests ? Object.keys(appState.pendingTitleEditRequests).length : 0);

      return [
        { id: 'admin-dashboard', label: 'แดชบอร์ด', icon: 'dashboard', action: () => renderPageContent('admin-dashboard'), match: ['admin-dashboard'] },
        { id: 'admin-files', label: 'ไฟล์ทั้งหมด', icon: 'folder', action: () => renderPageContent('admin-files'), match: ['admin-files'] },
        { id: 'approvals', label: 'รออนุมัติ', icon: 'bell', badge: approvalTotal, action: () => openApprovalsSheet(), match: ['admin-delete-requests', 'admin-title-requests'] },
        { id: 'requests', label: 'บริการข้อมูล', icon: 'inbox', action: () => renderPageContent('document-requests'), match: ['document-requests'] },
        { id: 'more', label: 'จัดการระบบ', icon: 'grid', action: () => openRoleMoreSheet(), match: ['admin-users', 'admin-groups', 'admin-recycle-bin', 'admin-activity-log', 'home', 'templates-hub', 'stats', 'user-guide'] }
      ];
    }

    if (role === 'subadmin') {
      return [
        { id: 'subadmin-dashboard', label: 'แดชบอร์ด', icon: 'dashboard', action: () => renderPageContent('subadmin-dashboard'), match: ['subadmin-dashboard'] },
        { id: 'subadmin-files', label: 'ไฟล์ทั้งหมด', icon: 'folder', action: () => renderPageContent('subadmin-files'), match: ['subadmin-files'] },
        { id: 'requests', label: 'บริการข้อมูล', icon: 'inbox', action: () => renderPageContent('document-requests'), match: ['document-requests'] },
        { id: 'activity', label: 'ประวัติระบบ', icon: 'clock', action: () => renderPageContent('admin-activity-log'), match: ['admin-activity-log'] },
        { id: 'more', label: 'เมนูระบบ', icon: 'grid', action: () => openRoleMoreSheet(), match: ['home', 'templates-hub', 'stats', 'user-guide'] }
      ];
    }

    // Officer
    return [
      { id: 'home', label: 'คลังไฟล์', icon: 'home', action: () => renderPageContent('home'), match: ['home', 'group'] },
      { id: 'officer-files', label: 'จัดการไฟล์', icon: 'upload', action: () => renderPageContent('officer-files'), match: ['officer-files'] },
      { id: 'requests', label: 'บริการข้อมูล', icon: 'inbox', action: () => renderPageContent('document-requests'), match: ['document-requests'] },
      { id: 'templates', label: 'แม่แบบ', icon: 'templates', action: () => renderPageContent('templates-hub'), match: ['templates-hub'] },
      { id: 'profile', label: 'โปรไฟล์', icon: 'user', action: () => openRoleMoreSheet(), match: ['officer-profile', 'officer-dashboard', 'stats', 'user-guide'] }
    ];
  }

  function renderBottomNav() {
    const nav = document.getElementById('pwa-bottom-nav');
    if (!nav || typeof appState === 'undefined') return;

    const tabs = getTabsForCurrentUser();
    const curPage = appState.currentPage || 'home';

    nav.innerHTML = tabs.map((t, idx) => {
      const active = t.match.includes(curPage);
      const badgeHtml = t.badge && t.badge > 0
        ? `<span class="pwa-tab-badge">${t.badge > 99 ? '99+' : t.badge}</span>`
        : '';
      return `
        <button type="button" data-tab-idx="${idx}" class="pwa-tab-btn ${active ? 'is-active' : ''}">
          <span class="pwa-tab-icon-wrap">
            ${svgIcon(t.icon, 20)}
            ${badgeHtml}
          </span>
          <span class="pwa-tab-label">${escapeSafe(t.label)}</span>
        </button>
      `;
    }).join('');

    nav.querySelectorAll('[data-tab-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-tab-idx'), 10);
        const tab = tabs[idx];
        if (tab && typeof tab.action === 'function') {
          haptic(8);
          tab.action();
        }
      });
    });

    updateFabState();
    syncHomeFilterBadge();
  }

  function updateFabState() {
    const fab = document.getElementById('pwa-fab');
    if (!fab || typeof appState === 'undefined') return;

    const user = appState.currentUser;
    const page = appState.currentPage;

    if (!user) {
      fab.classList.remove('is-visible');
      return;
    }

    if (page === 'document-requests') {
      fab.innerHTML = `${svgIcon('plus', 18)}<span>สร้างคำขอ</span>`;
      fab.dataset.action = 'new-request';
      fab.classList.add('is-visible');
      return;
    }

    if (user.Role === 'officer' && (page === 'home' || page === 'officer-files' || page === 'officer-dashboard')) {
      fab.innerHTML = `${svgIcon('upload', 17)}<span>อัปโหลดไฟล์</span>`;
      fab.dataset.action = 'officer-upload';
      fab.classList.add('is-visible');
      return;
    }

    if (user.Role === 'subadmin' && (page === 'subadmin-files' || page === 'subadmin-dashboard')) {
      fab.innerHTML = `${svgIcon('upload', 17)}<span>เพิ่มไฟล์</span>`;
      fab.dataset.action = 'subadmin-upload';
      fab.classList.add('is-visible');
      return;
    }

    if (user.Role === 'admin' && page === 'admin-files') {
      fab.innerHTML = `${svgIcon('folder', 17)}<span>นำเข้าไฟล์</span>`;
      fab.dataset.action = 'admin-import';
      fab.classList.add('is-visible');
      return;
    }

    fab.classList.remove('is-visible');
  }

  function handleFabClick() {
    const fab = document.getElementById('pwa-fab');
    if (!fab) return;
    haptic(10);
    const act = fab.dataset.action;

    if (act === 'new-request' && typeof showCreateRequestModal === 'function') {
      showCreateRequestModal();
      return;
    }

    if (act === 'officer-upload') {
      if (appState.currentPage !== 'officer-files') {
        renderPageContent('officer-files');
      }
      setTimeout(() => {
        const container = document.getElementById('file-form-container');
        if (container && container.classList.contains('hidden')) {
          document.getElementById('toggle-file-form-btn')?.click();
        }
        container?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return;
    }

    if (act === 'subadmin-upload') {
      if (appState.currentPage !== 'subadmin-files') {
        renderPageContent('subadmin-files');
      }
      setTimeout(() => {
        const container = document.getElementById('subadmin-upload-form-container');
        if (container && container.classList.contains('hidden')) {
          document.getElementById('toggle-subadmin-upload-form-btn')?.click();
        }
        container?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return;
    }

    if (act === 'admin-import') {
      const container = document.getElementById('import-form-container');
      if (container && container.classList.contains('hidden')) {
        document.getElementById('toggle-import-form')?.click();
      }
      container?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // =========================================================================
  // 7. WEB SHARE API FOR FILE PREVIEW
  // =========================================================================
  async function handleShareCurrentPreview() {
    const fileName = document.getElementById('preview-file-name')?.textContent?.trim() || 'เอกสารสหกรณ์';
    const driveId = (typeof currentPreviewDriveFileId !== 'undefined' && currentPreviewDriveFileId)
      ? currentPreviewDriveFileId
      : null;
    const shareUrl = driveId
      ? `https://drive.google.com/file/d/${driveId}/view?usp=sharing`
      : window.location.href;

    haptic(8);
    if (navigator.share) {
      try {
        await navigator.share({
          title: fileName,
          text: `เอกสารจากคลังไฟล์สหกรณ์: ${fileName}`,
          url: shareUrl
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      if (typeof showToast === 'function') {
        showToast('คัดลอกลิงก์เอกสารสำหรับแชร์แล้ว', 'success');
      }
    } catch (_) {
      window.prompt('คัดลอกลิงก์เอกสาร:', shareUrl);
    }
  }

  // =========================================================================
  // 8. HARDWARE BACK BUTTON & HISTORY STACK INTEGRATION
  // =========================================================================
  function getDefaultHomeForUser() {
    if (!appState.currentUser) return 'home';
    const r = appState.currentUser.Role;
    if (r === 'admin') return 'admin-dashboard';
    if (r === 'subadmin') return 'subadmin-dashboard';
    return 'home';
  }

  function hookCoreAppFunctions() {
    // Wrap initTheme
    if (typeof window.initTheme === 'function' && !window.initTheme._pwaWrapped) {
      const origInitTheme = window.initTheme;
      window.initTheme = function (theme) {
        const res = origInitTheme.apply(this, arguments);
        syncMetaThemeColor();
        return res;
      };
      window.initTheme._pwaWrapped = true;
    }

    // Wrap renderMenus
    if (typeof window.renderMenus === 'function' && !window.renderMenus._pwaWrapped) {
      const origRenderMenus = window.renderMenus;
      window.renderMenus = function () {
        const res = origRenderMenus.apply(this, arguments);
        renderBottomNav();
        return res;
      };
      window.renderMenus._pwaWrapped = true;
    }

    // Wrap renderPageContent for History Stack & Bottom Nav active state
    if (typeof window.renderPageContent === 'function' && !window.renderPageContent._pwaWrapped) {
      const origRenderPageContent = window.renderPageContent;
      window.renderPageContent = function (pageId, options) {
        const prevPage = appState.currentPage;
        const prevOptions = appState.currentOptions;
        const res = origRenderPageContent.apply(this, arguments);
        const nextPage = appState.currentPage;
        const nextGroupId = options && options.groupId ? options.groupId : null;
        const prevGroupId = prevOptions && prevOptions.groupId ? prevOptions.groupId : null;
        const pageChanged = nextPage && (nextPage !== prevPage || (nextPage === 'group' && nextGroupId !== prevGroupId));

        if (!isApplyingPopState && pageChanged) {
          if (prevPage && pageHistoryStack[pageHistoryStack.length - 1] !== prevPage) {
            pageHistoryStack.push(prevPage);
          }
          pageHistoryStack.push(nextPage);
          if (history.state && history.state.pwaSheet) {
            history.replaceState({ pwaPage: nextPage, options: options || {} }, '');
          } else {
            history.pushState({ pwaPage: nextPage, options: options || {} }, '');
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        renderBottomNav();
        return res;
      };
      window.renderPageContent._pwaWrapped = true;
    }

    // Wrap openPreviewModal to push modal state so Back button closes preview instead of leaving app
    if (typeof window.openPreviewModal === 'function' && !window.openPreviewModal._pwaWrapped) {
      const origOpenPreview = window.openPreviewModal;
      window.openPreviewModal = function () {
        const res = origOpenPreview.apply(this, arguments);
        if (!isApplyingPopState) {
          history.pushState({ pwaModal: 'file-preview-modal' }, '');
        }
        return res;
      };
      window.openPreviewModal._pwaWrapped = true;
    }

    // Wrap closePreviewModal to pop modal history entry cleanly on manual close
    if (typeof window.closePreviewModal === 'function' && !window.closePreviewModal._pwaWrapped) {
      const origClosePreview = window.closePreviewModal;
      window.closePreviewModal = function () {
        const res = origClosePreview.apply(this, arguments);
        if (!isApplyingPopState && history.state && history.state.pwaModal === 'file-preview-modal') {
          pendingSyntheticPops++;
          history.back();
        }
        return res;
      };
      window.closePreviewModal._pwaWrapped = true;
    }
  }

  function initPopStateRouter() {
    // Seed initial state
    if (!history.state) {
      history.replaceState({ pwaPage: 'home' }, '');
    }

    window.addEventListener('popstate', () => {
      if (pendingSyntheticPops > 0) {
        pendingSyntheticPops--;
        return;
      }
      isApplyingPopState = true;
      try {
        // 1. Close Native Bottom Sheet if open
        const sheet = document.getElementById('pwa-sheet-backdrop');
        if (sheet && sheet.classList.contains('is-open')) {
          sheet.classList.remove('is-open');
          return;
        }

        // 2. Close SweetAlert dialog if open
        if (typeof Swal !== 'undefined' && Swal.isVisible && Swal.isVisible() && !Swal.isToast()) {
          Swal.close();
          return;
        }

        // 3. Close File Preview Modal if open
        const previewModal = document.getElementById('file-preview-modal');
        if (previewModal && previewModal.classList.contains('flex')) {
          closePreviewModal();
          return;
        }

        // 4. Close any other open .modal.flex
        const openModals = document.querySelectorAll('.modal.flex');
        if (openModals.length > 0) {
          openModals[openModals.length - 1].classList.remove('flex');
          return;
        }

        // 5. Navigate back to previous page in stack
        if (pageHistoryStack.length > 1) {
          pageHistoryStack.pop();
          const targetPage = pageHistoryStack[pageHistoryStack.length - 1] || getDefaultHomeForUser();
          renderPageContent(targetPage, appState.currentOptions || {});
        } else {
          const defaultHome = getDefaultHomeForUser();
          if (appState.currentPage !== defaultHome) {
            renderPageContent(defaultHome);
          }
        }
      } finally {
        setTimeout(() => { isApplyingPopState = false; }, 80);
      }
    });
  }

  // =========================================================================
  // 9. PULL-TO-REFRESH & INSTANT-BOOT SWR BACKGROUND SYNC
  // =========================================================================
  async function triggerManualRefresh() {
    if (navigator.onLine === false) {
      if (typeof showToast === 'function') {
        showToast('ขณะนี้ออฟไลน์ กำลังแสดงข้อมูลล่าสุดที่บันทึกไว้ในเครื่อง', 'info');
      }
      return;
    }
    if (typeof window.refreshDatahubNetwork !== 'function') return;

    const ptr = document.getElementById('pwa-ptr-indicator');
    const ptrText = document.getElementById('pwa-ptr-text');
    if (ptr && ptrText) {
      ptrText.textContent = 'กำลังซิงค์ข้อมูลล่าสุด...';
      ptr.classList.add('is-active', 'is-refreshing');
    }
    setSyncChipState('syncing');

    try {
      const fresh = await window.refreshDatahubNetwork('getInitialData');
      if (fresh && fresh.success) {
        applyFreshInitialDataToState(fresh, true);
        if (typeof showToast === 'function') {
          showToast('อัปเดตข้อมูลคลังไฟล์ล่าสุดเรียบร้อย', 'success');
        }
      }
    } finally {
      setSyncChipState('ready');
      if (ptr) {
        setTimeout(() => ptr.classList.remove('is-active', 'is-refreshing'), 300);
      }
    }
  }

  function applyFreshInitialDataToState(response, forceRender = false) {
    if (!response || !response.success || !response.data || typeof appState === 'undefined') return;

    appState.allGroups = response.data.groups || appState.allGroups;
    appState.allFiles = response.data.files || appState.allFiles;
    appState.allTypes = response.data.types || appState.allTypes;
    appState.allCoops = response.data.coops || appState.allCoops;
    appState.userTypeMap = response.data.userTypeMap || [];
    appState.pendingDeleteFileIds = response.data.pendingDeleteFileIds || [];
    appState.pendingTitleEditRequests = response.data.pendingTitleEditRequests || {};

    const visitorEl = document.getElementById('visitor-count');
    if (visitorEl && response.data.visitorCount != null) {
      visitorEl.textContent = response.data.visitorCount;
    }

    // Avoid disrupting the user if they are actively typing in a form field inside a modal
    const activeEl = document.activeElement;
    const isTypingInForm = activeEl &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName) &&
      activeEl.id !== 'home-search-input' &&
      activeEl.id !== 'group-search-input';

    if (!isTypingInForm || forceRender) {
      if (typeof populateCoopLists === 'function') populateCoopLists();
      if (appState.currentPage === 'home' && typeof renderHomeTable === 'function') {
        populateGroupFilters();
        populateTypeFilters();
        renderHomeTable();
      } else if (appState.currentPage === 'group' && typeof renderGroupPage === 'function') {
        renderGroupPage(appState.currentOptions?.groupId);
      }
      renderBottomNav();
    }
  }

  function setSyncChipState(mode) {
    const chip = document.getElementById('pwa-sync-chip');
    const text = document.getElementById('pwa-sync-text');
    if (!chip || !text) return;

    if (mode === 'syncing') {
      chip.classList.remove('is-hidden', 'is-ready');
      text.textContent = 'กำลังซิงค์...';
    } else if (mode === 'ready') {
      chip.classList.remove('is-hidden');
      chip.classList.add('is-ready');
      text.textContent = 'ข้อมูลล่าสุด';
      setTimeout(() => {
        chip.classList.add('is-hidden');
      }, 2600);
    } else {
      chip.classList.add('is-hidden');
    }
  }

  function initPullToRefresh() {
    let startX = 0;
    let startY = 0;
    let pulling = false;
    let readyToRefresh = false;

    window.addEventListener('touchstart', (e) => {
      if (window.innerWidth >= 768) return;
      if (window.scrollY > 2) return;
      if (document.querySelector('.modal.flex, #pwa-sheet-backdrop.is-open')) return;
      if (e.touches.length !== 1) return;

      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      pulling = true;
      readyToRefresh = false;
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (!pulling) return;
      if (window.scrollY > 2) {
        pulling = false;
        return;
      }
      const dx = Math.abs(e.touches[0].clientX - startX);
      const dy = e.touches[0].clientY - startY;

      if (dy < 18 || dx > dy * 0.7) return;

      const ptr = document.getElementById('pwa-ptr-indicator');
      const ptrText = document.getElementById('pwa-ptr-text');
      if (!ptr || !ptrText) return;

      ptr.classList.add('is-active');
      if (dy > 88) {
        if (!readyToRefresh) haptic(10);
        readyToRefresh = true;
        ptrText.textContent = 'ปล่อยเพื่ออัปเดตข้อมูลใหม่';
      } else {
        readyToRefresh = false;
        ptrText.textContent = 'ดึงลงเพื่อซิงค์ข้อมูลใหม่';
      }
    }, { passive: true });

    window.addEventListener('touchend', () => {
      if (!pulling) return;
      pulling = false;
      const ptr = document.getElementById('pwa-ptr-indicator');
      if (readyToRefresh) {
        readyToRefresh = false;
        triggerManualRefresh();
      } else if (ptr) {
        ptr.classList.remove('is-active');
      }
    }, { passive: true });
  }

  // =========================================================================
  // 10. NETWORK STATUS, DEEP LINKS & SERVICE WORKER LIFECYCLE
  // =========================================================================
  function updateOfflineBanner() {
    const bar = document.getElementById('pwa-offline-bar');
    if (!bar) return;
    if (navigator.onLine === false) {
      bar.classList.add('is-visible');
    } else {
      bar.classList.remove('is-visible');
    }
  }

  function updateInstallButtonsVisibility() {
    const btn = document.getElementById('pwa-header-install-btn');
    if (!btn) return;
    if (isStandaloneMode()) {
      btn.classList.remove('is-available');
      return;
    }
    if (deferredInstallPrompt || isIOSDevice()) {
      btn.classList.add('is-available');
    } else {
      btn.classList.remove('is-available');
    }
  }

  function handleUrlShortcutsOnBoot() {
    try {
      const params = new URLSearchParams(window.location.search);
      const targetPage = params.get('page');
      const focusTarget = params.get('focus');

      if (targetPage && targetPage !== 'home') {
        setTimeout(() => {
          renderPageContent(targetPage);
        }, 150);
      }
      if (focusTarget === 'search') {
        setTimeout(() => {
          const input = document.getElementById('home-search-input');
          if (input) {
            input.focus();
            input.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 250);
      }
    } catch (_) {}
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return;
    }

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' })
        .then((reg) => {
          if (reg.waiting) {
            waitingServiceWorker = reg.waiting;
            document.getElementById('pwa-update-toast')?.classList.add('is-visible');
          }

          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                waitingServiceWorker = newWorker;
                document.getElementById('pwa-update-toast')?.classList.add('is-visible');
              }
            });
          });
        })
        .catch((err) => {
          console.warn('[Datahub PWA] Service Worker registration skipped:', err);
        });

      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    });
  }

  // =========================================================================
  // 11. BOOTSTRAP LISTENERS
  // =========================================================================
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateInstallButtonsVisibility();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    updateInstallButtonsVisibility();
  });

  window.addEventListener('online', () => {
    updateOfflineBanner();
    triggerManualRefresh();
  });

  window.addEventListener('offline', () => {
    updateOfflineBanner();
  });

  window.addEventListener('datahub:swr-sync-start', (e) => {
    if (e.detail && e.detail.action === 'getInitialData') {
      setSyncChipState('syncing');
    }
  });

  window.addEventListener('datahub:swr-updated', (e) => {
    const { action, data, changed } = e.detail || {};
    if (action === 'getInitialData') {
      if (changed) {
        applyFreshInitialDataToState(data, false);
      }
      setSyncChipState('ready');
    } else if (action === 'getTemplates' && changed && appState.currentPage === 'templates-hub' && typeof displayTemplates === 'function') {
      appState.templates = data.data || [];
      displayTemplates(appState.templates);
    }
  });

  window.addEventListener('datahub:swr-sync-end', (e) => {
    if (e.detail && !e.detail.ok) {
      setSyncChipState('hidden');
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    injectShellElements();
    hookCoreAppFunctions();
    syncMetaThemeColor();
    updateOfflineBanner();
    updateInstallButtonsVisibility();
    initPopStateRouter();
    initPullToRefresh();
    renderBottomNav();

    // Watch body[data-theme] mutations for instant status bar color sync
    const themeObserver = new MutationObserver(() => syncMetaThemeColor());
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });

    // Sync filter badge when desktop selects change
    document.getElementById('home-group-filter')?.addEventListener('change', syncHomeFilterBadge);
    document.getElementById('home-type-filter')?.addEventListener('change', syncHomeFilterBadge);

    // Wait briefly for initial load to finish before applying URL shortcut jumps
    setTimeout(handleUrlShortcutsOnBoot, 400);
  });

  registerServiceWorker();
})();

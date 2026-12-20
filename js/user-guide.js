// =================================================================
// USER GUIDE & MANUAL FUNCTIONS (คู่มือและคำแนะนำการใช้งานระบบ)
// =================================================================
let currentGuideTab = 'public';

/**
 * เรนเดอร์หน้าคู่มือและคำแนะนำการใช้งาน
 */
function renderUserGuidePage(options = {}) {
  const publicTabBtn = document.getElementById('guide-tab-public');
  const officerTabBtn = document.getElementById('guide-tab-officer');
  const adminTabBtn = document.getElementById('guide-tab-admin');
  const loginPrompt = document.getElementById('guide-login-prompt');

  // ซ่อนหรือแสดงปุ่มแท็บตามสิทธิ์การเข้าสู่ระบบ
  if (!appState.currentUser) {
    // บุคคลทั่วไป: แสดงเฉพาะแท็บ Public
    if (publicTabBtn) publicTabBtn.classList.remove('hidden');
    if (officerTabBtn) officerTabBtn.classList.add('hidden');
    if (adminTabBtn) adminTabBtn.classList.add('hidden');
    if (loginPrompt) loginPrompt.classList.remove('hidden');
    currentGuideTab = 'public';
  } else if (appState.currentUser.Role === 'officer') {
    // เจ้าหน้าที่: แสดงแท็บ Public และ Officer
    if (publicTabBtn) publicTabBtn.classList.remove('hidden');
    if (officerTabBtn) officerTabBtn.classList.remove('hidden');
    if (adminTabBtn) adminTabBtn.classList.add('hidden');
    if (loginPrompt) loginPrompt.classList.add('hidden');
    if (options.role && ['public', 'officer'].includes(options.role)) {
      currentGuideTab = options.role;
    } else {
      currentGuideTab = 'officer';
    }
  } else if (['admin', 'subadmin'].includes(appState.currentUser.Role)) {
    // ผู้ดูแลระบบ: แสดงทุกแท็บ
    if (publicTabBtn) publicTabBtn.classList.remove('hidden');
    if (officerTabBtn) officerTabBtn.classList.remove('hidden');
    if (adminTabBtn) adminTabBtn.classList.remove('hidden');
    if (loginPrompt) loginPrompt.classList.add('hidden');
    if (options.role && ['public', 'officer', 'admin'].includes(options.role)) {
      currentGuideTab = options.role;
    } else {
      currentGuideTab = 'admin';
    }
  }

  switchGuideTab(currentGuideTab);

  // อัปเดตปุ่ม Action ใน Banner ของแต่ละ Role ตามสถานะการเข้าสู่ระบบ
  const officerBtn = document.getElementById('guide-btn-officer-action');
  const adminBtn = document.getElementById('guide-btn-admin-action');

  if (officerBtn) {
    officerBtn.setAttribute('onclick', "navigate('officer-files')");
    officerBtn.innerHTML = `<span>ไปที่หน้าจัดการไฟล์</span><i data-lucide="arrow-right" class="w-4 h-4"></i>`;
  }

  if (adminBtn) {
    if (appState.currentUser && appState.currentUser.Role === 'admin') {
      adminBtn.setAttribute('onclick', "navigate('admin-dashboard')");
      adminBtn.innerHTML = `<span>ไปที่ Dashboard แอดมิน</span><i data-lucide="arrow-right" class="w-4 h-4"></i>`;
    } else if (appState.currentUser && appState.currentUser.Role === 'subadmin') {
      adminBtn.setAttribute('onclick', "navigate('subadmin-dashboard')");
      adminBtn.innerHTML = `<span>ไปที่ Dashboard Subadmin</span><i data-lucide="arrow-right" class="w-4 h-4"></i>`;
    }
  }

  // รีเซ็ตช่องค้นหา
  const searchInput = document.getElementById('guide-search-input');
  if (searchInput) {
    searchInput.value = '';
    filterGuideTopics('');
  }

  lucide.createIcons();
}

/**
 * สลับแท็บบทบาทในคู่มือ
 */
function switchGuideTab(role) {
  // 🔒 ตรวจสอบสิทธิ์ก่อนสลับแท็บ
  if (role === 'officer') {
    if (!appState.currentUser) {
      showToast('⚠️ กรุณาเข้าสู่ระบบก่อนเพื่อดูคู่มือสำหรับเจ้าหน้าที่', 'warning');
      openLoginModal();
      return;
    }
  } else if (role === 'admin') {
    if (!appState.currentUser) {
      showToast('⚠️ กรุณาเข้าสู่ระบบก่อนเพื่อดูคู่มือสำหรับผู้ดูแลระบบ', 'warning');
      openLoginModal();
      return;
    } else if (!['admin', 'subadmin'].includes(appState.currentUser.Role)) {
      showToast('⛔ เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถดูคู่มือส่วนนี้ได้', 'error');
      return;
    }
  }

  currentGuideTab = role;

  // จัดการปุ่มแท็บ
  const tabs = {
    public: { btn: document.getElementById('guide-tab-public'), section: document.getElementById('guide-section-public'), activeClass: 'bg-sage text-white shadow-sm border border-sage' },
    officer: { btn: document.getElementById('guide-tab-officer'), section: document.getElementById('guide-section-officer'), activeClass: 'bg-accent text-white shadow-sm border border-accent' },
    admin: { btn: document.getElementById('guide-tab-admin'), section: document.getElementById('guide-section-admin'), activeClass: 'bg-amber-600 text-white shadow-sm border border-amber-600' }
  };

  const inactiveClass = 'bg-white text-warm-600 hover:text-warm-800 hover:bg-warm-100 border border-warm-200';

  Object.keys(tabs).forEach(key => {
    const item = tabs[key];
    if (!item.btn || !item.section) return;

    if (key === role) {
      item.btn.className = `guide-tab-btn flex items-center gap-2.5 px-5 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${item.activeClass}`;
      item.section.classList.remove('hidden');
    } else {
      item.btn.className = `guide-tab-btn flex items-center gap-2.5 px-5 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${inactiveClass}`;
      item.section.classList.add('hidden');
    }
  });

  // กรองตามคำค้นหาที่อาจค้างอยู่
  const query = (document.getElementById('guide-search-input')?.value || '').trim();
  if (query) {
    filterGuideTopics(query);
  }

  lucide.createIcons();
}

/**
 * ค้นหาหัวข้อคำแนะนำในหน้าคู่มือแบบ Real-time
 */
function filterGuideTopics(query) {
  const q = (query || '').toLowerCase().trim();
  const activeSection = document.getElementById(`guide-section-${currentGuideTab}`);
  if (!activeSection) return;

  const cards = activeSection.querySelectorAll('.guide-card');
  const faqs = activeSection.querySelectorAll('details');

  cards.forEach(card => {
    const text = card.textContent.toLowerCase();
    if (!q || text.includes(q)) {
      card.classList.remove('hidden');
    } else {
      card.classList.add('hidden');
    }
  });

  faqs.forEach(faq => {
    const text = faq.textContent.toLowerCase();
    if (!q || text.includes(q)) {
      faq.classList.remove('hidden');
      if (q) faq.open = true;
    } else {
      faq.classList.add('hidden');
    }
  });
}

/**
 * ฟังก์ชันทางลัดสำหรับเปิดคู่มือบทบาทที่ต้องการโดยตรง
 */
function openUserGuide(role = 'public') {
  navigate('user-guide', { role });
}

document.addEventListener("DOMContentLoaded", () => {
  try {
    // 🖤 กำหนดช่วงวันที่ไว้ทุกข์
    const mourningStart = new Date("2025-10-25T00:00:00");
    const mourningEnd = new Date("2025-10-30T23:59:59");
    const now = new Date();

    // 🔍 ตรวจสอบว่าอยู่ในช่วงวันที่หรือไม่
    if (now >= mourningStart && now <= mourningEnd) {
      document.body.classList.add("mourning-mode");
      // Mourning mode enabled
    } else {
      // Normal mode - no action needed
    }
  } catch (err) {
    console.error("⚠️ Mourning mode error:", err);
  }

  // ===== Responsive Tables =====
  function initResponsiveTables() {
    const containers = document.querySelectorAll('.overflow-x-auto');
    containers.forEach(container => {
      const table = container.querySelector('table');
      if (!table) return;
      table.classList.add('responsive-table');
      const thead = table.querySelector('thead');
      const tbody = table.querySelector('tbody');
      if (!thead || !tbody) return;
      const headers = Array.from(thead.querySelectorAll('th')).map(th => th.textContent.trim());
      const rows = tbody.querySelectorAll('tr');
      rows.forEach(row => {
        const cells = row.querySelectorAll('td');
        cells.forEach((cell, index) => {
          if (headers[index] && cell.getAttribute('data-label') !== headers[index]) {
            cell.setAttribute('data-label', headers[index]);
          }
        });
      });
    });
  }

  initResponsiveTables();

  // Re-apply when table rows are dynamically rendered (debounced)
  let tableObserverTimer = null;
  const tableObserver = new MutationObserver((mutations) => {
    let shouldUpdate = false;
    for (const mutation of mutations) {
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === 1 && node.closest && node.closest('.responsive-table')) {
            shouldUpdate = true;
            break;
          }
        }
      }
      if (shouldUpdate) break;
    }
    if (shouldUpdate) {
      clearTimeout(tableObserverTimer);
      tableObserverTimer = setTimeout(initResponsiveTables, 60);
    }
  });

  tableObserver.observe(document.body, { childList: true, subtree: true });
});

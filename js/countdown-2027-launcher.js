/**
 * Rayong New Year 2027 Countdown Launcher (Compact Menu + Full-Screen Overlay)
 * Self-contained IIFE: loads ./countdown-2027.html inside an isolated iframe
 * only while open, and resets src="about:blank" on close to free CPU/GPU.
 */
(function () {
  'use strict';

  var modal = null;
  var iframe = null;
  var closeBtn = null;
  var previousBodyOverflow = '';
  var isOpen = false;

  function resolveCountdownUrl() {
    var base = './countdown-2027.html?v=1.0.10';
    try {
      var params = new URLSearchParams(window.location.search);
      var mode = params.get('mode');
      if (mode && mode.toLowerCase() === 'live') {
        return base + '&mode=live';
      }
    } catch (_) {
      // ignore URL parsing errors
    }
    return base;
  }

  function openRayongCountdown2027(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    if (!modal || !iframe) {
      cacheElements();
    }
    if (!modal || !iframe || isOpen) return;

    previousBodyOverflow = document.body.style.overflow || '';
    document.body.style.overflow = 'hidden';

    iframe.src = resolveCountdownUrl();
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    isOpen = true;

    if (closeBtn && typeof closeBtn.focus === 'function') {
      setTimeout(function () {
        if (isOpen) closeBtn.focus({ preventScroll: true });
      }, 60);
    }
  }

  function closeRayongCountdown2027(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    if (!modal || !iframe) {
      cacheElements();
    }
    if (!modal || !iframe || !isOpen) return;

    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    iframe.src = 'about:blank';
    document.body.style.overflow = previousBodyOverflow;
    isOpen = false;
  }

  function cacheElements() {
    modal = document.getElementById('ny2027-modal');
    iframe = document.getElementById('ny2027-iframe');
    closeBtn = document.getElementById('ny2027-close-btn');
  }

  function init() {
    cacheElements();

    var menuBtn = document.getElementById('ny2027-menu-btn');
    var footerLink = document.getElementById('ny2027-footer-link');

    if (menuBtn) {
      menuBtn.addEventListener('click', openRayongCountdown2027);
    }
    if (footerLink) {
      footerLink.addEventListener('click', openRayongCountdown2027);
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', closeRayongCountdown2027);
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) {
        closeRayongCountdown2027();
      }
    });

    window.addEventListener('message', function (e) {
      if (e && e.data && e.data.type === 'close-ny2027' && isOpen) {
        closeRayongCountdown2027();
      }
    });
  }

  // Expose minimal global helpers
  window.openRayongCountdown2027 = openRayongCountdown2027;
  window.closeRayongCountdown2027 = closeRayongCountdown2027;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

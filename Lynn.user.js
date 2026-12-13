// ==UserScript==
// @name         🌸 Lynn
// @namespace    https://crack.wrtn.ai/
// @version      1.1.18
// @updateURL    https://raw.githubusercontent.com/rkdskaaldls/lynn/main/Lynn.user.js
// @downloadURL  https://raw.githubusercontent.com/rkdskaaldls/lynn/main/Lynn.user.js
// @match        *://crack.wrtn.ai/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  if (window.__lynnScript) return;
  window.__lynnScript = true;

  const loadLynnTitleFont = () => {
    if (!document.head || document.getElementById('lynn-title-font')) return;
    const link = document.createElement('link');
    link.id = 'lynn-title-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Cherry+Bomb+One&display=block';
    document.head.appendChild(link);
  };
  loadLynnTitleFont();
  if (!document.getElementById('lynn-title-font')) document.addEventListener('DOMContentLoaded', loadLynnTitleFont, { once: true });

  const ID = {
    gear: 'lynn-gear',
    root: 'lynn-settings-root',
    backdrop: 'lynn-settings-backdrop',
    panel: 'lynn-settings-panel',
    toggleFullscreen: 'lynn-toggle-fullscreen',
    toggleModelBubble: 'lynn-toggle-model-bubble',
    toggleRecommendReply: 'lynn-toggle-recommend-reply',
    toggleLogTools: 'lynn-toggle-log-tools',
    toggleEmptySend: 'lynn-toggle-empty-send',
    toggleLineBreak: 'lynn-toggle-line-break',
    toggleChrome: 'lynn-toggle-chrome',
    toggleBars: 'lynn-toggle-bars',
    toggleSearchAutofill: 'lynn-toggle-search-autofill',
    toggleCrackModel: 'lynn-toggle-crack-model',
    toggleAiCharCount: 'lynn-toggle-ai-char-count',
    chromeTop: 'lynn-chrome-top',
    visibleModelDisclosure: 'lynn-visible-model-disclosure',
    visibleModelPanel: 'lynn-visible-model-panel',
    officialModelVisibilityStyle: 'lynn-official-model-visibility-style',
    bottomModelButton: 'lynn-bottom-model-button',
    bottomModelPopup: 'lynn-bottom-model-popup',
    fullscreenButton: 'lynn-fullscreen-btn',
  };

  const LS = {
    fullscreen: 'lynn_fullscreen_button',
    modelBubble: 'lynn_model_bubble',
    recommendReply: 'lynn_recommend_reply',
    logTools: 'lynn_log_tools',
    emptySend: 'lynn_empty_send_guard',
    lineBreak: 'lynn_line_break_optimize',
    chromeHover: 'lynn_chrome_hover',
    barsHover: 'lynn_bars_hover',
    searchAutofill: 'lynn_block_search_autofill',
    crackModel: 'lynn_hide_crack_model',
    aiCharCount: 'lynn_ai_char_count',
    visibleModels: 'lynn_visible_models',
    registry: 'lynn_model_registry',
    visibleOpen: 'lynn_visible_models_open',
    orderSource: 'lynn_model_order_source',
  };

  const LEGACY = {
    fullscreen: 'crack_ui_fullscreen_button',
    modelBubble: 'crack_ui_bottom_model_picker',
    emptySend: 'crack_ui_empty_send_guard',
    lineBreak: 'crack_ui_line_break_optimize',
    visibleModels: 'crack_ui_bottom_model_visible_models',
    registry: 'crack_ui_bottom_model_registry_v2',
    visibleOpen: 'crack_ui_bottom_model_visible_models_open',
  };

  const EMPTY_SEND_ABSENT = '__lynn_absent__';
  const MODEL_MENU_SCAN_DELAYS = [80, 220, 520];

  let cachedHeader = null;
  let sidebarCollapsedHref = '';
  let sidebarCollapseHref = '';
  let sidebarCollapseTries = 0;
  let lastSidebarClick = 0;
  let barsCloseTimer = 0;
  let cachedBottomSendButton = null;
  let cachedComposerEditable = null;
  let cachedOriginalModelButton = null;
  let emptySendGuardUiRaf = 0;
  let panelOpen = false;
  let initScheduled = false;
  let lastInitRun = 0;
  let initThrottleTimer = null;
  let syncingOfficialModelInfo = false;
  let modelPopupInteractionAt = 0;
  let modelMenuConcealTimer = null;
  let officialModelRegistryScanTimers = [];
  let registryCleanupNeeded = false;

  function readStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch {
    }
  }

  function writeJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
    }
  }

  function readOwnOrLegacy(key, legacyKey) {
    const own = readStorage(key);
    if (own != null) return own;
    return readStorage(legacyKey);
  }

  function loadFlag(key, legacyKey, fallback) {
    const raw = readOwnOrLegacy(key, legacyKey);
    if (raw === '1') return true;
    if (raw === '0') return false;
    return fallback;
  }

  function normalizeText(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[ch] || ch));
  }

  function cssEscapeAttr(value) {
    return String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  function isEpisodeRoute() {
    return /^\/stories\/[^/]+\/episodes\/[^/]+/.test(location.pathname);
  }

  function isFullscreenRoute() {
    const path = String(location.pathname || '');
    return (/\/stories\//.test(path) && /\/episodes\//.test(path)) ||
      (/\/characters\//.test(path) && /\/chats\//.test(path));
  }

  function isActiveChatRoute() {
    const path = String(location.pathname || '').replace(/\/+$/, '');
    return /^\/stories\/[^/]+\/episodes\/[^/]+$/.test(path) ||
      /^\/characters\/[^/]+\/chats\/[^/]+$/.test(path) ||
      /^\/u\/[^/]+\/c\/[^/]+$/.test(path);
  }

  const CHAT_THEME_CLASSES = ['lynn-settings-drawer', 'lynn-profile-menu', 'lynn-profile-card', 'lynn-pink-menu-icon', 'lynn-section-heart', 'lynn-current-badge', 'lynn-required-star', 'lynn-keep-original', 'lynn-alarm-panel', 'lynn-alarm-tab', 'lynn-alarm-tab-on', 'lynn-slash-badge-mine', 'lynn-slash-badge-creator', 'lynn-story-info', 'lynn-profile-charge'];

  let legacyTintCleared = false;
  function clearLegacyTintAttrs(scope = document) {
    if (legacyTintCleared) return;
    legacyTintCleared = true;
    scope.querySelectorAll?.('[data-lynn-tint]').forEach((el) => {
      if (!(el instanceof HTMLElement)) return;
      el.style.removeProperty('border-color');
      el.style.removeProperty('background-color');
      el.style.removeProperty('background-image');
      el.style.removeProperty('fill');
      el.style.removeProperty('color');
      el.style.removeProperty('-webkit-text-fill-color');
      el.style.removeProperty('box-shadow');
      el.style.removeProperty('text-shadow');
      el.removeAttribute('data-lynn-tint');
    });
  }

  function syncChatScope() {
    const inChat = isActiveChatRoute();
    document.documentElement.classList.toggle('lynn-firefox-mobile', isFirefoxMobile());
    document.documentElement.classList.toggle('lynn-chat', inChat);
    if (inChat) {
      clearLegacyTintAttrs(document);
      return;
    }
    document.querySelectorAll(`${CHAT_THEME_CLASSES.map((name) => `.${name}`).join(',')},[data-lynn-tint]`).forEach((el) => {
      if (!(el instanceof HTMLElement) || el.closest('[id^="lynn-"]')) return;
      CHAT_THEME_CLASSES.forEach((name) => el.classList.remove(name));
      if (!el.hasAttribute('data-lynn-tint')) return;
      el.style.removeProperty('border-color');
      el.style.removeProperty('background-color');
      el.style.removeProperty('fill');
      el.removeAttribute('data-lynn-tint');
    });
  }

  function ready(fn) {
    if (document.body) fn();
    else requestAnimationFrame(() => ready(fn));
  }

  function modelSleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  let fullscreenEnabled = loadFlag(LS.fullscreen, LEGACY.fullscreen, true);
  let modelBubbleEnabled = loadFlag(LS.modelBubble, LEGACY.modelBubble, true);
  let recommendReplyVisible = loadFlag(LS.recommendReply, '', false);
  let logToolsEnabled = loadFlag(LS.logTools, '', true);
  let emptySendGuard = loadFlag(LS.emptySend, LEGACY.emptySend, true);
  let lineBreakOptimize = loadFlag(LS.lineBreak, LEGACY.lineBreak, true);
  let chromeHover = loadFlag(LS.chromeHover, '', true);
  let barsHover = loadFlag(LS.barsHover, '', true);
  let blockSearchAutofill = loadFlag(LS.searchAutofill, '', true);
  let hideCrackModel = loadFlag(LS.crackModel, '', true);
  let aiCharCountEnabled = loadFlag(LS.aiCharCount, '', true);
  let visibleModelListOpen = readOwnOrLegacy(LS.visibleOpen, LEGACY.visibleOpen) !== '0';
  let aiCharCountSyncRaf = 0;

  function isCrackSite() {
    return location.hostname === 'crack.wrtn.ai';
  }

  function isSearchField(el) {
    if (!(el instanceof HTMLInputElement) || el.ownerDocument !== document) return false;
    if (el.closest('[id^="lynn-"]')) return false;
    if (el.dataset.lynnNoFill === '1') return true;
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    if (type === 'hidden' || type === 'checkbox' || type === 'radio' || type === 'button' || type === 'submit' || type === 'file') return false;
    const hint = `${el.getAttribute('placeholder') || ''} ${el.getAttribute('aria-label') || ''}`;
    const role = (el.getAttribute('role') || '').toLowerCase();
    const looksSearch = type === 'search' || role === 'searchbox' || (role === 'combobox' && hint.includes('검색')) || hint.includes('검색') || !!el.closest('[role="search"]');
    if (!looksSearch || type === 'password' || type === 'email') return false;
    return true;
  }

  function isTouchBrowser() {
    return /Android|Mobile|iPhone|iPad/i.test(navigator.userAgent || '') ||
      !!window.matchMedia?.('(pointer: coarse)').matches;
  }

  function rejectUnsolicitedSearchValue(el) {
    if (!(el instanceof HTMLInputElement) || !el.isConnected || el.dataset.lynnNoFill !== '1') return;
    if (el.dataset.lynnReverting === '1') return;
    // While the user has the field focused, never rewrite its value: doing so resets the caret / IME state
    // (mobile Firefox then backspaces at a stale position).
    if (document.activeElement === el) {
      el.dataset.lynnLastGood = el.value || '';
      el.dataset.lynnLastGoodSet = '1';
      return;
    }
    if (el.dataset.lynnLastGoodSet !== '1') {
      el.dataset.lynnLastGoodSet = '1';
      el.dataset.lynnLastGood = el.value || '';
      el.dataset.lynnGuardAt = String(Date.now());
      return;
    }
    if (el.dataset.lynnUserTyped === '1') {
      el.dataset.lynnLastGood = el.value || '';
      return;
    }
    const good = el.dataset.lynnLastGood || '';
    if ((el.value || '') === good) return;
    el.dataset.lynnReverting = '1';
    const previous = el.value;
    const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    if (proto?.set) proto.set.call(el, good);
    else el.value = good;
    if (el._valueTracker) el._valueTracker.setValue(previous);
    el.dataset.lynnReverting = '0';
  }

  function guardSearchInput(el) {
    if (!blockSearchAutofill || !isCrackSite() || !isSearchField(el)) return;
    if (el.dataset.lynnNoFill !== '1') {
      el.dataset.lynnNoFill = '1';
      el.dataset.lynnPrevReadonly = el.hasAttribute('readonly') ? '1' : '0';
      el.dataset.lynnPrevType = el.getAttribute('type') || 'text';
    }
    if ((el.getAttribute('type') || 'text').toLowerCase() !== 'search') el.setAttribute('type', 'search');
    if (!el.getAttribute('name')) el.setAttribute('name', 'lynn-search-query');
    if (el.getAttribute('autocomplete') !== 'new-password') el.setAttribute('autocomplete', 'new-password');
    el.setAttribute('data-form-type', 'other');
    el.setAttribute('data-lpignore', 'true');
    el.setAttribute('data-1p-ignore', 'true');
    if (!isTouchBrowser() && document.activeElement !== el && el.dataset.lynnPrevReadonly !== '1' && !el.hasAttribute('readonly')) {
      el.setAttribute('readonly', 'readonly');
    }
    rejectUnsolicitedSearchValue(el);
  }

  function releaseSearchInput(el) {
    if (el.dataset.lynnNoFill !== '1') return;
    if (el.dataset.lynnPrevReadonly === '1') el.setAttribute('readonly', 'readonly');
    else el.removeAttribute('readonly');
    if (el.dataset.lynnPrevType) el.setAttribute('type', el.dataset.lynnPrevType);
    el.removeAttribute('data-form-type');
    el.removeAttribute('data-lpignore');
    el.removeAttribute('data-1p-ignore');
    delete el.dataset.lynnNoFill;
    delete el.dataset.lynnPrevReadonly;
    delete el.dataset.lynnPrevType;
    delete el.dataset.lynnLastGood;
    delete el.dataset.lynnLastGoodSet;
    delete el.dataset.lynnUserTyped;
    delete el.dataset.lynnGuardAt;
    delete el.dataset.lynnReverting;
  }

  function applySearchAutofillGuard() {
    if (!isCrackSite()) return;
    if (!blockSearchAutofill) {
      document.querySelectorAll('input[data-lynn-no-fill="1"]').forEach(releaseSearchInput);
      return;
    }
    document.querySelectorAll('input').forEach(guardSearchInput);
  }

  function watchSearchAutofill() {
    if (!isCrackSite() || window.__lynnSearchNoFill) return;
    window.__lynnSearchNoFill = true;

    const guardNode = (node) => {
      if (!blockSearchAutofill || !(node instanceof Element)) return;
      if (node instanceof HTMLInputElement) guardSearchInput(node);
      else node.querySelectorAll('input').forEach(guardSearchInput);
    };
    document.addEventListener('pointerdown', (event) => {
      if (!blockSearchAutofill) return;
      const el = event.target;
      if (!(el instanceof HTMLInputElement) || document.activeElement === el || !isSearchField(el)) return;
      guardSearchInput(el);
    }, true);
    const unlockSearchForTyping = (el) => {
      if (!(el instanceof HTMLInputElement) || el.dataset.lynnNoFill !== '1') return;
      if (el.dataset.lynnPrevReadonly !== '1') el.removeAttribute('readonly');
      el.dataset.lynnUserTyped = '1';
      el.dataset.lynnLastGood = el.value || '';
    };
    document.addEventListener('keydown', (event) => {
      const el = event.target;
      if (!(el instanceof HTMLInputElement) || el.dataset.lynnNoFill !== '1') return;
      const typingKey = event.key === 'Backspace' || event.key === 'Delete' || event.key === 'Process' || event.key === 'Unidentified' || (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey);
      if (!typingKey) return;
      unlockSearchForTyping(el);
    }, true);
    document.addEventListener('compositionstart', (event) => unlockSearchForTyping(event.target), true);
    document.addEventListener('paste', (event) => unlockSearchForTyping(event.target), true);
    document.addEventListener('input', (event) => rejectUnsolicitedSearchValue(event.target), true);
    document.addEventListener('focusin', (event) => {
      const el = event.target;
      if (!(el instanceof HTMLInputElement) || el.dataset.lynnNoFill !== '1') return;
      if (el.dataset.lynnUserTyped === '1' || el.dataset.lynnPrevReadonly === '1') return;
      el.setAttribute('autocomplete', 'new-password');
      // Toggling readonly on a focused field desyncs the mobile keyboard's caret, so only do it on desktop.
      if (!isTouchBrowser()) el.setAttribute('readonly', 'readonly');
    }, true);
    document.addEventListener('focusout', (event) => {
      const el = event.target;
      if (!blockSearchAutofill || !(el instanceof HTMLInputElement) || el.dataset.lynnNoFill !== '1') return;
      if (el.dataset.lynnUserTyped === '1') el.dataset.lynnLastGood = el.value || '';
      delete el.dataset.lynnUserTyped;
      if (!isTouchBrowser() && el.dataset.lynnPrevReadonly !== '1') el.setAttribute('readonly', 'readonly');
      rejectUnsolicitedSearchValue(el);
    }, true);
    document.addEventListener('animationstart', (event) => {
      if (event.animationName !== 'lynn-on-autofill') return;
      rejectUnsolicitedSearchValue(event.target);
    }, true);
    setInterval(() => {
      if (!blockSearchAutofill) return;
      document.querySelectorAll('input[data-lynn-no-fill="1"]').forEach(rejectUnsolicitedSearchValue);
    }, 1500);

    const searchObserver = new MutationObserver((mutations) => {
      if (!blockSearchAutofill) return;
      for (const mutation of mutations) {
        if (mutation.type === 'attributes') {
          guardNode(mutation.target);
          continue;
        }
        mutation.addedNodes.forEach(guardNode);
      }
    });
    searchObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['autocomplete', 'readonly', 'type'],
    });

    applySearchAutofillGuard();
    document.addEventListener('DOMContentLoaded', applySearchAutofillGuard, { once: true });
  }

  watchSearchAutofill();

  function applyLineBreakOptimize() {
    document.documentElement.classList.toggle('lynn-line-break', lineBreakOptimize);
  }

  applyLineBreakOptimize();

  function findSidebarToggle() {
    return document.querySelector('button[aria-label="사이드바 접기"]');
  }

  function pressSidebarToggle(button) {
    const view = button.ownerDocument?.defaultView || window;
    const pointer = { bubbles: true, cancelable: true, view, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    const mouse = { bubbles: true, cancelable: true, view, button: 0, buttons: 1 };
    try { button.dispatchEvent(new PointerEvent('pointerdown', pointer)); } catch { }
    button.dispatchEvent(new MouseEvent('mousedown', mouse));
    try { button.dispatchEvent(new PointerEvent('pointerup', { ...pointer, buttons: 0 })); } catch { }
    button.dispatchEvent(new MouseEvent('mouseup', { ...mouse, buttons: 0 }));
    button.click();
  }

  function isBarHoverDevice() {
    if (/Android|Mobile/i.test(navigator.userAgent || '')) return false;
    if (window.matchMedia('(pointer: coarse)').matches) return false;
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  }

  function barsAreHovered() {
    if (panelOpen) return true;
    return !!document.querySelector(
      `#${ID.chromeTop}:hover, [data-lynn-bar]:hover, [data-radix-popper-content-wrapper]:hover, [role="menu"]:hover, [role="listbox"]:hover`
    );
  }

  let barsLockTimer = 0;
  let barsOpenOffsetTimer = 0;

  function measureQuietHeaderHeight() {
    const header = document.querySelector(`[data-lynn-bar="header"], #wrtn-custom-global-header`);
    if (!(header instanceof HTMLElement)) return 56;
    // Prefer offsetHeight — getBoundingClientRect shrinks/moves while the bar is slide-hidden.
    let height = header.offsetHeight || 0;
    if (height < 40 || height > 72) {
      let row = 0;
      for (const child of header.children) {
        if (!(child instanceof HTMLElement)) continue;
        const childHeight = child.offsetHeight || 0;
        if (childHeight >= 40 && childHeight <= 72 && childHeight > row) row = childHeight;
      }
      if (row) height = row;
    }
    if (height < 40 || height > 72) height = 56;
    return Math.round(height);
  }

  function pinRoomBarOffset(bar, top) {
    if (!(bar instanceof HTMLElement)) return;
    const value = `${top}px`;
    bar.style.setProperty('--lynn-room-top', value);
    // Inline top while open so a long-lived tab cannot lose the CSS variable and slide under 크랙.
    if (document.documentElement.classList.contains('lynn-bars-open')) {
      bar.style.setProperty('top', value, 'important');
    } else {
      bar.style.removeProperty('top');
    }
  }

  function syncOpenRoomBarOffset() {
    if (!document.documentElement.classList.contains('lynn-bars-open')) return;
    const top = measureQuietHeaderHeight();
    const rooms = [...document.querySelectorAll('[data-lynn-bar="room"]')].filter((el) => el instanceof HTMLElement);
    // Keep a single room chrome; extras remounted by Crack after idle cause overlap.
    const primary = pickPrimaryRoomBar(rooms);
    rooms.forEach((bar) => {
      if (primary.has(bar)) {
        pinRoomBarOffset(bar, top);
        return;
      }
      clearQuietBarLock(bar);
      delete bar.dataset.lynnBar;
      bar.style.removeProperty('--lynn-room-top');
      bar.style.removeProperty('top');
    });
  }

  function setBarsOpen(open) {
    document.documentElement.classList.toggle('lynn-bars-open', open);
    clearTimeout(barsLockTimer);
    clearTimeout(barsOpenOffsetTimer);
    if (open) {
      // Pin offset first, then unlock so the slide does not reflow mid-animation.
      syncOpenRoomBarOffset();
      quietBarNodes().forEach(clearQuietBarLock);
      barsOpenOffsetTimer = setTimeout(() => {
        barsOpenOffsetTimer = 0;
        syncOpenRoomBarOffset();
      }, 160);
      return;
    }
    document.documentElement.style.removeProperty('--lynn-bars-stack');
    document.querySelectorAll('[data-lynn-bar="room"]').forEach((bar) => {
      if (bar instanceof HTMLElement) bar.style.removeProperty('top');
    });
    // Let the short hide slide finish, then re-pin against Crack scroll rewrites.
    barsLockTimer = setTimeout(() => {
      barsLockTimer = 0;
      lockQuietBars();
    }, 160);
  }

  function scheduleBarsClose() {
    clearTimeout(barsCloseTimer);
    barsCloseTimer = setTimeout(() => {
      if (!barsAreHovered()) setBarsOpen(false);
    }, 240);
  }

  function quietBarNodes() {
    return [...document.querySelectorAll('[data-lynn-bar="header"], [data-lynn-bar="room"], #wrtn-custom-global-header')]
      .filter((el) => el instanceof HTMLElement);
  }

  function clearQuietBarLock(bar) {
    if (!(bar instanceof HTMLElement) || bar.dataset.lynnBarLock !== '1') return;
    ['transform', 'opacity', 'pointer-events', 'visibility'].forEach((prop) => {
      bar.style.removeProperty(prop);
    });
    delete bar.dataset.lynnBarLock;
  }

  function lockQuietBars() {
    const hide = document.documentElement.classList.contains('lynn-bars-hide');
    const open = document.documentElement.classList.contains('lynn-bars-open');
    quietBarNodes().forEach((bar) => {
      if (!hide || open) {
        clearQuietBarLock(bar);
        return;
      }
      const off = bar.dataset.lynnBar === 'header' || bar.id === 'wrtn-custom-global-header'
        ? 'translateY(-110%)'
        : 'translateY(calc(-100% - var(--lynn-room-top, 56px)))';
      // Already pinned — don't rewrite every sync (that retriggers transitions and flickers).
      if (
        bar.dataset.lynnBarLock === '1' &&
        bar.style.getPropertyValue('transform') === off &&
        bar.style.getPropertyValue('opacity') === '0'
      ) {
        return;
      }
      // Crack rewrites transform on scroll; pin hide with inline !important so it cannot flicker back.
      bar.dataset.lynnBarLock = '1';
      bar.style.setProperty('transform', off, 'important');
      bar.style.setProperty('opacity', '0', 'important');
      bar.style.setProperty('pointer-events', 'none', 'important');
      bar.style.setProperty('visibility', 'hidden', 'important');
    });
  }

  function bindQuietBar(bar) {
    if (!bar || bar.dataset.lynnBarBound === '1') return;
    bar.dataset.lynnBarBound = '1';
    bar.addEventListener('pointerenter', () => {
      if (!isBarHoverDevice()) return;
      clearTimeout(barsCloseTimer);
      setBarsOpen(true);
    });
    bar.addEventListener('pointerleave', () => {
      if (!isBarHoverDevice()) return;
      scheduleBarsClose();
    });
  }

  let barTouchStart = null;

  function isBarChromeTarget(target) {
    return !!target.closest(
      `#${ID.chromeTop}, [data-lynn-bar], #${ID.panel}, #${ID.gear}, #${ID.root}, #${ID.bottomModelPopup}, #${ID.bottomModelButton}, [data-radix-popper-content-wrapper], [role="menu"], [role="listbox"]`
    );
  }

  function isBarInteractiveTarget(target) {
    return !!target.closest(
      'button, a, input, textarea, select, label, summary, [contenteditable="true"], [role="button"], [role="link"], [role="menuitem"], [role="option"], [role="tab"], [role="checkbox"], [role="switch"], [role="textbox"]'
    );
  }

  function directText(element) {
    let text = '';
    for (const child of element.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) text += child.textContent || '';
    }
    return text.replace(/\s+/g, ' ').trim();
  }

  function isBarBackgroundTarget(target) {
    if (!(target instanceof Element)) return false;
    if (isBarChromeTarget(target) || isBarInteractiveTarget(target)) return false;
    if (target.closest('img, video, canvas, svg, picture')) return false;
    const composer = findChatComposerEditable();
    if (composer) {
      const box = composer.closest('form') || composer.parentElement;
      if (box?.contains(target)) return false;
    }
    if (directText(target).length > 0) return false;
    if (target.closest('p, li, blockquote, pre, h1, h2, h3, h4, td, th')) return false;
    const text = (target.textContent || '').replace(/\s+/g, ' ').trim();
    const rect = target.getBoundingClientRect();
    if (text.length > 24 && rect.height > 0 && rect.height < 240) return false;
    return true;
  }

  function bindBarTouch() {
    if (document.documentElement.dataset.lynnBarTouch === '1') return;
    document.documentElement.dataset.lynnBarTouch = '1';
    document.addEventListener('pointerdown', (event) => {
      if (!barsHover || isBarHoverDevice() || !event.isPrimary) return;
      barTouchStart = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        t: Date.now(),
      };
    }, true);
    document.addEventListener('pointercancel', () => {
      barTouchStart = null;
    }, true);
    document.addEventListener('pointerup', (event) => {
      if (!barsHover || isBarHoverDevice()) return;
      const start = barTouchStart;
      barTouchStart = null;
      if (!start || start.id !== event.pointerId) return;
      if (!isActiveChatRoute()) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (dx * dx + dy * dy > 144) return;
      if (Date.now() - start.t > 450) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (event.clientY < 72) return;
      if (isBarChromeTarget(target)) return;
      const open = document.documentElement.classList.contains('lynn-bars-open');
      if (isBarBackgroundTarget(target)) {
        setBarsOpen(!open);
        return;
      }
      if (open) setBarsOpen(false);
    }, true);
  }

  function isInsideChatMessageChrome(el) {
    return !!el?.closest?.('[data-message-group-id], [data-message-id]');
  }

  function isRoomSpacer(el) {
    return /(?:^|[\s"'])mt-12(?:[\s"']|$)|mt-\[48px\]|mt-\[56px\]/.test(String(el?.className || ''));
  }

  // Crack episode chrome: absolute.group/header > (absolute.h-12 bar + mt-12 spacer).
  function isCrackRoomHeaderGroup(el) {
    if (!(el instanceof HTMLElement)) return false;
    const cls = String(el.className || '');
    if (!/group\/header/.test(cls)) return false;
    if (!/(?:^|[\s"'])(?:absolute|fixed)(?:[\s"']|$)/.test(cls)) return false;
    if (!/(?:^|[\s"'])(?:top-0|w-full)(?:[\s"']|$)/.test(cls)) return false;
    return !!el.querySelector?.(':scope > [class*="h-12"], :scope > [class*="justify-between"]');
  }

  function resolveCrackRoomHeaderGroup(node, header) {
    let el = node instanceof HTMLElement ? node : null;
    for (let i = 0; el && i < 8; i += 1) {
      if (header && (el === header || header.contains(el) || el.contains(header))) return null;
      if (isInsideChatMessageChrome(el)) return null;
      if (isCrackRoomHeaderGroup(el)) return el;
      el = el.parentElement;
    }
    return null;
  }

  function markRoomSpacers(roomBar) {
    if (!(roomBar instanceof HTMLElement)) return;
    [...roomBar.children].forEach((child) => {
      if (child instanceof HTMLElement && isRoomSpacer(child)) child.dataset.lynnRoomSpacer = '1';
    });
  }

  function clearRoomChromeTags() {
    document.querySelectorAll('[data-lynn-bar="room"]').forEach((bar) => {
      if (!(bar instanceof HTMLElement)) return;
      clearQuietBarLock(bar);
      delete bar.dataset.lynnBar;
      bar.style.removeProperty('--lynn-room-top');
    });
    document.querySelectorAll('[data-lynn-room-spacer="1"]').forEach((el) => {
      delete el.dataset.lynnRoomSpacer;
    });
  }

  function pickPrimaryRoomBar(rooms) {
    const list = [...rooms].filter((el) => el instanceof HTMLElement);
    if (list.length <= 1) return new Set(list);
    const withAi = list.filter((el) => /AI채팅/.test(el.textContent || ''));
    const pool = withAi.length ? withAi : list;
    pool.sort((a, b) => {
      const aGroup = /group\/header/.test(String(a.className || '')) ? 0 : 1;
      const bGroup = /group\/header/.test(String(b.className || '')) ? 0 : 1;
      if (aGroup !== bGroup) return aGroup - bGroup;
      return a.getBoundingClientRect().top - b.getBoundingClientRect().top;
    });
    return new Set([pool[0]]);
  }

  function syncRoomChromeTags(header) {
    const collected = collectRoomChromeBars(header);
    const next = pickPrimaryRoomBar(collected);
    const top = measureQuietHeaderHeight();
    const barsOpen = document.documentElement.classList.contains('lynn-bars-open');

    document.querySelectorAll('[data-lynn-bar="room"]').forEach((bar) => {
      if (!(bar instanceof HTMLElement) || next.has(bar)) return;
      clearQuietBarLock(bar);
      delete bar.dataset.lynnBar;
      bar.style.removeProperty('--lynn-room-top');
      bar.style.removeProperty('top');
    });
    document.querySelectorAll('[data-lynn-room-spacer="1"]').forEach((el) => {
      if (el.closest?.('[data-lynn-bar="room"]')) return;
      delete el.dataset.lynnRoomSpacer;
    });

    for (const bar of next) {
      bar.dataset.lynnBar = 'room';
      pinRoomBarOffset(bar, top);
      if (!barsOpen) bar.style.removeProperty('top');
      markRoomSpacers(bar);
      bindQuietBar(bar);
    }

    if (next.size) return;
    for (const bar of collectMobileTopChrome(header)) {
      if (bar.dataset.lynnBar === 'header' || isInsideChatMessageChrome(bar)) continue;
      if (header && (header.contains(bar) || bar.contains(header))) continue;
      if (isRoomSpacer(bar) || bar.closest?.('[data-lynn-bar="room"]')) continue;
      bar.dataset.lynnBar = 'room';
      pinRoomBarOffset(bar, top);
      if (!barsOpen) bar.style.removeProperty('top');
      bindQuietBar(bar);
      break;
    }
  }

  function collectRoomChromeBars(header) {
    const roomBars = new Set();
    document.querySelectorAll('[class*="group/header"]').forEach((el) => {
      if (!(el instanceof HTMLElement) || !isCrackRoomHeaderGroup(el)) return;
      if (header && (el === header || header.contains(el) || el.contains(header))) return;
      if (isInsideChatMessageChrome(el)) return;
      if (el.querySelector?.('[data-message-group-id], .__chat_input_textarea, .ProseMirror, .tiptap')) return;
      roomBars.add(el);
    });

    if (!roomBars.size) {
      document.querySelectorAll('div, span, p, h1, h2, h3').forEach((el) => {
        if (!(el instanceof HTMLElement)) return;
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text || text.length > 48 || !/AI채팅/.test(text)) return;
        const group = resolveCrackRoomHeaderGroup(el, header);
        if (group) roomBars.add(group);
      });
    }

    return roomBars;
  }

  function markHeaderShell(header) {
    document.querySelectorAll('[data-lynn-header-shell="1"]').forEach((shell) => {
      if (shell === header?.parentElement) return;
      delete shell.dataset.lynnHeaderShell;
    });
    const shell = header?.parentElement;
    if (!(shell instanceof HTMLElement) || shell === document.body || shell === document.documentElement) return;
    const cls = String(shell.className || '');
    let paddingTop = 0;
    try { paddingTop = parseFloat(getComputedStyle(shell).paddingTop) || 0; } catch { }
    const hasPadClass = /pt-\[(?:56|64|72|80|88|96|120)px\]/.test(cls);
    const looksShell = /h-\[100dvh\]|min-h-\[100dvh\]|h-dvh|min-h-dvh|h-screen|min-h-screen|bg-bg_screen/.test(cls) ||
      !!shell.querySelector?.(':scope > main, :scope > .relative');
    if (!looksShell && !hasPadClass && !(paddingTop >= 48 && paddingTop <= 130)) return;
    shell.dataset.lynnHeaderShell = '1';
  }

  // Crack keeps a h-14 wrapper around the header. Hiding only the inner header leaves an empty strip.
  function markHeaderSlot(header) {
    document.querySelectorAll('[data-lynn-header-slot="1"]').forEach((el) => {
      delete el.dataset.lynnHeaderSlot;
    });
    if (!(header instanceof HTMLElement)) return;
    let node = header.parentElement;
    for (let i = 0; node && i < 4; i += 1) {
      if (!(node instanceof HTMLElement) || node === document.body || node === document.documentElement) break;
      if (isInsideChatMessageChrome(node)) break;
      const cls = String(node.className || '');
      let height = 0;
      try { height = node.getBoundingClientRect().height; } catch { }
      const attrH = Number(node.getAttribute('height') || 0);
      const looksSlot =
        /(?:^|[\s"])h-14(?:[\s"]|$)|h-\[56px\]|h-\[64px\]/.test(cls) ||
        attrH === 56 || attrH === 64 ||
        (/shrink-0/.test(cls) && /flex-col|justify-end/.test(cls) && height >= 48 && height <= 72);
      if (looksSlot && !/h-full|min-h-|flex-1|h-\[100|h-screen|h-dvh/.test(cls)) {
        node.dataset.lynnHeaderSlot = '1';
        break;
      }
      node = node.parentElement;
    }
  }

  // Mobile-only: after the main header is hidden, Crack still leaves another top chrome strip
  // (often a wrapper/sibling that was under the old header). Sweep the top viewport band and hide it.
  function collectMobileTopChrome(header) {
    if (isBarHoverDevice() || !isActiveChatRoute()) return [];
    const found = [];
    const seen = new Set();
    const consider = (el) => {
      if (!(el instanceof HTMLElement) || seen.has(el)) return;
      if (el === header || el.closest?.(`#${ID.panel}, #${ID.root}, #${ID.chromeTop}`)) return;
      if (el.id === 'lynn-rs' || el.closest?.('#lynn-rs, .lynn-composer-dock, .lynn-rs-host')) return;
      // After the top bar is hidden, message avatar/name rows sit in the top band — skip them.
      if (isInsideChatMessageChrome(el)) return;
      if (header && (header.contains(el) || el.contains(header))) return;
      if (el.querySelector?.('[data-message-group-id], .__chat_input_textarea, .ProseMirror, .tiptap')) return;
      const rect = el.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top > 96) return;
      if (rect.height < 24 || rect.height > 96) return;
      if (rect.width < Math.min(220, window.innerWidth * 0.72)) return;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return;
      const pos = style.position || '';
      const cls = String(el.className || '');
      const layered = /fixed|sticky/.test(pos) || /sticky|fixed|absolute|top-0|h-12|h-14|border-b|header|z-\[/.test(cls);
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      const roomTitle = /AI채팅/.test(text) && text.length <= 64;
      if (!layered && !roomTitle) return;
      const bg = style.backgroundColor || '';
      const hasBg = bg && bg !== 'transparent' && !/^rgba?\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)$/.test(bg);
      const looksChrome = hasBg || layered || roomTitle ||
        !!el.querySelector('button, a, input, svg');
      if (!looksChrome) return;
      seen.add(el);
      found.push(el);
    };

    if (header instanceof HTMLElement) {
      let node = header.parentElement;
      for (let i = 0; node && i < 4; i += 1) {
        consider(node);
        [...node.children].forEach(consider);
        node = node.parentElement;
      }
    }

    document.querySelectorAll('header, [class*="sticky"], [class*="fixed"], [class*="absolute"][class*="top-0"], [class*="h-12"], [class*="h-14"], [class*="border-b"]').forEach(consider);

    // Last resort: anything currently occupying the top strip on screen.
    document.elementsFromPoint(Math.min(window.innerWidth / 2, 160), 12).forEach(consider);
    document.elementsFromPoint(Math.min(window.innerWidth / 2, 160), 36).forEach(consider);
    document.elementsFromPoint(Math.min(window.innerWidth / 2, 160), 56).forEach(consider);

    return found;
  }

  function syncQuietBars() {
    const allowBars = barsHover && isActiveChatRoute();
    document.documentElement.classList.toggle('lynn-bars-hide', allowBars);
    document.documentElement.classList.toggle('lynn-bars-touch', allowBars && !isBarHoverDevice());
    if (!allowBars) {
      setBarsOpen(false);
      document.documentElement.style.removeProperty('--lynn-bars-stack');
      document.getElementById(ID.chromeTop)?.remove();
      quietBarNodes().forEach((bar) => {
        clearQuietBarLock(bar);
        if (bar.dataset.lynnBar === 'room' || bar.dataset.lynnBar === 'header') delete bar.dataset.lynnBar;
        bar.style.removeProperty('--lynn-room-top');
      });
      document.querySelectorAll('[data-lynn-header-shell="1"]').forEach((shell) => {
        delete shell.dataset.lynnHeaderShell;
      });
      document.querySelectorAll('[data-lynn-header-slot="1"]').forEach((slot) => {
        delete slot.dataset.lynnHeaderSlot;
      });
      document.querySelectorAll('[data-lynn-room-spacer="1"]').forEach((el) => {
        delete el.dataset.lynnRoomSpacer;
      });
      return;
    }
    if (!document.body) return;
    const header = findHeader();
    if (header) {
      header.dataset.lynnBar = 'header';
      bindQuietBar(header);
      markHeaderShell(header);
      markHeaderSlot(header);
    }
    // Keep existing room tags stable — clearing/retagging every sync makes 배찬협 flicker.
    syncRoomChromeTags(header);
    lockQuietBars();
    if (document.documentElement.classList.contains('lynn-bars-open')) syncOpenRoomBarOffset();
    let zone = document.getElementById(ID.chromeTop);
    if (!zone) {
      zone = document.createElement('div');
      zone.id = ID.chromeTop;
      zone.title = '상단 막대 보기';
      document.body.appendChild(zone);
      zone.addEventListener('pointerenter', () => {
        if (!isBarHoverDevice()) return;
        clearTimeout(barsCloseTimer);
        setBarsOpen(true);
      });
      zone.addEventListener('pointerleave', () => {
        if (!isBarHoverDevice()) return;
        scheduleBarsClose();
      });
    }
    bindBarTouch();
    if (!window.__lynnBarLockScroll) {
      window.__lynnBarLockScroll = true;
      let relockRaf = 0;
      const relock = () => {
        if (relockRaf) return;
        relockRaf = requestAnimationFrame(() => {
          relockRaf = 0;
          if (!document.documentElement.classList.contains('lynn-bars-hide')) return;
          if (document.documentElement.classList.contains('lynn-bars-open')) return;
          if (!document.querySelector('[data-lynn-bar="room"]')) {
            const currentHeader = findHeader();
            for (const bar of collectMobileTopChrome(currentHeader)) {
              if (bar.dataset.lynnBar === 'header' || isInsideChatMessageChrome(bar)) continue;
              if (currentHeader && (currentHeader.contains(bar) || bar.contains(currentHeader))) continue;
              if (isRoomSpacer(bar)) continue;
              bar.dataset.lynnBar = 'room';
              bindQuietBar(bar);
            }
          }
          document.querySelectorAll('[data-lynn-bar="room"]').forEach(markRoomSpacers);
          lockQuietBars();
        });
      };
      window.addEventListener('scroll', relock, true);
      document.addEventListener('scroll', relock, true);
      window.visualViewport?.addEventListener('resize', relock);
      window.visualViewport?.addEventListener('scroll', relock);
    }
  }

  function applyChromeHover() {
    syncQuietBars();
    if (!chromeHover || !document.body || !isActiveChatRoute()) return;
    if (sidebarCollapseHref !== location.href) {
      sidebarCollapseHref = location.href;
      sidebarCollapseTries = 0;
      sidebarCollapsedHref = '';
    }
    if (sidebarCollapsedHref === location.href || sidebarCollapseTries >= 4) return;
    const button = findSidebarToggle();
    if (!button) return;
    const now = Date.now();
    if (now - lastSidebarClick < 800) return;
    lastSidebarClick = now;
    sidebarCollapseTries += 1;
    pressSidebarToggle(button);
    setTimeout(() => {
      if (!findSidebarToggle()) sidebarCollapsedHref = location.href;
    }, 500);
  }

  applyChromeHover();

  function compareChatModelNames(a, b) {
    const families = ['페이블챗', '울트라챗', '하이퍼챗', '슈퍼챗', '프로챗', '파워챗'];
    const rank = (name) => {
      const text = normalizeText(name);
      const family = families.findIndex((item) => text.startsWith(item));
      const version = Number(text.match(/(\d+(?:\.\d+)?)/)?.[1] || 0);
      return [family === -1 ? families.length : family, -version, text];
    };
    const left = rank(a);
    const right = rank(b);
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] < right[index]) return -1;
      if (left[index] > right[index]) return 1;
    }
    return 0;
  }

  function placeUltraChatBelowFable(order) {
    const crack = '울트라챗 1.0';
    const hasUltra = order.includes('울트라챗') || order.includes(crack);
    const next = order.filter((name) => name !== '울트라챗' && name !== crack);
    if (!hasUltra) return next;
    const fableIndex = next.indexOf('페이블챗 1.0');
    next.splice(fableIndex === -1 ? 0 : fableIndex + 1, 0, crack);
    return next;
  }

  function isGeminiFlash(name, version) {
    return new RegExp(`gemini\\s*3\\.${version}\\s*flash`, 'i').test(normalizeText(name));
  }

  function placeGemini38Before37(order) {
    const newer = order.find((name) => isGeminiFlash(name, '8'));
    const older = order.find((name) => isGeminiFlash(name, '7'));
    if (!newer || !older) return order;
    if (order.indexOf(newer) < order.indexOf(older)) return order;
    const next = order.filter((name) => name !== newer);
    next.splice(next.indexOf(older), 0, newer);
    return next;
  }

  function migrateLynnUltraChat() {
    const crack = '울트라챗 1.0';
    const hadLynn = Object.prototype.hasOwnProperty.call(CHAT_MODEL_INFO, '울트라챗') || CHAT_MODEL_ORDER.includes('울트라챗');
    const image = CHAT_MODEL_INFO[crack]?.image || CHAT_MODEL_INFO['울트라챗']?.image || '';
    delete CHAT_MODEL_INFO['울트라챗'];
    if (image) CHAT_MODEL_INFO[crack] = { image };
    const nextOrder = placeGemini38Before37(placeUltraChatBelowFable(CHAT_MODEL_ORDER));
    const moved = nextOrder.some((name, index) => name !== CHAT_MODEL_ORDER[index]) || nextOrder.length !== CHAT_MODEL_ORDER.length;
    CHAT_MODEL_ORDER = nextOrder;
    CHAT_MODEL_ICON_MAP = buildChatModelIconMap(CHAT_MODEL_INFO);
    if (hadLynn || moved) registryCleanupNeeded = true;
  }

  function isRetiredRegistryName(name) {
    const normalized = normalizeText(name);
    if (!normalized) return false;
    return /\s*·\s*서비스\s*종료\s*$/.test(normalized);
  }

  function getModelIconFileFromUrl(value) {
    let text = String(value || '').trim();
    if (!text) return '';

    for (let i = 0; i < 2; i += 1) {
      try {
        const decoded = decodeURIComponent(text);
        if (decoded === text) break;
        text = decoded;
      } catch {
        break;
      }
    }

    const nested = text.match(/model-icon\/([^/?#"'<>\s]+\.(?:webp|png|svg|avif))/i);
    if (nested?.[1]) return nested[1];
    return text.split(/[?#]/)[0].split('/').pop() || '';
  }

  function buildChatModelIconMap(infoMap) {
    const map = {};
    for (const [name, info] of Object.entries(infoMap || {})) {
      const file = getModelIconFileFromUrl(info?.image);
      if (file) map[file] = name;
    }
    return map;
  }

  function loadChatModelRegistry() {
    const raw = readOwnOrLegacy(LS.registry, LEGACY.registry);
    if (!raw) return {};

    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return {};

      const next = {};
      for (const entry of parsed) {
        const name = normalizeText(entry?.name);
        const image = String(entry?.image || '').trim();
        if (!name || !image.includes('model-icon')) continue;
        if (isRetiredRegistryName(name)) {
          registryCleanupNeeded = true;
          continue;
        }
        if (!Object.prototype.hasOwnProperty.call(next, name)) next[name] = { image };
      }

      return next;
    } catch {
      return {};
    }
  }

  let CHAT_MODEL_INFO = loadChatModelRegistry();
  let CHAT_MODEL_ORDER = Object.keys(CHAT_MODEL_INFO);
  let CHAT_MODEL_ICON_MAP = buildChatModelIconMap(CHAT_MODEL_INFO);

  function saveChatModelRegistry() {
    writeJsonStorage(
      LS.registry,
      CHAT_MODEL_ORDER.map((name) => ({
        name,
        image: String(CHAT_MODEL_INFO[name]?.image || ''),
      }))
    );
  }

  if (readStorage(LS.orderSource) !== 'menu') {
    const sortedOrder = [...CHAT_MODEL_ORDER].sort(compareChatModelNames);
    const orderChanged = sortedOrder.some((name, index) => name !== CHAT_MODEL_ORDER[index]);
    if (orderChanged) {
      CHAT_MODEL_ORDER = sortedOrder;
      saveChatModelRegistry();
    }
  }

  migrateLynnUltraChat();

  function loadVisibleChatModelNames() {
    const raw = readOwnOrLegacy(LS.visibleModels, LEGACY.visibleModels);
    if (!raw) return [...CHAT_MODEL_ORDER];

    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [...CHAT_MODEL_ORDER];
      const wanted = parsed.map((name) => (normalizeText(name) === '울트라챗' ? '울트라챗 1.0' : name));
      if (wanted.some((name, index) => name !== parsed[index])) registryCleanupNeeded = true;
      const next = CHAT_MODEL_ORDER.filter((name) => wanted.includes(name));
      return next.length ? next : [...CHAT_MODEL_ORDER];
    } catch {
      return [...CHAT_MODEL_ORDER];
    }
  }

  let visibleChatModelNames = loadVisibleChatModelNames();

  function saveVisibleChatModelNames() {
    writeJsonStorage(LS.visibleModels, visibleChatModelNames);
  }

  function saveVisibleModelListOpen() {
    writeStorage(LS.visibleOpen, visibleModelListOpen ? '1' : '0');
  }

  if (registryCleanupNeeded) {
    saveChatModelRegistry();
    saveVisibleChatModelNames();
  }

  function isKnownChatModelName(value) {
    return Object.prototype.hasOwnProperty.call(CHAT_MODEL_INFO, normalizeText(value));
  }

  function isVisibleElement(el) {
    if (!el || !el.isConnected) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function getVisibleChatModelNames() {
    const next = CHAT_MODEL_ORDER.filter((name) => visibleChatModelNames.includes(name));
    if (next.length) return next;
    visibleChatModelNames = [...CHAT_MODEL_ORDER];
    saveVisibleChatModelNames();
    return [...CHAT_MODEL_ORDER];
  }

  function getHiddenChatModelNames() {
    const visible = new Set(getVisibleChatModelNames());
    return CHAT_MODEL_ORDER.filter((name) => !visible.has(name));
  }

  function getModelIconSourceFromNode(node) {
    if (!node) return '';
    const icon = node.matches?.('img[src*="model-icon"], img[srcset*="model-icon"]')
      ? node
      : node.querySelector?.('img[src*="model-icon"], img[srcset*="model-icon"]');
    if (!icon) return '';

    const src = String(icon.currentSrc || icon.getAttribute?.('src') || icon.src || '').trim();
    if (src) return src;

    const srcset = String(icon.getAttribute?.('srcset') || '').trim();
    return srcset.split(',')[0]?.trim().split(/\s+/)[0] || '';
  }

  function getRawModelNameFromNode(node) {
    if (!node) return '';

    const icon = node.matches?.('img[src*="model-icon"], img[srcset*="model-icon"], img[alt]')
      ? node
      : node.querySelector?.('img[src*="model-icon"], img[srcset*="model-icon"], img[alt]');

    const imgAlt = normalizeText(icon?.getAttribute?.('alt'));
    if (imgAlt) return imgAlt;

    const src = getModelIconSourceFromNode(node);
    const fromSrc = CHAT_MODEL_ICON_MAP[getModelIconFileFromUrl(src)];
    if (fromSrc) return fromSrc;

    const row = icon?.closest?.('.flex.items-center, [class*="items-center"]') || node;
    const spanText = [...(row.querySelectorAll?.('span') || [])]
      .map((span) => normalizeText(span.textContent))
      .find((text) => text && text.length <= 40 && !/변경\s*예정|권장|\d+\s*개/.test(text));
    if (spanText) return spanText;

    const text = normalizeText(node.textContent);
    return CHAT_MODEL_ORDER.find((model) => text.includes(model)) || '';
  }

  function getModelNameFromNode(node) {
    return normalizeText(getRawModelNameFromNode(node));
  }

  function getDisplayModelInfo(modelName) {
    const name = normalizeText(modelName);
    if (isKnownChatModelName(name)) return { name, ...CHAT_MODEL_INFO[name] };
    return { name: name || '모델', image: '' };
  }

  function isOriginalModelButtonCandidate(button) {
    const panel = document.getElementById(ID.panel);
    const popup = document.getElementById(ID.bottomModelPopup);
    if (!button || button.id === ID.bottomModelButton || button.id === ID.fullscreenButton || button.id === ID.gear) return false;
    if (!button.isConnected) return false;
    if (panel?.contains(button) || popup?.contains(button)) return false;
    const icon = button.querySelector('img[src*="model-icon"], img[srcset*="model-icon"]');
    if (!icon) return false;
    return !!getRawModelNameFromNode(button) || !!getModelIconSourceFromNode(button);
  }

  function findOriginalModelButton() {
    if (isOriginalModelButtonCandidate(cachedOriginalModelButton)) return cachedOriginalModelButton;

    const found = [...document.querySelectorAll(
      'button[aria-haspopup="menu"], button[aria-haspopup="dialog"], button[id^="radix-"], button[role="combobox"][aria-controls]'
    )].find((button) => isOriginalModelButtonCandidate(button)) || null;

    cachedOriginalModelButton = found;
    return found;
  }

  function isFavoritesModelChrome(text) {
    return /즐겨\s*찾기|favorite|favourites?/i.test(String(text || ''));
  }

  function isInsideFavoritesModelSection(item, menu) {
    if (!(item instanceof Element)) return false;
    let node = item;
    for (let i = 0; node && node !== menu && i < 8; i += 1) {
      const aria = node.getAttribute?.('aria-label') || '';
      const title = node.getAttribute?.('title') || '';
      const dataLabel = node.getAttribute?.('data-label') || node.dataset?.label || '';
      if (isFavoritesModelChrome(`${aria} ${title} ${dataLabel}`)) return true;
      const own = normalizeText(
        [...node.childNodes]
          .filter((child) => child.nodeType === Node.TEXT_NODE || (child instanceof Element && !child.querySelector?.('img[src*="model-icon"]')))
          .map((child) => child.textContent || '')
          .join(' ')
      ).slice(0, 48);
      if (own && isFavoritesModelChrome(own) && own.length <= 24) return true;
      const prev = node.previousElementSibling;
      if (prev) {
        const prevText = normalizeText(prev.textContent).slice(0, 48);
        if (prevText && isFavoritesModelChrome(prevText) && prevText.length <= 24) return true;
      }
      node = node.parentElement;
    }
    return false;
  }

  function getOfficialModelItemCandidates(menu, { includeFavorites = false } = {}) {
    if (!(menu instanceof Element)) return [];
    return [...menu.querySelectorAll(
      '[role="menuitem"], [role="option"], [data-radix-select-item], button'
    )].filter((item) => {
      if (!item.querySelector('img[src*="model-icon"], img[srcset*="model-icon"]')) return false;
      if (!includeFavorites && isInsideFavoritesModelSection(item, menu)) return false;
      return true;
    });
  }

  function scoreOfficialModelMenu(menu) {
    const allItems = getOfficialModelItemCandidates(menu, { includeFavorites: true });
    const defaultItems = getOfficialModelItemCandidates(menu);
    if (defaultItems.length < 2 && allItems.length < 2) return -1;
    let score = defaultItems.length * 20 + allItems.length;
    const text = normalizeText(menu.textContent || '').slice(0, 240);
    if (isFavoritesModelChrome(text) && defaultItems.length <= 4) score -= 1000;
    if (/전체|모든\s*모델|모델\s*목록|채팅\s*모델/.test(text)) score += 40;
    const families = ['페이블챗', '울트라챗', '하이퍼챗', '슈퍼챗', '프로챗', '파워챗', 'gemini', 'claude'];
    score += families.filter((name) => text.toLowerCase().includes(String(name).toLowerCase())).length * 8;
    // Prefer the fuller Crack list over a short favorites-only popup.
    if (defaultItems.length >= 6) score += 80;
    return score;
  }

  function getOfficialModelMenu() {
    const popup = document.getElementById(ID.bottomModelPopup);
    const panel = document.getElementById(ID.panel);
    let best = null;
    let bestScore = -1;
    document.querySelectorAll(
      '[role="menu"], [role="listbox"], [data-radix-select-content], [role="dialog"]'
    ).forEach((menu) => {
      if (popup?.contains(menu) || panel?.contains(menu)) return;
      const score = scoreOfficialModelMenu(menu);
      if (score > bestScore) {
        bestScore = score;
        best = menu;
      }
    });
    return best;
  }

  function getCurrentModelName() {
    const buttonName = getModelNameFromNode(findOriginalModelButton());
    if (buttonName) return buttonName;

    const icons = [...document.querySelectorAll('img[src*="model-icon"], img[srcset*="model-icon"]')];
    for (const icon of icons) {
      if (icon.closest(`#${ID.bottomModelButton}, #${ID.bottomModelPopup}, #${ID.panel}, [role="menuitem"], [role="option"], [role="listbox"], [role="dialog"]`)) continue;
      const alt = normalizeText(icon.getAttribute('alt'));
      if (alt) return alt;
      const fromSrc = CHAT_MODEL_ICON_MAP[getModelIconFileFromUrl(icon.getAttribute('src') || icon.src || '')];
      if (fromSrc) return fromSrc;
    }

    return '';
  }

  function getCurrentModelInfo() {
    const name = getCurrentModelName();
    if (isKnownChatModelName(name)) return getDisplayModelInfo(name);
    return {
      name: name || '모델',
      image: getModelIconSourceFromNode(findOriginalModelButton()),
    };
  }

  function scanOfficialModelMenuEntries(menu = getOfficialModelMenu()) {
    if (!menu) return [];
    const modelItems = getOfficialModelItemCandidates(menu);
    if (modelItems.length < 2) return [];

    const entries = [];
    const seenNames = new Set();
    let unresolved = 0;
    for (const item of modelItems) {
      const image = getModelIconSourceFromNode(item);
      const name = getModelNameFromNode(item);
      const iconFile = getModelIconFileFromUrl(image);
      if (!name || !image || !iconFile) {
        unresolved += 1;
        continue;
      }
      if (seenNames.has(name) || isRetiredRegistryName(name)) continue;
      seenNames.add(name);
      entries.push({ name, image });
    }

    if (unresolved || entries.length < 2) return [];
    return entries;
  }

  function syncVisibleChatModelsToRegistry(previousOrder, nextOrder) {
    const previousKnown = new Set(previousOrder);
    const visibleSet = new Set(visibleChatModelNames);
    // Keep hide/show prefs only for models Crack still has; auto-enable brand-new ones; drop removed LLMs.
    let nextVisible = nextOrder.filter((name) => visibleSet.has(name) || !previousKnown.has(name));
    if (!nextVisible.length) nextVisible = [...nextOrder];
    visibleChatModelNames = nextVisible;
    saveVisibleChatModelNames();
  }

  function syncChatModelRegistryFromOfficialMenu(menu = getOfficialModelMenu()) {
    const entries = scanOfficialModelMenuEntries(menu);
    if (!entries.length) {
      if (menu) applyOfficialModelMenuVisibility(menu);
      return false;
    }

    const previousOrder = [...CHAT_MODEL_ORDER];
    // Crack menu is the only source of truth for membership + order (no stale leftover models).
    const nextOrder = entries.map((entry) => entry.name).filter((name) => name && name !== '울트라챗');
    const nextInfo = {};
    for (const entry of entries) {
      if (!entry.name || entry.name === '울트라챗') continue;
      nextInfo[entry.name] = { image: entry.image || CHAT_MODEL_INFO[entry.name]?.image || '' };
    }

    let changed = nextOrder.some((name, index) => name !== previousOrder[index]) ||
      nextOrder.length !== previousOrder.length;
    for (const name of nextOrder) {
      if (String(CHAT_MODEL_INFO[name]?.image || '') !== String(nextInfo[name]?.image || '')) {
        changed = true;
        break;
      }
    }
    for (const name of previousOrder) {
      if (!Object.prototype.hasOwnProperty.call(nextInfo, name)) {
        changed = true;
        break;
      }
    }

    applyOfficialModelMenuVisibility(menu);
    if (!changed) return false;

    CHAT_MODEL_INFO = nextInfo;
    CHAT_MODEL_ORDER = nextOrder;
    CHAT_MODEL_ICON_MAP = buildChatModelIconMap(CHAT_MODEL_INFO);
    writeStorage(LS.orderSource, 'menu');
    saveChatModelRegistry();
    syncVisibleChatModelsToRegistry(previousOrder, nextOrder);
    refreshVisibleModelChoicesPanel();
    syncOfficialModelVisibilityStyle(getHiddenChatModelNames());
    applyOfficialModelMenuVisibility(menu);

    if (isBottomModelPopupOpen()) {
      renderBottomModelPopup(document.getElementById(ID.bottomModelButton), getStaticModelList());
    }
    return true;
  }

  function clearOfficialModelRegistryScanTimers() {
    officialModelRegistryScanTimers.forEach((timer) => clearTimeout(timer));
    officialModelRegistryScanTimers = [];
  }

  function scheduleOfficialModelRegistryScanBurst() {
    clearOfficialModelRegistryScanTimers();
    officialModelRegistryScanTimers = MODEL_MENU_SCAN_DELAYS.map((delay) => setTimeout(() => {
      const menu = getOfficialModelMenu();
      if (menu) syncChatModelRegistryFromOfficialMenu(menu);
      else syncOfficialModelVisibility();
    }, delay));
  }

  function bindOfficialModelRegistryScan(button = findOriginalModelButton()) {
    if (!button || button.dataset.lynnModelRegistryBound === '1') return;
    button.dataset.lynnModelRegistryBound = '1';
    button.addEventListener('click', scheduleOfficialModelRegistryScanBurst, { passive: true });
  }

  function syncOfficialModelVisibilityStyle(hiddenNames = getHiddenChatModelNames()) {
    let style = document.getElementById(ID.officialModelVisibilityStyle);
    if (!hiddenNames.length) {
      style?.remove();
      return;
    }

    const selectors = hiddenNames.flatMap((name) => {
      const file = getModelIconFileFromUrl(CHAT_MODEL_INFO[name]?.image);
      const escapedName = cssEscapeAttr(name);
      const next = [
        `[data-radix-popper-content-wrapper] :is([role="menuitem"], [role="option"], [data-radix-select-item]):has(img[alt="${escapedName}"])`,
        `[data-radix-popper-content-wrapper] > [role="dialog"] button:has(img[alt="${escapedName}"])`,
      ];
      if (file) {
        const escapedFile = cssEscapeAttr(file);
        next.push(
          `[data-radix-popper-content-wrapper] :is([role="menuitem"], [role="option"], [data-radix-select-item]):has(img[src*="${escapedFile}"])`,
          `[data-radix-popper-content-wrapper] > [role="dialog"] button:has(img[src*="${escapedFile}"])`
        );
      }
      return next;
    });

    if (!style) {
      style = document.createElement('style');
      style.id = ID.officialModelVisibilityStyle;
      (document.head || document.documentElement).appendChild(style);
    }

    const nextCss = `${selectors.join(',\n')} {\n  display: none !important;\n}`;
    if (style.textContent !== nextCss) style.textContent = nextCss;
  }

  function applyOfficialModelMenuVisibility(menu = getOfficialModelMenu()) {
    if (!menu) return 0;
    const visible = new Set(getVisibleChatModelNames());
    let hiddenCount = 0;

    getOfficialModelItemCandidates(menu).forEach((item) => {
      const name = getModelNameFromNode(item);
      if (!isKnownChatModelName(name)) {
        delete item.dataset.lynnOfficialModelHidden;
        return;
      }
      const shouldHide = !visible.has(name);
      item.dataset.lynnOfficialModelHidden = shouldHide ? '1' : '0';
      if (shouldHide) hiddenCount += 1;
    });

    return hiddenCount;
  }

  function syncOfficialModelVisibility() {
    const hiddenNames = getHiddenChatModelNames();
    syncOfficialModelVisibilityStyle(hiddenNames);
    if (hiddenNames.length) applyOfficialModelMenuVisibility();
  }

  function isOfficialTriggerOpen(el) {
    return el?.getAttribute?.('aria-expanded') === 'true' || el?.dataset?.state === 'open';
  }

  function dispatchModelPointer(el, type) {
    const init = { bubbles: true, cancelable: true, composed: true, view: window, button: 0 };
    const EventType = type.startsWith('pointer') ? PointerEvent : MouseEvent;
    try { el.dispatchEvent(new EventType(type, init)); } catch { }
  }

  function fireModelClickSequence(el, mode) {
    if (!el) return false;
    if (mode === 'open' && isOfficialTriggerOpen(el)) return true;
    dispatchModelPointer(el, 'pointerdown');
    dispatchModelPointer(el, 'mousedown');
    const openedByPress = mode === 'open' && isOfficialTriggerOpen(el);
    dispatchModelPointer(el, 'pointerup');
    dispatchModelPointer(el, 'mouseup');
    if (openedByPress) return true;
    dispatchModelPointer(el, 'click');
    return true;
  }

  async function waitForOfficialModelMenu(timeout = 900) {
    const start = performance.now();
    while (performance.now() - start < timeout) {
      const menu = getOfficialModelMenu();
      if (menu) return menu;
      await modelSleep(35);
    }
    return null;
  }

  function closeOfficialModelMenuIfOpen() {
    const trigger = findOriginalModelButton();
    const expanded = trigger?.getAttribute('aria-expanded') === 'true' || trigger?.dataset?.state === 'open';
    if (!expanded) return;
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        keyCode: 27,
        which: 27,
        bubbles: true,
        cancelable: true,
      }));
    } catch {
    }
  }

  function blurModelPickerFocus() {
    const officialBtn = findOriginalModelButton();
    try { officialBtn?.blur?.(); } catch { }
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) return;
    const shouldBlur = active === officialBtn ||
      officialBtn?.contains?.(active) ||
      !!active.closest?.('[data-radix-popper-content-wrapper], [role="dialog"], [role="menu"], [role="menuitem"], [role="listbox"], [role="option"]');
    if (shouldBlur) {
      try { active.blur(); } catch { }
    }
  }

  function concealOfficialModelMenuBriefly(ms = 700) {
    document.documentElement.classList.add('lynn-conceal-model-menu');
    closeOfficialModelMenuIfOpen();
    clearTimeout(modelMenuConcealTimer);
    modelMenuConcealTimer = setTimeout(() => {
      modelMenuConcealTimer = null;
      if (syncingOfficialModelInfo) return;
      document.documentElement.classList.remove('lynn-conceal-model-menu');
    }, ms);
  }

  function watchChatSwitches() {
    if (history.pushState.__lynnWrapped) return;
    const wrap = (original) => {
      const wrapped = function () {
        const before = location.pathname;
        const result = original.apply(this, arguments);
        if (location.pathname !== before) {
          syncChatScope();
          concealOfficialModelMenuBriefly();
        }
        return result;
      };
      wrapped.__lynnWrapped = true;
      return wrapped;
    };
    history.pushState = wrap(history.pushState);
    history.replaceState = wrap(history.replaceState);
    window.addEventListener('popstate', () => {
      syncChatScope();
      concealOfficialModelMenuBriefly();
    });
  }

  async function selectModelInvisibly(targetModelName) {
    const targetName = normalizeText(targetModelName);
    if (!isKnownChatModelName(targetName)) return false;

    for (let waited = 0; waited < 6000; waited += 30) {
      if (!syncingOfficialModelInfo) break;
      await modelSleep(30);
    }
    if (syncingOfficialModelInfo) return false;

    const officialBtn = findOriginalModelButton();
    if (!officialBtn) return false;

    const clickTargetFromOfficialMenu = async () => {
      if (officialBtn.getAttribute('aria-expanded') !== 'true' && officialBtn.dataset.state !== 'open') {
        fireModelClickSequence(officialBtn, 'open');
      }
      await modelSleep(90);
      const modelMenu = await waitForOfficialModelMenu(900);
      if (!modelMenu) return false;

      const targetItem = getOfficialModelItemCandidates(modelMenu).find((item) => {
        const itemName = getModelNameFromNode(item);
        return itemName === targetName || normalizeText(item.textContent).includes(targetName);
      });
      if (!targetItem) return false;

      try { targetItem.focus?.(); } catch { }
      fireModelClickSequence(targetItem, 'choose');
      await modelSleep(260);
      return getCurrentModelName() === targetName;
    };

    syncingOfficialModelInfo = true;
    clearTimeout(modelMenuConcealTimer);
    modelMenuConcealTimer = null;
    document.documentElement.classList.add('lynn-conceal-model-menu');
    try {
      let ok = await clickTargetFromOfficialMenu();
      if (ok) return true;
      closeOfficialModelMenuIfOpen();
      await modelSleep(120);
      ok = await clickTargetFromOfficialMenu();
      return ok || getCurrentModelName() === targetName;
    } finally {
      setTimeout(() => {
        closeOfficialModelMenuIfOpen();
        syncingOfficialModelInfo = false;
        blurModelPickerFocus();
        document.documentElement.classList.remove('lynn-conceal-model-menu');
      }, 280);
    }
  }

  function getStaticModelList() {
    const current = getCurrentModelName();
    return getVisibleChatModelNames().map((name) => {
      const info = getDisplayModelInfo(name);
      return { name, icon: info.image, selected: current === name };
    });
  }

  function isChatComposerSendButton(button) {
    if (!button || button.id === ID.bottomModelButton || button.id === ID.gear || button.id === ID.fullscreenButton) return false;
    if (!isVisibleElement(button)) return false;

    const rect = button.getBoundingClientRect();
    if (rect.top < Math.max(240, window.innerHeight * 0.45)) return false;
    if (rect.width < 22 || rect.width > 44 || rect.height < 22 || rect.height > 44) return false;
    if (button.closest('[aria-label*="보관함"], [data-testid="virtuoso-scroller"]')) return false;

    const hasSendPath = !!button.querySelector(
      'svg path[d^="M18.77 11.13"], svg path[d^="M18.77"], svg path[d*="10.27-5.93"], svg path[d*="11.86a1 1"], svg path[d^="M18.38 12.88"], svg path[d*="15.38"], svg path[d*="6.62 6.63"]'
    );
    if (!hasSendPath) return false;

    const cls = String(button.className || '');
    const style = button.getAttribute('style') || '';
    return cls.includes('bg-primary') ||
      cls.includes('text-primary-foreground') ||
      /rgb\(255,\s*68,\s*50\)/i.test(style) ||
      /#FE4532/i.test(style);
  }

  function findBottomSendButton() {
    if (cachedBottomSendButton?.isConnected && isChatComposerSendButton(cachedBottomSendButton)) {
      return cachedBottomSendButton;
    }

    const candidates = [...document.querySelectorAll('button')]
      .filter(isChatComposerSendButton)
      .sort((a, b) => {
        const ar = a.getBoundingClientRect();
        const br = b.getBoundingClientRect();
        return (br.top - ar.top) || (br.left - ar.left);
      });

    cachedBottomSendButton = candidates[0] || null;
    return cachedBottomSendButton;
  }

  function normalizeComposerText(text) {
    return String(text || '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\u00a0/g, ' ')
      .trim();
  }

  function getEditableText(editable) {
    if (!editable) return '';
    const tag = String(editable.tagName || '').toLowerCase();
    if (tag === 'textarea' || tag === 'input') return editable.value || '';
    if (editable.isContentEditable || editable.getAttribute('contenteditable') === 'true') {
      return editable.innerText || editable.textContent || '';
    }
    return editable.value || editable.innerText || editable.textContent || '';
  }

  function isComposerEditableCandidate(editable, sendButton = findBottomSendButton()) {
    if (!editable || !editable.isConnected) return false;
    if (editable.closest?.(`#${ID.panel}, #${ID.bottomModelPopup}, #${ID.root}`)) return false;

    const tag = String(editable.tagName || '').toLowerCase();
    if (tag === 'input') {
      const type = String(editable.type || '').toLowerCase();
      if (type && !['text', 'search'].includes(type)) return false;
      if (/검색|search/i.test(String(editable.getAttribute('placeholder') || ''))) return false;
    }

    const rect = editable.getBoundingClientRect();
    if (rect.width <= 40 || rect.height <= 8) return false;
    if (rect.top < Math.max(220, window.innerHeight * 0.35)) return false;

    if (sendButton?.isConnected) {
      const sendRect = sendButton.getBoundingClientRect();
      const verticalDistance = Math.abs((rect.top + rect.height / 2) - (sendRect.top + sendRect.height / 2));
      const horizontalDistance = Math.abs((rect.right + rect.left) / 2 - (sendRect.right + sendRect.left) / 2);
      if (verticalDistance > 120 && horizontalDistance > 280) return false;
    }

    return true;
  }

  function isDirectChatComposerEditable(editable) {
    if (!editable?.isConnected || !isEpisodeRoute()) return false;
    if (editable.matches?.('.__chat_input_textarea[contenteditable="true"]')) return true;
    const placeholder = normalizeText(
      editable.getAttribute?.('data-placeholder') || editable.getAttribute?.('placeholder') || ''
    );
    return placeholder === '메시지 보내기' &&
      !!editable.matches?.('textarea, [contenteditable="true"], [role="textbox"]');
  }

  function findChatComposerEditable() {
    if (!isEpisodeRoute()) {
      cachedComposerEditable = null;
      return null;
    }

    const sendButton = findBottomSendButton();
    if (cachedComposerEditable?.isConnected) {
      if (isDirectChatComposerEditable(cachedComposerEditable)) return cachedComposerEditable;
      if (isComposerEditableCandidate(cachedComposerEditable, sendButton)) return cachedComposerEditable;
    }
    cachedComposerEditable = null;

    const direct = document.querySelector(
      '.__chat_input_textarea[contenteditable="true"], [contenteditable="true"][data-placeholder="메시지 보내기"], textarea[placeholder="메시지 보내기"]'
    );
    if (direct && isComposerEditableCandidate(direct, sendButton)) {
      cachedComposerEditable = direct;
      return direct;
    }

    const roots = [];
    let node = sendButton?.parentElement || null;
    for (let i = 0; node && i < 7; i += 1) {
      roots.push(node);
      node = node.parentElement;
    }
    if (document.body) roots.push(document.body);

    const seen = new Set();
    const candidates = [];
    roots.forEach((root, rootIndex) => {
      root.querySelectorAll?.('textarea, input, [contenteditable="true"], [role="textbox"]').forEach((editable) => {
        if (seen.has(editable) || !isComposerEditableCandidate(editable, sendButton)) return;
        seen.add(editable);
        const rect = editable.getBoundingClientRect();
        const sendRect = sendButton?.getBoundingClientRect?.();
        let score = Math.max(0, 20 - rootIndex * 2);
        if (rect.width >= 180) score += 12;
        if (rect.bottom > window.innerHeight * 0.62) score += 10;
        if (sendRect) {
          const verticalDistance = Math.abs((rect.top + rect.height / 2) - (sendRect.top + sendRect.height / 2));
          score += Math.max(0, 22 - verticalDistance / 4);
          if (rect.left <= sendRect.left && rect.right <= sendRect.right + 80) score += 8;
        }
        if (editable.matches?.('textarea, [contenteditable="true"], [role="textbox"]')) score += 6;
        candidates.push({ editable, score });
      });
    });

    candidates.sort((a, b) => b.score - a.score);
    cachedComposerEditable = candidates[0]?.editable || null;
    return cachedComposerEditable;
  }

  function markComposerShell() {
    document.querySelectorAll('.lynn-composer-shell').forEach((el) => el.classList.remove('lynn-composer-shell'));
    const editable = findChatComposerEditable();
    const sendButton = findBottomSendButton();
    if (!editable) return;
    let node = editable.parentElement;
    let fallback = null;
    for (let i = 0; node && node !== document.body && i < 8; i += 1) {
      const hasSend = !sendButton || node.contains(sendButton);
      if (!hasSend) {
        node = node.parentElement;
        continue;
      }
      fallback = fallback || node;
      if (/rounded/.test(String(node.className || ''))) {
        node.classList.add('lynn-composer-shell');
        return;
      }
      node = node.parentElement;
    }
    fallback?.classList.add('lynn-composer-shell');
  }

  function isComposerEmptyForSend() {
    const editable = findChatComposerEditable();
    if (!editable) return false;
    return normalizeComposerText(getEditableText(editable)).length === 0;
  }

  function shouldBlockEmptyComposerSend() {
    return emptySendGuard && isEpisodeRoute() && isComposerEmptyForSend();
  }

  function isEmptySendGuardEventTarget(target) {
    const el = target?.nodeType === 1 ? target : target?.parentElement;
    const button = el?.closest?.('button');
    if (!button) return false;
    const sendButton = findBottomSendButton();
    if (sendButton && button === sendButton) return true;
    return isChatComposerSendButton(button);
  }

  function stopEmptySendEvent(event) {
    event.preventDefault();
    event.stopPropagation();
    if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
  }

  function preserveEmptySendButtonState(sendButton) {
    if (!sendButton) return;
    if (!Object.prototype.hasOwnProperty.call(sendButton.dataset, 'lynnOriginalTitle')) {
      sendButton.dataset.lynnOriginalTitle = sendButton.hasAttribute('title')
        ? sendButton.getAttribute('title') || ''
        : EMPTY_SEND_ABSENT;
    }
    if (!Object.prototype.hasOwnProperty.call(sendButton.dataset, 'lynnOriginalAriaDisabled')) {
      sendButton.dataset.lynnOriginalAriaDisabled = sendButton.hasAttribute('aria-disabled')
        ? sendButton.getAttribute('aria-disabled') || ''
        : EMPTY_SEND_ABSENT;
    }
  }

  function restoreEmptySendButtonState(sendButton) {
    if (!sendButton) return;
    const originalTitle = sendButton.dataset.lynnOriginalTitle;
    if (originalTitle != null) {
      if (originalTitle === EMPTY_SEND_ABSENT) sendButton.removeAttribute('title');
      else sendButton.setAttribute('title', originalTitle);
      delete sendButton.dataset.lynnOriginalTitle;
    }
    const originalAriaDisabled = sendButton.dataset.lynnOriginalAriaDisabled;
    if (originalAriaDisabled != null) {
      if (originalAriaDisabled === EMPTY_SEND_ABSENT) sendButton.removeAttribute('aria-disabled');
      else sendButton.setAttribute('aria-disabled', originalAriaDisabled);
      delete sendButton.dataset.lynnOriginalAriaDisabled;
    }
  }

  function applyEmptySendGuardState() {
    const sendButton = findBottomSendButton();
    if (!sendButton) return;

    const blocked = shouldBlockEmptyComposerSend();
    sendButton.classList.toggle('lynn-empty-send-blocked', blocked);
    sendButton.dataset.lynnEmptySendGuard = emptySendGuard ? '1' : '0';
    sendButton.dataset.lynnEmptySendBlocked = blocked ? '1' : '0';

    if (blocked) {
      preserveEmptySendButtonState(sendButton);
      sendButton.title = '입력창이 비어 있어 재생을 막음';
      sendButton.setAttribute('aria-disabled', 'true');
    } else {
      restoreEmptySendButtonState(sendButton);
    }
  }

  function scheduleEmptySendGuardUiUpdate() {
    if (emptySendGuardUiRaf) return;
    emptySendGuardUiRaf = requestAnimationFrame(() => {
      emptySendGuardUiRaf = 0;
      applyEmptySendGuardState();
    });
  }

  function guardEmptyComposerSendEvent(event) {
    if (!emptySendGuard || !isEpisodeRoute()) return;
    if (!isEmptySendGuardEventTarget(event.target)) return;
    if (!shouldBlockEmptyComposerSend()) return;

    const sendButton = findBottomSendButton();
    if (sendButton) {
      preserveEmptySendButtonState(sendButton);
      sendButton.classList.add('lynn-empty-send-blocked');
      sendButton.dataset.lynnEmptySendBlocked = '1';
      sendButton.title = '입력창이 비어 있어 재생을 막음';
    }
    stopEmptySendEvent(event);
  }

  function isChatComposerTarget(target) {
    const el = target?.nodeType === 1 ? target : target?.parentElement;
    if (!el?.closest) return false;
    if (el.closest(`#${ID.panel}, #${ID.bottomModelPopup}, #${ID.root}`)) return false;
    const editable = el.closest('textarea, input, [contenteditable="true"], [role="textbox"]');
    if (!editable) return false;
    if (isDirectChatComposerEditable(editable)) return true;
    const composer = findChatComposerEditable();
    return editable === composer || !!composer?.contains?.(editable) || !!editable.contains?.(composer);
  }

  function guardEmptyComposerEnterEvent(event) {
    if (!emptySendGuard || !isEpisodeRoute()) return;
    if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (!isChatComposerTarget(event.target)) return;
    const editable = findChatComposerEditable();
    if (!editable) return;
    const active = document.activeElement;
    const composerFocused = active === editable || editable.contains?.(active);
    if (!composerFocused) return;
    if (normalizeComposerText(getEditableText(editable)).length !== 0) return;
    stopEmptySendEvent(event);
  }

  function createBottomModelButton() {
    const btn = document.createElement('button');
    btn.id = ID.bottomModelButton;
    btn.type = 'button';
    btn.title = '채팅 모델';
    btn.setAttribute('aria-label', '채팅 모델');
    btn.innerHTML = `
      <span class="lynn-model-icon" aria-hidden="true">✦</span>
      <span class="lynn-model-name">모델</span>
    `;
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (syncingOfficialModelInfo) return;
      const now = performance.now();
      if (now - modelPopupInteractionAt < 450) return;
      modelPopupInteractionAt = now;
      toggleBottomModelPopup(btn);
    }, true);
    return btn;
  }

  function syncBottomModelButton() {
    const btn = document.getElementById(ID.bottomModelButton);
    if (!btn) return;
    const info = getCurrentModelInfo();
    const iconWrap = btn.querySelector('.lynn-model-icon');
    const nameEl = btn.querySelector('.lynn-model-name');

    if (iconWrap) {
      const currentImg = iconWrap.querySelector('img');
      if (info.image) {
        if (currentImg?.getAttribute('src') !== info.image || iconWrap.children.length !== 1) {
          const img = document.createElement('img');
          img.src = info.image;
          img.alt = '';
          iconWrap.replaceChildren(img);
        }
      } else if (iconWrap.textContent !== '✦' || iconWrap.children.length) {
        iconWrap.textContent = '✦';
      }
    }

    if (nameEl && nameEl.textContent !== info.name) nameEl.textContent = info.name;
    const label = `채팅 모델: ${info.name}`;
    if (btn.title !== label) btn.title = label;
    if (btn.getAttribute('aria-label') !== label) btn.setAttribute('aria-label', label);
  }

  function restoreSendMargin(sendButton) {
    if (!(sendButton instanceof HTMLElement) || !sendButton.dataset.lynnSendMarginSaved) return;
    if (sendButton.dataset.lynnSendMargin) sendButton.style.marginLeft = sendButton.dataset.lynnSendMargin;
    else sendButton.style.removeProperty('margin-left');
    delete sendButton.dataset.lynnSendMarginSaved;
    delete sendButton.dataset.lynnSendMargin;
  }

  function placeBottomModelButton(btn, sendButton) {
    const parent = sendButton?.parentElement;
    if (!btn || !parent) return false;
    if (btn.parentElement !== parent || btn.nextElementSibling !== sendButton) {
      parent.insertBefore(btn, sendButton);
    }
    btn.dataset.lynnPlacement = 'before-play';
    btn.style.removeProperty('margin-left');
    if (!sendButton.dataset.lynnSendMarginSaved) {
      sendButton.dataset.lynnSendMarginSaved = '1';
      sendButton.dataset.lynnSendMargin = sendButton.style.marginLeft || '';
    }
    if (getComputedStyle(sendButton).marginLeft === 'auto') {
      sendButton.style.setProperty('margin-left', '0', 'important');
    }
    return true;
  }

  function ensureBottomModelPopup() {
    let popup = document.getElementById(ID.bottomModelPopup);
    if (popup) return popup;
    popup = document.createElement('div');
    popup.id = ID.bottomModelPopup;
    popup.dataset.open = '0';
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-label', '채팅 모델 선택');
    popup.addEventListener('click', (event) => event.stopPropagation());
    popup.addEventListener('pointerdown', (event) => event.stopPropagation());
    document.body.appendChild(popup);
    return popup;
  }

  function positionBottomModelPopup(anchor) {
    const popup = document.getElementById(ID.bottomModelPopup);
    if (!popup || popup.dataset.open !== '1') return;
    const width = Math.min(188, window.innerWidth - 16);
    popup.style.width = `${width}px`;
    const rect = anchor?.getBoundingClientRect();
    const popupHeight = popup.offsetHeight || 292;
    let left = rect ? rect.right - width : window.innerWidth - width - 8;
    let top = rect ? rect.top - popupHeight - 10 : window.innerHeight - popupHeight - 80;
    if (top < 8 && rect) top = rect.bottom + 10;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    top = Math.max(8, Math.min(top, window.innerHeight - popupHeight - 8));
    popup.style.left = `${left}px`;
    popup.style.top = `${top}px`;
  }

  function closeBottomModelPopup(options = {}) {
    const popup = document.getElementById(ID.bottomModelPopup);
    if (popup) {
      popup.dataset.open = '0';
      popup.dataset.busy = '0';
      popup.innerHTML = '';
    }
    if (options.closeOriginal === true) closeOfficialModelMenuIfOpen();
  }

  function isBottomModelPopupOpen() {
    return document.getElementById(ID.bottomModelPopup)?.dataset.open === '1';
  }

  function makeModelOption(model) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'lynn-model-option';
    button.dataset.modelName = model.name;
    button.dataset.selected = model.selected ? '1' : '0';
    button.setAttribute('role', 'menuitemradio');
    button.setAttribute('aria-checked', model.selected ? 'true' : 'false');

    const icon = document.createElement('img');
    icon.alt = '';
    icon.src = model.icon || CHAT_MODEL_INFO[model.name]?.image || '';

    const name = document.createElement('span');
    name.className = 'lynn-model-option-name';
    name.textContent = model.name;

    const check = document.createElement('span');
    check.className = 'lynn-model-option-check';
    check.setAttribute('aria-hidden', 'true');
    check.textContent = '✓';

    button.append(icon, name, check);
    button.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      modelPopupInteractionAt = performance.now();
      await selectOriginalModelByName(model.name);
    });
    return button;
  }

  function renderBottomModelPopup(anchor) {
    const popup = ensureBottomModelPopup();
    popup.innerHTML = '';

    const list = document.createElement('div');
    list.className = 'lynn-model-list';
    list.setAttribute('role', 'menu');
    getStaticModelList().forEach((model) => list.appendChild(makeModelOption(model)));
    popup.append(list);

    popup.dataset.open = '1';
    popup.dataset.busy = '0';
    positionBottomModelPopup(anchor);
  }

  function toggleBottomModelPopup(anchor) {
    if (isBottomModelPopupOpen()) {
      closeBottomModelPopup();
      return;
    }
    renderBottomModelPopup(anchor, getStaticModelList());
  }

  async function selectOriginalModelByName(name) {
    if (syncingOfficialModelInfo) return false;
    closeBottomModelPopup({ closeOriginal: false });
    modelPopupInteractionAt = performance.now();
    const ok = await selectModelInvisibly(name);
    setTimeout(() => syncBottomModelButton(), 260);
    return ok;
  }

  function ensureBottomModelButton() {
    const sendButton = findBottomSendButton();
    let btn = document.getElementById(ID.bottomModelButton);
    if (!sendButton?.parentElement) {
      restoreSendMargin(sendButton);
      btn?.remove();
      closeBottomModelPopup();
      cachedBottomSendButton = null;
      cachedOriginalModelButton = null;
      return;
    }
    if (!btn) btn = createBottomModelButton();
    placeBottomModelButton(btn, sendButton);
    syncBottomModelButton();
  }

  function isCrackComposerModelButton(button) {
    if (!(button instanceof HTMLButtonElement)) return false;
    if (button.id === ID.bottomModelButton || button.id === ID.fullscreenButton || button.id === ID.gear || button.id === 'lynn-cbe-launch') return false;
    if (button.closest(`#${ID.panel}, #${ID.root}, #${ID.bottomModelPopup}, [role="menu"], [role="listbox"], [role="dialog"]`)) return false;
    const label = `${button.getAttribute('aria-label') || ''} ${button.getAttribute('title') || ''}`;
    if (label.includes('채팅 모드')) return true;
    const text = normalizeText(button.textContent);
    const namedModel = text && CHAT_MODEL_ORDER.some((name) => text === name || text.startsWith(name));
    const icon = button.querySelector('img[src*="model-icon"], img[srcset*="model-icon"], img[alt="모델 아이콘"]');
    return !!icon && (!!namedModel || button.className.includes('size-7') || button.className.includes('justify-center'));
  }

  function findChatMenuButton(row) {
    const buttons = [...row.querySelectorAll(':scope > button')];
    return buttons.find((button) => {
      const cls = String(button.className || '');
      return cls.includes('size-8') || cls.includes('rounded-md');
    }) || buttons.at(-1) || null;
  }

  function applyCrackModelVisibility() {
    document.querySelectorAll('button').forEach((button) => {
      if (!isCrackComposerModelButton(button)) return;
      button.classList.toggle('lynn-hide-composer-control', hideCrackModel);
    });
  }

  function placeCrackModelButton() {
    if (hideCrackModel) return;
    const row = findChatTitleActionRow();
    if (!row) return;
    const button = [...document.querySelectorAll('button')].find(isCrackComposerModelButton);
    const menu = findChatMenuButton(row);
    if (!button || !menu || button === menu) return;
    if (button.parentElement !== row) return;
    if (button.nextElementSibling === menu) return;
    row.insertBefore(button, menu);
  }

  function isLoreLaunchButton(button) {
    if (!(button instanceof HTMLElement)) return false;
    if (button.closest(`#${ID.panel}, #${ID.root}, #${ID.bottomModelPopup}, [role="menu"], [role="listbox"], [role="dialog"]`)) return false;
    const text = normalizeText(button.textContent || '');
    if (/^lore$/i.test(text)) return true;
    const label = normalizeText(`${button.getAttribute('aria-label') || ''} ${button.getAttribute('title') || ''}`);
    return /^lore$/i.test(label);
  }

  function hideKoreanLoreButton() {
    document.querySelectorAll('button, [role="button"]').forEach((button) => {
      if (!(button instanceof HTMLElement)) return;
      if (button.closest(`#${ID.panel}, #${ID.root}, #${ID.bottomModelPopup}`)) return;
      if (normalizeText(button.textContent || '') !== '로어') return;
      button.classList.add('lynn-hide-composer-control');
    });
  }

  function findChatTitleActionRow() {
    if (!isActiveChatRoute()) return null;
    let best = null;
    let bestScore = 0;
    for (const el of document.querySelectorAll('div')) {
      const cls = String(el.className || '');
      if (!cls.includes('h-12') || !cls.includes('justify-between') || !cls.includes('items-center')) continue;
      if (el.closest(`#${ID.panel}, #${ID.root}`)) continue;
      let score = 0;
      if (cls.includes('border-b')) score += 2;
      if (cls.includes('bg-bg_screen') || cls.includes('absolute')) score += 2;
      if (score < 2) continue;
      const action = [...el.querySelectorAll(':scope > div')].reverse().find((child) => (
        String(child.className || '').includes('items-center') &&
        child.querySelector('button')
      ));
      if (!action || score <= bestScore) continue;
      best = action;
      bestScore = score;
    }
    return best;
  }

  function placeLoreOnTitleBar() {
    const row = findChatTitleActionRow();
    if (!row) return;
    const lore = [...document.querySelectorAll('button, [role="button"]')].find(isLoreLaunchButton);
    if (!(lore instanceof HTMLElement)) return;
    const model = [...row.children].find((child) => child instanceof HTMLButtonElement && isCrackComposerModelButton(child));
    const menu = findChatMenuButton(row);
    const before = model?.parentElement === row ? model : menu;
    if (lore.parentElement !== row) return;
    if (lore.nextElementSibling === before) return;
    row.insertBefore(lore, before || row.firstChild);
  }

  function ensureBottomModelPicker() {
    hideKoreanLoreButton();
    applyCrackModelVisibility();
    placeCrackModelButton();
    placeLoreOnTitleBar();
    if (!modelBubbleEnabled) {
      closeBottomModelPopup({ closeOriginal: false });
      document.getElementById(ID.bottomModelButton)?.remove();
      document.getElementById(ID.bottomModelPopup)?.remove();
      cachedBottomSendButton = null;
      return;
    }
    ensureBottomModelButton();
    if (isBottomModelPopupOpen()) {
      positionBottomModelPopup(document.getElementById(ID.bottomModelButton));
    }
  }

  function getFullscreenElement() {
    return document.fullscreenElement || null;
  }

  function findComposerIconSlot() {
    const launch = document.getElementById('lynn-cbe-launch');
    if (launch instanceof HTMLElement && launch.parentElement) {
      return { toolbar: launch.parentElement, after: launch };
    }

    const shortcut = [...document.querySelectorAll('button[aria-label*="단축어"]')]
      .find((button) => button.closest('main, form'));
    const toolbar = shortcut?.parentElement;
    if (!(toolbar instanceof HTMLElement)) return null;

    const natives = [...toolbar.children].filter((element) => (
      element instanceof HTMLButtonElement &&
      element.id !== ID.fullscreenButton &&
      element.id !== 'lynn-cbe-launch' &&
      element.id !== ID.gear &&
      element.id !== ID.bottomModelButton &&
      String(element.className || '').includes('rounded-full')
    ));
    if (!natives.length) return null;

    return {
      toolbar,
      after: natives.length >= 3 ? natives[2] : natives[natives.length - 1],
    };
  }

  function getFullscreenButtonIcon(active) {
    const stateMark = active
      ? '<path d="m8.4 12.4 3.6 3.6 3.6-3.6" stroke-width="1.85" />'
      : '<path d="m8.4 15.6 3.6-3.6 3.6 3.6" stroke-width="1.85" />';
    return `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3.25" y="3.5" width="17.5" height="17" rx="2.25" stroke-width="1.15" />
        <path d="M3.25 8.25h17.5" stroke-width="1.15" />
        ${stateMark}
      </svg>
    `;
  }

  function updateFullscreenButtonUi() {
    const button = document.getElementById(ID.fullscreenButton);
    if (!button) return;
    const active = !!getFullscreenElement();
    const nextState = active ? '1' : '0';
    const label = active ? '전체화면 종료' : '전체화면 시작';
    const span = button.querySelector('span');
    if (span && (button.dataset.active !== nextState || !span.firstElementChild)) {
      span.innerHTML = getFullscreenButtonIcon(active);
    }
    button.dataset.active = nextState;
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  let fullscreenKeyboardSheet = null;
  let fullscreenKeyboardTimer = 0;

  function clearFullscreenKeyboardLayout() {
    document.querySelectorAll('[data-lynn-fs-kb]').forEach((element) => {
      element.style.removeProperty('height');
      element.style.removeProperty('max-height');
      element.style.removeProperty('min-height');
      element.style.removeProperty('top');
      element.style.removeProperty('bottom');
      element.style.removeProperty('overflow-y');
      element.style.removeProperty('box-sizing');
      element.style.removeProperty('flex');
      element.style.removeProperty('flex-shrink');
      delete element.dataset.lynnFsKb;
    });
  }

  function keyboardInset(viewport) {
    if (!viewport) return 0;
    return Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height);
  }

  function containsChatComposer(element) {
    const composer = findChatComposerEditable();
    if (composer && element.contains(composer)) return true;
    const send = findBottomSendButton();
    return !!(send && element.contains(send));
  }

  function isKeyboardPanel(element) {
    if (!(element instanceof HTMLElement) || !element.isConnected || element.hidden) return false;
    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const rect = element.getBoundingClientRect();
    return rect.width >= 48 && rect.height >= 48;
  }

  function sheetFromNode(node) {
    let current = node instanceof HTMLElement ? node.parentElement : null;
    let sheet = null;
    while (current && current !== document.body && current !== document.documentElement) {
      if (containsChatComposer(current)) break;
      const style = getComputedStyle(current);
      const rect = current.getBoundingClientRect();
      const layer = style.position === 'fixed' || style.position === 'absolute';
      if (layer && rect.width >= window.innerWidth * 0.65 && rect.height >= 140) sheet = current;
      current = current.parentElement;
    }
    return sheet;
  }

  function collectKeyboardSheets() {
    const panels = new Set();
    document.querySelectorAll(
      '[role="dialog"], [aria-modal="true"], [data-radix-dialog-content], [data-vaul-drawer], [data-vaul-drawer-content]'
    ).forEach((element) => {
      if (element instanceof HTMLElement) panels.add(element);
    });

    document.querySelectorAll('h1, h2, h3, [role="heading"]').forEach((heading) => {
      const label = heading.textContent.replace(/\s+/g, '');
      if (label !== '유저노트') return;
      const sheet = sheetFromNode(heading);
      if (sheet) panels.add(sheet);
    });

    const active = document.activeElement;
    if (active instanceof HTMLElement && !isChatComposerTarget(active)) {
      const typing = active.closest('textarea, input, [contenteditable="true"], [role="textbox"]');
      if (typing) {
        const sheet = sheetFromNode(active);
        if (sheet) {
          fullscreenKeyboardSheet = sheet;
          panels.add(sheet);
        }
      }
    }

    if (fullscreenKeyboardSheet?.isConnected && isKeyboardPanel(fullscreenKeyboardSheet)) {
      panels.add(fullscreenKeyboardSheet);
    } else {
      fullscreenKeyboardSheet = null;
    }

    return [...panels].filter((element) => isKeyboardPanel(element) && !containsChatComposer(element));
  }

  function releaseKeyboardPanel(element) {
    element.style.removeProperty('height');
    element.style.removeProperty('max-height');
    element.style.removeProperty('min-height');
    element.style.removeProperty('top');
    element.style.removeProperty('bottom');
    element.style.removeProperty('overflow-y');
    element.style.removeProperty('box-sizing');
    element.style.removeProperty('flex');
    element.style.removeProperty('flex-shrink');
    delete element.dataset.lynnFsKb;
  }

  function fitSheetAboveKeyboard(element, viewport) {
    const rect = element.getBoundingClientRect();
    const visibleBottom = viewport.height;
    const markedSheet = element.dataset.lynnFsKb === 'sheet';
    const wide = rect.width >= window.innerWidth * 0.7;
    const reachesBottom = rect.bottom > window.innerHeight * 0.82;
    const sheetLike = wide && (
      markedSheet ||
      rect.height >= window.innerHeight * 0.62 ||
      (rect.top < 40 && reachesBottom)
    );
    const covered = rect.bottom > visibleBottom - 6 || rect.top < -6;
    if (!covered && !markedSheet && element.dataset.lynnFsKb !== 'cap') return;

    if (sheetLike) {
      const top = Math.round(Math.max(0, viewport.offsetTop));
      const height = Math.max(160, Math.round(viewport.height));
      const style = getComputedStyle(element);
      element.dataset.lynnFsKb = 'sheet';
      element.style.setProperty('box-sizing', 'border-box', 'important');
      element.style.setProperty('top', `${top}px`, 'important');
      element.style.setProperty('bottom', 'auto', 'important');
      element.style.setProperty('height', `${height}px`, 'important');
      element.style.setProperty('max-height', `${height}px`, 'important');
      element.style.setProperty('min-height', '0px', 'important');
      element.style.setProperty('overflow-y', 'auto', 'important');
      if (style.display === 'flex' || style.display === 'inline-flex' || style.display === 'grid') {
        [...element.children].forEach((child) => {
          if (!(child instanceof HTMLElement)) return;
          child.dataset.lynnFsKb = 'child';
          child.style.setProperty('min-height', '0px', 'important');
        });
      }
      const field = element.querySelector('textarea, [contenteditable="true"]');
      const scroller = field?.parentElement;
      if (scroller instanceof HTMLElement && scroller !== element) {
        scroller.dataset.lynnFsKb = 'child';
        scroller.style.setProperty('min-height', '0px', 'important');
        scroller.style.setProperty('overflow-y', 'auto', 'important');
        scroller.style.setProperty('flex', '1 1 auto', 'important');
      }
      const save = [...element.querySelectorAll('button')].find((button) => {
        const label = button.textContent.replace(/\s+/g, '');
        return label === '수정' || label === '저장' || label === '완료' || label === '확인';
      });
      const footer = save?.parentElement;
      if (save instanceof HTMLElement) {
        save.dataset.lynnFsKb = 'child';
        save.style.setProperty('flex-shrink', '0', 'important');
      }
      if (footer instanceof HTMLElement && footer !== element && element.contains(footer)) {
        footer.dataset.lynnFsKb = 'child';
        footer.style.setProperty('flex-shrink', '0', 'important');
      }
      fullscreenKeyboardSheet = element;
      return;
    }

    if (rect.bottom <= visibleBottom - 6) return;
    const room = Math.max(96, Math.round(visibleBottom - Math.max(rect.top, 0) - 8));
    element.dataset.lynnFsKb = 'cap';
    element.style.setProperty('max-height', `${room}px`, 'important');
    element.style.setProperty('overflow-y', 'auto', 'important');
  }

  function syncFullscreenKeyboard() {
    const viewport = window.visualViewport;
    const covered = keyboardInset(viewport);
    if (!getFullscreenElement() || !viewport || covered < 72) {
      fullscreenKeyboardSheet = null;
      clearFullscreenKeyboardLayout();
      return;
    }

    const touched = new Set();
    collectKeyboardSheets().forEach((element) => {
      fitSheetAboveKeyboard(element, viewport);
      if (!element.dataset.lynnFsKb) return;
      touched.add(element);
      element.querySelectorAll('[data-lynn-fs-kb]').forEach((child) => touched.add(child));
    });

    document.querySelectorAll('[data-lynn-fs-kb]').forEach((element) => {
      if (touched.has(element)) return;
      releaseKeyboardPanel(element);
    });
  }

  function scheduleFullscreenKeyboard() {
    syncFullscreenKeyboard();
    clearTimeout(fullscreenKeyboardTimer);
    fullscreenKeyboardTimer = setTimeout(syncFullscreenKeyboard, 180);
  }

  function bindFullscreenKeyboard() {
    if (window.__lynnFullscreenKb) return;
    window.__lynnFullscreenKb = true;
    const run = () => scheduleFullscreenKeyboard();
    window.visualViewport?.addEventListener('resize', run);
    window.visualViewport?.addEventListener('scroll', run);
    window.addEventListener('resize', run);
    document.addEventListener('fullscreenchange', run);
    document.addEventListener('focusin', run);
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      }
    } catch (error) {
      console.warn('[Lynn] fullscreen', error);
    } finally {
      updateFullscreenButtonUi();
    }
  }

  function removeFullscreenButton() {
    document.getElementById(ID.fullscreenButton)?.remove();
  }

  function ensureFullscreenButton() {
    if (!fullscreenEnabled || !isFullscreenRoute()) {
      removeFullscreenButton();
      return;
    }

    const slot = findComposerIconSlot();
    let button = document.getElementById(ID.fullscreenButton);
    if (!slot?.toolbar || !slot.after) {
      if (button?.isConnected && button.parentElement?.querySelector('button[aria-label*="단축어"]') == null && button.previousElementSibling?.id !== 'lynn-cbe-launch') {
        button.remove();
      }
      return;
    }

    if (!button) {
      button = document.createElement('button');
      button.id = ID.fullscreenButton;
      button.type = 'button';
      button.className = 'relative inline-flex items-center gap-1 rounded-full text-sm font-medium transition-colors border border-border bg-card text-line-gray-1 hover:bg-secondary p-0 size-7 justify-center';
      button.innerHTML = `<span aria-hidden="true">${getFullscreenButtonIcon(false)}</span>`;
      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleFullscreen();
      });
    }

    if (slot.after.nextSibling !== button) slot.after.after(button);
    updateFullscreenButtonUi();
  }

  function renderVisibleModelChoicesHtml() {
    const visible = new Set(getVisibleChatModelNames());
    return CHAT_MODEL_ORDER.map((name) => {
      const selected = visible.has(name);
      const image = CHAT_MODEL_INFO[name]?.image || '';
      return `
        <button type="button" class="lynn-model-choice" data-lynn-visible-model="${escapeHtml(name)}" data-selected="${selected ? '1' : '0'}" aria-checked="${selected ? 'true' : 'false'}" role="checkbox">
          <span class="lynn-choice-mark" aria-hidden="true"></span>
          <img alt="" src="${escapeHtml(image)}">
          <span>${escapeHtml(name)}</span>
        </button>
      `;
    }).join('');
  }

  function updateVisibleModelChoicesUi() {
    const visible = new Set(getVisibleChatModelNames());
    document.querySelectorAll('[data-lynn-visible-model]').forEach((button) => {
      const selected = visible.has(button.dataset.lynnVisibleModel);
      button.dataset.selected = selected ? '1' : '0';
      button.setAttribute('aria-checked', selected ? 'true' : 'false');
    });
  }

  function refreshVisibleModelChoicesPanel() {
    const list = document.querySelector(`#${ID.panel} .lynn-model-choice-list`);
    if (!list) return;
    const signature = CHAT_MODEL_ORDER
      .map((name) => `${name}|${String(CHAT_MODEL_INFO[name]?.image || '')}`)
      .join('\n');
    if (list.dataset.signature !== signature) {
      list.innerHTML = renderVisibleModelChoicesHtml();
      list.dataset.signature = signature;
    }
    updateVisibleModelChoicesUi();
  }

  function toggleVisibleChatModel(name) {
    if (!CHAT_MODEL_ORDER.includes(name)) return;
    const visible = getVisibleChatModelNames();
    const isOn = visible.includes(name);
    if (isOn && visible.length <= 1) {
      updateVisibleModelChoicesUi();
      return;
    }

    visibleChatModelNames = isOn
      ? CHAT_MODEL_ORDER.filter((model) => model !== name && visible.includes(model))
      : CHAT_MODEL_ORDER.filter((model) => model === name || visible.includes(model));

    saveVisibleChatModelNames();
    updateVisibleModelChoicesUi();
    syncOfficialModelVisibility();
    if (isBottomModelPopupOpen()) {
      renderBottomModelPopup(document.getElementById(ID.bottomModelButton), getStaticModelList());
    }
  }

  function syncVisibleModelListOpenUi() {
    const disclosure = document.getElementById(ID.visibleModelDisclosure);
    const panel = document.getElementById(ID.visibleModelPanel);
    if (disclosure) {
      disclosure.dataset.open = visibleModelListOpen ? '1' : '0';
      disclosure.setAttribute('aria-expanded', visibleModelListOpen ? 'true' : 'false');
    }
    if (panel) {
      panel.hidden = !visibleModelListOpen;
      panel.dataset.open = visibleModelListOpen ? '1' : '0';
    }
  }

  function syncSettingsUi() {
    const fullscreenInput = document.getElementById(ID.toggleFullscreen);
    const bubbleInput = document.getElementById(ID.toggleModelBubble);
    const emptyInput = document.getElementById(ID.toggleEmptySend);
    if (fullscreenInput) fullscreenInput.checked = fullscreenEnabled;
    if (bubbleInput) bubbleInput.checked = modelBubbleEnabled;
    const recommendInput = document.getElementById(ID.toggleRecommendReply);
    if (recommendInput) recommendInput.checked = recommendReplyVisible;
    const logToolsInput = document.getElementById(ID.toggleLogTools);
    if (logToolsInput) logToolsInput.checked = logToolsEnabled;
    if (emptyInput) emptyInput.checked = emptySendGuard;
    const lineBreakInput = document.getElementById(ID.toggleLineBreak);
    if (lineBreakInput) lineBreakInput.checked = lineBreakOptimize;
    const chromeInput = document.getElementById(ID.toggleChrome);
    if (chromeInput) chromeInput.checked = chromeHover;
    const barsInput = document.getElementById(ID.toggleBars);
    if (barsInput) barsInput.checked = barsHover;
    const searchAutofillInput = document.getElementById(ID.toggleSearchAutofill);
    if (searchAutofillInput) searchAutofillInput.checked = blockSearchAutofill;
    const crackModelInput = document.getElementById(ID.toggleCrackModel);
    if (crackModelInput) crackModelInput.checked = hideCrackModel;
    const aiCharCountInput = document.getElementById(ID.toggleAiCharCount);
    if (aiCharCountInput) aiCharCountInput.checked = aiCharCountEnabled;
    syncVisibleModelListOpenUi();
    refreshVisibleModelChoicesPanel();
  }

  function setPanelOpen(nextOpen) {
    panelOpen = nextOpen;
    const backdrop = document.getElementById(ID.backdrop);
    const panel = document.getElementById(ID.panel);
    if (backdrop) backdrop.hidden = !panelOpen;
    if (panel) {
      panel.hidden = !panelOpen;
      panel.dataset.open = panelOpen ? '1' : '0';
    }
    if (panelOpen) {
      syncSettingsUi();
      positionSettingsPanel();
    }
  }

  function findHeader() {
    if (cachedHeader?.isConnected) return cachedHeader;
    cachedHeader = null;

    const byId = document.querySelector('#wrtn-custom-global-header, [data-crack-ui-header="1"], [data-lynn-bar="header"]');
    if (byId instanceof HTMLElement) {
      cachedHeader = byId;
      return byId;
    }

    const byHeight = document.querySelector('div[height="56"][width="100%"]');
    if (byHeight instanceof HTMLElement) {
      cachedHeader = byHeight;
      return byHeight;
    }

    const found = [...document.querySelectorAll('div, header')].find((el) => {
      if (!(el instanceof HTMLElement) || el.closest(`#${ID.panel}, #${ID.root}`)) return false;
      const rect = el.getBoundingClientRect();
      if (rect.top > 90 || rect.height < 44 || rect.height > 78) return false;
      if (rect.width < Math.min(320, window.innerWidth * 0.75)) return false;
      const hasHome = !!el.querySelector('a[href="/"], a[href^="/"]');
      const hasSearch = !!el.querySelector('input[placeholder*="검색"], input[type="search"]');
      const hasButtons = el.querySelectorAll('button').length >= 2;
      const cls = String(el.className || '');
      const looksHeader = /justify-between|items-center|border-b|bg-bg_screen|h-12|z-\[/.test(cls);
      return (hasSearch && hasButtons) || (hasHome && hasButtons && looksHeader);
    }) || null;

    cachedHeader = found;
    return found;
  }

  function alignGearToSearchBox(gear, searchBox) {
    gear.style.transform = '';
    const gearRect = gear.getBoundingClientRect();
    const boxRect = searchBox.getBoundingClientRect();
    if (gearRect.height < 1 || boxRect.height < 1) return;
    const deltaY = (boxRect.top + boxRect.height / 2) - (gearRect.top + gearRect.height / 2);
    const deltaX = (boxRect.left - gearRect.right) - 10;
    const x = Math.abs(deltaX) >= 0.5 ? deltaX : 0;
    const y = Math.abs(deltaY) >= 0.5 ? deltaY : 0;
    if (x || y) gear.style.transform = `translate(${x}px, ${y}px)`;
  }

  function placeGear(gear) {
    if (!gear) return;
    gear.style.transform = '';
    const header = findHeader();
    const phone = window.matchMedia('(max-width: 767px)').matches;

    if (header && phone) {
      const mobileArea = [...header.querySelectorAll('div')].find((el) => {
        const cls = String(el.className || '');
        return cls.includes('md:hidden') && cls.includes('justify-end') && cls.includes('items-center');
      });
      if (mobileArea) {
        const searchButton = [...mobileArea.querySelectorAll('button')].find((button) => {
          if (button.id === ID.gear) return false;
          return !!button.querySelector('svg path[fill-rule="evenodd"], svg path[clip-rule="evenodd"]');
        });
        if (searchButton) mobileArea.insertBefore(gear, searchButton);
        else mobileArea.insertBefore(gear, mobileArea.firstChild);
        gear.dataset.lynnPlacement = 'header-mobile';
        return;
      }

      if (gear.parentElement !== document.body) document.body.appendChild(gear);
      gear.dataset.lynnPlacement = 'fallback';
      return;
    }

    const input = header?.querySelector('input[placeholder*="검색"]');
    const inputWrap = input?.closest('span.relative, span[class*="relative"]') || input?.parentElement;
    const searchBox = inputWrap?.parentElement;
    if (searchBox?.parentElement) {
      if (gear.parentElement !== searchBox.parentElement || gear.nextElementSibling !== searchBox) {
        searchBox.parentElement.insertBefore(gear, searchBox);
      }
      gear.dataset.lynnPlacement = 'header-desktop';
      alignGearToSearchBox(gear, searchBox);
      return;
    }

    if (gear.parentElement !== document.body) document.body.appendChild(gear);
    gear.dataset.lynnPlacement = 'fallback';
  }

  function positionSettingsPanel() {
    const panel = document.getElementById(ID.panel);
    const gear = document.getElementById(ID.gear);
    if (!panel || panel.hidden) return;

    const rect = gear?.getBoundingClientRect();
    const width = Math.min(360, window.innerWidth - 16);
    panel.style.width = `${width}px`;
    if (!rect || rect.width < 1 || gear?.dataset.lynnPlacement === 'fallback') {
      panel.style.top = '64px';
      panel.style.right = '8px';
      panel.style.left = 'auto';
      panel.style.bottom = 'auto';
      return;
    }

    let left = rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    panel.style.left = `${left}px`;
    panel.style.right = 'auto';
    panel.style.top = `${Math.max(8, rect.bottom + 8)}px`;
    panel.style.bottom = 'auto';
  }

  function ensureGear() {
    let gear = document.getElementById(ID.gear);
    if (!gear) {
      gear = document.createElement('button');
      gear.id = ID.gear;
      gear.type = 'button';
      gear.title = 'Lynn 설정';
      gear.setAttribute('aria-label', 'Lynn 설정');
      gear.innerHTML = `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 0 0-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 0 0-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 0 0-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 0 0-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 0 0 1.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path>
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"></path>
        </svg>
      `;
      gear.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        setPanelOpen(!panelOpen);
      });
    }
    placeGear(gear);
    return gear;
  }

  function ensurePanel() {
    ensureGear();
    if (document.getElementById(ID.panel)) return;

    const root = document.createElement('div');
    root.id = ID.root;

    root.innerHTML = `
      <div id="${ID.backdrop}" hidden></div>
      <div id="${ID.panel}" role="dialog" aria-label="Lynn 설정" hidden>
        <div class="lynn-panel-head">
          <div class="lynn-panel-title">Lynn</div>
          <button type="button" class="lynn-panel-close" aria-label="닫기">×</button>
        </div>
        <div class="lynn-panel-body">
          <label class="lynn-row">
            <span class="lynn-row-name">추천 답변</span>
            <span class="lynn-switch-wrap">
              <input id="${ID.toggleRecommendReply}" type="checkbox">
              <span class="lynn-switch" aria-hidden="true"></span>
            </span>
          </label>
          <label class="lynn-row">
            <span class="lynn-row-name">로그 편집</span>
            <span class="lynn-switch-wrap">
              <input id="${ID.toggleLogTools}" type="checkbox">
              <span class="lynn-switch" aria-hidden="true"></span>
            </span>
          </label>
          <label class="lynn-row">
            <span class="lynn-row-name">AI 글자수·토큰</span>
            <span class="lynn-switch-wrap">
              <input id="${ID.toggleAiCharCount}" type="checkbox">
              <span class="lynn-switch" aria-hidden="true"></span>
            </span>
          </label>
          <label class="lynn-row">
            <span class="lynn-row-name">전체 화면</span>
            <span class="lynn-switch-wrap">
              <input id="${ID.toggleFullscreen}" type="checkbox">
              <span class="lynn-switch" aria-hidden="true"></span>
            </span>
          </label>
          <label class="lynn-row">
            <span class="lynn-row-name">채팅 모델</span>
            <span class="lynn-switch-wrap">
              <input id="${ID.toggleModelBubble}" type="checkbox">
              <span class="lynn-switch" aria-hidden="true"></span>
            </span>
          </label>
          <label class="lynn-row">
            <span class="lynn-row-name">자동 재생 끄기</span>
            <span class="lynn-switch-wrap">
              <input id="${ID.toggleEmptySend}" type="checkbox">
              <span class="lynn-switch" aria-hidden="true"></span>
            </span>
          </label>
          <button type="button" id="lynn-open-backup" class="lynn-row lynn-logtools-open">
            <span class="lynn-row-name"><span class="lynn-backup-heart" aria-hidden="true">♥</span> 채팅 백업 <span class="lynn-backup-heart" aria-hidden="true">♥</span></span>
          </button>
          <label class="lynn-row">
            <span class="lynn-row-name">크랙 모델 숨김</span>
            <span class="lynn-switch-wrap">
              <input id="${ID.toggleCrackModel}" type="checkbox">
              <span class="lynn-switch" aria-hidden="true"></span>
            </span>
          </label>
          <label class="lynn-row">
            <span class="lynn-row-name">상단바 숨김</span>
            <span class="lynn-switch-wrap">
              <input id="${ID.toggleBars}" type="checkbox">
              <span class="lynn-switch" aria-hidden="true"></span>
            </span>
          </label>
          <label class="lynn-row">
            <span class="lynn-row-name">사이드바 접기</span>
            <span class="lynn-switch-wrap">
              <input id="${ID.toggleChrome}" type="checkbox">
              <span class="lynn-switch" aria-hidden="true"></span>
            </span>
          </label>
          <label class="lynn-row">
            <span class="lynn-row-name">검색 입력 끄기</span>
            <span class="lynn-switch-wrap">
              <input id="${ID.toggleSearchAutofill}" type="checkbox">
              <span class="lynn-switch" aria-hidden="true"></span>
            </span>
          </label>
          <label class="lynn-row">
            <span class="lynn-row-name">줄바꿈</span>
            <span class="lynn-switch-wrap">
              <input id="${ID.toggleLineBreak}" type="checkbox">
              <span class="lynn-switch" aria-hidden="true"></span>
            </span>
          </label>
          <button type="button" id="${ID.visibleModelDisclosure}" class="lynn-disclosure" aria-expanded="false" aria-controls="${ID.visibleModelPanel}">
            <span class="lynn-row-name">표시 모델</span>
            <span class="lynn-chevron" aria-hidden="true">▾</span>
          </button>
          <div id="${ID.visibleModelPanel}" class="lynn-model-choice-panel" hidden>
            <div class="lynn-model-choice-list"></div>
          </div>
        </div>
      </div>
    `;

    root.querySelector(`#${ID.backdrop}`).addEventListener('click', () => setPanelOpen(false));
    root.querySelector('.lynn-panel-close').addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      setPanelOpen(false);
    });
    root.querySelector(`#${ID.panel}`).addEventListener('click', (event) => {
      const choice = event.target.closest?.('[data-lynn-visible-model]');
      if (!choice) return;
      event.preventDefault();
      toggleVisibleChatModel(choice.dataset.lynnVisibleModel);
    });
    root.querySelector(`#${ID.visibleModelDisclosure}`).addEventListener('click', (event) => {
      event.preventDefault();
      visibleModelListOpen = !visibleModelListOpen;
      saveVisibleModelListOpen();
      syncVisibleModelListOpenUi();
      if (visibleModelListOpen) {
        scheduleOfficialModelRegistryScanBurst();
        syncChatModelRegistryFromOfficialMenu();
      }
      refreshVisibleModelChoicesPanel();
    });
    root.querySelector(`#${ID.toggleFullscreen}`).addEventListener('change', (event) => {
      fullscreenEnabled = event.target.checked;
      writeStorage(LS.fullscreen, fullscreenEnabled ? '1' : '0');
      ensureFullscreenButton();
    });
    root.querySelector(`#${ID.toggleModelBubble}`).addEventListener('change', (event) => {
      modelBubbleEnabled = event.target.checked;
      writeStorage(LS.modelBubble, modelBubbleEnabled ? '1' : '0');
      ensureBottomModelPicker();
    });
    root.querySelector(`#${ID.toggleRecommendReply}`).addEventListener('change', (event) => {
      recommendReplyVisible = event.target.checked;
      writeStorage(LS.recommendReply, recommendReplyVisible ? '1' : '0');
      syncComposerControls();
    });
    root.querySelector(`#${ID.toggleLogTools}`).addEventListener('change', (event) => {
      logToolsEnabled = event.target.checked;
      writeStorage(LS.logTools, logToolsEnabled ? '1' : '0');
      window.LynnLogTools?.syncButton();
    });
    root.querySelector(`#${ID.toggleAiCharCount}`).addEventListener('change', (event) => {
      aiCharCountEnabled = event.target.checked;
      writeStorage(LS.aiCharCount, aiCharCountEnabled ? '1' : '0');
      scheduleLynnAiCharBadges();
    });
    root.querySelector(`#${ID.toggleEmptySend}`).addEventListener('change', (event) => {
      emptySendGuard = event.target.checked;
      writeStorage(LS.emptySend, emptySendGuard ? '1' : '0');
      applyEmptySendGuardState();
    });
    root.querySelector(`#${ID.toggleLineBreak}`).addEventListener('change', (event) => {
      lineBreakOptimize = event.target.checked;
      writeStorage(LS.lineBreak, lineBreakOptimize ? '1' : '0');
      applyLineBreakOptimize();
    });
    root.querySelector(`#${ID.toggleChrome}`).addEventListener('change', (event) => {
      chromeHover = event.target.checked;
      writeStorage(LS.chromeHover, chromeHover ? '1' : '0');
      sidebarCollapsedHref = '';
      sidebarCollapseHref = '';
      sidebarCollapseTries = 0;
      applyChromeHover();
    });
    root.querySelector(`#${ID.toggleBars}`).addEventListener('change', (event) => {
      barsHover = event.target.checked;
      writeStorage(LS.barsHover, barsHover ? '1' : '0');
      syncQuietBars();
    });
    root.querySelector(`#${ID.toggleSearchAutofill}`).addEventListener('change', (event) => {
      blockSearchAutofill = event.target.checked;
      writeStorage(LS.searchAutofill, blockSearchAutofill ? '1' : '0');
      applySearchAutofillGuard();
    });
    root.querySelector(`#${ID.toggleCrackModel}`).addEventListener('change', (event) => {
      hideCrackModel = event.target.checked;
      writeStorage(LS.crackModel, hideCrackModel ? '1' : '0');
      ensureBottomModelPicker();
    });
    root.querySelector('#lynn-open-backup')?.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      setPanelOpen(false);
      window.LynnBackup?.open();
    });

    document.body.appendChild(root);
    syncSettingsUi();
  }

  function addStyle() {
    if (document.getElementById('lynn-style')) return;
    const css = `
      @import url('https://fonts.googleapis.com/css2?family=Cherry+Bomb+One&display=block');
      html.lynn-chat {
        --lynn-pink: #f7c6dc;
        --lynn-pink-2: #f3b4cf;
        --lynn-pink-deep: #e59ab8;
        --lynn-pink-soft: rgba(243, 180, 207, .16);
        --lynn-pink-mid: rgba(243, 180, 207, .28);
        --lynn-pink-border: rgba(243, 180, 207, .45);
        --lynn-pink-border-strong: rgba(243, 180, 207, .7);
        --lynn-pink-glow: rgba(243, 180, 207, .08);
        --lynn-surface: #1c1c1e;
        --lynn-surface-2: #362e33;
        --lynn-text: rgba(255, 255, 255, .94);
        --lynn-muted: #b5b5c4;
        --lynn-ink: #3a2430;
        accent-color: var(--lynn-pink-2);
        --lynn-heart: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M12%2021.35l-1.45-1.32C5.4%2015.36%202%2012.28%202%208.5%202%205.42%204.42%203%207.5%203c1.74%200%203.41.81%204.5%202.09C13.09%203.81%2014.76%203%2016.5%203%2019.58%203%2022%205.42%2022%208.5c0%203.78-3.4%206.86-8.55%2011.54L12%2021.35z'/%3E%3C/svg%3E");
      }
      html.lynn-chat:is([data-theme="light"], :has(body[data-theme="light"])) {
        --lynn-pink: #e59ab8;
        --lynn-pink-2: #e59ab8;
        --lynn-pink-deep: #d56b98;
        --lynn-pink-soft: rgba(243, 180, 207, .28);
        --lynn-pink-mid: rgba(243, 180, 207, .38);
        --lynn-pink-border: rgba(243, 180, 207, .55);
        --lynn-pink-border-strong: rgba(229, 154, 184, .85);
        --lynn-surface: #fff7fa;
        --lynn-surface-2: #ffe4ef;
        --lynn-text: rgba(17, 24, 39, .94);
        --lynn-muted: #8a6b78;
      }

      html.lynn-chat {
        --lynn-brand-orange-kill: var(--lynn-pink-2);
        --brand: 340 55% 75% !important;
        --brand-foreground: 340 32% 18% !important;
        --destructive: 340 55% 75% !important;
        --destructive-foreground: 340 32% 18% !important;
        --ring: 340 55% 75% !important;
        --chart-1: 340 55% 75% !important;
        --color-brand: #f3b4cf !important;
        --color-destructive: #f3b4cf !important;

        --wrtn-brand: #f3b4cf !important;
        --wrtn-orange: #f3b4cf !important;
        --orange: #f3b4cf !important;
        --orange-500: #f3b4cf !important;
        --orange-600: #e59ab8 !important;
      }
      html.lynn-chat :is(
        [class~="text-brand"],
        [class~="text-text_brand"],
        [class*="text-text_brand"],
        [class*="text_brand"],
        [class~="fill-brand"],
        [class~="stroke-brand"],
        [class~="text-destructive"],
        [class*="text-orange"],
        [class*="text-red-5"],
        [class*="text-[#FE"],
        [class*="text-[#fe"],
        [class*="text-[#FF4"],
        [class*="text-[#ff4"],
        [class*="text-[#F54"],
        [class*="text-[#f54"],
        [class*="text-[#FF6"],
        [class*="text-[#ff6"],
        [class*="text-[#ff5"],
        [class*="text-[#FF5"],
        [class*="text-[#FF7"],
        [class*="text-[#ff7"],
        [style*="FE4532"],
        [style*="fe4532"],
        [style*="FF4532"],
        [style*="ff4532"],
        [style*="255, 68"],
        [style*="255,68"],
        [style*="255, 107"],
        [style*="255,107"],
        [fill="#FE4532"],
        [fill="#fe4532"],
        [fill="#FF4532"],
        [fill="#ff6b00"],
        [fill="#FF6B00"],
        [stroke="#FE4532"],
        [stroke="#fe4532"],
        [stroke="#ff6b00"],
        [stroke="#FF6B00"]
      ):not(.lynn-story-info):not(.lynn-story-info *):not(.lynn-keep-original):not(.lynn-keep-color):not([class~="bg-surface_ivory"]):not([class~="bg-surface_ivory"] *):not(textarea[placeholder*="잊으면"]):not(textarea[placeholder*="추가하고 싶은"]) {
        color: var(--lynn-pink) !important;
        fill: var(--lynn-pink) !important;
        stroke: var(--lynn-pink) !important;
        -webkit-text-fill-color: var(--lynn-pink) !important;
      }
      html.lynn-chat :is(
        [class~="border-brand"],
        [class~="ring-brand"],
        [class~="outline-brand"],
        [class*="border-orange"],
        [class*="ring-orange"],
        [class*="border-[#FE"],
        [class*="border-[#fe"],
        [class*="border-[#FF6"],
        [class*="border-[#ff6"]
      ):not(.lynn-story-info):not(.lynn-story-info *):not(.lynn-keep-original):not([role="checkbox"]):not(input[type="checkbox"]) {
        border-color: var(--lynn-pink) !important;
        --tw-ring-color: rgba(243, 180, 207, .85) !important;
        outline-color: var(--lynn-pink) !important;
      }
      html.lynn-chat :is(
        [class~="bg-brand"],
        [class*="bg-orange"],
        [class*="bg-[#FE"],
        [class*="bg-[#fe"],
        [class*="bg-[#FF6"],
        [class*="bg-[#ff6"],
        [class*="bg-[#FF4"],
        [class*="bg-[#ff4"]
      ):not(.lynn-story-info):not(.lynn-story-info *):not(.lynn-keep-original):not(.lynn-memory-tab):not([role="switch"]):not([role="checkbox"]):not(input[type="checkbox"]) {
        background-color: var(--lynn-pink-2) !important;
        background-image: none !important;
      }
      html.lynn-chat [class*="bg-brand/"]:not(.lynn-story-info):not(.lynn-story-info *):not(.lynn-keep-original):not(.lynn-memory-tab):not([role="switch"]):not([role="checkbox"]):not(input[type="checkbox"]) {
        background-color: var(--lynn-pink-soft) !important;
        background-image: none !important;
      }
      html.lynn-chat :is(svg, path, circle, rect, line, polygon, polyline):is(
        [fill="#FE4532"], [fill="#fe4532"], [fill="#FF4532"], [fill="#ff4532"],
        [fill="#FF6B00"], [fill="#ff6b00"], [fill="#F54E2A"], [fill="#f54e2a"],
        [stroke="#FE4532"], [stroke="#fe4532"], [stroke="#FF6B00"], [stroke="#ff6b00"]
      ):not(.lynn-keep-color):not(.lynn-story-info *):not(.crd-mark) {
        fill: var(--lynn-pink-2) !important;
        stroke: var(--lynn-pink-2) !important;
        color: var(--lynn-pink-2) !important;
      }

      html.lynn-chat :is(
        .lynn-slash-badge-mine,
        [class~="bg-yellow-foreground"][class~="text-yellow-stroke"],
        span[class~="bg-yellow-foreground"]
      ) {
        background-color: rgba(243, 180, 207, .34) !important;
        background-image: none !important;
        color: #ffe4ef !important;
        -webkit-text-fill-color: #ffe4ef !important;
        border-color: transparent !important;
      }
      html.lynn-chat :is(
        .lynn-slash-badge-mine,
        [class~="bg-yellow-foreground"][class~="text-yellow-stroke"],
        span[class~="bg-yellow-foreground"]
      ):is([class~="text-yellow-stroke"], [class*="text-yellow"]) {
        color: #ffe4ef !important;
        -webkit-text-fill-color: #ffe4ef !important;
      }
      html.lynn-chat :is(
        .lynn-slash-badge-creator,
        [class~="bg-violet-foreground"][class~="text-violet"],
        span[class~="bg-violet-foreground"]
      ) {
        background-color: rgba(186, 198, 255, .32) !important;
        background-image: none !important;
        color: #c9d2ff !important;
        -webkit-text-fill-color: #c9d2ff !important;
        border-color: transparent !important;
      }
      html.lynn-chat :is(
        .lynn-slash-badge-creator,
        [class~="bg-violet-foreground"][class~="text-violet"],
        span[class~="bg-violet-foreground"]
      ):is([class~="text-violet"], [class*="text-violet"]) {
        color: #c9d2ff !important;
        -webkit-text-fill-color: #c9d2ff !important;
      }
      html.lynn-chat:is([data-theme="light"], :has(body[data-theme="light"])) :is(
        .lynn-slash-badge-mine,
        [class~="bg-yellow-foreground"][class~="text-yellow-stroke"],
        span[class~="bg-yellow-foreground"]
      ) {
        background-color: rgba(243, 180, 207, .42) !important;
        color: #c45f8c !important;
        -webkit-text-fill-color: #c45f8c !important;
      }
      html.lynn-chat:is([data-theme="light"], :has(body[data-theme="light"])) :is(
        .lynn-slash-badge-creator,
        [class~="bg-violet-foreground"][class~="text-violet"],
        span[class~="bg-violet-foreground"]
      ) {
        background-color: rgba(186, 198, 255, .4) !important;
        color: #5b6bc9 !important;
        -webkit-text-fill-color: #5b6bc9 !important;
      }

      html.lynn-chat :is(.lynn-settings-drawer, .lynn-profile-menu) svg:not(.lynn-keep-color):not(.crd-mark) {
        color: var(--lynn-pink) !important;
      }
      html.lynn-chat :is(.lynn-settings-drawer, .lynn-profile-menu) svg:not(.lynn-keep-color):not(.crd-mark) :is(path, circle, rect, line, polygon, polyline)[fill="currentColor"] {
        fill: currentColor !important;
      }
      html.lynn-chat :is(.lynn-settings-drawer, .lynn-profile-menu) svg:not(.lynn-keep-color):not(.crd-mark) :is(path, circle, rect, line, polygon, polyline)[stroke="currentColor"] {
        stroke: currentColor !important;
      }

      html.lynn-chat {
        --lynn-panel-bg: linear-gradient(145deg, rgba(243, 180, 207, .12), rgba(28, 28, 30, .96) 52%);
        --lynn-panel-bg-solid: transparent;
        --lynn-drawer-bg: linear-gradient(145deg, rgba(243, 180, 207, .12), rgba(28, 28, 30, .96) 52%);
        --lynn-drawer-bg-solid: transparent;
        --lynn-cog-bg: var(--lynn-panel-bg);
        --lynn-panel-fg: rgba(255, 255, 255, .94);
        --lynn-panel-border: 1px solid rgba(243, 180, 207, .45);
        --lynn-panel-shadow: 0 14px 38px rgba(0, 0, 0, .44), 0 0 18px rgba(243, 180, 207, .08);
        --lynn-panel-radius: 12px;
        --lynn-panel-pad: 6px;
        --lynn-item-hover: rgba(243, 180, 207, .2);
        --lynn-item-fg-hover: #ffe4ef;
        --lynn-danger: #f0a0a8;
        --lynn-bubble-bg-solid: transparent;
        --lynn-bubble-bg: linear-gradient(145deg, rgba(243, 180, 207, .12) 0%, rgba(62, 52, 58, .96) 52%);
        --lynn-bubble-fill: rgba(243, 180, 207, .16);
        --lynn-bubble-border: 1px solid rgba(243, 180, 207, .55);
        --lynn-bubble-glow: 0 0 16px rgba(243, 180, 207, .18);
        --lynn-dark-btn-bg: rgba(243, 180, 207, .16);
        --lynn-dark-btn-border: 1px solid rgba(243, 180, 207, .7);
        scrollbar-width: none;
      }
      html.lynn-chat:is([data-theme="light"], :has(body[data-theme="light"])) {
        --lynn-panel-bg: linear-gradient(145deg, rgba(243, 180, 207, .18), rgba(255, 255, 255, .98) 52%);
        --lynn-panel-bg-solid: transparent;
        --lynn-drawer-bg: linear-gradient(145deg, rgba(243, 180, 207, .18), rgba(255, 255, 255, .98) 52%);
        --lynn-drawer-bg-solid: transparent;
        --lynn-cog-bg: var(--lynn-panel-bg);
        --lynn-panel-fg: rgba(17, 24, 39, .94);
        --lynn-panel-border: 1px solid rgba(243, 180, 207, .55);
        --lynn-panel-shadow: 0 14px 38px rgba(229, 154, 184, .18), 0 0 18px rgba(243, 180, 207, .1);
        --lynn-item-hover: rgba(243, 180, 207, .28);
        --lynn-item-fg-hover: #3a2430;
        --lynn-bubble-bg-solid: transparent;
        --lynn-bubble-bg: linear-gradient(145deg, rgba(243, 180, 207, .18) 0%, rgba(248, 232, 239, .98) 52%);
        --lynn-bubble-fill: rgba(243, 180, 207, .28);
        --lynn-dark-btn-bg: rgba(243, 180, 207, .22);
        --lynn-dark-btn-border: 1px solid rgba(229, 154, 184, .75);
        scrollbar-width: none;
      }

      html.lynn-chat,
      html.lynn-chat * {
        scrollbar-width: none;
        -ms-overflow-style: none;
      }
      html.lynn-chat *::-webkit-scrollbar {
        width: 0 !important;
        height: 0 !important;
        display: none !important;
        background: transparent !important;
      }
      html.lynn-chat *::-webkit-scrollbar-thumb,
      html.lynn-chat *::-webkit-scrollbar-track,
      html.lynn-chat *::-webkit-scrollbar-corner,
      html.lynn-chat *::-webkit-scrollbar-button {
        display: none !important;
        width: 0 !important;
        height: 0 !important;
        background: transparent !important;
        border: 0 !important;
        box-shadow: none !important;
      }

      html.lynn-chat :is(button, a, [role="button"], [role="menuitem"], [role="tab"], [role="option"])
        svg:not(.lynn-keep-color):not(.crd-mark) {
        color: var(--lynn-pink) !important;
      }
      html.lynn-chat :is(button, a, [role="button"], [role="menuitem"], [role="tab"], [role="option"])
        svg:not(.lynn-keep-color):not(.crd-mark) :is(path, circle, rect, line, polygon, polyline)[fill="currentColor"] {
        fill: currentColor !important;
      }
      html.lynn-chat :is(button, a, [role="button"], [role="menuitem"], [role="tab"], [role="option"])
        svg:not(.lynn-keep-color):not(.crd-mark) :is(path, circle, rect, line, polygon, polyline)[stroke="currentColor"] {
        stroke: currentColor !important;
      }

      html.lynn-chat :is(
        [class~="rounded-[4px_20px_20px_20px]"],
        [class~="rounded-[0px_10px_10px_10px]"],
        [class~="rounded-[0px_20px_20px_20px]"],
        [class~="rounded-[20px]"].rounded-tl:not(.bg-surface_tertiary)
      ):not(.lynn-story-info):not(.lynn-story-info *) {
        background-color: transparent !important;
        background-image: var(--lynn-bubble-bg) !important;
        border: var(--lynn-bubble-border) !important;
        box-shadow: var(--lynn-bubble-glow) !important;
        color: var(--lynn-panel-fg) !important;
        backdrop-filter: blur(12px);
      }
      html.lynn-chat :is(
        .lynn-composer-shell,
        [data-message-group-id] .bg-surface_chat_secondary,
        .lynn-suggest-chip
      ) {
        background: var(--lynn-bubble-fill) !important;
        background-color: var(--lynn-bubble-fill) !important;
        background-image: none !important;
        border: var(--lynn-bubble-border) !important;
        box-shadow: var(--lynn-bubble-glow) !important;
        color: var(--lynn-panel-fg) !important;
      }

      html.lynn-chat button[aria-label="메시지 옵션"],
      html.lynn-chat .lynn-bubble-more,
      html.lynn-chat button[aria-label="메시지 옵션"] svg,
      html.lynn-chat .lynn-bubble-more svg {
        color: var(--lynn-pink) !important;
        filter: none !important;
      }

      html.lynn-chat :is(
        [role="menu"],
        [role="listbox"],
        [data-radix-menu-content],
        [data-radix-dropdown-menu-content],
        [data-radix-select-content],
        [data-radix-popover-content]
      ):not(.lynn-story-info):not(#lynn-cbe-panel):not(#lynn-cbe-panel *):not(#${ID.bottomModelPopup}):not(#${ID.bottomModelPopup} *):not(.lynn-model-list):not(:is([role="menu"], [role="listbox"], [data-radix-menu-content], [data-radix-dropdown-menu-content], [data-radix-select-content], [data-radix-popover-content]) *) {
        background: var(--lynn-panel-bg) !important;
        background-color: transparent !important;
        background-image: var(--lynn-panel-bg) !important;
        color: var(--lynn-panel-fg) !important;
        border: var(--lynn-panel-border) !important;
        border-radius: var(--lynn-panel-radius) !important;
        box-shadow: var(--lynn-panel-shadow) !important;
        backdrop-filter: blur(12px) !important;
        -webkit-backdrop-filter: blur(12px) !important;
        padding: var(--lynn-panel-pad) !important;
        overflow-x: hidden !important;
        overflow-y: auto !important;
        outline: none !important;
      }

      html.lynn-chat [data-radix-popper-content-wrapper]:has(:is([role="menu"], [role="listbox"], [data-radix-menu-content], [data-radix-dropdown-menu-content], [data-radix-select-content], [data-radix-popover-content])),
      html.lynn-chat [data-radix-popper-content-wrapper]:has(:is([role="menu"], [role="listbox"], [data-radix-menu-content], [data-radix-dropdown-menu-content], [data-radix-select-content], [data-radix-popover-content])) > div {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        border: 0 !important;
        border-color: transparent !important;
        box-shadow: none !important;
        outline: none !important;
        padding: 0 !important;
        overflow: visible !important;
      }

      html.lynn-chat :is([role="menu"], [role="listbox"], [data-radix-menu-content], [data-radix-dropdown-menu-content], [data-radix-select-content], [data-radix-popover-content])
        :is([role="menu"], [role="listbox"], [data-radix-select-viewport], [data-radix-menu-viewport], [data-radix-dropdown-menu-viewport], [class*="overflow-y"], [class*="overflow-auto"]) {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        border: 0 !important;
        box-shadow: none !important;
        outline: none !important;
        border-radius: 0 !important;
        padding: 0 !important;
      }

      html.lynn-chat #${ID.bottomModelPopup} {
        background: var(--lynn-panel-bg) !important;
        background-color: transparent !important;
        background-image: var(--lynn-panel-bg) !important;
        border: var(--lynn-panel-border) !important;
        border-radius: var(--lynn-panel-radius) !important;
        box-shadow: var(--lynn-panel-shadow) !important;
        backdrop-filter: blur(12px) !important;
        -webkit-backdrop-filter: blur(12px) !important;
        padding: 4px !important;
        overflow: auto !important;
      }
      html.lynn-chat #${ID.bottomModelPopup} :is([role="menu"], [role="listbox"], .lynn-model-list),
      html.lynn-chat :is([role="menu"], [role="listbox"]):has(img[src*="model-icon"]) > :not([role="menuitem"]):not([role="option"]):not(button):not(a):not([role="button"]):not(img):not(svg):not(span) {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        border: 0 !important;
        box-shadow: none !important;
        outline: none !important;
        border-radius: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        overflow: visible !important;
        max-height: none !important;
        backdrop-filter: none !important;
      }
      html.lynn-chat :is([role="menu"], [role="listbox"], [data-radix-menu-content], [data-radix-dropdown-menu-content], [data-radix-select-content], [data-radix-popover-content])
        :is([role="menuitem"], [role="option"], button, a, [role="button"]):not([role="switch"]):not(#${ID.gear}):not(#${ID.fullscreenButton}):not(#${ID.bottomModelButton}):not(#lynn-cbe-launch) {
        display: flex !important;
        align-items: center !important;
        gap: 8px !important;
        width: 100% !important;
        min-height: 36px !important;
        margin: 0 !important;
        padding: 8px 12px !important;
        border: 0 !important;
        border-radius: 8px !important;
        background: transparent !important;
        color: inherit !important;
        box-shadow: none !important;
        text-align: left !important;
        cursor: pointer !important;
      }
      html.lynn-chat :is([role="menu"], [role="listbox"], [data-radix-menu-content], [data-radix-dropdown-menu-content], [data-radix-select-content], [data-radix-popover-content])
        :is([role="menuitem"], [role="option"], [data-radix-select-item], [data-radix-collection-item], button, a, [role="button"]):not([role="switch"]):not(#${ID.gear}):not(#${ID.fullscreenButton}):not(#${ID.bottomModelButton}):not(#lynn-cbe-launch):is(:hover, :focus, :focus-visible, [data-highlighted], [data-state="checked"], [aria-selected="true"], [aria-checked="true"]) {
        background: var(--lynn-item-hover) !important;
        background-color: var(--lynn-item-hover) !important;
        background-image: none !important;
        color: var(--lynn-item-fg-hover) !important;
      }

      html.lynn-chat {
        --accent: rgba(243, 180, 207, .28) !important;
        --accent-foreground: #ffe4ef !important;
        accent-color: #f3b4cf;
      }
      html.lynn-chat :is([data-radix-select-item], [role="option"], [role="menuitem"])[class*="bg-accent"],
      html.lynn-chat :is([data-radix-select-item], [role="option"], [role="menuitem"]):is([data-highlighted], [data-state="checked"], [aria-selected="true"], :focus, :focus-visible)[class*="accent"] {
        background: var(--lynn-item-hover) !important;
        background-color: var(--lynn-item-hover) !important;
        color: var(--lynn-item-fg-hover) !important;
      }
      html.lynn-chat :is([role="menu"], [role="listbox"]) :is([role="separator"], hr, .lynn-menu-sep) {
        display: block !important;
        height: 1px !important;
        min-height: 0 !important;
        margin: 4px 6px !important;
        padding: 0 !important;
        border: 0 !important;
        background: rgba(255, 255, 255, .12) !important;
        box-shadow: none !important;
      }

      html.lynn-chat :is([role="dialog"], [role="alertdialog"]):not(.lynn-story-info),
      html.lynn-chat .lynn-pink-sheet,
      html.lynn-chat .lynn-slash-sheet,
      html.lynn-chat .lynn-alarm-panel,
      html.lynn-chat #${ID.bottomModelPopup},
      html.lynn-chat #lynn-rs-menu {
        background: var(--lynn-panel-bg) !important;
        background-color: transparent !important;
        background-image: var(--lynn-panel-bg) !important;
        color: var(--lynn-panel-fg) !important;
        border: var(--lynn-panel-border) !important;
        box-shadow: var(--lynn-panel-shadow) !important;
        border-radius: var(--lynn-panel-radius) !important;
        backdrop-filter: blur(12px) !important;
        -webkit-backdrop-filter: blur(12px) !important;
        accent-color: var(--lynn-pink-2) !important;
      }

      html.lynn-chat :is([role="dialog"], [role="alertdialog"], .lynn-pink-sheet, .lynn-slash-sheet)
        div:has(> [data-slash-command-row-actions]) {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        border: 0 !important;
        box-shadow: none !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }

      html.lynn-chat :is([role="dialog"], [role="alertdialog"], .lynn-pink-sheet, .lynn-settings-drawer, .lynn-profile-menu)
        [class~="bg-surface_tertiary"]:not(.lynn-story-info):not(.lynn-story-info *) {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
      }

      html.lynn-chat :is([role="dialog"], [role="alertdialog"], .lynn-pink-sheet, .lynn-slash-sheet)
        [class~="bg-hover"] {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        box-shadow: none !important;
      }
      html.lynn-chat :is([role="dialog"], [role="alertdialog"], .lynn-pink-sheet, .lynn-slash-sheet)
        :is([class*="rounded"]):has([class~="bg-hover"]) {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        border-color: transparent !important;
        box-shadow: none !important;
        outline: none !important;
        --tw-ring-shadow: 0 0 #0000 !important;
        --tw-ring-color: transparent !important;
      }

      html.lynn-chat #${ID.panel} {
        background: var(--lynn-panel-bg) !important;
        background-color: transparent !important;
        background-image: var(--lynn-panel-bg) !important;
        color: var(--lynn-panel-fg) !important;
        border: var(--lynn-panel-border) !important;
        box-shadow: var(--lynn-panel-shadow) !important;
        border-radius: 18px !important;
        backdrop-filter: blur(12px) !important;
        -webkit-backdrop-filter: blur(12px) !important;
        accent-color: var(--lynn-pink-2) !important;
      }

      html.lynn-chat :is(
        .lynn-profile-menu,
        .lynn-settings-drawer,
        [role="dialog"][class~="bg-sidebar"][class*="w-[320px]"],
        [role="dialog"][class~="bg-sidebar"][class*="max-h-[700px]"]
      ) {
        background: var(--lynn-drawer-bg) !important;
        background-color: transparent !important;
        background-image: var(--lynn-drawer-bg) !important;
        color: rgba(255, 255, 255, .94) !important;
        border: 1px solid rgba(243, 180, 207, .45) !important;
        border-radius: var(--lynn-panel-radius) !important;
        box-shadow: inset 0 0 0 1px rgba(243, 180, 207, .45), 0 30px 80px rgba(0, 0, 0, .55), 0 0 18px rgba(243, 180, 207, .08) !important;
        backdrop-filter: blur(12px) !important;
        -webkit-backdrop-filter: blur(12px) !important;
        --sidebar: #1c1c1e !important;
        --sidebar-background: #1c1c1e !important;
        scrollbar-width: none !important;
      }
      html.lynn-chat :is(
        .lynn-profile-menu,
        [role="dialog"][class~="bg-sidebar"][class*="w-[320px]"],
        [role="dialog"][class~="bg-sidebar"][class*="max-h-[700px]"]
      ) :is([class~="bg-sidebar"], [class~="bg-popover"], [class~="bg-background"], [class~="bg-card"], [class*="bg-secondary"]) {
        background-color: transparent !important;
        background-image: none !important;
      }
      html.lynn-chat [data-radix-popper-content-wrapper]:has([role="dialog"][class~="bg-sidebar"]:is([class*="w-[320px]"], [class*="max-h-[700px]"])),
      html.lynn-chat [data-radix-popper-content-wrapper]:has(.lynn-profile-menu) {
        background: transparent !important;
        border: 0 !important;
        box-shadow: none !important;
      }
      html.lynn-chat :is(.lynn-settings-drawer, .lynn-profile-menu) {
        box-shadow: inset 0 0 0 1px rgba(243, 180, 207, .45) !important;
      }

      html.lynn-chat .lynn-alarm-panel {
        background-color: #1c1c1e !important;
        background-image: var(--lynn-panel-bg) !important;
        border: 1px solid rgba(243, 180, 207, .45) !important;
        box-shadow: 0 14px 38px rgba(0, 0, 0, .44), 0 0 18px rgba(243, 180, 207, .08) !important;
        backdrop-filter: blur(12px) !important;
      }

      html.lynn-chat .lynn-current-badge,
      html.lynn-chat .lynn-current-badge * {
        color: transparent !important;
        background: transparent !important;
        background-image: none !important;
        box-shadow: none !important;
        font-size: 0 !important;
        line-height: 0 !important;
      }
      html.lynn-chat .lynn-current-badge {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 16px !important;
        height: 14px !important;
        min-width: 16px !important;
        padding: 0 !important;
        border: 0 !important;
        overflow: hidden !important;
        vertical-align: middle !important;
      }
      html.lynn-chat .lynn-current-badge::before {
        content: "";
        width: 16px;
        height: 14px;
        flex: 0 0 auto;
        background: var(--lynn-pink) !important;
        filter: drop-shadow(0 0 5px rgba(243, 180, 207, .9));
        -webkit-mask: var(--lynn-heart) center / contain no-repeat;
        mask: var(--lynn-heart) center / contain no-repeat;
      }

      html.lynn-chat .lynn-section-heart {
        display: inline-flex !important;
        align-items: center !important;
        gap: 6px !important;
        color: #f7c6dc !important;
        -webkit-text-fill-color: #f7c6dc !important;
      }
      html.lynn-chat .lynn-section-heart::before,
      html.lynn-chat .lynn-section-heart::after {
        content: "";
        width: 11px;
        height: 10px;
        flex: 0 0 auto;
        background: #f7c6dc;
        -webkit-mask: var(--lynn-heart) center / contain no-repeat;
        mask: var(--lynn-heart) center / contain no-repeat;
      }
      html.lynn-chat:is([data-theme="light"], :has(body[data-theme="light"])) .lynn-section-heart {
        color: #e59ab8 !important;
        -webkit-text-fill-color: #e59ab8 !important;
      }
      html.lynn-chat:is([data-theme="light"], :has(body[data-theme="light"])) .lynn-section-heart::before,
      html.lynn-chat:is([data-theme="light"], :has(body[data-theme="light"])) .lynn-section-heart::after {
        background: #e59ab8;
      }

      html.lynn-chat :is([role="dialog"], [role="alertdialog"]):not(.lynn-story-info):not(.lynn-story-info *)
        :is(button, a, [role="button"]):not([role="switch"]):not([role="tab"]):not([class*="rounded-full"]):not(.lynn-keep-original):not([class~="bg-primary"]):not([class~="bg-foreground"]):not([class~="text-primary-foreground"]):is(
          [class~="bg-background"],
          [class~="bg-card"],
          [class~="bg-secondary"],
          [class~="bg-brand"],
          [class*="bg-secondary/"],
          [class*="bg-brand/"],
          [class~="border-border"]
        ),
      html.lynn-chat .lynn-sheet-action:not(.lynn-filled-action):not([class~="bg-primary"]),
      html.lynn-chat .lynn-add-profile:not([class~="bg-primary"]) {
        background: var(--lynn-dark-btn-bg) !important;
        background-color: var(--lynn-dark-btn-bg) !important;
        background-image: none !important;
        border: var(--lynn-dark-btn-border) !important;
        border-radius: 12px !important;
        color: var(--lynn-panel-fg) !important;
        box-shadow: none !important;
        --tw-ring-color: rgba(243, 180, 207, .85) !important;
      }
      html.lynn-chat :is([role="dialog"], [role="alertdialog"]):not(.lynn-story-info):not(.lynn-story-info *)
        :is(button, a, [role="button"]):not([role="switch"]):not([role="tab"]):not([class*="rounded-full"]):not(.lynn-keep-original):not([class~="bg-primary"]):is(
          [class~="bg-background"],
          [class~="bg-card"],
          [class~="bg-secondary"],
          [class~="bg-brand"],
          [class*="bg-secondary/"],
          [class~="border-border"]
        ):hover,
      html.lynn-chat .lynn-sheet-action:not(.lynn-filled-action):not([class~="bg-primary"]):hover {
        background: var(--lynn-pink-mid) !important;
        background-color: var(--lynn-pink-mid) !important;
      }

      html.lynn-chat .lynn-required-star,
      html.lynn-chat :is([role="dialog"], [role="alertdialog"]) :is(span, sup, i, em, label).lynn-required-star {
        color: var(--lynn-pink) !important;
        -webkit-text-fill-color: var(--lynn-pink) !important;
      }
      html.lynn-chat :is([role="dialog"], [role="alertdialog"], .lynn-pink-sheet, .lynn-settings-drawer)
        :is(span, sup, i, em, label):is([class~="text-text_brand"], [class*="text-text_brand"], [class~="text-brand"]):not([class~="bg-surface_ivory"] *):not(.lynn-keep-original) {
        color: var(--lynn-pink) !important;
        -webkit-text-fill-color: var(--lynn-pink) !important;
      }
      html.lynn-chat :is([class~="text-destructive"], [class~="text-orange"], [class~="text-warning"], [class~="text-text_brand"], [class*="text-text_brand"], [style*="255, 68"], [style*="FE4532"]):is(span, sup, i, em):not([class~="bg-surface_ivory"] *) {
        color: var(--lynn-pink) !important;
        -webkit-text-fill-color: var(--lynn-pink) !important;
      }

      html.lynn-chat :is([role="dialog"], [role="alertdialog"], .lynn-pink-sheet) :is(
        [class~="bg-surface_ivory"],
        textarea[class~="bg-surface_ivory"],
        textarea[placeholder*="잊으면"],
        textarea[placeholder*="추가하고 싶은"]
      ) {
        background: rgba(22, 22, 24, .92) !important;
        background-color: rgba(22, 22, 24, .92) !important;
        background-image: linear-gradient(145deg, rgba(243, 180, 207, .1), rgba(22, 22, 24, .96) 46%) !important;
        color: rgba(255, 255, 255, .94) !important;
        -webkit-text-fill-color: rgba(255, 255, 255, .94) !important;
        border: 1px solid rgba(243, 180, 207, .42) !important;
        box-shadow: none !important;
        caret-color: #f3b4cf !important;
        --text_brand: #f7c6dc !important;
        --text-brand: #f7c6dc !important;
      }
      html.lynn-chat :is([role="dialog"], [role="alertdialog"], .lynn-pink-sheet) :is(
        [class~="bg-surface_ivory"],
        textarea[class~="bg-surface_ivory"]
      ) * {
        color: rgba(255, 255, 255, .92) !important;
        -webkit-text-fill-color: rgba(255, 255, 255, .92) !important;
      }
      html.lynn-chat :is([role="dialog"], [role="alertdialog"], .lynn-pink-sheet) :is(
        textarea[class~="bg-surface_ivory"],
        textarea[placeholder*="잊으면"],
        textarea[placeholder*="추가하고 싶은"]
      )::placeholder {
        color: rgba(255, 255, 255, .45) !important;
      }

      html.lynn-chat [data-message-group-id] :is(span, div, i)[class*="rounded-full"]:is([class*="animate"], [class*="pulse"], [class*="bounce"]),
      html.lynn-chat [class*="typing"] :is(span, div, i),
      html.lynn-chat [aria-label*="입력 중"] :is(span, div, i)[class*="rounded-full"],
      html.lynn-chat [aria-label*="작성 중"] :is(span, div, i)[class*="rounded-full"] {
        background-color: var(--lynn-pink-2) !important;
        background-image: none !important;
        color: var(--lynn-pink-2) !important;
      }

      html.lynn-chat :is(
        [data-slot="field-label"],
        [data-slot="field-legend"],
        [data-slot="field-title"],
        label[data-slot="field-label"]
      ),
      html.lynn-chat :is(
        [data-slot="field-label"],
        [data-slot="field-legend"],
        [data-slot="field-title"]
      ) * {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        border: 0 !important;
        border-color: transparent !important;
        box-shadow: none !important;
        outline: none !important;
        --tw-ring-shadow: 0 0 #0000 !important;
        --tw-ring-color: transparent !important;
      }
      html.lynn-chat label[data-slot="field-label"] {
        padding: 0 !important;
        border-radius: 0 !important;
      }

      html.lynn-chat :has(> [data-slot="field-label"]):not(:has(input, textarea, select, [contenteditable="true"], [data-slot="field"], button, a)) {
        background: transparent !important;
        background-image: none !important;
        border: 0 !important;
        box-shadow: none !important;
        padding: 0 !important;
      }

      html.lynn-chat [data-lynn-hide-memory-pro="1"],
      html.lynn-chat .lynn-hide-memory-pro {
        display: none !important;
      }

      html.lynn-chat input[placeholder*="검색"],
      html.lynn-chat input[placeholder*="검색"]:focus {
        border: 1px solid rgba(243, 180, 207, .55) !important;
        background: rgba(243, 180, 207, .16) !important;
        color: var(--lynn-panel-fg) !important;
        box-shadow: 0 0 16px rgba(243, 180, 207, .18) !important;
        outline: none !important;
        border-radius: 20px !important;
        --tw-ring-shadow: 0 0 #0000 !important;
        --tw-ring-color: transparent !important;
      }
      html.lynn-chat input[placeholder*="검색"]::placeholder { color: rgba(255, 255, 255, .55) !important; }

      @keyframes lynn-on-autofill { from { } to { } }
      input[data-lynn-no-fill="1"]:-webkit-autofill {
        animation-name: lynn-on-autofill;
        animation-duration: 0.01s;
      }
      input[data-lynn-no-fill="1"]::-webkit-search-decoration,
      input[data-lynn-no-fill="1"]::-webkit-search-cancel-button,
      input[data-lynn-no-fill="1"]::-webkit-search-results-button,
      input[data-lynn-no-fill="1"]::-webkit-search-results-decoration {
        -webkit-appearance: none;
        appearance: none;
        display: none;
      }
      .lynn-search-cluster {
        display: flex !important;
        align-items: center !important;
        gap: 7px !important;
        min-width: 0 !important;
      }
      #${ID.gear} {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        align-self: center !important;
        width: 24px !important;
        height: 24px !important;
        min-width: 24px !important;
        margin: 0 8px 0 0 !important;
        padding: 0 !important;
        border: 0 !important;
        border-radius: 0 !important;
        background: transparent !important;
        box-shadow: none !important;
        color: #f7c6dc !important;
        cursor: pointer !important;
        flex: 0 0 auto !important;
        vertical-align: middle !important;
      }
      #${ID.gear}:hover { opacity: .72 !important; }
      #${ID.gear}[data-lynn-placement="fallback"] {
        position: fixed;
        top: 14px;
        right: 16px;
        z-index: 2147482800;
        width: 28px !important;
        height: 28px !important;
      }
      @media (max-width: 767px) {
        #${ID.gear} {
          width: 26px !important;
          height: 26px !important;
          min-width: 26px !important;
        }
      }
      #${ID.backdrop} {
        position: fixed;
        inset: 0;
        z-index: 2147482900;
        background: rgba(0, 0, 0, .28);
      }
      #${ID.panel} {
        position: fixed;
        top: 64px;
        right: 8px;
        z-index: 2147483000;
        width: min(360px, calc(100vw - 28px));
        max-height: min(560px, calc(100dvh - 80px));
        overflow: auto;
        box-sizing: border-box;
        padding: 12px;
        border-radius: 18px;
        border: var(--lynn-panel-border, 1px solid rgba(243, 180, 207, .45));
        background-color: transparent;
        background-image: var(--lynn-panel-bg, linear-gradient(145deg, rgba(243, 180, 207, .12), rgba(28, 28, 30, .96) 52%));
        color: rgba(255, 255, 255, .94);
        box-shadow: var(--lynn-panel-shadow, 0 14px 38px rgba(0, 0, 0, .44), 0 0 18px rgba(243, 180, 207, .08));
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        font-family: inherit;
      }
      .lynn-panel-head, .lynn-row, .lynn-disclosure {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .lynn-panel-head { margin-bottom: 8px; }
      .lynn-panel-title {
        font-family: 'Cherry Bomb One', cursive;
        font-size: 24px;
        font-weight: 400;
        line-height: 1.15;
        letter-spacing: .01em;
        color: #f7c6dc;
      }
      .lynn-panel-close {
        width: 28px;
        height: 28px;
        border: 0;
        border-radius: 999px;
        background: transparent;
        color: inherit;
        font-size: 20px;
        cursor: pointer;
      }
      button.lynn-logtools-open {
        width: 100%;
        justify-content: center;
        border: 1px solid rgba(243, 180, 207, .7);
        background: rgba(243, 180, 207, .16);
        color: inherit;
        text-align: center;
        cursor: pointer;
        font: inherit;
      }
      button.lynn-logtools-open .lynn-row-name { text-align: center; }
      .lynn-row, .lynn-disclosure {
        width: 100%;
        box-sizing: border-box;
        margin-top: 6px;
        padding: 10px 8px;
        border: 0;
        border-radius: 12px;
        background: transparent;
        color: inherit;
        text-align: left;
        font: inherit;
      }
      .lynn-disclosure { cursor: pointer; }
      .lynn-row-name { display: block; font-size: 14px; font-weight: 400; }
      .lynn-row-name::before {
        content: "♥";
        margin-right: 6px;
        color: #f3b4cf;
        font-weight: 500;
      }
      button.lynn-logtools-open .lynn-row-name::before { content: none; }
      .lynn-backup-heart { color: #f3b4cf; font-weight: 500; }
      .lynn-switch-wrap { position: relative; width: 35px; height: 20px; flex: 0 0 auto; }
      .lynn-switch-wrap input {
        position: absolute;
        opacity: 0;
        inset: 0;
        margin: 0;
        cursor: pointer;
      }
      .lynn-switch {
        display: block;
        width: 35px;
        height: 20px;
        border-radius: 999px;
        background: rgba(120, 120, 128, .45);
        pointer-events: none;
      }
      .lynn-switch::after {
        content: "";
        position: absolute;
        top: 2px;
        left: 2px;
        width: 16px;
        height: 16px;
        border-radius: 999px;
        background: #fff;
        transition: transform 160ms ease;
      }
      .lynn-switch-wrap input:checked + .lynn-switch { background: #f3b4cf; }
      .lynn-switch-wrap input:checked + .lynn-switch::after { transform: translateX(15px); }
      .lynn-switch-wrap input:disabled { cursor: not-allowed; }
      .lynn-chevron { transition: transform 160ms ease; }
      .lynn-disclosure[data-open="1"] .lynn-chevron { transform: rotate(180deg); }
      .lynn-model-choice-panel { padding: 0 4px 8px; }
      .lynn-model-choice-list { display: grid; gap: 4px; }
      .lynn-model-choice {
        display: grid;
        grid-template-columns: 16px 18px minmax(0, 1fr);
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: 32px;
        padding: 4px 6px;
        border: 1px solid transparent;
        border-radius: 10px;
        background: transparent;
        color: inherit;
        text-align: left;
        cursor: pointer;
        font: inherit;
      }
      .lynn-model-choice img { width: 16px; height: 16px; border-radius: 4px; object-fit: cover; }
      .lynn-choice-mark {
        width: 14px;
        height: 14px;
        border-radius: 4px;
        border: 1px solid rgba(255, 255, 255, .35);
        box-sizing: border-box;
      }
      .lynn-model-choice[data-selected="1"] .lynn-choice-mark {
        border-color: #f3b4cf;
        background: #f3b4cf;
        box-shadow: inset 0 0 0 2px rgba(28, 28, 30, .92);
      }
      #${ID.fullscreenButton} {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 28px !important;
        height: 28px !important;
        min-width: 28px !important;
        padding: 0 !important;
        border-radius: 999px !important;
        color: #f7c6dc !important;
        cursor: pointer !important;
        flex: 0 0 auto !important;
      }
      #${ID.fullscreenButton} > span {
        position: absolute !important;
        inset: 0 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        pointer-events: none !important;
      }
      #${ID.fullscreenButton} svg {
        display: block !important;
        width: 19px !important;
        height: 20px !important;
        color: #f7c6dc !important;
        pointer-events: none !important;
      }
      .lynn-hide-composer-control { display: none !important; }
      html.lynn-chat .lynn-pink-composer-icon,
      html.lynn-chat .lynn-pink-composer-icon svg,
      html.lynn-chat .lynn-pink-composer-icon span {
        color: #f7c6dc !important;
      }

      html.lynn-chat :is([role="dialog"], [role="alertdialog"]):not(.lynn-story-info):not(.lynn-story-info *) :is(input, textarea, [contenteditable="true"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([class~="bg-surface_ivory"]):not([placeholder*="잊으면"]):not([placeholder*="추가하고 싶은"]) {
        caret-color: var(--lynn-pink-2, #f3b4cf) !important;
      }
      html.lynn-chat :is([role="dialog"], [role="alertdialog"]):not(.lynn-story-info):not(.lynn-story-info *) [data-orientation="horizontal"]:not(.lynn-alarm-panel):not(.lynn-alarm-panel *) > span[class*="bg-"] {
        background-color: rgba(243, 180, 207, .28) !important;
        background-image: none !important;
      }
      html.lynn-chat :is([role="dialog"], [role="alertdialog"]):not(.lynn-story-info):not(.lynn-story-info *) [data-orientation="horizontal"]:not(.lynn-alarm-panel):not(.lynn-alarm-panel *) > span[class*="bg-"] > span {
        background-color: #f3b4cf !important;
        background-image: none !important;
      }
      html.lynn-chat :is([role="dialog"], [role="alertdialog"]):not(.lynn-story-info):not(.lynn-story-info *) :is([class~="text-brand"], [class~="fill-brand"]):not([class~="bg-surface_ivory"] *):not([class~="bg-surface_ivory"]) {
        color: #f3b4cf !important;
        fill: #f3b4cf !important;
        stroke: #f3b4cf !important;
      }
      .lynn-suggest-edit,
      .lynn-suggest-edit svg {
        color: #f7c6dc !important;
      }
      html.lynn-firefox-mobile .lynn-settings-drawer,
      html.lynn-firefox-mobile .lynn-profile-menu {
        background-color: #1c1c1e !important;
        background-image: var(--lynn-drawer-bg) !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        min-height: 100% !important;
        box-shadow: inset 0 0 0 1px rgba(243, 180, 207, .45) !important;
      }
      html.lynn-firefox-mobile .lynn-settings-drawer *,
      html.lynn-firefox-mobile .lynn-settings-drawer *::before,
      html.lynn-firefox-mobile .lynn-settings-drawer *::after,
      html.lynn-firefox-mobile .lynn-profile-menu *,
      html.lynn-firefox-mobile .lynn-profile-menu *::before,
      html.lynn-firefox-mobile .lynn-profile-menu *::after {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
      .lynn-settings-drawer :is(span, p, button, a),
      .lynn-profile-menu :is(span, p, button, a) {
        color: rgba(255, 255, 255, .94) !important;
        text-shadow: none !important;
      }
      .lynn-settings-drawer :is(.text-text_tertiary, .text-line-gray-2),
      .lynn-profile-menu :is(.text-text_tertiary, .text-line-gray-2, .text-muted-foreground) {
        color: #b5b5c4 !important;
        text-shadow: none !important;
      }
      .lynn-settings-drawer .lynn-pink-menu-icon,
      .lynn-profile-menu .lynn-pink-menu-icon {
        color: #f7c6dc !important;
        filter: none !important;
      }
      .lynn-settings-drawer .lynn-pink-menu-icon:not(.crd-mark):not(.lynn-keep-color) :is(path, circle, rect, line),
      .lynn-profile-menu .lynn-pink-menu-icon:not(.crd-mark):not(.lynn-keep-color) :is(path, circle, rect, line) {
        fill: #f7c6dc !important;
      }
      .lynn-profile-menu .lynn-profile-card {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        border: 0 !important;
        box-shadow: none !important;
        outline: none !important;
        --tw-ring-shadow: 0 0 #0000 !important;
        --tw-ring-color: transparent !important;
      }
      .lynn-profile-menu .lynn-profile-card > * {
        background: transparent !important;
        background-image: none !important;
        border: 0 !important;
        box-shadow: none !important;
        outline: none !important;
        --tw-ring-shadow: 0 0 #0000 !important;
        --tw-ring-color: transparent !important;
      }
      .lynn-profile-menu .lynn-profile-card > * + * {
        border-top: 0 !important;
      }
      .lynn-profile-menu :is(button, a, [role="button"]):hover {
        background-color: rgba(243, 180, 207, .1) !important;
      }
      .lynn-profile-menu .lynn-profile-charge {
        background: #f3b4cf !important;
        background-image: none !important;
        color: #3a2430 !important;
        -webkit-text-fill-color: #3a2430 !important;
        border: 1px solid transparent !important;
        box-shadow: none !important;
        font-weight: 600 !important;
      }
      .lynn-profile-menu .lynn-profile-charge:hover {
        background: #f7c6dc !important;
        color: #3a2430 !important;
        -webkit-text-fill-color: #3a2430 !important;
      }
      html.lynn-chat button[role="switch"] {
        position: relative !important;
        width: 35px !important;
        height: 20px !important;
        min-width: 35px !important;
        padding: 0 !important;
        border: 0 !important;
        border-radius: 999px !important;
        background: rgba(120, 120, 128, .45) !important;
        background-image: none !important;
        box-shadow: none !important;
      }
      html.lynn-chat button[role="switch"][data-state="checked"],
      html.lynn-chat button[role="switch"][aria-checked="true"] {
        background: #f3b4cf !important;
      }
      html.lynn-chat button[role="switch"] > span { display: none !important; }
      html.lynn-chat button[role="switch"]::after {
        content: "";
        position: absolute;
        top: 2px;
        left: 2px;
        width: 16px;
        height: 16px;
        border-radius: 999px;
        background: #fff;
        transition: transform 160ms ease;
      }
      html.lynn-chat button[role="switch"][data-state="checked"]::after,
      html.lynn-chat button[role="switch"][aria-checked="true"]::after { transform: translateX(15px); }
      .lynn-memory-toast {
        color: #f7c6dc !important;
        background: transparent !important;
        border: 0 !important;
        box-shadow: none !important;
        text-shadow: 0 0 8px rgba(243, 180, 207, .8);
      }
      .lynn-memory-toast,
      .lynn-memory-toast * {
        color: #f7c6dc !important;
        background: transparent !important;
        box-shadow: none !important;
        text-shadow: 0 0 8px rgba(243, 180, 207, .8);
      }
      .lynn-memory-toast svg,
      .lynn-memory-toast svg :is(path, circle, rect) {
        color: #f7c6dc !important;
        fill: #f7c6dc !important;
        stroke: #f7c6dc !important;
        filter: drop-shadow(0 0 6px rgba(243, 180, 207, .9));
      }

      html.lynn-chat :is(
        .lynn-alarm-panel,
        div[width="375px"][height="700px"]:has([role="tablist"])
      ) {
        border: 1px solid rgba(243, 180, 207, .45) !important;
        background: var(--lynn-panel-bg) !important;
        box-shadow: 0 14px 38px rgba(0, 0, 0, .44), 0 0 18px rgba(243, 180, 207, .08) !important;
        backdrop-filter: blur(12px) !important;
        color: rgba(255, 255, 255, .94) !important;
        --primary: 340 55% 75% !important;
        --ring: 340 55% 75% !important;
        scrollbar-width: none !important;
      }
      html.lynn-chat :is(
        .lynn-alarm-panel,
        div[width="375px"][height="700px"]:has([role="tablist"])
      ) [role="tablist"] {
        border-bottom-color: rgba(243, 180, 207, .28) !important;
      }
      html.lynn-chat :is(
        .lynn-alarm-panel,
        div[width="375px"][height="700px"]:has([role="tablist"])
      ) :is([role="tab"], .lynn-alarm-tab) {
        color: rgba(255, 255, 255, .55) !important;
        border-bottom-color: transparent !important;
      }
      html.lynn-chat :is(
        .lynn-alarm-panel,
        div[width="375px"][height="700px"]:has([role="tablist"])
      ) :is([role="tab"][data-state="active"], [role="tab"][aria-selected="true"], .lynn-alarm-tab-on) {
        color: #f3b4cf !important;
        border-bottom-color: #f3b4cf !important;
      }
      html.lynn-chat :is(
        .lynn-alarm-panel,
        div[width="375px"][height="700px"]:has([role="tablist"])
      ) :is([role="tab"]:hover, .lynn-alarm-tab:hover) {
        color: #ffe4ef !important;
        background-color: rgba(243, 180, 207, .08) !important;
      }
      :is(body, html)[data-theme="light"] .lynn-suggest-chip {
        border-color: rgba(229, 154, 184, .85) !important;
        background: rgba(243, 180, 207, .28) !important;
        color: #3a2430 !important;
      }
      html.lynn-chat:is([data-theme="light"], :has(body[data-theme="light"])) :is([role="dialog"], [role="alertdialog"]):not(.lynn-story-info),
      :is(body, html)[data-theme="light"] .lynn-pink-sheet {
        background: var(--lynn-panel-bg) !important;
        color: rgba(17, 24, 39, .94) !important;
        border-color: rgba(243, 180, 207, .55) !important;
      }
      :is(body, html)[data-theme="light"] .lynn-settings-drawer,
      :is(body, html)[data-theme="light"] .lynn-profile-menu {
        background: var(--lynn-drawer-bg) !important;
        background-color: transparent !important;
        background-image: var(--lynn-drawer-bg) !important;
        color: rgba(17, 24, 39, .94) !important;
        box-shadow: inset 0 0 0 1px rgba(243, 180, 207, .55) !important;
      }
      html.lynn-firefox-mobile:is([data-theme="light"], :has(body[data-theme="light"])) .lynn-settings-drawer,
      html.lynn-firefox-mobile:is([data-theme="light"], :has(body[data-theme="light"])) .lynn-profile-menu {
        background-color: #fff7fa !important;
        background-image: var(--lynn-drawer-bg) !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        box-shadow: inset 0 0 0 1px rgba(229, 154, 184, .7) !important;
      }
      :is(body, html)[data-theme="light"] .lynn-settings-drawer :is(span, p, button, a),
      :is(body, html)[data-theme="light"] .lynn-profile-menu :is(span, p, button, a) {
        color: rgba(17, 24, 39, .94) !important;
      }
      :is(body, html)[data-theme="light"] .lynn-settings-drawer :is(.text-text_tertiary, .text-line-gray-2),
      :is(body, html)[data-theme="light"] .lynn-settings-drawer .lynn-pink-menu-icon,
      :is(body, html)[data-theme="light"] .lynn-profile-menu :is(.text-text_tertiary, .text-line-gray-2, .text-muted-foreground),
      :is(body, html)[data-theme="light"] .lynn-profile-menu .lynn-pink-menu-icon {
        color: #e59ab8 !important;
      }
      :is(body, html)[data-theme="light"] .lynn-settings-drawer .lynn-pink-menu-icon:not(.crd-mark):not(.lynn-keep-color) :is(path, circle, rect, line),
      :is(body, html)[data-theme="light"] .lynn-profile-menu .lynn-pink-menu-icon:not(.crd-mark):not(.lynn-keep-color) :is(path, circle, rect, line) {
        fill: #e59ab8 !important;
      }
      :is(body, html)[data-theme="light"] .lynn-profile-menu .lynn-profile-card {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        border: 0 !important;
        box-shadow: none !important;
      }
      :is(body, html)[data-theme="light"] .lynn-profile-menu .lynn-profile-charge {
        background: #e59ab8 !important;
        color: #3a2430 !important;
        -webkit-text-fill-color: #3a2430 !important;
      }
      :is(body, html)[data-theme="light"] :is(.lynn-suggest-edit, .lynn-suggest-edit svg) {
        color: #d56b98 !important;
      }
      :is(body, html)[data-theme="light"] :is(#${ID.gear}, #${ID.fullscreenButton}, #${ID.fullscreenButton} svg, .lynn-pink-composer-icon, .lynn-pink-composer-icon svg, .lynn-pink-composer-icon span) {
        color: #d56b98 !important;
      }
      :is(body, html)[data-theme="light"] :is(
        .lynn-pink-chrome,
        .lynn-pink-chrome svg,
        html.lynn-chat button[aria-label="메시지 검색"],
        html.lynn-chat button[aria-label="메시지 검색"] svg,
        html.lynn-chat button[aria-label="사이드 패널 열기"],
        html.lynn-chat button[aria-label="사이드 패널 열기"] svg,
        html.lynn-chat button[aria-label="사이드 패널 닫기"],
        html.lynn-chat button[aria-label="사이드 패널 닫기"] svg,
        html.lynn-chat button[aria-label="사이드바 접기"],
        html.lynn-chat button[aria-label="사이드바 접기"] svg,
        html.lynn-chat button[aria-label="사이드바 펼치기"],
        html.lynn-chat button[aria-label="사이드바 펼치기"] svg
      ) {
        color: #e7a8c2 !important;
        filter: none !important;
      }
      :is(body, html)[data-theme="light"] :is(
        .lynn-pink-chrome svg,
        html.lynn-chat button[aria-label="메시지 검색"] svg,
        html.lynn-chat button[aria-label="사이드 패널 열기"] svg,
        html.lynn-chat button[aria-label="사이드 패널 닫기"] svg,
        html.lynn-chat button[aria-label="사이드바 접기"] svg,
        html.lynn-chat button[aria-label="사이드바 펼치기"] svg
      ) :is(path, circle, rect, line) {
        fill: #e7a8c2 !important;
      }
      #${ID.bottomModelButton} {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 28px !important;
        height: 28px !important;
        min-width: 28px !important;
        max-width: 28px !important;
        box-sizing: border-box !important;
        padding: 0 !important;
        margin: 0 6px 0 auto !important;
        border-radius: 999px !important;
        border: 1px solid var(--border, rgba(120, 120, 128, .28)) !important;
        background: var(--card, rgba(255, 255, 255, .78)) !important;
        color: var(--foreground, #111) !important;
        cursor: pointer !important;
        overflow: hidden !important;
        flex: 0 0 auto !important;
      }
      #wish-rp-monitor + #${ID.bottomModelButton},
      #crack-pure-send-left-group + #${ID.bottomModelButton} { margin-left: 0 !important; }
      #${ID.bottomModelButton}:hover { background: var(--secondary, rgba(120, 120, 128, .16)) !important; }
      .lynn-model-icon {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 16px !important;
        height: 16px !important;
      }
      #${ID.bottomModelButton} img, .lynn-model-option img {
        width: 14px !important;
        height: 14px !important;
        border-radius: 4px !important;
        object-fit: cover !important;
      }
      .lynn-model-name { display: none !important; }
      .lynn-empty-send-blocked {
        opacity: .5 !important;
        cursor: not-allowed !important;
        filter: grayscale(.22) !important;
      }
      .lynn-empty-send-blocked svg { pointer-events: none !important; }
      html.lynn-conceal-model-menu :is([data-radix-popper-content-wrapper], [role="menu"], [role="listbox"]):has(img[src*="model-icon"]) {
        visibility: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }
      #${ID.bottomModelPopup} {
        position: fixed;
        z-index: 2147483100;
        display: none;
        width: 188px;
        max-height: min(360px, calc(100dvh - 88px));
        overflow: auto;
        box-sizing: border-box;
        padding: 4px;
        border: 1px solid rgba(243, 180, 207, .45);
        border-radius: 12px;
        background: var(--lynn-panel-bg);
        color: rgba(255, 255, 255, .94);
        box-shadow: 0 14px 38px rgba(0, 0, 0, .44), 0 0 18px rgba(243, 180, 207, .08);
        backdrop-filter: blur(12px);
      }
      #${ID.bottomModelPopup}[data-open="1"] { display: block; }
      .lynn-model-list { display: flex; flex-direction: column; gap: 3px; }
      .lynn-model-option {
        display: grid;
        grid-template-columns: 15px minmax(0, 1fr) 12px;
        align-items: center;
        gap: 4px;
        width: 100%;
        min-height: 30px;
        padding: 5px;
        border: 0;
        border-radius: 8px;
        background: transparent;
        color: rgba(255, 255, 255, .88);
        text-align: left;
        cursor: pointer;
        font: inherit;
      }
      .lynn-model-option:hover { background: rgba(243, 180, 207, .2); color: #ffe4ef; }
      .lynn-model-option[data-selected="1"],
      .lynn-model-option[data-selected="1"]:hover {
        background: linear-gradient(135deg, #f3b4cf, #f7c6dc);
        color: #3a2430;
      }
      .lynn-model-option-name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 11px;
        font-weight: 800;
      }
      .lynn-model-option-check { color: #3a2430; font-size: 12px; font-weight: 900; opacity: 0; }
      .lynn-model-option[data-selected="1"] .lynn-model-option-check { opacity: 1; }
      .lynn-rs-host { position: relative !important; overflow: visible !important; }
      /* Crack removed the opaque bottom dock; restore a frosted plate behind radiosonde + toolbar. */
      .lynn-composer-dock {
        background-color: rgba(18, 18, 20, .94) !important;
        background-image: linear-gradient(
          180deg,
          rgba(18, 18, 20, .78) 0%,
          rgba(18, 18, 20, .94) 22%,
          rgba(18, 18, 20, .97) 100%
        ) !important;
        backdrop-filter: blur(18px) saturate(140%) !important;
        -webkit-backdrop-filter: blur(18px) saturate(140%) !important;
      }
      .lynn-composer-dock .lynn-rs-host:not(.lynn-composer-dock) {
        background-color: transparent !important;
        background-image: none !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
      html.lynn-firefox-mobile .lynn-composer-dock {
        background-color: rgba(14, 14, 16, .98) !important;
        background-image: linear-gradient(
          180deg,
          rgba(14, 14, 16, .92) 0%,
          rgba(14, 14, 16, .98) 18%,
          rgba(14, 14, 16, .99) 100%
        ) !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
      :is(body, html)[data-theme="light"] .lynn-composer-dock {
        background-color: rgba(255, 247, 250, .94) !important;
        background-image: linear-gradient(
          180deg,
          rgba(255, 247, 250, .78) 0%,
          rgba(255, 247, 250, .94) 22%,
          rgba(255, 247, 250, .98) 100%
        ) !important;
      }
      :is(body, html)[data-theme="light"].lynn-firefox-mobile .lynn-composer-dock,
      html.lynn-firefox-mobile:is([data-theme="light"], :has(body[data-theme="light"])) .lynn-composer-dock {
        background-color: rgba(255, 247, 250, .98) !important;
        background-image: none !important;
      }
      #lynn-rs {
        position: absolute; top: 6px; left: 8px; right: 8px; z-index: 3;
        display: flex; align-items: center; gap: 6px; max-width: calc(100% - 16px);
        min-width: 0; overflow: hidden;
        pointer-events: none; user-select: none;
        font: 11px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
        color: rgba(255, 255, 255, .85);
      }
      #lynn-rs .lynn-rs-track {
        flex: 1 1 0%; width: 0; min-width: 0;
        overflow-x: scroll; overflow-y: hidden; scrollbar-width: none;
        pointer-events: auto; touch-action: pan-x; overscroll-behavior-x: contain;
        -webkit-overflow-scrolling: touch; cursor: grab;
      }
      #lynn-rs .lynn-rs-track.is-grabbing { cursor: grabbing; }
      #lynn-rs .lynn-rs-track::-webkit-scrollbar { width: 0; height: 0; display: none; }
      #lynn-rs .lynn-rs-row {
        display: flex; align-items: center; gap: 8px;
        width: max-content; min-width: 100%;
      }
      #lynn-rs, #lynn-rs-menu, .lynn-current-badge, .lynn-section-heart {
        --lynn-heart: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M12%2021.35l-1.45-1.32C5.4%2015.36%202%2012.28%202%208.5%202%205.42%204.42%203%207.5%203c1.74%200%203.41.81%204.5%202.09C13.09%203.81%2014.76%203%2016.5%203%2019.58%203%2022%205.42%2022%208.5c0%203.78-3.4%206.86-8.55%2011.54L12%2021.35z'/%3E%3C/svg%3E");
      }
      #lynn-rs .lynn-rs-item { display: inline-flex; align-items: center; gap: 4px; flex: 0 0 auto; white-space: nowrap; }
      #lynn-rs .lynn-rs-item i, #lynn-rs-menu .lynn-rs-heart {
        display: inline-block; width: 10px; height: 9px; flex: 0 0 auto;
        background: currentColor;
        -webkit-mask: var(--lynn-heart) center / contain no-repeat;
        mask: var(--lynn-heart) center / contain no-repeat;
      }
      #lynn-rs-menu .lynn-rs-heart { vertical-align: -1px; }
      #lynn-rs .lynn-rs-item b { font-weight: 700; }
      #lynn-rs .lynn-rs-item em { font-style: normal; font-weight: 900; }
      #lynn-rs .lynn-rs-item span { opacity: .72; }
      #lynn-rs .lynn-rs-split {
        display: inline-flex; align-items: center; gap: 5px;
        flex: 0 0 auto; margin: 0 2px; color: #f7c6dc;
      }
      #lynn-rs .lynn-rs-split::before,
      #lynn-rs .lynn-rs-split::after {
        content: ""; width: 12px; height: 1px; border-radius: 1px;
        background: linear-gradient(90deg, transparent, rgba(247, 198, 220, .95));
      }
      #lynn-rs .lynn-rs-split::after {
        background: linear-gradient(90deg, rgba(247, 198, 220, .95), transparent);
      }
      #lynn-rs .lynn-rs-split i {
        width: 8px; height: 7px; flex: 0 0 auto; background: currentColor;
        -webkit-mask: var(--lynn-heart) center / contain no-repeat;
        mask: var(--lynn-heart) center / contain no-repeat;
      }
      #lynn-rs-menu .lynn-rs-menu-split {
        display: flex; align-items: center; gap: 6px;
        margin: 6px 4px; color: #f7c6dc;
      }
      #lynn-rs-menu .lynn-rs-menu-split::before,
      #lynn-rs-menu .lynn-rs-menu-split::after {
        content: ""; flex: 1 1 auto; height: 1px; border-radius: 1px;
        background: linear-gradient(90deg, transparent, rgba(247, 198, 220, .7));
      }
      #lynn-rs-menu .lynn-rs-menu-split::after {
        background: linear-gradient(90deg, rgba(247, 198, 220, .7), transparent);
      }
      #lynn-rs-menu .lynn-rs-menu-split i {
        width: 8px; height: 7px; flex: 0 0 auto; background: currentColor;
        -webkit-mask: var(--lynn-heart) center / contain no-repeat;
        mask: var(--lynn-heart) center / contain no-repeat;
      }
      #lynn-rs .s-active em, #lynn-rs .s-active i { color: #f7c6dc; }
      #lynn-rs .s-degraded em, #lynn-rs .s-degraded i { color: #8fa4ee; }
      #lynn-rs .s-impacted em, #lynn-rs .s-impacted i { color: #3a3a42; }
      #lynn-rs .s-unknown em, #lynn-rs .s-unknown i { color: #4a4a52; }
      #lynn-rs .lynn-rs-refresh,
      #lynn-rs .lynn-rs-settings {
        pointer-events: auto; width: 18px; height: 18px; padding: 0;
        border: 0; border-radius: 8px; background: transparent;
        color: #f7c6dc; opacity: 1; cursor: pointer; flex: 0 0 auto;
      }
      #lynn-rs .lynn-rs-refresh:hover,
      #lynn-rs .lynn-rs-settings:hover,
      #lynn-rs .lynn-rs-settings[aria-expanded="true"] { opacity: 1; background: rgba(243, 180, 207, .16); }
      #lynn-rs-menu {
        position: fixed; z-index: 2147483000; box-sizing: border-box;
        width: min(240px, calc(100vw - 16px));
        overflow: hidden; padding: 0; border-radius: 12px;
        border: 1px solid rgba(243, 180, 207, .45);
        background: var(--lynn-panel-bg);
        color: rgba(255, 255, 255, .94);
        box-shadow: 0 14px 38px rgba(0, 0, 0, .44), 0 0 18px rgba(243, 180, 207, .08);
        backdrop-filter: blur(12px);
        font: 12px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif;
      }
      #lynn-rs-menu .lynn-rs-menu-scroll {
        max-height: min(360px, 60vh); overflow: auto; overscroll-behavior: contain;
        padding: 8px; touch-action: pan-y;
      }
      #lynn-rs-menu strong { display: block; margin: 2px 4px 8px; font-size: 12px; color: #f7c6dc; }
      #lynn-rs-menu .lynn-rs-title-heart { margin-right: .35em; color: #fff; font-weight: 500; }
      #lynn-rs-menu .lynn-rs-latency {
        display: flex; align-items: center; justify-content: center; gap: 6px;
        width: 100%; box-sizing: border-box; margin: 0 0 6px; padding: 8px;
        border: 1px solid rgba(243, 180, 207, .7); border-radius: 12px;
        background: rgba(243, 180, 207, .16); color: inherit;
        font: inherit; font-size: 13px; text-align: center; cursor: pointer;
      }
      #lynn-rs-menu .lynn-rs-latency-heart { color: #f3b4cf; font-weight: 500; }
      #lynn-rs-menu .lynn-rs-latency[aria-pressed="false"] {
        border-color: rgba(255, 255, 255, .14); background: transparent; opacity: .55;
      }
      #lynn-rs-menu .lynn-rs-latency:hover { background: rgba(243, 180, 207, .28); }
      #lynn-rs-menu label {
        display: flex; align-items: center; gap: 8px;
        min-height: 28px; padding: 2px 4px; border-radius: 8px; cursor: pointer;
      }
      #lynn-rs-menu label:hover { background: rgba(243, 180, 207, .2); color: #ffe4ef; }
      #lynn-rs-menu label span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #lynn-rs-menu input { margin: 0; accent-color: #f3b4cf; }
      :is(body, html)[data-theme="light"] #lynn-rs-menu {
        border-color: rgba(243, 180, 207, .55);
        background: var(--lynn-panel-bg);
        color: rgba(17, 24, 39, .94);
      }
      :is(body, html)[data-theme="light"] #lynn-rs-menu strong { color: #e59ab8; }
      :is(body, html)[data-theme="light"] #lynn-rs-menu .lynn-rs-title-heart { color: #fff; }
      :is(body, html)[data-theme="light"] #lynn-rs-menu .lynn-rs-latency {
        border-color: rgba(229, 154, 184, .85);
        background: rgba(243, 180, 207, .2);
      }
      :is(body, html)[data-theme="light"] #lynn-rs-menu .lynn-rs-latency-heart { color: #e59ab8; }
      :is(body, html)[data-theme="light"] #lynn-rs-menu .lynn-rs-latency[aria-pressed="false"] {
        border-color: rgba(17, 24, 39, .12); background: transparent;
      }
      :is(body, html)[data-theme="light"] #lynn-rs-menu label:hover {
        background: rgba(243, 180, 207, .28);
        color: #8a4564;
      }
      :is(body, html)[data-theme="light"] #lynn-rs { color: rgba(0, 0, 0, .85); }
      :is(body, html)[data-theme="light"] #lynn-rs .s-unknown :is(em, i) { color: rgba(0, 0, 0, .55); }
      :is(body, html)[data-theme="light"] #lynn-rs .s-active :is(em, i) { color: #e59ab8; }
      :is(body, html)[data-theme="light"] #lynn-rs .s-degraded :is(em, i) { color: #6d82d4; }
      :is(body, html)[data-theme="light"] #lynn-rs .s-impacted :is(em, i) { color: #3a3a42; }
      [role="menuitem"][data-lynn-official-model-hidden="1"],
      [role="option"][data-lynn-official-model-hidden="1"],
      button[data-lynn-official-model-hidden="1"] { display: none !important; }
      html.lynn-line-break div.break-all,
      html.lynn-line-break .wrtn-markdown,
      html.lynn-line-break .wrtn-markdown *,
      html.lynn-line-break [class*="wrtn-markdown"],
      html.lynn-line-break [class*="wrtn-markdown"] * {
        word-break: keep-all !important;
        overflow-wrap: break-word !important;
      }
      :is(body, html)[data-theme="light"] #${ID.panel} {
        border: var(--lynn-panel-border);
        background-color: transparent;
        background-image: var(--lynn-panel-bg);
        color: var(--lynn-panel-fg);
      }
      :is(body, html)[data-theme="light"] #${ID.bottomModelPopup} {
        border-color: rgba(243, 180, 207, .55);
        background: var(--lynn-panel-bg);
        color: rgba(17, 24, 39, .94);
      }
      :is(body, html)[data-theme="light"] .lynn-model-option { color: #1a1a1a; }
      :is(body, html)[data-theme="light"] .lynn-model-option:hover {
        background: rgba(243, 180, 207, .28);
        color: #8a4564;
      }
      :is(body, html)[data-theme="light"] .lynn-model-option[data-selected="1"],
      :is(body, html)[data-theme="light"] .lynn-model-option[data-selected="1"]:hover {
        background: linear-gradient(135deg, #f3b4cf, #f7c6dc);
        color: #3a2430;
      }
      :is(body, html)[data-theme="light"] .lynn-backup-heart,
      :is(body, html)[data-theme="light"] .lynn-row-name::before { color: #e59ab8; }
      :is(body, html)[data-theme="light"] button.lynn-logtools-open {
        border-color: rgba(229, 154, 184, .85);
        background: rgba(243, 180, 207, .2);
      }
      :is(body, html)[data-theme="light"] .lynn-model-choice[data-selected="1"] .lynn-choice-mark {
        box-shadow: inset 0 0 0 2px #fff;
      }
      html:not(.lynn-bars-hide) #${ID.chromeTop} { display: none !important; }
      html.lynn-bars-hide #${ID.chromeTop} {
        position: fixed; top: 0; left: 0; right: 0; height: 12px;
        z-index: 2147482500; background: transparent;
      }
      html.lynn-bars-hide.lynn-bars-touch #${ID.chromeTop} {
        height: 0;
        pointer-events: none;
      }
      html.lynn-bars-hide [data-lynn-bar="header"],
      html.lynn-bars-hide #wrtn-custom-global-header {
        position: fixed !important; top: 0 !important; left: 0 !important; right: 0 !important;
        width: 100% !important; z-index: 2147482600 !important;
        transform: translateY(-110%) !important;
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
        transition: transform 140ms ease-out !important;
      }
      /* Open = short transform-only slide. No opacity/visibility tween (that felt stuttery). */
      html.lynn-bars-hide.lynn-bars-open [data-lynn-bar="header"],
      html.lynn-bars-hide.lynn-bars-open #wrtn-custom-global-header {
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        width: 100% !important;
        transform: translateY(0) !important;
        opacity: 1 !important;
        visibility: visible !important;
        pointer-events: auto !important;
        z-index: 2147482600 !important;
        box-shadow: 0 12px 28px rgba(0, 0, 0, .22) !important;
        transition: transform 140ms ease-out !important;
      }
      html.lynn-bars-hide [data-lynn-bar="room"] {
        position: fixed !important;
        top: var(--lynn-room-top, 56px) !important;
        left: 0 !important;
        right: 0 !important;
        width: 100% !important;
        z-index: 2147482550 !important;
        transform: translateY(calc(-100% - var(--lynn-room-top, 56px))) !important;
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
        transition: transform 140ms ease-out !important;
      }
      html.lynn-bars-hide.lynn-bars-open [data-lynn-bar="room"] {
        top: var(--lynn-room-top, 56px) !important;
        transform: translateY(0) !important;
        opacity: 1 !important;
        visibility: visible !important;
        pointer-events: auto !important;
        z-index: 2147482550 !important;
        transition: transform 140ms ease-out !important;
      }
      /* While open, keep Crack's inner absolute bar glued to Lynn's room wrapper (no underlap). */
      html.lynn-bars-hide.lynn-bars-open [data-lynn-bar="room"] > [class*="absolute"][class*="h-12"],
      html.lynn-bars-hide.lynn-bars-open [data-lynn-bar="room"] > [class*="absolute"][class*="justify-between"] {
        position: relative !important;
        top: auto !important;
        left: auto !important;
        right: auto !important;
        width: 100% !important;
        transform: none !important;
        transition: none !important;
      }
      /* Kill Crack's own 300ms transforms on room chrome so they do not stack with Lynn's slide. */
      html.lynn-bars-hide [data-lynn-bar="room"] * {
        transition: none !important;
      }
      html.lynn-bars-hide:not(.lynn-bars-open) [data-lynn-bar="room"] * {
        transform: none !important;
      }
      html.lynn-bars-hide [data-lynn-header-shell="1"] {
        padding-top: 0 !important;
      }
      /* Crack leaves mt-12 under the absolute room bar; that spacer IS the empty gap. */
      html.lynn-bars-hide [data-lynn-room-spacer="1"] {
        margin-top: 0 !important;
        height: 0 !important;
        min-height: 0 !important;
        max-height: 0 !important;
        padding: 0 !important;
        overflow: hidden !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      /* Collapse Crack's h-14 header wrapper so an empty strip does not remain after the inner bar is hidden. */
      html.lynn-bars-hide [data-lynn-header-slot="1"] {
        height: 0 !important;
        min-height: 0 !important;
        max-height: 0 !important;
        overflow: hidden !important;
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
        margin: 0 !important;
        padding: 0 !important;
        border: 0 !important;
        transition: none !important;
      }
      /* Keep slot height collapsed on open (no page jump), but do NOT leave opacity:0 — that hides fixed header children. */
      html.lynn-bars-hide.lynn-bars-open [data-lynn-header-slot="1"] {
        height: 0 !important;
        min-height: 0 !important;
        max-height: 0 !important;
        overflow: visible !important;
        opacity: 1 !important;
        visibility: visible !important;
        pointer-events: none !important;
        margin: 0 !important;
        padding: 0 !important;
        border: 0 !important;
        transition: none !important;
      }
      html.lynn-bars-hide body {
        padding-top: 0 !important;
        margin-top: 0 !important;
      }
      html.lynn-bars-hide body div[height="100dvh"],
      html.lynn-bars-hide body div[height="100%"],
      html.lynn-bars-hide body [class*="bg-bg_screen"][class*="h-[100dvh]"],
      html.lynn-bars-hide body [class*="bg-bg_screen"][class*="min-h-[100dvh]"] {
        padding-top: 0 !important;
        margin-top: 0 !important;
      }
      html.lynn-bars-hide body [class*="pt-[56px]"],
      html.lynn-bars-hide body [class*="pt-[64px]"],
      html.lynn-bars-hide body [class*="pt-[72px]"],
      html.lynn-bars-hide body [class*="pt-[80px]"],
      html.lynn-bars-hide body [class*="pt-[88px]"],
      html.lynn-bars-hide body [class*="pt-[96px]"],
      html.lynn-bars-hide body [class*="pt-[120px]"],
      html.lynn-bars-hide body [class*="md:pt-[56px]"],
      html.lynn-bars-hide body [class*="h-[100dvh]"][class*="pt-[56px]"],
      html.lynn-bars-hide body [class*="min-h-[100dvh]"][class*="pt-[56px]"],
      html.lynn-bars-hide body [class*="h-[100dvh]"][class*="pt-[120px]"],
      html.lynn-bars-hide body [class*="min-h-[100dvh]"][class*="pt-[120px]"] {
        padding-top: 0 !important;
      }

      .lynn-ai-char-badge {
        flex: 0 0 auto;
        width: fit-content;
        max-width: 100%;
        height: 1.5rem;
        min-height: 1.5rem;
        margin: 0;
        padding: .25rem .5rem;
        border: 0 !important;
        border-radius: 4px;
        background: transparent !important;
        color: var(--lynn-muted, hsl(0 0% 65%)) !important;
        font-size: 12px;
        font-weight: 500;
        line-height: inherit;
        white-space: nowrap;
        user-select: none;
        pointer-events: none;
        box-sizing: border-box;
        opacity: .92;
      }
      .lynn-ai-char-badge[data-placement="fallback"] {
        margin: 4px 10px 0 auto;
        display: block;
      }
    `;
    const style = document.createElement('style');
    style.id = 'lynn-style';
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  }

  const RADIOSONDE_MODELS = [
    { slug: 'claude-fable-5', label: 'Fable 5', short: 'F5' },
    { slug: 'claude-opus-5.5', label: 'Claude Opus 5.5', short: 'O5.5' },
    { slug: 'claude-opus-5', label: 'Claude Opus 5', short: 'O5' },
    { slug: 'claude-opus-4.8', label: 'Claude Opus 4.8', short: 'O4.8' },
    { slug: 'claude-opus-4.7', label: 'Claude Opus 4.7', short: 'O4.7' },
    { slug: 'claude-opus-4.6', label: 'Claude Opus 4.6', short: 'O4.6' },
    { slug: 'gemini-4-argon', label: 'Gemini 4 Argon', short: 'G4A' },
    { slug: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro', short: 'G3.1P' },
    { slug: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', short: 'G2.5P' },
    { slug: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', short: 'G3.8F' },
    { slug: 'gemini-3.7-flash', label: 'Gemini 3.7 Flash', short: 'G3.7F' },
  ];
  const RADIOSONDE_API_BASES = [
    'https://igx-radiosonde-api-striker.b-cdn.net/v2/',
    'https://rs.igx.kr/api/v2/',
  ];
  let radiosondeBusy = false;
  let radiosondeStarted = false;
  let radiosondeLiveFetchStarted = false;
  let radiosondeRefreshQueued = false;
  let radiosondeQuickRetries = 0;
  let radiosondeRetryTimer = 0;
  const radiosondeStatus = new Map();
  let radiosondeVisibility = {};
  let radiosondeShowLatency = true;
  try { radiosondeShowLatency = localStorage.getItem('lynn_rs_latency') !== '0'; } catch { }
  try {
    const storedVisibility = JSON.parse(localStorage.getItem('lynn_rs_models') || '{}');
    if (storedVisibility && typeof storedVisibility === 'object') radiosondeVisibility = storedVisibility;
  } catch { }
  try {
    const cachedStatus = JSON.parse(sessionStorage.getItem('lynn_rs_cache') || 'null');
    if (cachedStatus && typeof cachedStatus === 'object') {
      RADIOSONDE_MODELS.forEach((model) => {
        const row = cachedStatus[model.slug];
        if (!row || typeof row !== 'object') return;
        if (!['active', 'degraded', 'impacted', 'unknown'].includes(row.tone)) return;
        radiosondeStatus.set(model.slug, {
          tone: row.tone,
          score: String(row.score ?? '—'),
          latency: String(row.latency ?? '—'),
        });
      });
    }
  } catch { }

  function isRadiosondeShown(slug) {
    return radiosondeVisibility[slug] !== false;
  }

  function saveRadiosondeVisibility() {
    try { localStorage.setItem('lynn_rs_models', JSON.stringify(radiosondeVisibility)); } catch { }
  }

  function saveRadiosondeLatency() {
    try { localStorage.setItem('lynn_rs_latency', radiosondeShowLatency ? '1' : '0'); } catch { }
  }

  function findRadiosondeHost() {
    if (!isFullscreenRoute()) return null;
    const nodes = document.querySelectorAll(
      '.__chat_input_textarea[contenteditable="true"], [contenteditable="true"][data-placeholder="메시지 보내기"], textarea[placeholder="메시지 보내기"], .tiptap.ProseMirror, [contenteditable="true"].ProseMirror'
    );
    let composer = null;
    for (let index = nodes.length - 1; index >= 0; index -= 1) {
      const rect = nodes[index].getBoundingClientRect();
      if (rect.width >= 120 && rect.height >= 18 && rect.bottom > 0 && rect.top < window.innerHeight) {
        composer = nodes[index];
        break;
      }
    }
    if (!composer) return null;
    const direct = composer.closest('div[class*="py-4"][class*="gap-4"][class*="max-w-[768px]"]') ||
      composer.closest('div[class*="py-4"][class*="gap-4"][class*="w-[calc(100%-40px)]"]') ||
      composer.closest('div[class*="gap-4"][class*="max-w-[768px]"]') ||
      composer.closest('div[class*="gap-3"][class*="max-w-[768px]"]');
    if (direct) return direct;

    let node = composer.parentElement;
    for (let i = 0; node && i < 8; i += 1) {
      const cls = String(node.className || '');
      const rect = node.getBoundingClientRect();
      const nearBottom = rect.bottom > window.innerHeight - 24;
      const wideEnough = rect.width >= Math.min(280, window.innerWidth * 0.7);
      if (nearBottom && wideEnough && node.querySelector('button') &&
        (/gap-|py-|bottom-0|max-w-/.test(cls) || node.children.length >= 2)) {
        return node;
      }
      node = node.parentElement;
    }
    return composer.closest('form') || composer.parentElement;
  }

  function markComposerDock(host) {
    document.querySelectorAll('.lynn-composer-dock').forEach((el) => {
      if (el !== host && el !== host?.parentElement) el.classList.remove('lynn-composer-dock');
    });
    if (!(host instanceof HTMLElement)) return;
    host.classList.add('lynn-rs-host');
    let dock = host.closest('div[class*="bottom-0"]');
    if (!(dock instanceof HTMLElement) || dock === document.body) {
      const parent = host.parentElement;
      if (parent instanceof HTMLElement) {
        const rect = parent.getBoundingClientRect();
        if (rect.bottom > window.innerHeight - 12 && rect.width >= window.innerWidth * 0.85) dock = parent;
      }
    }
    if (dock instanceof HTMLElement && dock !== host) {
      dock.classList.add('lynn-composer-dock');
    } else {
      host.classList.add('lynn-composer-dock');
    }
  }

  function radiosondeTone(status) {
    const value = String(status || '').toLowerCase();
    if (value === 'operational' || value === 'active') return 'active';
    if (value === 'unstable' || value === 'degraded') return 'degraded';
    if (value === 'critical' || value === 'inactive' || value === 'impacted') return 'impacted';
    return 'unknown';
  }

  async function radiosondeFetchSimple(apiId) {
    let lastError = null;
    for (const base of RADIOSONDE_API_BASES) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch(`${base}simple/${encodeURIComponent(apiId)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(String(response.status));
        return await response.json();
      } catch (error) {
        lastError = error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError || new Error('radiosonde');
  }

  function radiosondeRowFromPayload(payload) {
    const data = payload?.data;
    if (!payload?.success || !data || typeof data !== 'object') return null;
    const latency = Number(data.latency);
    const score = Number(data.score);
    return {
      tone: radiosondeTone(data.status),
      score: Number.isFinite(score) ? String(Math.round(score)) : '—',
      latency: Number.isFinite(latency) && latency >= 0 ? `${(latency / 1000).toFixed(2)}s` : '—',
    };
  }

  function radiosondeTrackRow(track) {
    let row = track.querySelector('.lynn-rs-row');
    if (!row) {
      row = document.createElement('div');
      row.className = 'lynn-rs-row';
      track.replaceChildren(row);
    }
    return row;
  }

  function renderRadiosondeBar() {
    const track = document.querySelector('#lynn-rs .lynn-rs-track');
    if (!track) return;
    const scrollLeft = track.scrollLeft;
    const row = radiosondeTrackRow(track);
    const shown = RADIOSONDE_MODELS.filter((model) => isRadiosondeShown(model.slug));
    if (!shown.length) {
      row.textContent = '선택된 모델 없음';
      return;
    }
    const nodes = [];
    let sawEarlier = false;
    let split = false;
    shown.forEach((model) => {
      if (!split && model.slug.startsWith('gemini-') && sawEarlier) {
        const divider = document.createElement('span');
        divider.className = 'lynn-rs-split';
        divider.setAttribute('aria-hidden', 'true');
        divider.innerHTML = '<i></i>';
        nodes.push(divider);
        split = true;
      }
      sawEarlier = true;
      const status = radiosondeStatus.get(model.slug) || { tone: 'unknown', score: '—', latency: '—' };
      const item = document.createElement('span');
      item.className = `lynn-rs-item s-${status.tone}`;
      item.title = model.label;
      item.innerHTML = radiosondeShowLatency ? '<i></i><b></b><em></em><span></span>' : '<i></i><b></b><em></em>';
      item.querySelector('b').textContent = model.short;
      item.querySelector('em').textContent = status.score;
      if (radiosondeShowLatency) item.querySelector('span').textContent = status.latency;
      nodes.push(item);
    });
    row.replaceChildren(...nodes);
    track.scrollLeft = scrollLeft;
  }

  function rememberRadiosondeStatus() {
    try {
      const payload = {};
      radiosondeStatus.forEach((row, slug) => { payload[slug] = row; });
      sessionStorage.setItem('lynn_rs_cache', JSON.stringify(payload));
    } catch { }
  }

  function radiosondeHasLiveData() {
    return RADIOSONDE_MODELS.some((model) => {
      if (!isRadiosondeShown(model.slug)) return false;
      const row = radiosondeStatus.get(model.slug);
      return !!row && row.score !== '—';
    });
  }

  async function loadRadiosondeModel(model) {
    try {
      const row = radiosondeRowFromPayload(await radiosondeFetchSimple(model.slug));
      if (row) {
        radiosondeStatus.set(model.slug, row);
        rememberRadiosondeStatus();
      }
    } catch {
    }
    renderRadiosondeBar();
  }

  function kickRadiosondeAfterLoad() {
    if (!isFullscreenRoute() || radiosondeHasLiveData()) return;
    radiosondeQuickRetries = 0;
    if (radiosondeBusy) {
      radiosondeRefreshQueued = true;
      return;
    }
    refreshRadiosonde();
  }

  async function refreshRadiosonde() {
    if (!isFullscreenRoute()) return;
    if (radiosondeBusy) {
      radiosondeRefreshQueued = true;
      return;
    }
    if (!document.getElementById('lynn-rs')) return;
    const models = RADIOSONDE_MODELS.filter((model) => isRadiosondeShown(model.slug));
    if (!models.length) return;
    radiosondeLiveFetchStarted = true;
    radiosondeBusy = true;
    const button = document.querySelector('#lynn-rs .lynn-rs-refresh');
    if (button) button.disabled = true;
    try {
      await Promise.all(models.map((model) => loadRadiosondeModel(model)));
    } finally {
      radiosondeBusy = false;
      if (button) button.disabled = false;
    }
    if (radiosondeRefreshQueued) {
      radiosondeRefreshQueued = false;
      if (!radiosondeHasLiveData()) {
        refreshRadiosonde();
        return;
      }
    }
    if (radiosondeHasLiveData()) {
      radiosondeQuickRetries = 0;
    } else if (isFullscreenRoute() && radiosondeQuickRetries < 1) {
      radiosondeQuickRetries += 1;
      clearTimeout(radiosondeRetryTimer);
      radiosondeRetryTimer = setTimeout(() => {
        radiosondeRetryTimer = 0;
        refreshRadiosonde();
      }, 2000);
    }
  }

  function closeRadiosondeMenu() {
    const menu = document.getElementById('lynn-rs-menu');
    const button = document.querySelector('#lynn-rs .lynn-rs-settings');
    if (menu) menu.hidden = true;
    if (button) button.setAttribute('aria-expanded', 'false');
  }

  function positionRadiosondeMenu() {
    const menu = document.getElementById('lynn-rs-menu');
    const button = document.querySelector('#lynn-rs .lynn-rs-settings');
    if (!menu || menu.hidden || !button) return;
    const rect = button.getBoundingClientRect();
    const width = Math.min(240, window.innerWidth - 16);
    menu.style.width = `${width}px`;
    const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    menu.style.left = `${left}px`;
    menu.style.right = 'auto';
    menu.style.top = 'auto';
    menu.style.bottom = `${Math.max(8, window.innerHeight - rect.top + 6)}px`;
  }

  function ensureRadiosondeMenu() {
    let menu = document.getElementById('lynn-rs-menu');
    if (menu) return menu;
    menu = document.createElement('div');
    menu.id = 'lynn-rs-menu';
    menu.hidden = true;
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-label', '라디오존데 표시 설정');
    const scroll = document.createElement('div');
    scroll.className = 'lynn-rs-menu-scroll';
    const title = document.createElement('strong');
    title.innerHTML = '<span class="lynn-rs-title-heart lynn-rs-heart" aria-hidden="true"></span>표시할 모델';
    scroll.appendChild(title);
    const latencyButton = document.createElement('button');
    latencyButton.type = 'button';
    latencyButton.className = 'lynn-rs-latency';
    latencyButton.setAttribute('aria-pressed', radiosondeShowLatency ? 'true' : 'false');
    latencyButton.innerHTML = '<span class="lynn-rs-latency-heart lynn-rs-heart" aria-hidden="true"></span>응답 시간<span class="lynn-rs-latency-heart lynn-rs-heart" aria-hidden="true"></span>';
    latencyButton.addEventListener('click', () => {
      radiosondeShowLatency = !radiosondeShowLatency;
      latencyButton.setAttribute('aria-pressed', radiosondeShowLatency ? 'true' : 'false');
      saveRadiosondeLatency();
      renderRadiosondeBar();
    });
    scroll.appendChild(latencyButton);
    RADIOSONDE_MODELS.forEach((model) => {
      if (model.slug === 'gemini-4-argon') {
        const split = document.createElement('div');
        split.className = 'lynn-rs-menu-split';
        split.setAttribute('aria-hidden', 'true');
        split.innerHTML = '<i></i>';
        scroll.appendChild(split);
      }
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = isRadiosondeShown(model.slug);
      input.addEventListener('change', () => {
        radiosondeVisibility[model.slug] = input.checked;
        saveRadiosondeVisibility();
        renderRadiosondeBar();
        if (input.checked && !radiosondeStatus.has(model.slug)) loadRadiosondeModel(model);
      });
      const text = document.createElement('span');
      text.textContent = model.label;
      label.append(input, text);
      scroll.appendChild(label);
    });
    menu.appendChild(scroll);
    menu.addEventListener('pointerdown', (event) => event.stopPropagation());
    document.body.appendChild(menu);
    return menu;
  }

  function toggleRadiosondeMenu() {
    const menu = ensureRadiosondeMenu();
    const button = document.querySelector('#lynn-rs .lynn-rs-settings');
    const nextOpen = menu.hidden;
    menu.hidden = !nextOpen;
    if (button) button.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    if (nextOpen) positionRadiosondeMenu();
  }

  function radiosondeWheelDelta(event, size) {
    let delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (event.deltaMode === 1) delta *= 16;
    else if (event.deltaMode === 2) delta *= size || 1;
    return delta;
  }

  function bindRadiosondeTrackDrag(track) {
    if (!track) return;
    let dragging = false;
    let startX = 0;
    let startScroll = 0;
    track.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      if (track.scrollWidth <= track.clientWidth + 1) return;
      dragging = true;
      startX = event.clientX;
      startScroll = track.scrollLeft;
      track.classList.add('is-grabbing');
      track.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    track.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      track.scrollLeft = startScroll - (event.clientX - startX);
    });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      track.classList.remove('is-grabbing');
    };
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
  }

  window.addEventListener('wheel', (event) => {
    if (event.ctrlKey) return;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const menuScroll = hit && hit.closest && hit.closest('#lynn-rs-menu .lynn-rs-menu-scroll');
    if (menuScroll && menuScroll.scrollHeight > menuScroll.clientHeight + 1) {
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * menuScroll.clientHeight : event.deltaY;
      const max = menuScroll.scrollHeight - menuScroll.clientHeight;
      const next = Math.max(0, Math.min(max, menuScroll.scrollTop + delta));
      if (next === menuScroll.scrollTop) return;
      menuScroll.scrollTop = next;
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const track = document.querySelector('#lynn-rs .lynn-rs-track');
    if (!track || track.scrollWidth <= track.clientWidth + 1) return;
    const rect = track.getBoundingClientRect();
    const overTrack = event.clientX >= rect.left && event.clientX < rect.right && event.clientY >= rect.top && event.clientY < rect.bottom;
    if (!overTrack) return;
    const delta = radiosondeWheelDelta(event, track.clientWidth);
    if (!delta) return;
    const max = track.scrollWidth - track.clientWidth;
    const next = Math.max(0, Math.min(max, track.scrollLeft + delta));
    if (next === track.scrollLeft) return;
    track.scrollLeft = next;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true, passive: false });

  function ensureRadiosonde() {
    if (!isFullscreenRoute()) {
      document.getElementById('lynn-rs')?.remove();
      document.querySelectorAll('.lynn-composer-dock, .lynn-rs-host').forEach((el) => {
        el.classList.remove('lynn-composer-dock', 'lynn-rs-host');
      });
      closeRadiosondeMenu();
      return;
    }
    const host = findRadiosondeHost();
    if (!host) return;
    markComposerDock(host);
    let bar = document.getElementById('lynn-rs');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'lynn-rs';
      bar.innerHTML = '<div class="lynn-rs-track"></div><button type="button" class="lynn-rs-refresh" title="라디오존데 갱신" aria-label="라디오존데 갱신">↻</button><button type="button" class="lynn-rs-settings" title="표시할 모델" aria-label="표시할 모델" aria-expanded="false">⚙</button>';
      bar.querySelector('.lynn-rs-refresh').addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        refreshRadiosonde();
      });
      bar.querySelector('.lynn-rs-settings').addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleRadiosondeMenu();
      });
      bindRadiosondeTrackDrag(bar.querySelector('.lynn-rs-track'));
    }
    if (bar.parentElement !== host) host.appendChild(bar);
    renderRadiosondeBar();
    if (!radiosondeStarted) {
      radiosondeStarted = true;
      setInterval(() => {
        if (!document.hidden) refreshRadiosonde();
      }, 60000);
    }
    if (!radiosondeLiveFetchStarted) refreshRadiosonde();
  }

  window.addEventListener('pageshow', kickRadiosondeAfterLoad);
  if (document.readyState === 'complete') kickRadiosondeAfterLoad();
  else window.addEventListener('load', kickRadiosondeAfterLoad);

  function composerRoot() {
    const editable = findChatComposerEditable();
    if (!editable) return null;
    let node = editable;
    for (let i = 0; i < 8 && node.parentElement; i += 1) {
      node = node.parentElement;
      if (node.querySelector('button[aria-label*="단축어"]')) return node;
      if ([...node.querySelectorAll('button')].some((button) => String(button.innerText || '').includes('추천답변'))) return node;
    }
    return editable.closest('form') || editable.parentElement;
  }

  function composerControlBlob(element) {
    return `${element.getAttribute('aria-label') || ''} ${element.getAttribute('title') || ''} ${element.textContent || ''}`.replace(/\s+/g, '');
  }

  function isOwnComposerControl(element) {
    return element.id === ID.fullscreenButton || element.id === ID.gear || element.id === ID.bottomModelButton || element.id === 'lynn-cbe-launch';
  }

  function hasComposerIcon(element, pathStart) {
    return [...element.querySelectorAll('svg path')].some((path) => String(path.getAttribute('d') || '').startsWith(pathStart));
  }

  function isStarComposerControl(element) {
    const text = String(element.textContent || '').replace(/\s+/g, '');
    return text === '*' || text === '＊' || text === '✱' || hasComposerIcon(element, 'm12.8 10.62');
  }

  function isSlashComposerControl(element) {
    const label = `${element.getAttribute('aria-label') || ''} ${element.getAttribute('title') || ''}`;
    const text = String(element.textContent || '').replace(/\s+/g, '');
    return label.includes('단축어') || text === '/' || text === '／';
  }

  function isRecommendComposerControl(element) {
    if (isStarComposerControl(element) || isSlashComposerControl(element)) return false;
    if (element.dataset.lynnRecommend === '1') return true;
    if (hasComposerIcon(element, 'm13.8 2.58')) {
      element.dataset.lynnRecommend = '1';
      return true;
    }
    const blob = composerControlBlob(element);
    if (!blob.includes('추천답변') || blob.length > 40) return false;
    element.dataset.lynnRecommend = '1';
    return true;
  }

  function applyRecommendVisibility(element) {
    element.dataset.lynnRecommend = '1';
    element.classList.toggle('lynn-hide-composer-control', !recommendReplyVisible);
    element.classList.toggle('lynn-pink-composer-icon', recommendReplyVisible);
  }

  function isRoundComposerIcon(element) {
    if (!(element instanceof HTMLElement)) return false;
    if (isOwnComposerControl(element)) return false;
    if (element.closest('#crack-pure-send-left-group, #crack-ai-panel, #crack-history-widget, [data-message-group-id], [role="dialog"], [role="menu"], [role="listbox"]')) return false;
    if (String(element.id || '').startsWith('crack-')) return false;
    if (!element.querySelector('svg')) return false;
    const text = String(element.innerText || '').replace(/\s+/g, '');
    if (text.length > 3) return false;
    if (element === findBottomSendButton() || isChatComposerSendButton(element)) return false;
    const cls = String(element.className || '');
    if (cls.includes('rounded-full')) return true;
    return false;
  }

  function syncComposerControls() {
    const roots = new Set();
    const root = composerRoot();
    if (root) roots.add(root);
    const sendButton = findBottomSendButton();
    let sendScope = sendButton?.parentElement || null;
    for (let i = 0; i < 4 && sendScope; i += 1) {
      roots.add(sendScope);
      sendScope = sendScope.parentElement;
    }
    if (!roots.size) return;
    roots.forEach((scope) => scope.querySelectorAll('button, [role="button"]').forEach((element) => {
      if (!(element instanceof HTMLElement)) return;
      if (element.closest(`#${ID.panel}, #${ID.root}, #${ID.bottomModelPopup}, #lynn-cbe-overlay, #lynn-cbe-panel, #crack-pure-send-left-group, #crack-ai-panel`)) return;
      if (String(element.id || '').startsWith('crack-')) return;
      if (isOwnComposerControl(element)) return;
      if (isRecommendComposerControl(element)) {
        applyRecommendVisibility(element);
        return;
      }
      if (!isStarComposerControl(element) && !isSlashComposerControl(element)) {
        if (isRoundComposerIcon(element)) element.classList.add('lynn-pink-composer-icon');
        return;
      }
      element.classList.remove('lynn-hide-composer-control');
      element.classList.add('lynn-pink-composer-icon');
    }));
    syncSuggestedReplies();
  }

  function syncSuggestedReplies() {
    document.querySelectorAll('button[aria-label="답변 수정"]').forEach((edit) => {
      if (!(edit instanceof HTMLElement) || edit.closest('[data-message-group-id]')) return;
      edit.classList.add('lynn-suggest-edit');
      const row = edit.parentElement;
      if (!row) return;
      row.querySelectorAll('button').forEach((button) => {
        if (button === edit) return;
        if (String(button.textContent || '').trim().length < 8) return;
        button.classList.add('lynn-suggest-chip');
      });
    });
  }

  function tagMemoryToast(node) {
    const el = node?.nodeType === 3 ? node.parentElement : node;
    if (!(el instanceof Element) || el.closest('[id^="lynn-"]')) return;
    if (!(el.textContent || '').includes('요약 메모리 업데이트 완료')) return;
    const nodes = [el, ...el.querySelectorAll('*')];
    let best = null;
    for (const item of nodes) {
      if (!(item instanceof HTMLElement)) continue;
      const text = String(item.innerText || '').replace(/\s+/g, ' ').trim();
      if (text !== '요약 메모리 업데이트 완료') continue;
      if (!best || best.contains(item)) best = item;
    }
    if (!best || best.classList.contains('lynn-memory-toast')) return;
    const parent = best.parentElement;
    const parentText = parent ? String(parent.innerText || '').replace(/\s+/g, ' ').trim() : '';
    const target = parent && parentText === '요약 메모리 업데이트 완료' && !parent.closest('[id^="lynn-"]')
      ? parent
      : best;
    target.classList.add('lynn-memory-toast');
  }

  function hideMemoryProAd(dialog) {
    if (!(dialog instanceof HTMLElement) || !(dialog.textContent || '').includes('메모리 PRO')) return;
    const walker = document.createTreeWalker(dialog, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!(node.textContent || '').includes('메모리 PRO')) continue;
      let el = node.parentElement;
      if (!el) return;
      while (el.parentElement && el.parentElement !== dialog && !(el.parentElement.textContent || '').includes('장기 기억')) el = el.parentElement;
      if (el !== dialog) {
        el.classList.add('lynn-hide-memory-pro');
        el.dataset.lynnHideMemoryPro = '1';
        el.style.setProperty('display', 'none', 'important');
      }
      return;
    }
  }

  function tagRequiredStars(root) {
    if (!(root instanceof Element)) return;
    root.querySelectorAll('span, sup, i, em, label').forEach((el) => {
      if (!(el instanceof HTMLElement) || el.children.length) return;
      const text = (el.textContent || '').trim();
      if (text !== '*' && text !== '※' && text !== '＊') return;
      el.classList.add('lynn-required-star');
    });
  }

  function tagCurrentBadges(root = document) {
    if (!isActiveChatRoute()) return;
    const scope = root instanceof Element ? root : document;
    const nodes = [];
    if (scope instanceof HTMLElement) nodes.push(scope);
    scope.querySelectorAll?.('span, p, div, button, a').forEach((el) => nodes.push(el));
    nodes.forEach((el) => {
      if (!(el instanceof HTMLElement) || el.classList.contains('lynn-current-badge')) return;
      if ((el.innerText || '').replace(/\s+/g, '') !== '현재') return;
      if (el.querySelector('button, a, input, textarea')) return;
      const parent = el.parentElement;
      if (parent && parent !== scope && (parent.innerText || '').replace(/\s+/g, '') === '현재') return;
      el.classList.add('lynn-current-badge');
      el.title = '현재 사용 중';
    });
  }

  function isCrackerBalanceIcon(svg) {
    let node = svg.parentElement;
    for (let i = 0; i < 4 && node; i += 1) {
      const text = String(node.innerText || '').replace(/\s+/g, ' ').trim();
      if (text.length > 0 && text.length < 24 && /\d[\d,]{3,}/.test(text) && !/[가-힣]{2,}/.test(text)) return true;
      node = node.parentElement;
    }
    return false;
  }

  function isFirefoxMobile() {
    const ua = navigator.userAgent || '';
    return /Firefox\/|FxiOS\//.test(ua) && /Mobile|Android|iPhone|iPad|iPod/i.test(ua);
  }

  function containsChatSurface(node) {
    return !!node.querySelector('[data-message-group-id], .__chat_input_textarea, .ProseMirror, .tiptap');
  }

  function isRightSidebar(node) {
    if (!(node instanceof HTMLElement)) return false;
    const rect = node.getBoundingClientRect();
    const viewWidth = window.innerWidth || document.documentElement.clientWidth || 0;
    if (!viewWidth || rect.width < 160 || rect.height < 160) return false;
    if (isFirefoxMobile()) return !containsChatSurface(node);
    if (rect.width > viewWidth * 0.62) return false;
    if (rect.left < viewWidth * 0.35) return false;
    return true;
  }

  function findSettingsDrawer() {
    let best = null;
    for (const el of document.querySelectorAll('span, p')) {
      if (!(el instanceof HTMLElement) || el.closest('[id^="lynn-"]')) continue;
      const own = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (own !== '상황 이미지 보기' && own !== '유저 사칭 방지') continue;
      let node = el;
      for (let i = 0; i < 14 && node.parentElement; i += 1) {
        node = node.parentElement;
        if (node === document.body || node === document.documentElement || String(node.id || '').startsWith('lynn-')) break;
        const text = String(node.textContent || '').replace(/\s+/g, '');
        if (text.length > 7000) break;
        if (!text.includes('상황이미지보기') || !(text.includes('나의크래커') || text.includes('전체설정') || text.includes('유저사칭방지'))) continue;
        if (!isRightSidebar(node)) continue;
        best = node;
        if (isFirefoxMobile()) break;
      }
      if (best) break;
    }
    return isFirefoxMobile() && best ? firefoxDrawerFrame(best) : best;
  }

  function firefoxDrawerFrame(node) {
    let frame = node;
    let parent = node.parentElement;
    const viewWidth = window.innerWidth || document.documentElement.clientWidth || 0;
    const viewHeight = window.innerHeight || document.documentElement.clientHeight || 0;
    for (let i = 0; i < 8 && parent && parent !== document.body && parent !== document.documentElement; i += 1) {
      if (containsChatSurface(parent)) break;
      const box = parent.getBoundingClientRect();
      const frameBox = frame.getBoundingClientRect();
      if (box.width < 160 || box.height < 160) break;
      if (box.left < viewWidth * 0.12 && box.width > viewWidth * 0.9) break;
      const style = getComputedStyle(parent);
      const pinned = style.position === 'fixed' || style.position === 'absolute' || style.position === 'sticky';
      const sidebarShaped = box.left > viewWidth * 0.18 && box.width < viewWidth * 0.92;
      if (pinned && sidebarShaped && box.height >= viewHeight * 0.72) return parent;
      if (box.height > frameBox.height + 8 && box.width <= frameBox.width + 28) frame = parent;
      parent = parent.parentElement;
    }
    return frame;
  }

  const SECTION_HEARTS = new Set(['채팅방설정', '스토리고급설정', '전체설정', '업데이트정보', '시작설정', '나의크래커']);

  function tagSectionHearts(root) {
    if (!(root instanceof Element)) return;
    root.querySelectorAll('span, p, h1, h2, h3, h4, div, button, a').forEach((el) => {
      if (!(el instanceof HTMLElement) || el.children.length || el.closest('[id^="lynn-"]')) return;
      const label = (el.textContent || '').replace(/\s+/g, '');
      if (!SECTION_HEARTS.has(label)) return;
      el.classList.add('lynn-section-heart');
    });
  }

  function paintDrawerIcons(root, keepIconFn) {
    if (!(root instanceof HTMLElement)) return;
    root.querySelectorAll('svg').forEach((svg) => {
      if (!(svg instanceof SVGElement)) return;
      if (svg.classList.contains('crd-mark') || svg.closest('[data-crd-menu-launcher], #crd-root')) {
        svg.classList.remove('lynn-pink-menu-icon');
        svg.classList.add('lynn-keep-color');
        clearMenuIconPaint(svg);
        return;
      }
      if ((typeof keepIconFn === 'function' && keepIconFn(svg)) || isCrackerBalanceIcon(svg)) {
        svg.classList.remove('lynn-pink-menu-icon');
        svg.classList.add('lynn-keep-color');
        clearMenuIconPaint(svg);
        return;
      }
      if (svg.classList.contains('lynn-keep-color')) {
        clearMenuIconPaint(svg);
        return;
      }
      svg.classList.add('lynn-pink-menu-icon');
      clearMenuIconPaint(svg);
    });
  }

  function isProfileBalanceIcon(svg) {
    if (isCrackerBalanceIcon(svg)) return true;
    let node = svg.parentElement;
    for (let i = 0; i < 6 && node; i += 1) {
      const text = String(node.innerText || '').replace(/\s+/g, '');
      if (text.includes('내수익') || (text.includes('충전') && /\d/.test(text))) return true;
      node = node.parentElement;
    }
    return false;
  }

  function isProfileMenuShell(el) {
    if (!(el instanceof HTMLElement) || el.getAttribute('role') !== 'dialog') return false;
    const cls = typeof el.className === 'string' ? el.className : String(el.getAttribute('class') || '');
    return cls.includes('bg-sidebar') && (cls.includes('w-[320px]') || cls.includes('max-h-[700px]'));
  }

  function findProfileMenuShell() {
    return document.querySelector(
      '[role="dialog"][class~="bg-sidebar"][class*="w-[320px]"], [role="dialog"][class~="bg-sidebar"][class*="max-h-[700px]"], .lynn-profile-menu'
    );
  }

  function findProfileMenu() {
    const structural = findProfileMenuShell();
    if (structural instanceof HTMLElement) {
      return isFirefoxMobile() ? firefoxDrawerFrame(structural) : structural;
    }
    let best = null;
    let bestScore = 0;
    for (const el of document.querySelectorAll('span, p, div')) {
      if (!(el instanceof HTMLElement) || el.closest('[id^="lynn-"]')) continue;
      const own = String(el.textContent || '').replace(/\s+/g, '').trim();
      if (own !== '내수익' && own !== '활동' && own !== '충전') continue;
      let node = el;
      for (let i = 0; i < 12 && node.parentElement; i += 1) {
        node = node.parentElement;
        if (node === document.body || node === document.documentElement || String(node.id || '').startsWith('lynn-')) break;
        if (containsChatSurface(node)) break;
        const text = String(node.textContent || '').replace(/\s+/g, '');
        if (text.length > 9000) break;
        const hasEarnings = text.includes('내수익');
        const hasFollow = text.includes('팔로워') || text.includes('팔로잉');
        const hasActivity = text.includes('활동') && (text.includes('좋아요목록') || text.includes('차단관리') || text.includes('구독함'));
        const hasCharge = text.includes('충전');
        if (!(hasEarnings && hasFollow && (hasActivity || hasCharge))) continue;
        if (!isRightSidebar(node) && !(isFirefoxMobile() && !containsChatSurface(node))) continue;
        const box = node.getBoundingClientRect();
        const score = (hasEarnings ? 3 : 0) + (hasFollow ? 3 : 0) + (hasActivity ? 2 : 0) + (hasCharge ? 1 : 0) + Math.min(4, Math.floor(box.height / 180));
        if (score > bestScore) {
          best = node;
          bestScore = score;
        }
      }
    }
    return isFirefoxMobile() && best ? firefoxDrawerFrame(best) : best;
  }

  function tagProfileMenuCards(menu) {
    if (!(menu instanceof HTMLElement)) return;
    menu.querySelectorAll('div, section, article').forEach((el) => {
      if (!(el instanceof HTMLElement) || el === menu) return;
      const cls = String(el.className || '');
      if (!(cls.includes('rounded') && (cls.includes('bg-') || cls.includes('border') || cls.includes('popover')))) return;
      const text = (el.innerText || '').replace(/\s+/g, '');
      const box = el.getBoundingClientRect();
      if (box.height < 48 || box.height > 280 || box.width < 140) return;
      const profileCard = (text.includes('팔로워') || text.includes('팔로잉')) && (text.includes('충전') || /\d/.test(text));
      const earnCard = text.includes('내수익') && text.length < 48;
      if (!profileCard && !earnCard) return;
      el.classList.add('lynn-profile-card', 'lynn-keep-original');
    });
    menu.querySelectorAll('button, a, [role="button"]').forEach((el) => {
      if (!(el instanceof HTMLElement)) return;
      if ((el.innerText || '').replace(/\s+/g, '') !== '충전') return;
      el.classList.add('lynn-profile-charge', 'lynn-keep-original');
    });
  }

  function tagProfileMenu() {
    if (!isActiveChatRoute()) return;
    const menu = findProfileMenu();
    document.querySelectorAll('.lynn-profile-menu').forEach((node) => {
      if (node !== menu) {
        node.classList.remove('lynn-profile-menu');
        node.querySelectorAll('.lynn-profile-card, .lynn-profile-charge').forEach((el) => {
          el.classList.remove('lynn-profile-card', 'lynn-profile-charge');
        });
      }
    });
    if (!(menu instanceof HTMLElement)) return;
    menu.classList.add('lynn-profile-menu');
    tagSectionHearts(menu);
    tagProfileMenuCards(menu);
    paintDrawerIcons(menu, isProfileBalanceIcon);
  }

  function stampProfileMenuShell(node) {
    if (!(node instanceof Element)) return false;
    let stamped = false;
    const stamp = (el) => {
      if (!(el instanceof HTMLElement) || !isProfileMenuShell(el)) return;
      el.classList.add('lynn-profile-menu');
      stamped = true;
    };
    stamp(node);
    if (node.querySelectorAll) {
      node.querySelectorAll('[role="dialog"][class~="bg-sidebar"]').forEach(stamp);
    }
    const host = node.closest?.('[role="dialog"]');
    if (host) stamp(host);
    return stamped;
  }

  function isAlarmPanelShell(el) {
    if (!(el instanceof HTMLElement)) return false;
    if (el.classList.contains('lynn-alarm-panel')) return true;
    if (el.getAttribute('width') === '375px' && el.getAttribute('height') === '700px' && el.querySelector?.('[role="tablist"]')) return true;
    return false;
  }

  function tagAlarmPanel(panel) {
    if (!(panel instanceof HTMLElement)) return;
    panel.classList.add('lynn-alarm-panel');
    panel.querySelectorAll('[role="tab"]').forEach((tab) => {
      if (!(tab instanceof HTMLElement)) return;
      tab.classList.add('lynn-alarm-tab');
      const on = tab.getAttribute('data-state') === 'active' || tab.getAttribute('aria-selected') === 'true';
      tab.classList.toggle('lynn-alarm-tab-on', on);
    });
  }

  function tagAlarmPanels(scope) {
    if (!isActiveChatRoute()) return;

    document.querySelectorAll('div[width="375px"][height="700px"]').forEach((el) => {
      if (el.querySelector('[role="tablist"]')) tagAlarmPanel(el);
    });
    if (!(scope instanceof Element) || scope === document.body || scope === document.documentElement) return;
    if (isAlarmPanelShell(scope)) tagAlarmPanel(scope);
    scope.querySelectorAll?.('div[width="375px"][height="700px"]').forEach((el) => {
      if (el.querySelector('[role="tablist"]')) tagAlarmPanel(el);
    });
  }

  function stampAlarmPanelShell(node) {
    if (!(node instanceof Element)) return false;
    let stamped = false;
    const stamp = (el) => {
      if (!(el instanceof HTMLElement) || !isAlarmPanelShell(el)) return;
      tagAlarmPanel(el);
      stamped = true;
    };
    stamp(node);
    node.querySelectorAll?.('div[width="375px"][height="700px"]').forEach(stamp);
    const host = node.closest?.('div[width="375px"][height="700px"]');
    if (host) stamp(host);
    return stamped;
  }

  function tagSettingsDrawer() {
    if (!isActiveChatRoute()) return;
    const drawer = findSettingsDrawer();
    document.querySelectorAll('.lynn-settings-drawer').forEach((node) => {
      if (node !== drawer) node.classList.remove('lynn-settings-drawer');
    });
    if (!(drawer instanceof HTMLElement)) return;
    drawer.classList.add('lynn-settings-drawer');
    tagSectionHearts(drawer);
    paintDrawerIcons(drawer);
  }

  function nodeLooksLikeSettingsDrawer(node) {
    if (!(node instanceof Element) && node?.nodeType !== 3) return false;
    const text = String((node.nodeType === 3 ? node.parentElement : node)?.textContent || '').replace(/\s+/g, '');
    if (text.length < 12 || text.length > 9000) return false;
    return text.includes('상황이미지보기') || text.includes('유저사칭방지') ||
      (text.includes('전체설정') && text.includes('나의크래커'));
  }

  function stampSettingsDrawerShell(node) {
    if (!nodeLooksLikeSettingsDrawer(node)) return false;
    const before = document.querySelector('.lynn-settings-drawer');
    tagSettingsDrawer();
    const after = document.querySelector('.lynn-settings-drawer');
    return !!after && after !== before || !!after;
  }

  function menuIconShapes(svg) {
    return svg.querySelectorAll('path, circle, rect, line, polygon, polyline');
  }

  function clearMenuIconPaint(svg) {
    svg.style.removeProperty('color');
    svg.style.removeProperty('fill');
    menuIconShapes(svg).forEach((shape) => shape.style.removeProperty('fill'));
  }

  function isLynnUserMessageGroup(group) {
    if (!(group instanceof HTMLElement)) return false;
    return !!group.querySelector(
      'div.relative.mb-5.w-full.items-end, div.relative.mb-5.items-end, div[class*="border-y"][class*="py-5"]'
    );
  }

  function countLynnChars(text) {
    let count = 0;
    for (const _ of String(text || '')) count += 1;
    return count;
  }

  // Visible-output estimate only. Thinking/context are excluded.
  // Hangul/CJK ~1 token/char, Latin/other ~4 chars/token.
  function estimateLynnOutputTokens(text) {
    let weight = 0;
    for (const ch of String(text || '')) {
      const code = ch.codePointAt(0) || 0;
      if (ch === ' ' || ch === '\n' || ch === '\t') {
        weight += 0.25;
        continue;
      }
      const isCjk =
        (code >= 0xac00 && code <= 0xd7a3) ||
        (code >= 0x1100 && code <= 0x11ff) ||
        (code >= 0x3130 && code <= 0x318f) ||
        (code >= 0x3040 && code <= 0x30ff) ||
        (code >= 0x3400 && code <= 0x4dbf) ||
        (code >= 0x4e00 && code <= 0x9fff) ||
        (code >= 0xf900 && code <= 0xfaff);
      weight += isCjk ? 1 : 0.25;
    }
    return Math.max(1, Math.round(weight));
  }

  function formatLynnCharCount(count, tokens) {
    const chars = `${Number(count).toLocaleString('ko-KR')}자`;
    if (!(typeof tokens === 'number' && Number.isFinite(tokens) && tokens > 0)) return chars;
    return `${chars} · ≈${Number(tokens).toLocaleString('ko-KR')}토큰`;
  }

  function getLynnAiMessageText(group) {
    if (!(group instanceof HTMLElement)) return '';
    const content =
      group.querySelector('.wrtn-markdown, [class*="wrtn-markdown"], .markdown-body, .prose') ||
      null;
    const root = content instanceof HTMLElement ? content : group;
    const clone = root.cloneNode(true);
    if (!(clone instanceof HTMLElement)) return '';
    clone.querySelectorAll(
      'button, textarea, input, select, script, style, svg, video, audio, [role="button"], [role="menu"], [contenteditable="true"], .lynn-ai-char-badge, .cmu-message-badge, .cac-answer-cost, .cmi-model-slot, .cmi-model-badge'
    ).forEach((el) => el.remove());
    return String(clone.innerText || '')
      .replace(/\r\n?/g, '\n')
      .replace(/\u00a0/g, ' ')
      .replace(/[\u200b\ufeff]/g, '')
      .trim();
  }

  function findLynnAiCharAnchor(group) {
    if (!(group instanceof HTMLElement)) return { anchor: null, placement: 'fallback' };
    const buttons = Array.from(group.querySelectorAll('button'));
    const option = group.querySelector('button[aria-label="메시지 옵션"]');
    const optionWrap = option?.closest('.dropdown-button') || option || null;
    const compare = buttons.find((btn) => /^\s*\d+\s*\/\s*\d+\s*$/.test(String(btn.textContent || ''))) || null;
    if (compare) return { anchor: compare, placement: 'compare-left' };
    const reroll = buttons.find((btn) => {
      if (!btn || btn === compare || btn === option || btn.closest('.dropdown-button')) return false;
      const html = btn.innerHTML || '';
      return html.includes('M3.8 12') || html.includes('A9.8 9.8') || /viewBox="0 0 24 24"[\s\S]*?M3\.8\s+12/.test(html);
    }) || null;
    if (reroll) return { anchor: reroll, placement: 'reroll-left' };
    if (optionWrap) return { anchor: optionWrap, placement: 'option-left' };
    return { anchor: null, placement: 'fallback' };
  }

  function ensureLynnAiCharBadge(group) {
    let badge = group.querySelector('.lynn-ai-char-badge');
    if (!(badge instanceof HTMLElement)) {
      badge = document.createElement('span');
      badge.className = 'lynn-ai-char-badge';
      badge.setAttribute('aria-label', 'AI 글자수 · 출력 토큰 추정');
    }
    const { anchor, placement } = findLynnAiCharAnchor(group);
    if (anchor?.parentElement) {
      if (badge.parentElement !== anchor.parentElement || badge.nextElementSibling !== anchor) {
        anchor.parentElement.insertBefore(badge, anchor);
      }
      badge.dataset.placement = placement;
    } else if (badge.parentElement !== group) {
      group.appendChild(badge);
      badge.dataset.placement = 'fallback';
    }
    return badge;
  }

  function setLynnAiCharBadge(group) {
    if (!(group instanceof HTMLElement) || isLynnUserMessageGroup(group)) {
      group?.querySelector?.('.lynn-ai-char-badge')?.remove();
      return;
    }
    const text = getLynnAiMessageText(group);
    const count = countLynnChars(text);
    if (!count) {
      group.querySelector('.lynn-ai-char-badge')?.remove();
      return;
    }
    const tokens = estimateLynnOutputTokens(text);
    const badge = ensureLynnAiCharBadge(group);
    const label = formatLynnCharCount(count, tokens);
    if (badge.textContent !== label) badge.textContent = label;
    badge.title = `보이는 AI 답변 기준 · ${label}\nthinking/컨텍스트 제외 · 토크나이저 근사치`;
  }

  function cleanupLynnAiCharBadges() {
    document.querySelectorAll('.lynn-ai-char-badge').forEach((el) => el.remove());
  }

  function syncLynnAiCharBadges() {
    aiCharCountSyncRaf = 0;
    if (!aiCharCountEnabled || !isActiveChatRoute()) {
      cleanupLynnAiCharBadges();
      return;
    }
    document.querySelectorAll('div[data-message-group-id]').forEach((group) => {
      try {
        setLynnAiCharBadge(group);
      } catch (_) {
      }
    });
  }

  function scheduleLynnAiCharBadges() {
    if (aiCharCountSyncRaf) return;
    aiCharCountSyncRaf = requestAnimationFrame(syncLynnAiCharBadges);
  }

  function applyLynnFeatures() {
    ensureFullscreenButton();
    bindOfficialModelRegistryScan();
    syncChatModelRegistryFromOfficialMenu();
    ensureBottomModelPicker();
    ensureRadiosonde();
    syncOfficialModelVisibility();
    applyEmptySendGuardState();
    applyChromeHover();
    applySearchAutofillGuard();
    applyLineBreakOptimize();
    syncQuietBars();
    syncComposerControls();
    markComposerShell();
    scheduleLynnAiCharBadges();
    window.LynnLogTools?.syncButton?.();
  }

  let featureRetryCount = 0;
  function featuresNeedRetry() {
    if (!isActiveChatRoute()) return false;

    if (!document.querySelector('.__chat_input_textarea, .ProseMirror, .tiptap')) return true;
    if (modelBubbleEnabled && !document.getElementById(ID.bottomModelButton) && document.querySelector('button[aria-label*="단축어"], button[aria-label*="보내기"]')) return true;
    if (fullscreenEnabled && isFullscreenRoute() && !document.getElementById(ID.fullscreenButton) && document.querySelector('button[aria-label*="단축어"]')) return true;
    return false;
  }

  function init() {
    syncChatScope();
    ensurePanel();
    ensureGear();
    applyLynnFeatures();
  }

  function runInit() {
    lastInitRun = performance.now();
    try {
      init();
    } catch (error) {
      console.warn('[Lynn] init', error);
    }
  }

  function scheduleInit() {
    const elapsed = performance.now() - lastInitRun;
    const delay = elapsed >= 320 ? 0 : 320 - elapsed;
    initScheduled = true;
    clearTimeout(initThrottleTimer);
    initThrottleTimer = setTimeout(() => {
      initThrottleTimer = null;
      requestAnimationFrame(() => {
        initScheduled = false;
        runInit();
      });
    }, delay);
  }

  let featureApplyTimer = 0;
  function scheduleFeatureApply() {
    if (featureApplyTimer) return;
    featureApplyTimer = setTimeout(() => {
      featureApplyTimer = 0;
      requestAnimationFrame(() => {
        try {
          ensureGear();
          ensurePanel();
          applyLynnFeatures();
          scheduleThemePaint(null, { deep: false });

          if (featuresNeedRetry() && featureRetryCount < 25) {
            featureRetryCount += 1;
            scheduleInit();
          } else if (!featuresNeedRetry()) {
            featureRetryCount = 0;
          }
        } catch (error) {
          console.warn('[Lynn] features', error);
        }
      });
    }, 160);
  }

  let chromeAliveTimer = 0;
  function ensureChromeAlive() {
    if (chromeAliveTimer) return;
    chromeAliveTimer = setTimeout(() => {
      chromeAliveTimer = 0;
      try {
        ensureGear();
        ensurePanel();
        scheduleFeatureApply();
      } catch (error) {
        console.warn('[Lynn] chrome', error);
      }
    }, 240);
  }

  function paintThemeNow(root, opts = {}) {
    if (!isActiveChatRoute()) return;
    const deep = opts.deep === true;
    try {

      if (deep) {
        tagSettingsDrawer();
        tagProfileMenu();
      } else {
        const shell = findProfileMenuShell();
        if (shell instanceof HTMLElement) {
          shell.classList.add('lynn-profile-menu');
          tagSectionHearts(shell);
          tagProfileMenuCards(shell);
          paintDrawerIcons(shell, isProfileBalanceIcon);
        }
      }
      tagAlarmPanels(root);
      const scope = root instanceof Element ? root : null;
      if (!scope || scope === document.body || scope === document.documentElement) return;
      const dialogs = new Set();
      if (scope.matches?.('[role="dialog"], [role="alertdialog"]')) dialogs.add(scope);
      scope.querySelectorAll?.('[role="dialog"], [role="alertdialog"]').forEach((el) => dialogs.add(el));
      const hostDialog = scope.closest?.('[role="dialog"], [role="alertdialog"]');
      if (hostDialog) dialogs.add(hostDialog);
      dialogs.forEach((dialog) => {
        if (!(dialog instanceof HTMLElement) || dialog.classList.contains('lynn-story-info')) return;
        if ((dialog.textContent || '').includes('메모리 PRO')) hideMemoryProAd(dialog);
        if ((dialog.textContent || '').includes('스토리정보')) {
          dialog.classList.add('lynn-story-info');
          dialog.classList.remove('lynn-pink-sheet');
          return;
        }
        tagCurrentBadges(dialog);
        tagRequiredStars(dialog);
      });
    } catch (error) {
      console.warn('[Lynn] paint', error);
    }
  }

  let themePaintTimer = 0;
  let themePaintRoot = null;
  let themePaintDeep = false;
  function scheduleThemePaint(root, opts = {}) {
    if (root instanceof Element) themePaintRoot = root;
    if (opts.deep) themePaintDeep = true;
    if (themePaintTimer) return;
    themePaintTimer = requestAnimationFrame(() => {
      themePaintTimer = 0;
      const nextRoot = themePaintRoot;
      const deep = themePaintDeep;
      themePaintRoot = null;
      themePaintDeep = false;
      paintThemeNow(nextRoot, { deep });
    });
  }

  function scheduleDrawerTheme() {

    paintThemeNow(undefined, { deep: true });
    queueMicrotask(() => paintThemeNow(undefined, { deep: true }));

    if (isFirefoxMobile()) {
      setTimeout(() => paintThemeNow(undefined, { deep: true }), 0);
      setTimeout(() => paintThemeNow(undefined, { deep: true }), 48);
    }
  }

  function bindGlobal() {
    if (document.documentElement.dataset.lynnBound === '1') return;
    document.documentElement.dataset.lynnBound = '1';

    document.addEventListener('pointerdown', (event) => {
      guardEmptyComposerSendEvent(event);
      const openChrome = event.target?.closest?.(
        'button[aria-label="사이드 패널 열기"], button[aria-label="사이드 패널 닫기"], button[aria-label="사이드바 접기"], button[aria-label="사이드바 펼치기"], [data-lynn-bar="header"] img, [data-lynn-bar="header"] button, button[aria-label*="프로필"], img[alt*="프로필"]'
      );
      if (openChrome) scheduleDrawerTheme();
    }, true);
    document.addEventListener('mousedown', guardEmptyComposerSendEvent, true);
    document.addEventListener('click', (event) => {
      const openChrome = event.target?.closest?.('button[aria-label="사이드 패널 열기"], button[aria-label="사이드 패널 닫기"], button[aria-label="사이드바 접기"], button[aria-label="사이드바 펼치기"], [data-lynn-bar="header"] img, [data-lynn-bar="header"] button');
      if (openChrome) scheduleDrawerTheme();
      guardEmptyComposerSendEvent(event);
      if (event.defaultPrevented) return;
      const popup = document.getElementById(ID.bottomModelPopup);
      const modelButton = event.target.closest?.(`#${ID.bottomModelButton}`);
      if (event.isTrusted && !syncingOfficialModelInfo && isBottomModelPopupOpen() && popup && !popup.contains(event.target) && !modelButton) {
        closeBottomModelPopup();
      }
      const radiosondeMenu = document.getElementById('lynn-rs-menu');
      const radiosondeSettings = event.target.closest?.('.lynn-rs-settings');
      if (radiosondeMenu && !radiosondeMenu.hidden && !radiosondeMenu.contains(event.target) && !radiosondeSettings) {
        closeRadiosondeMenu();
      }
    }, true);
    document.addEventListener('input', (event) => {
      if (isChatComposerTarget(event.target)) scheduleEmptySendGuardUiUpdate();
    }, true);
    document.addEventListener('keyup', (event) => {
      if (isChatComposerTarget(event.target)) scheduleEmptySendGuardUiUpdate();
    }, true);
    document.addEventListener('keydown', (event) => {
      guardEmptyComposerEnterEvent(event);
      if (event.defaultPrevented || event.key !== 'Escape') return;
      const logOverlay = document.getElementById('lynn-cbe-overlay');
      if (logOverlay && logOverlay.style.display === 'flex') return;
      closeBottomModelPopup({ closeOriginal: false });
      closeRadiosondeMenu();
      setPanelOpen(false);
    }, true);
    document.addEventListener('fullscreenchange', () => {
      updateFullscreenButtonUi();
      syncFullscreenKeyboard();
    });
    bindFullscreenKeyboard();
    window.addEventListener('resize', () => {
      cachedHeader = null;
      applyChromeHover();
      ensureGear();
      if (panelOpen) positionSettingsPanel();
      if (isBottomModelPopupOpen()) positionBottomModelPopup(document.getElementById(ID.bottomModelButton));
      positionRadiosondeMenu();
    });
  }

  let lastObservedPath = location.pathname;
  function observe() {
    const observer = new MutationObserver((mutations) => {
      const pathChanged = location.pathname !== lastObservedPath;
      if (pathChanged) {
        lastObservedPath = location.pathname;
        featureRetryCount = 0;
      }
      const composer = cachedComposerEditable?.isConnected ? cachedComposerEditable : null;
      const onlyComposer = !pathChanged && !!composer && mutations.length > 0 && mutations.every((mutation) =>
        mutation.type === 'childList' &&
        (mutation.target === composer || composer.contains(mutation.target))
      );
      syncChatScope();
      if (onlyComposer) {
        if (emptySendGuard) scheduleEmptySendGuardUiUpdate();
        return;
      }
      let needsStoryInfo = false;
      let needsMemoryToast = false;
      let needsThemePaint = false;
      let needsDeepDrawers = false;
      let paintRoot = null;
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== 1 && node.nodeType !== 3) continue;
          const el = node.nodeType === 1 ? node : node.parentElement;

          const text = (node.nodeType === 3
            ? (node.textContent || '')
            : (el instanceof Element && (el.childElementCount || 0) <= 3 ? (el.textContent || '') : '')
          ).slice(0, 240);
          if (!needsMemoryToast && text.includes('요약 메모리 업데이트 완료')) needsMemoryToast = true;
          if (!needsStoryInfo && text.includes('스토리정보')) needsStoryInfo = true;
          if (el instanceof Element) {
            if (stampProfileMenuShell(el) || stampAlarmPanelShell(el) || stampSettingsDrawerShell(el)) {
              needsThemePaint = true;
              needsDeepDrawers = true;
              paintRoot = el;
            } else if (
              el.matches?.('[role="dialog"], [role="alertdialog"], [role="menu"], [data-radix-menu-content], [data-radix-dropdown-menu-content], [data-radix-popover-content], div[width="375px"]') ||
              el.querySelector?.(':scope > [role="dialog"], :scope > [role="alertdialog"], :scope > [role="menu"], div[width="375px"]')
            ) {
              needsThemePaint = true;
              paintRoot = el;
              if (text.includes('내수익') || text.includes('채팅방') || text.includes('상황') || text.includes('알림') || text.includes('팔로워')) {
                needsDeepDrawers = true;
              }
            } else if (
              text.includes('현재') ||
              text.includes('내수익') ||
              text.includes('채팅방설정') ||
              text.includes('상황 이미지') ||
              text.includes('메모리 PRO') ||
              text.includes('알림')
            ) {
              needsThemePaint = true;
              needsDeepDrawers = true;
              paintRoot = el;
            }
          }
          if (needsMemoryToast && needsStoryInfo && needsThemePaint && needsDeepDrawers) break;
        }
        if (needsMemoryToast && needsStoryInfo && needsThemePaint && needsDeepDrawers) break;
      }
      if (needsMemoryToast) {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType !== 1 && node.nodeType !== 3) continue;
            if ((node.textContent || '').includes('요약 메모리 업데이트 완료')) tagMemoryToast(node);
          }
        }
      }
      if (needsStoryInfo) markStoryInfoSheets();
      if (needsThemePaint) scheduleThemePaint(paintRoot, { deep: needsDeepDrawers });

      ensureChromeAlive();
      if (pathChanged) scheduleInit();
      else if (aiCharCountEnabled && isActiveChatRoute()) {
        const touchesMessages = mutations.some((mutation) => {
          const target = mutation.target;
          if (!(target instanceof Node)) return false;
          const el = target.nodeType === 1 ? target : target.parentElement;
          return !!(el instanceof Element && (
            el.closest?.('[data-message-group-id]') ||
            el.querySelector?.('[data-message-group-id]')
          ));
        });
        if (touchesMessages) scheduleLynnAiCharBadges();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function markStoryInfoSheets() {
    document.querySelectorAll('[role="dialog"], [role="alertdialog"]').forEach((el) => {
      if (!(el instanceof HTMLElement)) return;
      const text = String(el.innerText || '').replace(/\s+/g, '');
      if (!text.includes('스토리정보')) return;
      el.classList.add('lynn-story-info');
      el.classList.remove('lynn-pink-sheet');
    });
  }

  syncChatScope();
  addStyle();
  watchChatSwitches();
  ready(() => {
    bindGlobal();
    runInit();
    observe();
  });

  (() => {
  const APP = Object.freeze({
    apiBase: 'https://crack-api.wrtn.ai/crack-gen/v3',
    pageSize: 300,
    hardLimit: 20000,
    patchDelayMs: 220,
    retryCount: 3,
    retryBaseDelayMs: 700,
    maxReplacePreviewItems: 120,
  });

  const ID = Object.freeze({
    launch: 'lynn-cbe-launch',
    statusText: 'lynn-cbe-status-text',
    statusExtra: 'lynn-cbe-status-extra',
    statusActions: 'lynn-cbe-status-actions',
    progress: 'lynn-cbe-progress',
    turnMenu: 'lynn-cbe-turn-menu',
    overlay: 'lynn-cbe-overlay',
    panel: 'lynn-cbe-panel',
    status: 'lynn-cbe-status',
    cancel: 'lynn-cbe-cancel',

    tabTurn: 'lynn-cbe-tab-turn',
    tabRepeat: 'lynn-cbe-tab-repeat',
    paneTurn: 'lynn-cbe-pane-turn',
    paneRepeat: 'lynn-cbe-pane-repeat',

    turnPattern: 'lynn-cbe-turn-pattern',
    turnAnalyze: 'lynn-cbe-turn-analyze',
    turnApply: 'lynn-cbe-turn-apply',
    turnStartNumber: 'lynn-cbe-turn-start-number',
    turnFilter: 'lynn-cbe-turn-filter',
    turnOnlyReview: 'lynn-cbe-turn-only-review',
    turnCandidateList: 'lynn-cbe-turn-candidates',
    turnSummary: 'lynn-cbe-turn-summary',
    turnFirstAnchor: 'lynn-cbe-turn-first-anchor',
    turnLatestAnchor: 'lynn-cbe-turn-latest-anchor',
    turnExcludeFiltered: 'lynn-cbe-turn-exclude-filtered',
    turnIncludeFiltered: 'lynn-cbe-turn-include-filtered',

    repeatScan: 'lynn-cbe-repeat-scan',
    repeatList: 'lynn-cbe-repeat-list',

    tabReroll: 'lynn-cbe-tab-reroll',
    paneReroll: 'lynn-cbe-pane-reroll',
    rerollScan: 'lynn-cbe-reroll-scan',
    rerollApply: 'lynn-cbe-reroll-apply',
    rerollList: 'lynn-cbe-reroll-list',
  });

  const state = {
    activeTab: 'turn',
    chatId: '',
    messages: [],
    loadedChatId: '',
    loading: false,
    patching: false,
    cancelling: false,
    truncated: false,

    turn: {
      candidates: [],
      patternText: '',
      target: 'assistant',
      startCandidateId: '',
      endCandidateId: '',
      startNumber: null,
      expectedEnd: null,
      plan: null,
      analyzed: false,
      skippedRerolls: 0,
    },

    repeat: {
      groups: [],
      scanned: false,
      skippedRerolls: 0,
    },

    reroll: {
      items: [],
      scanned: false,
    },
  };

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function parseChatId() {
    const match = location.pathname.match(/\/stories\/[^/]+\/episodes\/([^/?#]+)/);
    return match ? decodeURIComponent(match[1]) : '';
  }

  function getCookie(name) {
    const prefix = `${name}=`;
    const item = document.cookie
      .split(';')
      .map(value => value.trim())
      .find(value => value.startsWith(prefix));
    return item ? item.slice(prefix.length) : '';
  }

  function buildHeaders(hasBody = false) {
    const token = getCookie('access_token');
    const wrtnId = getCookie('__w_id');
    const headers = {
      Accept: 'application/json, text/plain, */*',
      platform: 'web',
      'wrtn-locale': 'ko-KR',
    };

    if (hasBody) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    if (wrtnId) headers['x-wrtn-id'] = wrtnId;

    return headers;
  }

  async function parseResponseBody(response) {
    const text = await response.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch (_) {
      return text;
    }
  }

  function getApiErrorMessage(body, fallback) {
    if (!body) return fallback;
    if (typeof body === 'string') return `${fallback}: ${body.slice(0, 300)}`;

    const message =
      body?.message ||
      body?.error?.message ||
      body?.error ||
      body?.data?.message ||
      body?.result?.message;

    return message ? `${fallback}: ${String(message).slice(0, 300)}` : fallback;
  }

  async function apiFetch(url, options = {}, label = 'API 요청') {
    let lastError = null;

    for (let attempt = 0; attempt <= APP.retryCount; attempt++) {
      try {
        const response = await fetch(url, {
          credentials: 'include',
          ...options,
        });

        const body = await parseResponseBody(response);

        if (response.ok) {
          return { response, body };
        }

        const message = getApiErrorMessage(body, `${label} 실패 (${response.status})`);
        const retriable = response.status === 429 || response.status >= 500;

        if (!retriable || attempt >= APP.retryCount) {
          const error = new Error(message);
          error.status = response.status;
          error.body = body;
          throw error;
        }

        lastError = new Error(message);
      } catch (error) {
        if (error?.status && error.status < 500 && error.status !== 429) {
          throw error;
        }
        lastError = error;
        if (attempt >= APP.retryCount) throw error;
      }

      await sleep(APP.retryBaseDelayMs * (attempt + 1));
    }

    throw lastError || new Error(`${label} 실패`);
  }

  function extractMessagesPayload(body) {
    const root = body?.data ?? body ?? {};
    const messages = Array.isArray(root?.messages) ? root.messages : [];
    const nextCursor = String(root?.nextCursor ?? root?.cursor ?? '');
    return { messages, nextCursor };
  }

  function getMessageId(message) {
    return String(message?._id ?? message?.id ?? '');
  }

  function getMessageRole(message) {
    return String(message?.role ?? '').toLowerCase();
  }

  function getMessageContent(message) {
    const value = message?.content ?? message?.message ?? message?.text ?? '';
    return typeof value === 'string' ? value : '';
  }

  function getMessageCreatedAt(message) {
    return message?.createdAt ?? message?.created_at ?? message?.timestamp ?? '';
  }

  function roleLabel(role) {
    if (role === 'assistant') return 'AI';
    if (role === 'user') return 'USER';
    return role || 'UNKNOWN';
  }

  function roleMatches(role, target) {
    if (target === 'assistant') return role === 'assistant';
    if (target === 'user') return role === 'user';
    return role === 'assistant' || role === 'user';
  }

  async function fetchMessagePage(chatId, cursor = '') {
    const query = new URLSearchParams();
    query.set('limit', String(APP.pageSize));
    if (cursor) query.set('cursor', cursor);

    const url = `${APP.apiBase}/chats/${encodeURIComponent(chatId)}/messages?${query.toString()}`;
    const { body } = await apiFetch(url, {
      method: 'GET',
      headers: buildHeaders(false),
    }, '메시지 조회');

    return extractMessagesPayload(body);
  }

  async function fetchAllMessages(chatId) {
    const collected = [];
    const seenIds = new Set();
    const seenCursors = new Set();
    let cursor = '';
    let pages = 0;
    let truncated = false;

    while (true) {
      if (state.cancelling) throw new Error('사용자가 작업을 취소했습니다.');

      setStatus(`전체 로그 불러오는 중… ${collected.length.toLocaleString()}개`, 'busy');
      const page = await fetchMessagePage(chatId, cursor);
      pages += 1;

      if (!page.messages.length) break;

      for (const raw of page.messages) {
        const id = getMessageId(raw);
        if (!id || seenIds.has(id)) continue;
        seenIds.add(id);
        collected.push(raw);
      }

      if (!page.nextCursor) break;

      if (seenCursors.has(page.nextCursor)) {
        appendLog('같은 cursor가 반복되어 조회를 중단했습니다.');
        break;
      }

      if (collected.length >= APP.hardLimit) {
        truncated = true;
        break;
      }

      seenCursors.add(page.nextCursor);
      cursor = page.nextCursor;
      await sleep(180);
    }

    return {
      messages: collected.slice(0, APP.hardLimit).reverse(),
      truncated,
      pages,
    };
  }

  async function ensureMessagesLoaded(chatId, forceReload = false) {
    if (!forceReload && state.loadedChatId === chatId && state.messages.length) {
      return {
        messages: state.messages,
        truncated: state.truncated,
        cached: true,
      };
    }

    const result = await fetchAllMessages(chatId);
    state.messages = result.messages;
    state.loadedChatId = chatId;
    state.chatId = chatId;
    state.truncated = result.truncated;

    return {
      messages: state.messages,
      truncated: state.truncated,
      cached: false,
    };
  }

  async function patchMessage(chatId, messageId, content) {
    const url = `${APP.apiBase}/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(messageId)}`;
    const { body } = await apiFetch(url, {
      method: 'PATCH',
      headers: buildHeaders(true),
      body: JSON.stringify({ message: content }),
    }, '메시지 수정');

    return body;
  }

  async function deleteMessage(chatId, messageId) {
    const url = `${APP.apiBase}/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(messageId)}`;
    const { body } = await apiFetch(url, {
      method: 'DELETE',
      headers: buildHeaders(false),
    }, '메시지 삭제');

    return body;
  }

  function formatDate(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';

    try {
      return date.toLocaleString('ko-KR');
    } catch (_) {
      return '';
    }
  }

  function compactText(value, max = 180) {
    const text = String(value ?? '').replace(/\s+/g, ' ').trim();
    return text.length <= max ? text : `${text.slice(0, max)}…`;
  }

  function setStatus(message, type = 'neutral') {
    const el = document.getElementById(ID.status);
    const text = document.getElementById(ID.statusText);
    if (!el) return;

    const empty = !String(message ?? '').trim();
    el.dataset.type = type;
    el.hidden = empty && !state.loading && !state.patching;
    if (text) text.textContent = String(message ?? '');
  }

  function appendLog(_message) {}

  function setProgress(current, total) {
    const wrap = document.getElementById(ID.progress);
    if (!wrap) return;

    if (!total) {
      wrap.hidden = true;
      return;
    }

    wrap.hidden = false;
    const bar = wrap.querySelector('i');
    if (bar) bar.style.width = `${Math.min(100, (current / total) * 100)}%`;
  }

  function setBusyUi(isBusy) {
    document.querySelectorAll(`#${ID.panel} input, #${ID.panel} select, #${ID.panel} .lynn-cbe-btn, #${ID.panel} .lynn-cbe-tab`)
      .forEach(el => {
        if (el.id === ID.cancel) return;
        el.disabled = isBusy;
      });

    const cancel = document.getElementById(ID.cancel);
    if (cancel) {
      cancel.disabled = !isBusy;
      cancel.style.display = isBusy ? '' : 'none';
    }

    if (!isBusy) {
      setProgress(0, 0);
      syncApplyButtons();
    }
  }

  function syncApplyButtons() {
    const turnApply = document.getElementById(ID.turnApply);

    if (turnApply) {
      const patchCount = state.turn.plan?.patches?.length || 0;
      turnApply.disabled =
        state.loading ||
        state.patching ||
        !state.turn.analyzed ||
        !patchCount;
    }

    const rerollApply = document.getElementById(ID.rerollApply);
    if (rerollApply) {
      rerollApply.disabled =
        state.loading ||
        state.patching ||
        !state.reroll.scanned ||
        !getIncludedRerollItems().length;
    }
  }

  function loosenTurnPatternPiece(literal) {
    let out = '';
    let index = 0;
    while (index < literal.length) {
      if (/\s/.test(literal[index])) {
        while (index < literal.length && /\s/.test(literal[index])) index += 1;
        out += '(?:[*_~`]+\\s*)*\\s+(?:[*_~`]+\\s*)*';
        continue;
      }
      let end = index;
      while (end < literal.length && !/\s/.test(literal[end])) end += 1;
      out += escapeRegExp(literal.slice(index, end));
      index = end;
    }
    return out;
  }

  function parseTurnPattern(patternText) {
    const token = '{N}';
    const first = patternText.indexOf(token);
    const last = patternText.lastIndexOf(token);

    if (first < 0) {
      throw new Error('턴 패턴에 {N}이 필요합니다. 예: **[{N}]**');
    }

    if (first !== last) {
      throw new Error('{N}은 패턴 안에 한 번만 넣어 주세요.');
    }

    const prefix = patternText.slice(0, first);
    const suffix = patternText.slice(first + token.length);
    const marks = '(?:[*_~`]+\\s*)*';

    const regex = new RegExp(
      `${loosenTurnPatternPiece(prefix)}${marks}(\\d+)${marks}${loosenTurnPatternPiece(suffix)}`,
      'g'
    );

    return { patternText, prefix, suffix, regex };
  }

  function findTurnOccurrences(content, parsedPattern) {
    const results = [];
    const regex = new RegExp(parsedPattern.regex.source, parsedPattern.regex.flags);
    let match;

    while ((match = regex.exec(content)) !== null) {
      const rawNumber = match[1] || '';
      const number = Number.parseInt(rawNumber, 10);

      results.push({
        number,
        rawNumber,
        full: match[0],
        start: match.index,
        end: match.index + match[0].length,
        numberStart: match.index + match[0].indexOf(rawNumber),
        numberEnd: match.index + match[0].indexOf(rawNumber) + rawNumber.length,
      });

      if (match[0] === '') regex.lastIndex += 1;
    }

    return results;
  }

  function getParentTurnId(message) {
    const value = message?.parentTurnId ?? message?.parent_turn_id ?? '';
    return typeof value === 'string' ? value.trim() : '';
  }

  function normalizeLooseText(value) {
    return String(value ?? '')
      .replace(/[*_~`#>\[\]()]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function findVisibleGroupText(firstMessageId) {
    if (!firstMessageId || typeof document === 'undefined') return '';
    const escaped = window.CSS && typeof CSS.escape === 'function'
      ? CSS.escape(firstMessageId)
      : String(firstMessageId).replace(/"/g, '');
    const group = document.querySelector(`[data-message-group-id="${escaped}"]`);
    if (!(group instanceof HTMLElement) || !isVisibleElement(group)) return '';
    return group.innerText || '';
  }

  function chooseActiveMessageChoice(messages, start, end) {
    let visible = '';
    let seen = false;

    for (let index = start; index < end; index++) {
      const text = normalizeLooseText(findVisibleGroupText(getMessageId(messages[index])));
      if (!text) continue;
      seen = true;
      if (text.length > visible.length) visible = text;
    }

    if (visible.length >= 16) {
      let bestIndex = -1;
      let bestLength = 0;

      for (let index = start; index < end; index++) {
        const normalized = normalizeLooseText(getMessageContent(messages[index]));
        if (normalized.length < 16) continue;

        const limit = Math.min(normalized.length, 240);
        let matched = 0;
        for (let length = 16; length <= limit; length += 8) {
          if (!visible.includes(normalized.slice(0, length))) break;
          matched = length;
        }

        if (matched > bestLength || (matched === bestLength && matched > 0)) {
          bestLength = matched;
          bestIndex = index;
        }
      }

      if (bestIndex >= 0) return { index: bestIndex, seen: true };
    }

    return { index: end - 1, seen };
  }

  function collectDiscardedRerolls(messages) {
    const items = [];
    let index = 0;

    while (index < messages.length) {
      const parentTurnId = getParentTurnId(messages[index]);
      if (getMessageRole(messages[index]) !== 'assistant' || !parentTurnId) {
        index += 1;
        continue;
      }

      let end = index + 1;
      while (
        end < messages.length &&
        getMessageRole(messages[end]) === 'assistant' &&
        getParentTurnId(messages[end]) === parentTurnId
      ) {
        end += 1;
      }

      if (end - index > 1) {
        const choice = chooseActiveMessageChoice(messages, index, end);
        for (let cursor = index; cursor < end; cursor++) {
          if (cursor === choice.index) continue;
          const raw = messages[cursor];
          const id = getMessageId(raw);
          if (!id) continue;
          items.push({
            index: cursor,
            id,
            role: 'assistant',
            before: getMessageContent(raw),
            after: '',
            createdAt: getMessageCreatedAt(raw),
            unseen: !choice.seen,
            excluded: false,
          });
        }
      }

      index = end;
    }

    return items;
  }

  function getDiscardedRerollIds(messages) {
    return new Set(collectDiscardedRerolls(messages).map(item => item.id));
  }

  function findExactAssistantRepeats(messages) {
    const discardedRerolls = getDiscardedRerollIds(messages);
    const groups = new Map();
    let skippedRerolls = 0;

    for (let messageIndex = 0; messageIndex < messages.length; messageIndex += 1) {
      const raw = messages[messageIndex];
      if (getMessageRole(raw) !== 'assistant') continue;

      const content = getMessageContent(raw);
      if (!content.trim()) continue;

      const id = getMessageId(raw);
      if (id && discardedRerolls.has(id)) {
        skippedRerolls += 1;
        continue;
      }

      const hits = groups.get(content) || [];
      hits.push({
        index: messageIndex,
        id,
        createdAt: getMessageCreatedAt(raw),
      });
      groups.set(content, hits);
    }

    return {
      groups: [...groups.entries()]
        .filter(([, hits]) => hits.length > 1)
        .map(([content, hits]) => ({ content, hits }))
        .sort((a, b) => a.hits[0].index - b.hits[0].index),
      skippedRerolls,
    };
  }

  function buildTurnCandidates(messages, patternText, target) {
    const parsedPattern = parseTurnPattern(patternText);
    const candidates = [];
    const discardedRerolls = getDiscardedRerollIds(messages);
    let skippedRerolls = 0;

    for (let messageIndex = 0; messageIndex < messages.length; messageIndex++) {
      const raw = messages[messageIndex];
      const role = getMessageRole(raw);
      if (!roleMatches(role, target)) continue;

      const content = getMessageContent(raw);
      if (!content) continue;

      const occurrences = findTurnOccurrences(content, parsedPattern);
      if (!occurrences.length) continue;

      const ambiguous = occurrences.length > 1;
      const id = getMessageId(raw);

      if (id && discardedRerolls.has(id)) {
        skippedRerolls += 1;
        continue;
      }

      candidates.push({
        id,
        messageIndex,
        role,
        content,
        createdAt: getMessageCreatedAt(raw),
        occurrences,
        selectedOccurrence: ambiguous ? -1 : 0,
        mode: ambiguous ? 'review' : 'include',
        ambiguous,
      });
    }

    return { candidates, parsedPattern, skippedRerolls };
  }

  function formatTurnAnalyzeStatus(candidateCount, ambiguousCount, skippedRerolls) {
    let text = `턴 후보 ${candidateCount.toLocaleString()}개를 찾았습니다.`;
    if (skippedRerolls) {
      text += ` · 화면에서 빠진 리롤 ${skippedRerolls.toLocaleString()}개는 제외했습니다.`;
    }
    if (ambiguousCount) {
      text += ` · 다중 패턴 ${ambiguousCount.toLocaleString()}개는 검토 필요로 제외했습니다.`;
    }
    return text;
  }

  function getTurnCandidateById(id) {
    return state.turn.candidates.find(item => item.id === id) || null;
  }

  function getTurnCandidatePosition(id) {
    return state.turn.candidates.findIndex(item => item.id === id);
  }

  function isTurnCandidateCounted(candidate) {
    return (
      candidate &&
      candidate.mode === 'include' &&
      candidate.selectedOccurrence >= 0 &&
      candidate.occurrences[candidate.selectedOccurrence]
    );
  }

  function preserveNumberWidth(number, rawNumber) {
    const text = String(number);
    const source = String(rawNumber || '');

    if (/^0\d+$/.test(source) && source.length > text.length) {
      return text.padStart(source.length, '0');
    }

    return text;
  }

  function replaceOccurrenceNumber(content, occurrence, expectedNumber) {
    const numberText = preserveNumberWidth(expectedNumber, occurrence.rawNumber);

    return (
      content.slice(0, occurrence.numberStart) +
      numberText +
      content.slice(occurrence.numberEnd)
    );
  }

  function inferDefaultTurnAnchors(candidates) {
    const valid = candidates.filter(isTurnCandidateCounted);
    if (!valid.length) {
      return {
        startCandidateId: '',
        endCandidateId: '',
        startNumber: null,
      };
    }

    const first = valid[0];
    const last = valid[valid.length - 1];
    const firstOccurrence = first.occurrences[first.selectedOccurrence];

    return {
      startCandidateId: first.id,
      endCandidateId: last.id,
      startNumber: firstOccurrence?.number ?? null,
    };
  }

  function computeTurnPlan() {
    const candidates = state.turn.candidates;

    if (!candidates.length) {
      state.turn.plan = null;
      return null;
    }

    const startPos = getTurnCandidatePosition(state.turn.startCandidateId);
    const endPos = getTurnCandidatePosition(state.turn.endCandidateId);
    const startNumber = Number.parseInt(String(state.turn.startNumber ?? ''), 10);

    if (startPos < 0 || endPos < 0 || startPos > endPos || !Number.isFinite(startNumber)) {
      state.turn.plan = null;
      return null;
    }

    const inRange = candidates.slice(startPos, endPos + 1);
    const counted = inRange.filter(isTurnCandidateCounted);
    const excluded = inRange.filter(item => item.mode === 'exclude');
    const review = inRange.filter(item => item.mode === 'review' || item.selectedOccurrence < 0);

    let expected = startNumber;
    const rows = [];
    const patches = [];

    for (const candidate of inRange) {
      if (!isTurnCandidateCounted(candidate)) continue;

      const occurrence = candidate.occurrences[candidate.selectedOccurrence];
      const after = replaceOccurrenceNumber(candidate.content, occurrence, expected);
      const changed = after !== candidate.content;

      const row = {
        id: candidate.id,
        role: candidate.role,
        before: candidate.content,
        after,
        createdAt: candidate.createdAt,
        messageIndex: candidate.messageIndex,
        currentNumber: occurrence.number,
        expectedNumber: expected,
        changed,
      };

      rows.push(row);
      if (changed) patches.push(row);
      expected += 1;
    }

    const lastTurn = counted.length ? startNumber + counted.length - 1 : null;
    const expectedEnd = Number.parseInt(String(state.turn.expectedEnd ?? ''), 10);
    const hasExpectedEnd = Number.isFinite(expectedEnd);

    const plan = {
      startPos,
      endPos,
      inRange,
      counted,
      excluded,
      review,
      rows,
      patches,
      startNumber,
      lastTurn,
      expectedEnd: hasExpectedEnd ? expectedEnd : null,
      endDelta: hasExpectedEnd && lastTurn !== null ? lastTurn - expectedEnd : null,
    };

    state.turn.plan = plan;
    return plan;
  }

  function resetTurnAnalysis() {
    state.turn.candidates = [];
    state.turn.patternText = '';
    state.turn.startCandidateId = '';
    state.turn.endCandidateId = '';
    state.turn.startNumber = null;
    state.turn.expectedEnd = null;
    state.turn.plan = null;
    state.turn.analyzed = false;
    state.turn.skippedRerolls = 0;

    const summary = document.getElementById(ID.turnSummary);
    const list = document.getElementById(ID.turnCandidateList);

    if (summary) summary.textContent = '패턴을 넣고 분석을 눌러 주세요.';
    if (list) {
      list.innerHTML = `
        <div class="lynn-cbe-empty">
          <strong>턴 번호를 다시 매깁니다</strong>
          숫자 자리에 {N}을 넣은 패턴을 입력하고 분석을 눌러 주세요.
        </div>`;
    }
    const checkLine = document.getElementById('lynn-cbe-check-line');
    const tools = document.querySelector('[data-lynn-cbe-turn-tools]');
    if (checkLine) {
      checkLine.hidden = true;
      checkLine.className = 'lynn-cbe-check off';
    }
    if (tools) tools.hidden = true;

    syncApplyButtons();
  }

  function invalidateTurnAnalysis() {
    if (state.loading || state.patching) return;

    if (state.turn.analyzed) {
      resetTurnAnalysis();
      setStatus('턴 패턴이 바뀌었습니다. 다시 분석해 주세요.', 'neutral');
    }
  }

  function syncTurnNumberInputsFromState() {
    const startInput = document.getElementById(ID.turnStartNumber);

    if (startInput && state.turn.startNumber !== null) {
      startInput.value = String(state.turn.startNumber);
    }
  }

  function renderTurnSummary() {
    const el = document.getElementById(ID.turnSummary);
    const line = document.getElementById('lynn-cbe-check-line');
    if (!el) return;

    const plan = computeTurnPlan();

    if (!plan) {
      el.textContent = '시작점 · 끝점 · 시작 번호를 확인해 주세요.';
      if (line) {
        line.hidden = !state.turn.analyzed;
        line.className = 'lynn-cbe-check off';
      }
      syncApplyButtons();
      return;
    }

    const reviewNote = plan.review.length
      ? ` · 검토 필요 ${plan.review.length.toLocaleString()}개는 빠짐`
      : '';

    el.innerHTML =
      `${plan.startNumber.toLocaleString()} → ${plan.lastTurn === null ? '-' : plan.lastTurn.toLocaleString()} 로 다시 매김 · ` +
      `<b>${plan.patches.length.toLocaleString()}개</b> 수정${escapeHtml(reviewNote)}`;

    if (line) {
      line.hidden = false;
      line.className = plan.review.length ? 'lynn-cbe-check off' : 'lynn-cbe-check';
    }

    syncApplyButtons();
  }

  function getTurnFilterValues() {
    return {
      query: (document.getElementById(ID.turnFilter)?.value ?? '').trim().toLowerCase(),
      onlyReview: !!document.getElementById(ID.turnOnlyReview)?.checked,
    };
  }

  function candidateMatchesFilter(candidate, filter) {
    if (filter.onlyReview && candidate.mode !== 'review' && !candidate.ambiguous) {
      return false;
    }

    if (!filter.query) return true;

    const nums = candidate.occurrences.map(item => String(item.number)).join(' ');
    const haystack = [
      candidate.id,
      candidate.role,
      nums,
      candidate.content,
      candidate.mode,
    ].join('\n').toLowerCase();

    return haystack.includes(filter.query);
  }

  function getFilteredTurnCandidates() {
    const filter = getTurnFilterValues();
    return state.turn.candidates.filter(item => candidateMatchesFilter(item, filter));
  }

  function renderOccurrenceChooser(candidate) {
    if (candidate.occurrences.length <= 1) return '';

    return `
      <div class="lynn-cbe-occurrences">
        <strong>이 메시지에서 패턴 ${candidate.occurrences.length}개 발견 · 실제 턴 번호를 선택</strong>
        <div>
          ${candidate.occurrences.map((occ, index) => `
            <button
              type="button"
              class="lynn-cbe-mini-btn ${candidate.selectedOccurrence === index ? 'selected' : ''}"
              data-turn-occurrence="${index}"
              data-turn-id="${escapeHtml(candidate.id)}"
            >${index + 1}. ${escapeHtml(occ.full)} → ${occ.number}</button>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderTurnCandidates() {
    const el = document.getElementById(ID.turnCandidateList);
    const tools = document.querySelector('[data-lynn-cbe-turn-tools]');
    if (!el) return;

    if (tools) tools.hidden = !state.turn.analyzed;

    if (!state.turn.analyzed) {
      el.innerHTML = `
        <div class="lynn-cbe-empty">
          <strong>턴 번호를 다시 매깁니다</strong>
          숫자 자리에 {N}을 넣은 패턴을 입력하고 분석을 눌러 주세요.
        </div>`;
      return;
    }

    const filtered = getFilteredTurnCandidates();

    if (!filtered.length) {
      el.innerHTML = `
        <div class="lynn-cbe-empty">
          <strong>맞는 후보가 없습니다</strong>
          검색어를 지우거나 필터를 꺼 보세요.
        </div>`;
      return;
    }

    const planRows = new Map((state.turn.plan?.rows || []).map(row => [row.id, row]));

    const html = filtered.map(candidate => {
      const isStart = candidate.id === state.turn.startCandidateId;
      const isEnd = candidate.id === state.turn.endCandidateId;
      const row = planRows.get(candidate.id);
      const excluded = candidate.mode === 'exclude';

      let move = '';
      if (excluded) {
        move = '<span class="lynn-cbe-move same">제외됨</span>';
      } else if (candidate.mode === 'review') {
        move = '<span class="lynn-cbe-move changed">검토 필요</span>';
      } else if (row) {
        move = `<span class="lynn-cbe-move ${row.changed ? 'changed' : 'same'}">${row.currentNumber} → ${row.expectedNumber}</span>`;
      }

      const statusClass = excluded ? 'excluded' : (candidate.mode === 'review' ? 'review' : '');

      return `
        <article class="lynn-cbe-turn-item ${statusClass} ${isStart ? 'is-start' : ''} ${isEnd ? 'is-end' : ''}">
          <span class="lynn-cbe-idx">#${(candidate.messageIndex + 1).toLocaleString()}</span>
          <span class="lynn-cbe-text">${escapeHtml(compactText(candidate.content, 160))}</span>
          ${move}
          <span class="lynn-cbe-item-actions">
            <button type="button" class="lynn-cbe-mini-btn" data-turn-start="${escapeHtml(candidate.id)}" title="여기를 시작점으로">시작</button>
            <button type="button" class="lynn-cbe-mini-btn" data-turn-end="${escapeHtml(candidate.id)}" title="여기를 끝점으로">끝</button>
            ${
              excluded
                ? `<button type="button" class="lynn-cbe-mini-btn" data-turn-include="${escapeHtml(candidate.id)}" title="다시 포함">＋</button>`
                : `<button type="button" class="lynn-cbe-mini-btn danger-lite" data-turn-exclude="${escapeHtml(candidate.id)}" title="턴에서 제외">✕</button>`
            }
          </span>
          ${renderOccurrenceChooser(candidate)}
        </article>
      `;
    }).join('');

    el.innerHTML = html;
  }

  function recomputeAndRenderTurn() {
    if (!state.turn.analyzed) return;
    renderTurnSummary();
    renderTurnCandidates();
  }

  function setTurnCandidateMode(id, mode) {
    const candidate = getTurnCandidateById(id);
    if (!candidate) return;

    if (mode === 'include') {
      if (candidate.selectedOccurrence < 0) {
        if (candidate.occurrences.length === 1) {
          candidate.selectedOccurrence = 0;
        } else {
          candidate.mode = 'review';
          setStatus('패턴이 여러 개라 실제 턴 번호를 먼저 선택해 주세요.', 'warn');
          recomputeAndRenderTurn();
          return;
        }
      }
      candidate.mode = 'include';
    } else if (mode === 'exclude') {
      candidate.mode = 'exclude';
    }

    recomputeAndRenderTurn();
  }

  function chooseTurnOccurrence(id, occurrenceIndex) {
    const candidate = getTurnCandidateById(id);
    if (!candidate) return;

    if (!candidate.occurrences[occurrenceIndex]) return;

    candidate.selectedOccurrence = occurrenceIndex;
    candidate.mode = 'include';

    if (candidate.id === state.turn.startCandidateId) {
      const occurrence = candidate.occurrences[occurrenceIndex];
      if (occurrence && state.turn.startNumber === null) {
        state.turn.startNumber = occurrence.number;
        syncTurnNumberInputsFromState();
      }
    }

    recomputeAndRenderTurn();
  }

  function setTurnStartAnchor(id) {
    const pos = getTurnCandidatePosition(id);
    if (pos < 0) return;

    const endPos = getTurnCandidatePosition(state.turn.endCandidateId);
    if (endPos >= 0 && pos > endPos) {
      state.turn.endCandidateId = id;
    }

    state.turn.startCandidateId = id;

    const candidate = getTurnCandidateById(id);
    if (candidate && candidate.selectedOccurrence >= 0) {
      const occurrence = candidate.occurrences[candidate.selectedOccurrence];
      if (occurrence) {
        state.turn.startNumber = occurrence.number;
        syncTurnNumberInputsFromState();
      }
    }

    recomputeAndRenderTurn();
  }

  function setTurnEndAnchor(id) {
    const pos = getTurnCandidatePosition(id);
    if (pos < 0) return;

    const startPos = getTurnCandidatePosition(state.turn.startCandidateId);
    if (startPos >= 0 && pos < startPos) {
      state.turn.startCandidateId = id;
    }

    state.turn.endCandidateId = id;
    recomputeAndRenderTurn();
  }

  function handleBulkTurnCandidateMode(mode) {
    if (!state.turn.analyzed) return;

    const filtered = getFilteredTurnCandidates();
    if (!filtered.length) return;

    const ok = confirm(
      `현재 검색 결과 ${filtered.length.toLocaleString()}개를 모두 ` +
      `${mode === 'exclude' ? '턴 카운터에서 제외' : '카운트 포함'}할까요?`
    );

    if (!ok) return;

    for (const candidate of filtered) {
      if (mode === 'exclude') {
        candidate.mode = 'exclude';
      } else {
        if (candidate.selectedOccurrence >= 0 || candidate.occurrences.length === 1) {
          if (candidate.selectedOccurrence < 0) candidate.selectedOccurrence = 0;
          candidate.mode = 'include';
        }
      }
    }

    recomputeAndRenderTurn();
  }

  async function handleTurnAnalyze() {
    if (state.loading || state.patching) return;

    const chatId = parseChatId();
    if (!chatId) {
      setStatus('크랙 채팅방 안에서 실행해 주세요.', 'error');
      return;
    }

    const patternText = (document.getElementById(ID.turnPattern)?.value ?? '').trim();
    const target = 'assistant';

    if (!patternText) {
      setStatus('턴 패턴을 입력해 주세요. 예: **[{N}]**', 'error');
      document.getElementById(ID.turnPattern)?.focus();
      return;
    }

    try {
      parseTurnPattern(patternText);
    } catch (error) {
      setStatus(error.message || String(error), 'error');
      return;
    }

    state.loading = true;
    state.cancelling = false;
    setBusyUi(true);
    appendLog(`턴 번호 분석 시작 · 패턴=${patternText}`);

    try {
      const loaded = await ensureMessagesLoaded(chatId);
      const built = buildTurnCandidates(loaded.messages, patternText, target);

      state.turn.candidates = built.candidates;
      state.turn.patternText = patternText;
      state.turn.target = target;
      state.turn.expectedEnd = null;
      state.turn.analyzed = true;
      state.turn.skippedRerolls = built.skippedRerolls || 0;

      const defaults = inferDefaultTurnAnchors(built.candidates);
      state.turn.startCandidateId = defaults.startCandidateId;
      state.turn.endCandidateId = defaults.endCandidateId;
      state.turn.startNumber = defaults.startNumber;

      syncTurnNumberInputsFromState();

      const ambiguousCount = built.candidates.filter(item => item.ambiguous).length;

      if (!built.candidates.length) {
        state.turn.plan = null;
        renderTurnSummary();
        renderTurnCandidates();
        setStatus('해당 패턴을 가진 메시지를 찾지 못했습니다.', 'neutral');
      } else {
        recomputeAndRenderTurn();
        setStatus(
          formatTurnAnalyzeStatus(built.candidates.length, ambiguousCount, state.turn.skippedRerolls),
          ambiguousCount ? 'warn' : 'ok'
        );
      }

      appendLog(
        `턴 분석 완료 · 후보 ${built.candidates.length.toLocaleString()}개 · 제외한 리롤 ${state.turn.skippedRerolls.toLocaleString()}개 · 다중 패턴 ${ambiguousCount.toLocaleString()}개`
      );
    } catch (error) {
      const cancelled = state.cancelling || /취소/.test(String(error?.message || ''));
      setStatus(
        cancelled ? '분석을 취소했습니다.' : `분석 실패: ${error.message || error}`,
        cancelled ? 'neutral' : 'error'
      );
      appendLog(cancelled ? '분석 취소' : `분석 실패 · ${error.message || error}`);
    } finally {
      state.loading = false;
      state.cancelling = false;
      setBusyUi(false);
    }
  }

  function handleTurnStartNumberInput() {
    if (!state.turn.analyzed) return;

    const raw = document.getElementById(ID.turnStartNumber)?.value ?? '';
    const parsed = Number.parseInt(raw, 10);
    state.turn.startNumber = Number.isFinite(parsed) ? parsed : null;
    recomputeAndRenderTurn();
  }

  function handleTurnCandidateListClick(event) {
    const target = event.target.closest('button');
    if (!target) return;

    const startId = target.dataset.turnStart;
    const endId = target.dataset.turnEnd;
    const excludeId = target.dataset.turnExclude;
    const includeId = target.dataset.turnInclude;
    const occurrenceId = target.dataset.turnId;
    const occurrenceIndex = target.dataset.turnOccurrence;

    if (startId) {
      setTurnStartAnchor(startId);
      return;
    }

    if (endId) {
      setTurnEndAnchor(endId);
      return;
    }

    if (excludeId) {
      setTurnCandidateMode(excludeId, 'exclude');
      return;
    }

    if (includeId) {
      setTurnCandidateMode(includeId, 'include');
      return;
    }

    if (occurrenceId && occurrenceIndex !== undefined) {
      chooseTurnOccurrence(occurrenceId, Number(occurrenceIndex));
    }
  }

  function handleTurnFirstAnchor() {
    const first = state.turn.candidates.find(isTurnCandidateCounted);
    if (first) setTurnStartAnchor(first.id);
  }

  function handleTurnLatestAnchor() {
    const valid = state.turn.candidates.filter(isTurnCandidateCounted);
    const last = valid[valid.length - 1];
    if (last) setTurnEndAnchor(last.id);
  }

  async function handleTurnApply() {
    if (state.loading || state.patching || !state.turn.analyzed) return;

    const plan = computeTurnPlan();
    if (!plan || !plan.patches.length) {
      setStatus('실제로 수정할 턴 번호가 없습니다.', 'neutral');
      return;
    }

    if (plan.review.length) {
      const proceed = confirm(
        `범위 안에 “검토 필요” 후보가 ${plan.review.length.toLocaleString()}개 남아 있습니다.\n` +
        `이 메시지들은 현재 턴 카운터에서 제외된 상태입니다.\n\n` +
        `그래도 현재 계산대로 진행할까요?`
      );
      if (!proceed) return;
    }

    const chatId = parseChatId();
    if (!chatId || chatId !== state.loadedChatId) {
      setStatus('분석한 채팅방과 현재 채팅방이 다릅니다. 다시 분석해 주세요.', 'error');
      return;
    }

    const checkText =
      `턴 번호를 재배치할까요?\n\n` +
      `시작 턴: ${plan.startNumber}\n` +
      `마지막 턴: ${plan.lastTurn}\n` +
      `실제 카운트: ${plan.counted.length.toLocaleString()}개\n` +
      `턴 제외: ${plan.excluded.length.toLocaleString()}개\n` +
      `실제 PATCH: ${plan.patches.length.toLocaleString()}개\n\n` +
      `기존 번호와 이미 같은 메시지는 수정하지 않습니다.`;

    if (!confirm(checkText)) return;

    await runPatchItems({
      chatId,
      items: plan.patches,
      label: '턴 재번호',
      onFinish: () => {
        state.loadedChatId = '';
        state.messages = [];
        resetRepeatScan();
        resetRerollScan();
        state.turn.plan = null;
        state.turn.analyzed = false;
        syncApplyButtons();
      },
    });
  }

  async function runPatchItems({ chatId, items, label, onFinish }) {
    state.patching = true;
    state.cancelling = false;
    setBusyUi(true);

    let success = 0;
    let failed = 0;
    const failures = [];

    appendLog(`${label} 시작 · ${items.length.toLocaleString()}개`);

    for (let i = 0; i < items.length; i++) {
      if (state.cancelling) {
        appendLog(`사용자 취소 · ${success.toLocaleString()}개 성공 후 중단`);
        break;
      }

      const item = items[i];

      setStatus(
        `${label} 중 ${i + 1} / ${items.length} · 성공 ${success} · 실패 ${failed}`,
        'busy'
      );
      setProgress(i + 1, items.length);

      try {
        await patchMessage(chatId, item.id, item.after);
        success += 1;
      } catch (error) {
        failed += 1;
        failures.push({
          id: item.id,
          role: item.role,
          status: error?.status ?? null,
          error: String(error?.message || error),
        });

        appendLog(
          `실패 ${i + 1}/${items.length} · ${roleLabel(item.role)} · ${item.id} · ${error.message || error}`
        );
      }

      if (i < items.length - 1) {
        await sleep(APP.patchDelayMs);
      }
    }

    const wasCancelled = state.cancelling;

    state.patching = false;
    state.cancelling = false;
    setBusyUi(false);

    if (failed) {
      console.warn(`[Lynn] ${label} failures:`, failures);
    }

    if (wasCancelled) {
      setStatus(
        `${label} 중단 · 성공 ${success.toLocaleString()} · 실패 ${failed.toLocaleString()}`,
        'neutral'
      );
    } else if (failed) {
      setStatus(
        `${label} 완료 · 성공 ${success.toLocaleString()} · 실패 ${failed.toLocaleString()} · 콘솔을 확인하세요.`,
        'warn'
      );
    } else {
      setStatus(
        `${label} 완료 · ${success.toLocaleString()}개 메시지를 수정했습니다. 새로고침하면 화면에도 반영됩니다.`,
        'ok'
      );
    }

    appendLog(`${label} 종료 · 성공 ${success.toLocaleString()} · 실패 ${failed.toLocaleString()}`);

    if (typeof onFinish === 'function') onFinish();
    syncApplyButtons();
  }

  function handleCancel() {
    if (!state.loading && !state.patching) return;
    state.cancelling = true;
    setStatus('현재 요청이 끝나는 지점에서 중단합니다…', 'neutral');
    appendLog('중단 요청');
  }

  function repeatStatusText(groups, skippedRerolls) {
    const copies = groups.reduce((sum, group) => sum + group.hits.length - 1, 0);
    let text = groups.length
      ? `같은 AI 메시지 ${groups.length.toLocaleString()}묶음을 찾았습니다. ${copies.toLocaleString()}개가 앞 메시지와 같습니다.`
      : '같은 AI 메시지가 없습니다.';
    if (skippedRerolls) {
      text += ` · 화면에서 빠진 리롤 ${skippedRerolls.toLocaleString()}개는 제외했습니다.`;
    }
    return text;
  }

  function renderRepeatGroups(groups) {
    const preview = document.getElementById(ID.repeatList);
    if (!preview) return;

    if (!groups.length) {
      preview.innerHTML = `
        <div class="lynn-cbe-empty">
          <strong>같은 AI 메시지가 없습니다</strong>
          화면에 남아 있는 AI 메시지 중 본문이 똑같은 것은 없습니다.
        </div>`;
      return;
    }

    const visible = groups.slice(0, APP.maxReplacePreviewItems);
    const html = visible.map((group, order) => {
      const indexes = group.hits
        .map((hit) => `#${(hit.index + 1).toLocaleString()}`)
        .join(' · ');
      return `
        <article class="lynn-cbe-preview-item ${order === 0 ? '' : 'collapsed'}">
          <header>
            <span class="lynn-cbe-role ai">AI</span>
            <b>${group.hits.length.toLocaleString()}회</b>
            <span class="lynn-cbe-num lynn-cbe-repeat-hits">${escapeHtml(indexes)}</span>
            <span class="lynn-cbe-caret">⌄</span>
          </header>
          <div class="lynn-cbe-diff">
            <section class="lynn-cbe-repeat-body"><pre>${escapeHtml(group.content)}</pre></section>
          </div>
        </article>
      `;
    }).join('');

    const more = groups.length > visible.length
      ? `<div class="lynn-cbe-more">${visible.length.toLocaleString()}묶음만 보여줍니다. 같은 메시지는 모두 ${groups.length.toLocaleString()}묶음입니다.</div>`
      : '';

    preview.innerHTML = html + more;
  }

  function resetRepeatScan() {
    state.repeat.groups = [];
    state.repeat.scanned = false;
    state.repeat.skippedRerolls = 0;

    const preview = document.getElementById(ID.repeatList);
    if (!preview) return;
    preview.innerHTML = `
      <div class="lynn-cbe-empty">
        <strong>같은 AI 메시지를 찾습니다</strong>
        화면에 남아 있는 AI 메시지 중 본문이 완전히 같은 것을 검사합니다.
      </div>`;
  }

  async function handleRepeatScan() {
    if (state.loading || state.patching) return;

    const chatId = parseChatId();
    if (!chatId) {
      setStatus('크랙 채팅방 안에서 실행해 주세요.', 'error');
      return;
    }

    state.loading = true;
    state.cancelling = false;
    resetRepeatScan();
    setBusyUi(true);
    appendLog(`반복 검사 시작 · chatId=${chatId}`);

    try {
      const loaded = await ensureMessagesLoaded(chatId);
      const result = findExactAssistantRepeats(loaded.messages);
      state.repeat.groups = result.groups;
      state.repeat.skippedRerolls = result.skippedRerolls;
      state.repeat.scanned = true;
      renderRepeatGroups(result.groups);
      const text = repeatStatusText(result.groups, result.skippedRerolls);
      setStatus(text, result.groups.length ? 'warn' : 'ok');
      appendLog(text);
    } catch (error) {
      const cancelled = state.cancelling || /취소/.test(String(error?.message || ''));
      setStatus(
        cancelled ? '검사를 취소했습니다.' : `검사 실패: ${error.message || error}`,
        cancelled ? 'neutral' : 'error'
      );
      appendLog(cancelled ? '검사 취소' : `검사 실패 · ${error.message || error}`);
    } finally {
      state.loading = false;
      state.cancelling = false;
      setBusyUi(false);
    }
  }

  function getIncludedRerollItems() {
    return state.reroll.items.filter(item => !item.excluded);
  }

  function rerollStatusText(items) {
    const included = items.filter(item => !item.excluded);
    const unseen = included.filter(item => item.unseen).length;
    if (!items.length) return '화면에 없는 리롤이 없습니다.';
    if (!included.length) return '고른 리롤을 모두 빼서, 삭제할 항목이 없습니다.';
    let text = `화면에 없는 리롤 ${included.length.toLocaleString()}개를 삭제할 수 있습니다.`;
    const excluded = items.length - included.length;
    if (excluded) text += ` · ${excluded.toLocaleString()}개는 제외`;
    if (unseen) {
      text += ` · ${unseen.toLocaleString()}개는 지금 화면 밖이라 같은 묶음의 마지막 답을 남깁니다.`;
    }
    return text;
  }

  function renderRerollItems(items = state.reroll.items) {
    const preview = document.getElementById(ID.rerollList);
    if (!preview) return;

    if (!items.length) {
      preview.innerHTML = `
        <div class="lynn-cbe-empty">
          <strong>지울 리롤이 없습니다</strong>
          같은 답의 다른 버전 중, 지금 화면에 없는 것은 없습니다.
        </div>`;
      return;
    }

    const visible = items.slice(0, APP.maxReplacePreviewItems);
    const openIndexes = new Set(
      [...preview.querySelectorAll('.lynn-cbe-preview-item:not(.collapsed)')]
        .map(el => el.getAttribute('data-reroll-index'))
    );
    const keepOpenState = preview.querySelector('.lynn-cbe-preview-item');
    const html = visible.map((item, order) => {
      const action = item.excluded
        ? `<button type="button" class="lynn-cbe-mini-btn" data-reroll-include="${item.index}" title="다시 포함">＋</button>`
        : `<button type="button" class="lynn-cbe-mini-btn danger-lite" data-reroll-exclude="${item.index}" title="이 리롤은 지우지 않기">✕</button>`;
      const collapsed = keepOpenState
        ? !openIndexes.has(String(item.index))
        : order !== 0;
      return `
        <article class="lynn-cbe-preview-item ${item.excluded ? 'excluded' : ''} ${collapsed ? 'collapsed' : ''}" data-reroll-index="${item.index}">
          <header>
            <span class="lynn-cbe-role ai">AI</span>
            <b>#${(item.index + 1).toLocaleString()}</b>
            <span class="lynn-cbe-num">${item.excluded ? '제외됨' : item.unseen ? '화면 밖' : '리롤'}</span>
            <time>${escapeHtml(formatDate(item.createdAt))}</time>
            ${action}
            <span class="lynn-cbe-caret">⌄</span>
          </header>
          <div class="lynn-cbe-diff">
            <section class="lynn-cbe-repeat-body"><pre>${escapeHtml(item.before)}</pre></section>
          </div>
        </article>
      `;
    }).join('');

    const hiddenIncluded = items.slice(visible.length).filter(item => !item.excluded).length;
    const more = items.length > visible.length
      ? `<div class="lynn-cbe-more">${visible.length.toLocaleString()}개만 미리 보여줍니다. 목록에 없는 ${hiddenIncluded.toLocaleString()}개도 함께 삭제됩니다.</div>`
      : '';

    preview.innerHTML = html + more;
  }

  function resetRerollScan() {
    state.reroll.items = [];
    state.reroll.scanned = false;

    const preview = document.getElementById(ID.rerollList);
    if (!preview) return;
    preview.innerHTML = `
      <div class="lynn-cbe-empty">
        <strong>화면에 없는 리롤을 지웁니다</strong>
        로그에는 남아 있지만 지금 보이지 않는 AI 답변을 찾아 서버에서 삭제합니다.
      </div>`;
  }

  function setRerollItemExcluded(index, excluded) {
    const item = state.reroll.items.find(entry => entry.index === index);
    if (!item || item.excluded === excluded) return;
    item.excluded = excluded;
    renderRerollItems();
    setStatus(rerollStatusText(state.reroll.items), getIncludedRerollItems().length ? 'warn' : 'neutral');
    syncApplyButtons();
  }

  async function handleRerollScan() {
    if (state.loading || state.patching) return;

    const chatId = parseChatId();
    if (!chatId) {
      setStatus('크랙 채팅방 안에서 실행해 주세요.', 'error');
      return;
    }

    state.loading = true;
    state.cancelling = false;
    resetRerollScan();
    setBusyUi(true);
    appendLog(`빠진 리롤 검사 시작 · chatId=${chatId}`);

    try {
      const loaded = await ensureMessagesLoaded(chatId);
      const items = collectDiscardedRerolls(loaded.messages);
      state.reroll.items = items;
      state.reroll.scanned = true;
      renderRerollItems(items);
      const text = rerollStatusText(items);
      setStatus(text, items.length ? 'warn' : 'ok');
      appendLog(text);
    } catch (error) {
      const cancelled = state.cancelling || /취소/.test(String(error?.message || ''));
      setStatus(
        cancelled ? '검사를 취소했습니다.' : `검사 실패: ${error.message || error}`,
        cancelled ? 'neutral' : 'error'
      );
      appendLog(cancelled ? '검사 취소' : `검사 실패 · ${error.message || error}`);
    } finally {
      state.loading = false;
      state.cancelling = false;
      setBusyUi(false);
    }
  }

  async function runDeleteItems({ chatId, items, label, onFinish }) {
    state.patching = true;
    state.cancelling = false;
    setBusyUi(true);

    let success = 0;
    let failed = 0;
    const failures = [];
    const successIds = [];

    appendLog(`${label} 시작 · ${items.length.toLocaleString()}개`);

    for (let i = 0; i < items.length; i++) {
      if (state.cancelling) {
        appendLog(`사용자 취소 · ${success.toLocaleString()}개 성공 후 중단`);
        break;
      }

      const item = items[i];

      setStatus(
        `${label} 중 ${i + 1} / ${items.length} · 성공 ${success} · 실패 ${failed}`,
        'busy'
      );
      setProgress(i + 1, items.length);

      try {
        await deleteMessage(chatId, item.id);
        success += 1;
        successIds.push(item.id);
      } catch (error) {
        failed += 1;
        failures.push({
          id: item.id,
          role: item.role,
          status: error?.status ?? null,
          error: String(error?.message || error),
        });

        appendLog(
          `실패 ${i + 1}/${items.length} · ${roleLabel(item.role)} · ${item.id} · ${error.message || error}`
        );
      }

      if (i < items.length - 1) {
        await sleep(APP.patchDelayMs);
      }
    }

    const wasCancelled = state.cancelling;

    state.patching = false;
    state.cancelling = false;
    setBusyUi(false);

    if (failed) {
      console.warn(`[Lynn] ${label} failures:`, failures);
    }

    if (wasCancelled) {
      setStatus(
        `${label} 중단 · 성공 ${success.toLocaleString()} · 실패 ${failed.toLocaleString()} · 삭제한 메시지는 되돌릴 수 없습니다.`,
        'neutral'
      );
    } else if (failed) {
      setStatus(
        `${label} 완료 · 성공 ${success.toLocaleString()} · 실패 ${failed.toLocaleString()}.`,
        'warn'
      );
    } else {
      setStatus(
        `${label} 완료 · ${success.toLocaleString()}개를 삭제했습니다. 화면에 보이던 답은 그대로입니다.`,
        'ok'
      );
    }

    appendLog(`${label} 종료 · 성공 ${success.toLocaleString()} · 실패 ${failed.toLocaleString()}`);

    if (typeof onFinish === 'function') onFinish({ successIds, failed, wasCancelled });
    syncApplyButtons();
  }

  async function handleRerollApply() {
    if (state.loading || state.patching || !state.reroll.scanned) return;

    const included = getIncludedRerollItems();
    if (!included.length) {
      setStatus('삭제할 리롤이 없습니다.', 'neutral');
      return;
    }

    const chatId = parseChatId();
    if (!chatId || chatId !== state.loadedChatId) {
      setStatus('검사한 채팅방과 현재 채팅방이 다릅니다. 다시 검사해 주세요.', 'error');
      return;
    }

    const unseen = included.filter(item => item.unseen).length;
    const ok = confirm(
      `화면에 없는 리롤 ${included.length.toLocaleString()}개를 서버에서 삭제할까요?\n\n` +
      `지금 화면에 보이는 답은 남습니다.\n` +
      (unseen
        ? `그중 ${unseen.toLocaleString()}개는 지금 화면 밖이라, 같은 묶음의 마지막 답만 남깁니다.\n`
        : '') +
      `\n삭제한 메시지는 되돌릴 수 없습니다.`
    );
    if (!ok) return;

    await runDeleteItems({
      chatId,
      items: included,
      label: '리롤 삭제',
      onFinish: ({ successIds }) => {
        const deleted = new Set(successIds);
        if (deleted.size) {
          state.messages = state.messages.filter(message => !deleted.has(getMessageId(message)));
        }
        state.reroll.items = state.reroll.items.filter(item => !deleted.has(item.id));
        state.reroll.scanned = true;
        renderRerollItems();
        resetTurnAnalysis();
        resetRepeatScan();
      },
    });
  }

  function switchTab(tab) {
    const next = tab === 'repeat' || tab === 'reroll' ? tab : 'turn';
    state.activeTab = next;

    document.getElementById(ID.tabTurn)?.classList.toggle('active', next === 'turn');
    document.getElementById(ID.tabRepeat)?.classList.toggle('active', next === 'repeat');
    document.getElementById(ID.tabReroll)?.classList.toggle('active', next === 'reroll');

    const turnPane = document.getElementById(ID.paneTurn);
    const repeatPane = document.getElementById(ID.paneRepeat);
    const rerollPane = document.getElementById(ID.paneReroll);
    if (turnPane) turnPane.hidden = next !== 'turn';
    if (repeatPane) repeatPane.hidden = next !== 'repeat';
    if (rerollPane) rerollPane.hidden = next !== 'reroll';

    const turnApply = document.getElementById(ID.turnApply);
    const rerollApply = document.getElementById(ID.rerollApply);
    if (turnApply) turnApply.hidden = next !== 'turn';
    if (rerollApply) rerollApply.hidden = next !== 'reroll';

    if (next === 'turn' && state.turn.analyzed) {
      const ambiguousCount = state.turn.candidates.filter(item => item.ambiguous).length;
      setStatus(
        formatTurnAnalyzeStatus(
          state.turn.candidates.length,
          ambiguousCount,
          state.turn.skippedRerolls || 0
        ),
        ambiguousCount ? 'warn' : 'ok'
      );
      renderTurnSummary();
    } else if (next === 'repeat' && state.repeat.scanned) {
      setStatus(
        repeatStatusText(state.repeat.groups, state.repeat.skippedRerolls),
        state.repeat.groups.length ? 'warn' : 'ok'
      );
    } else if (next === 'reroll' && state.reroll.scanned) {
      setStatus(
        rerollStatusText(state.reroll.items),
        getIncludedRerollItems().length ? 'warn' : 'ok'
      );
    } else {
      setStatus('');
    }
  }
  let cbeThemeObserver = null;
  let cbeThemeSyncTimer = 0;

  function detectCbeTheme() {
    const html = document.documentElement;
    const body = document.body;

    const directHints = [
      html.getAttribute('data-theme'),
      body?.getAttribute('data-theme'),
      html.getAttribute('data-cmu-theme'),
      body?.getAttribute('data-cmu-theme'),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (/\bdark\b|theme-dark|dark-mode|color-scheme-dark/.test(directHints)) {
      return 'dark';
    }
    if (/\blight\b|theme-light|light-mode|color-scheme-light/.test(directHints)) {
      return 'light';
    }

    const structuralHints = [
      html.className,
      body?.className,
      html.style.colorScheme,
      body?.style?.colorScheme,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (/\bdark\b|theme-dark|dark-mode|color-scheme-dark/.test(structuralHints)) {
      return 'dark';
    }
    if (/\blight\b|theme-light|light-mode|color-scheme-light/.test(structuralHints)) {
      return 'light';
    }

    const parseRgb = value => {
      const m = String(value || '').match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
    };

    const luminance = rgb => {
      if (!rgb) return null;
      const [r, g, b] = rgb.map(v => v / 255);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };

    try {
      const samples = [
        getComputedStyle(body || html).backgroundColor,
        getComputedStyle(html).backgroundColor,
      ];

      for (const sample of samples) {
        const lum = luminance(parseRgb(sample));
        if (lum === null) continue;
        if (lum < 0.35) return 'dark';
        if (lum > 0.65) return 'light';
      }
    } catch (_) {}

    return 'dark';
  }

  function syncCbeTheme() {
    const theme = detectCbeTheme();
    const panel = document.getElementById(ID.panel);
    const overlay = document.getElementById(ID.overlay);

    if (panel) panel.dataset.cbeTheme = theme;
    if (overlay) overlay.dataset.cbeTheme = theme;
  }

  function scheduleCbeThemeSync(delay = 0) {
    clearTimeout(cbeThemeSyncTimer);
    cbeThemeSyncTimer = window.setTimeout(
      syncCbeTheme,
      Math.max(0, Number(delay) || 0)
    );
  }

  function ensureCbeThemeObserver() {
    if (cbeThemeObserver) return;

    const html = document.documentElement;
    const body = document.body;
    const targets = [html, body].filter(Boolean);

    cbeThemeObserver = new MutationObserver(() => {
      scheduleCbeThemeSync(0);
    });

    for (const target of targets) {
      cbeThemeObserver.observe(target, {
        attributes: true,
        attributeFilter: ['data-theme', 'data-cmu-theme', 'class', 'style'],
      });
    }
  }

  function closePanel() {
    if (state.loading || state.patching) {
      const ok = confirm('작업 중입니다. 패널만 닫아도 작업은 계속됩니다. 닫을까요?');
      if (!ok) return;
    }

    const overlay = document.getElementById(ID.overlay);
    if (overlay) overlay.style.display = 'none';
  }

  function openPanel() {
    const chatId = parseChatId();

    if (!chatId) {
      alert('크랙 채팅방 안에서만 사용할 수 있습니다.');
      return;
    }

    ensureUi();
    syncCbeTheme();

    const overlay = document.getElementById(ID.overlay);
    if (overlay) overlay.style.display = 'flex';

    if (state.loadedChatId && state.loadedChatId !== chatId && !state.patching && !state.loading) {
      state.loadedChatId = '';
      state.messages = [];
      resetTurnAnalysis();
      resetRepeatScan();
      resetRerollScan();
    }

    switchTab(state.activeTab);
  }

  function injectStyles() {
    if (document.getElementById('lynn-cbe-style')) return;

    const style = document.createElement('style');
    style.id = 'lynn-cbe-style';
    style.textContent = `
      @import url('https://fonts.googleapis.com/css2?family=Jua&display=swap');
      #${ID.launch}.lynn-cbe-native-toolbar-btn {
        pointer-events: auto !important; touch-action: manipulation !important;
        -webkit-tap-highlight-color: transparent;
      }
      #${ID.launch}.lynn-cbe-native-toolbar-btn .lynn-cbe-launch-icon {
        display: inline-flex !important; align-items: center !important; justify-content: center !important;
        width: 16px !important; height: 16px !important; line-height: 1 !important;
        font-size: 16px !important; font-weight: 700 !important;
        color: #f7c6dc !important;
        pointer-events: none !important; transform: translateY(-.25px);
      }
      :is(body, html)[data-theme="light"] #${ID.launch}.lynn-cbe-native-toolbar-btn .lynn-cbe-launch-icon {
        color: #d56b98 !important;
      }

      #${ID.overlay} {
        position: fixed; inset: 0; z-index: 2147483600;
        display: none; align-items: center; justify-content: center;
        padding: 16px; background: rgba(0,0,0,.62); box-sizing: border-box;
      }

      #${ID.panel} {
        --bg:#1c1c1e; --bg2:rgba(255,255,255,.04); --bg3:rgba(255,255,255,.02);
        --line:rgba(255,255,255,.14); --line2:rgba(255,255,255,.1);
        --fg:#e9e9f1; --dim:#b5b5c4; --dim2:#858596;
        --pri:#f3b4cf; --pri-fg:#3a2430; --input:#2a272c;
        --ai:#f7c6dc; --ai-bg:rgba(243,180,207,.16);
        --user:#f7c6dc; --user-bg:rgba(243,180,207,.16);
        --ok:#f7c6dc; --ok-bg:rgba(243,180,207,.16);
        --warn:#f0c27a; --warn-bg:rgba(240,194,122,.12);
        --del:#f0a0a8; --del-bg:rgba(240,160,168,.12); --ins-bg:rgba(243,180,207,.22);
        --busy:#f7c6dc; --busy-bg:rgba(243,180,207,.16);
        --spring:cubic-bezier(.34,1.42,.5,1);

        position: relative; isolation: isolate;
        width: min(640px,100%); max-height: calc(100vh - 32px);
        display: flex; flex-direction: column; overflow: hidden;
        border-radius: 11px; background: var(--bg); color: var(--fg);
        border: 1px solid rgba(243,180,207,.45);
        box-shadow: 0 34px 70px -26px rgba(0,0,0,.45), 0 0 18px rgba(243,180,207,.08);
        font-family: 'Pretendard','Pretendard Variable','Noto Sans KR',-apple-system,BlinkMacSystemFont,sans-serif;
        font-size: 13.5px; line-height: 1.7; color-scheme: dark;
        -webkit-font-smoothing: antialiased;
      }
      #${ID.panel}::before {
        content: ""; position: absolute; inset: 0; z-index: 0; pointer-events: none;
        background: var(--lynn-panel-bg);
      }
      #${ID.panel} > * { position: relative; z-index: 1; }

      #${ID.overlay}[data-lynn-cbe-theme="light"],
      #${ID.overlay}[data-lynn-cbe-theme="dark"] {
        background: rgba(0,0,0,.62);
      }

      #${ID.panel}[data-lynn-cbe-theme="light"],
      #${ID.panel}[data-lynn-cbe-theme="dark"] {
        color-scheme: dark;
      }

      #${ID.panel} * { box-sizing: border-box; }
      #${ID.panel} button { font-family: inherit; cursor: pointer; }
      #${ID.panel} input, #${ID.panel} select { font-family: inherit; font-size: 13px; }
      #${ID.panel} pre {
        margin: 0;
        font: 12px/1.65 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
        white-space: pre-wrap; overflow-wrap: anywhere;
      }
      #${ID.panel} mark {
        background: var(--del-bg); color: var(--del);
        padding: 0 2px; border-radius: 3px;
      }
      #${ID.panel} mark.g {
        background: var(--ins-bg); color: var(--ok); font-weight: 700;
      }
      #${ID.panel} del {
        background: var(--del-bg); color: var(--del);
        text-decoration: line-through; text-decoration-thickness: 1px;
        padding: 0 2px; border-radius: 3px;
      }
      #${ID.panel} ins {
        background: var(--ins-bg); color: var(--ok); text-decoration: none;
        padding: 0 2px; border-radius: 3px; font-weight: 700;
      }
      .lynn-cbe-num {
        min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }

      .lynn-cbe-head {
        display: flex; align-items: center; gap: 8px;
        padding: 14px 14px 12px 18px;
        border-bottom: 1px solid var(--line2); flex: 0 0 auto;
        background: transparent;
      }
      .lynn-cbe-head strong {
        flex: 1; margin: 0;
        font-family: 'Jua', sans-serif;
        font-size: 24px; font-weight: 400; line-height: 1; letter-spacing: .01em;
        color: #e9e9f1;
      }
      .lynn-cbe-heart { margin: 0 .16em; font-weight: 500; color: #f7c6dc; }
      .lynn-cbe-icon {
        width: 34px; height: 34px; min-width: 34px; min-height: 34px; border-radius: 8px;
        border: 0; background: transparent; color: #858596; padding: 0;
        display: grid; place-items: center; flex: none;
        transition: background .18s, color .18s, transform .3s var(--spring);
      }
      .lynn-cbe-icon svg.ic { width: 17px; height: 17px; display: block; }
      .lynn-cbe-icon svg.ic > * {
        transform-box: view-box; transform-origin: 12px 12px;
        transition: transform .5s var(--spring);
      }
      .lynn-cbe-icon:hover {
        background: rgba(255,255,255,.02); color: #e9e9f1; transform: translateY(-1px);
      }
      .lynn-cbe-icon:hover svg.ic > * { transform: rotate(90deg); }
      .lynn-cbe-icon:active { transform: scale(.9); }
      .lynn-cbe-icon:disabled { opacity: .3; cursor: not-allowed; transform: none; }

      .lynn-cbe-tabs {
        display: flex; flex-wrap: nowrap; background: rgba(255,255,255,.02);
        border: 0; gap: 3px;
        border-radius: 11px; padding: 3px; margin: 14px 16px 0; flex: 0 0 auto;
        max-width: calc(100% - 32px);
      }
      .lynn-cbe-repeat-body { grid-column: 1 / -1; }
      .lynn-cbe-tab {
        flex: 1; min-width: 0; height: auto; padding: 8px 3px; border: 0; border-radius: 8px;
        background: transparent; color: #858596;
        font-weight: 500; font-size: 12px; line-height: 1.25;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        transition: color .3s, background .25s, box-shadow .25s, text-shadow .25s;
      }
      .lynn-cbe-tab.active {
        background: rgba(243,180,207,.34); color: #ffe4ef; font-weight: 600;
        box-shadow: 0 0 0 1px rgba(243,180,207,.7), 0 0 14px rgba(243,180,207,.55);
        text-shadow: 0 0 10px rgba(243,180,207,.75);
      }
      .lynn-cbe-tab:hover:not(.active) { color: #b5b5c4; }
      .lynn-cbe-tab:disabled { opacity: .4; cursor: not-allowed; }

      .lynn-cbe-setup {
        border: 1px solid var(--line);
        border-radius: 11px;
        background: var(--bg2);
        padding: 12px;
      }

      .lynn-cbe-control-label {
        display: block;
        margin-bottom: 6px;
        color: var(--dim);
        font-size: 10.5px;
        font-weight: 800;
        letter-spacing: .04em;
      }

      .lynn-cbe-control-field { min-width: 0; }
      .lynn-cbe-control-field.grow { flex: 1; }

      .lynn-cbe-control-field input,
      .lynn-cbe-control-field select,
      .lynn-cbe-inline-select select {
        width: 100%;
        height: 36px;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--input);
        color: var(--fg);
        padding: 0 10px;
        outline: none;
        transition: border-color .24s, box-shadow .24s;
      }

      .lynn-cbe-control-field input:focus,
      .lynn-cbe-control-field select:focus,
      .lynn-cbe-inline-select select:focus,
      .lynn-cbe-search:focus {
        border-color: rgba(243,180,207,.5);
        box-shadow: 0 0 0 3.5px rgba(243,180,207,.16);
      }

      .lynn-cbe-control-field input::placeholder { color: var(--dim2); }

      .lynn-cbe-replace-meta {
        display: flex;
        align-items: end;
        gap: 10px;
      }
      .lynn-cbe-inline-select { width: 118px; }
      .lynn-cbe-inline-select .lynn-cbe-control-label { margin-bottom: 6px; }
      .lynn-cbe-inline-option {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        height: 36px;
        color: var(--dim);
        font-size: 11.5px;
        cursor: pointer;
        white-space: nowrap;
      }
      .lynn-cbe-inline-option input {
        accent-color: var(--ai);
        width: 13px;
        height: 13px;
      }
      .lynn-cbe-setup-spacer { flex: 1; }

      .lynn-cbe-turn-setup { display: grid; gap: 8px; }
      .lynn-cbe-turn-primary {
        display: flex;
        align-items: end;
        gap: 10px;
      }
      .lynn-cbe-turn-pattern input {
        font: 12.5px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
      }
      .lynn-cbe-turn-start { width: 112px; flex: 0 0 112px; }
      .lynn-cbe-turn-hint {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 7px;
        color: var(--dim);
        font-size: 11px;
        line-height: 1.45;
      }
      .lynn-cbe-repeat-setup { display: grid; gap: 10px; }
      .lynn-cbe-repeat-hits { flex: 1; }
      .lynn-cbe-turn-hint code {
        padding: 1px 5px;
        border-radius: 5px;
        background: var(--bg3);
        color: var(--fg);
        font: 10.5px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
      }

      .lynn-cbe-btn {
        display: inline-flex; align-items: center; justify-content: center;
        height: 34px; min-height: 34px; padding: 0 13px; border-radius: 8px;
        border: 1px solid var(--line); background: var(--bg2);
        color: var(--dim); font-weight: 500; font-size: 12.5px;
        transition: background .2s, color .2s, border-color .2s, transform .22s var(--spring), box-shadow .25s;
      }
      .lynn-cbe-btn[hidden] { display: none !important; }
      .lynn-cbe-btn:hover:not(:disabled) {
        background: rgba(255,255,255,.02); color: var(--fg); border-color: rgba(243,180,207,.5);
        transform: translateY(-1px);
      }
      .lynn-cbe-btn.primary {
        border: 1px solid transparent;
        border-radius: 8px;
        background: #f3b4cf;
        color: #3a2430;
        box-shadow: none;
        font-weight: 600;
      }
      .lynn-cbe-btn.primary:hover:not(:disabled) {
        background: #f3b4cf;
        box-shadow: 0 8px 20px -10px #f3b4cf;
        filter: brightness(1.04);
        color: #3a2430;
        border-color: transparent;
      }
      .lynn-cbe-btn.danger {
        height: 30px; padding: 0 13px; border-radius: 8px;
        border: 1px solid var(--del-bg); background: var(--del-bg);
        color: var(--del); font-weight: 700; font-size: 12px;
      }
      .lynn-cbe-btn.small {
        height: 34px; min-height: 34px; padding: 0 13px; border-radius: 8px; font-size: 12.5px; font-weight: 600;
      }
      #${ID.statusActions} .lynn-cbe-btn {
        height: 34px; min-height: 34px; min-width: 88px; padding: 0 13px;
        box-sizing: border-box; justify-content: center;
      }
      .lynn-cbe-btn:disabled { opacity: .38; cursor: not-allowed; transform: none; filter: none; box-shadow: none; }

      #${ID.status} {
        display: flex; align-items: center; gap: 9px; flex-wrap: wrap;
        margin: 11px 16px 0; padding: 9px 12px;
        border-radius: 10px; font-size: 12.5px; line-height: 1.45;
        background: rgba(127,127,127,.12); flex: 0 0 auto;
      }
      #${ID.status}[hidden] { display: none; }
      #${ID.status}[data-type="ok"] { background: var(--ok-bg); color: var(--ok); }
      #${ID.status}[data-type="error"] { background: var(--del-bg); color: var(--del); }
      #${ID.status}[data-type="warn"] { background: var(--warn-bg); color: var(--warn); }
      #${ID.status}[data-type="busy"] { background: var(--busy-bg); color: var(--busy); }
      #${ID.statusText} { flex: 1; min-width: 120px; }
      #${ID.statusText} b { font-weight: 800; }
      #${ID.statusExtra} { display: inline-flex; gap: 6px; flex-wrap: wrap; }
      #${ID.statusActions} { display: inline-flex; align-items: center; gap: 6px; flex: none; }

      .lynn-cbe-pill {
        font-size: 10.5px; font-weight: 800; padding: 2px 7px;
        border-radius: 999px; white-space: nowrap;
      }
      .lynn-cbe-pill.ai { background: var(--ai-bg); color: var(--ai); }
      .lynn-cbe-pill.user { background: var(--user-bg); color: var(--user); }
      .lynn-cbe-pill.warn { background: var(--warn-bg); color: var(--warn); }

      #${ID.progress} {
        height: 3px; border-radius: 99px; background: var(--bg3);
        margin: 9px 16px 0; overflow: hidden; flex: 0 0 auto;
      }
      #${ID.progress}[hidden] { display: none; }
      #${ID.progress} i {
        display: block; height: 100%; width: 0%;
        background: var(--busy); transition: width .2s ease;
      }

      .lynn-cbe-body {
        overflow-y: auto; overflow-x: hidden;
        padding: 12px 16px 16px;
        min-width: 0;
      }
      .lynn-cbe-pane[hidden] { display: none !important; }
      .lynn-cbe-pane { min-width: 0; }
      .lynn-cbe-setup + .lynn-cbe-preview-list,
      .lynn-cbe-setup + .lynn-cbe-check,
      .lynn-cbe-check + .lynn-cbe-tools { margin-top: 10px; }
      [data-lynn-cbe-turn-tools][hidden] { display: none !important; }

      .lynn-cbe-empty {
        padding: 32px 18px; border: 1px dashed var(--line2); border-radius: 12px;
        text-align: center; color: var(--dim); font-size: 12.5px; line-height: 1.7;
      }
      .lynn-cbe-empty strong {
        display: block; color: var(--fg); font-size: 13px;
        font-weight: 700; margin-bottom: 5px;
      }
      .lynn-cbe-more {
        margin-top: 7px; padding: 14px; border-radius: 10px;
        background: var(--bg2); color: var(--dim);
        text-align: center; font-size: 12px;
      }

      .lynn-cbe-preview-list {
        display: grid; gap: 7px;
        width: 100%; max-width: 100%; min-width: 0;
        overflow-x: hidden;
      }

      .lynn-cbe-preview-item {
        border: 1px solid var(--line); border-radius: 11px;
        background: var(--bg2); overflow: hidden;
      }
      .lynn-cbe-preview-item > header {
        display: flex; align-items: center; gap: 8px;
        padding: 8px 11px; font-size: 11px; color: var(--dim); cursor: pointer;
      }
      .lynn-cbe-preview-item > header b { color: var(--fg); font-size: 11.5px; }
      .lynn-cbe-preview-item > header time { margin-left: auto; }
      .lynn-cbe-preview-item > header .lynn-cbe-caret { opacity: .5; }
      .lynn-cbe-preview-item.collapsed .lynn-cbe-diff { display: none; }
      .lynn-cbe-preview-item.excluded { opacity: .45; }
      .lynn-cbe-preview-item > header .lynn-cbe-mini-btn { flex: 0 0 auto; }

      .lynn-cbe-role {
        display: inline-flex; align-items: center; justify-content: center;
        height: 19px; padding: 0 7px; border-radius: 5px;
        font-size: 10px; font-weight: 800; letter-spacing: .04em;
      }
      .lynn-cbe-role.ai { background: var(--ai-bg); color: var(--ai); }
      .lynn-cbe-role.user { background: var(--user-bg); color: var(--user); }

      .lynn-cbe-diff {
        display: grid; grid-template-columns: 1fr 1fr; gap: 1px;
        background: var(--line); border-top: 1px solid var(--line);
      }
      .lynn-cbe-diff > section { background: var(--bg); padding: 10px 11px; min-width: 0; }
      .lynn-cbe-diff .lynn-cbe-k {
        font-size: 10px; font-weight: 800; letter-spacing: .06em;
        color: var(--dim2); margin-bottom: 6px;
      }
      .lynn-cbe-diff pre { max-height: 150px; overflow: auto; }
      .lynn-cbe-diff textarea.lynn-cbe-after {
        display: block; width: 100%; min-height: 88px; max-height: 220px;
        box-sizing: border-box; margin: 0; padding: 8px; resize: vertical;
        border: 1px solid var(--line); border-radius: 8px;
        background: var(--bg); color: var(--fg);
        font: 12px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
        white-space: pre-wrap;
      }
      .lynn-cbe-diff .d-inline { display: none; }

      .lynn-cbe-check {
        display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
        margin-bottom: 12px; padding: 8px 13px; border-radius: 10px;
        background: var(--ok-bg); font-size: 12px; color: var(--ok); font-weight: 700;
      }
      #lynn-cbe-check-line[hidden] { display: none !important; }
      .lynn-cbe-check.off { background: var(--bg2); color: var(--dim); }

      .lynn-cbe-tools { display: flex; align-items: center; gap: 7px; margin-bottom: 10px; }
      .lynn-cbe-tools .lynn-cbe-search {
        flex: 1; height: 32px; border: 1px solid var(--line); border-radius: 8px;
        background: var(--input); color: var(--fg); padding: 0 11px; outline: none;
      }
      .lynn-cbe-tools .lynn-cbe-search::placeholder { color: var(--dim2); }
      .lynn-cbe-tools .lynn-cbe-toggle {
        display: inline-flex; align-items: center; gap: 6px;
        height: 32px; padding: 0 11px; border-radius: 9px;
        border: 1px solid var(--line2); background: transparent;
        color: var(--dim); font-size: 11.5px; font-weight: 700; cursor: pointer;
      }
      .lynn-cbe-tools .lynn-cbe-toggle input { accent-color: var(--ai); }

      .lynn-cbe-menu { position: relative; }
      .lynn-cbe-menu > summary {
        list-style: none; width: 32px; height: 32px; border-radius: 9px;
        border: 1px solid var(--line2); color: var(--dim);
        display: flex; align-items: center; justify-content: center; cursor: pointer;
      }
      .lynn-cbe-menu > summary::-webkit-details-marker { display: none; }
      .lynn-cbe-menu[open] > summary { background: var(--bg2); color: var(--fg); }
      .lynn-cbe-menu > div {
        position: absolute; right: 0; top: 38px; z-index: 5;
        display: grid; gap: 4px; padding: 6px; min-width: 168px;
        border: 1px solid var(--line2); border-radius: 10px;
        background: var(--bg); box-shadow: 0 12px 32px rgba(0,0,0,.35);
      }
      .lynn-cbe-menu > div button {
        height: 30px; padding: 0 10px; border: 0; border-radius: 7px;
        background: transparent; color: var(--fg);
        font-size: 12px; font-weight: 600; text-align: left;
      }
      .lynn-cbe-menu > div button:hover { background: var(--bg2); }

      .lynn-cbe-turn-item {
        display: flex; align-items: center; gap: 9px;
        width: 100%; max-width: 100%; min-width: 0;
        padding: 8px 10px; border: 1px solid var(--line);
        border-radius: 10px; background: var(--bg2);
        overflow: hidden;
      }
      .lynn-cbe-turn-item.is-start { box-shadow: inset 2px 0 0 var(--ai); }
      .lynn-cbe-turn-item.is-end { box-shadow: inset -2px 0 0 var(--user); }
      .lynn-cbe-turn-item.is-start.is-end { box-shadow: inset 2px 0 0 var(--ai), inset -2px 0 0 var(--user); }
      .lynn-cbe-turn-item.excluded { opacity: .45; }
      .lynn-cbe-turn-item.review { border-color: var(--warn-bg); flex-wrap: wrap; }
      .lynn-cbe-turn-item .lynn-cbe-idx {
        flex: 0 0 auto;
        font-size: 11px; color: var(--dim2); min-width: 42px;
      }
      .lynn-cbe-turn-item .lynn-cbe-text {
        flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        font: 11.5px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; color: var(--dim);
      }
      .lynn-cbe-turn-item .lynn-cbe-move {
        flex: 0 0 auto;
        font-size: 11.5px; font-weight: 800; font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .lynn-cbe-turn-item .lynn-cbe-move.changed { color: var(--warn); }
      .lynn-cbe-turn-item .lynn-cbe-move.same { color: var(--dim2); }
      .lynn-cbe-turn-item .lynn-cbe-item-actions {
        display: none;
        flex: 0 0 auto;
        gap: 4px;
      }
      .lynn-cbe-turn-item:hover .lynn-cbe-item-actions,
      .lynn-cbe-turn-item:focus-within .lynn-cbe-item-actions {
        display: flex;
      }
      .lynn-cbe-mini-btn {
        height: 26px; padding: 0 8px; border-radius: 7px;
        border: 1px solid var(--line2); background: transparent; color: var(--dim);
        font-size: 11px; font-weight: 700;
      }
      .lynn-cbe-mini-btn:hover { background: var(--bg3); color: var(--fg); }
      .lynn-cbe-mini-btn.selected { background: var(--ai-bg); color: var(--ai); border-color: transparent; }
      .lynn-cbe-mini-btn.danger-lite:hover { background: var(--del-bg); color: var(--del); }
      .lynn-cbe-occurrences {
        flex: 1 0 100%; margin-top: 7px; padding: 8px;
        border-radius: 8px; background: var(--warn-bg);
      }
      .lynn-cbe-occurrences strong {
        display: block; font-size: 11px; margin-bottom: 6px; color: var(--warn);
      }
      .lynn-cbe-occurrences > div { display: flex; flex-wrap: wrap; gap: 5px; }

      @media (max-width: 820px) {
        #${ID.overlay} { padding: 8px; align-items: stretch; }
        #${ID.panel} { max-height: calc(100vh - 16px); border-radius: 14px; }
        .lynn-cbe-body { padding: 10px 12px 14px; }
        .lynn-cbe-tabs, #${ID.status}, #${ID.progress} { margin-left: 12px; margin-right: 12px; }
        .lynn-cbe-setup { padding: 10px; }
        .lynn-cbe-replace-meta { flex-wrap: wrap; align-items: center; }
        .lynn-cbe-inline-select { width: 112px; }
        .lynn-cbe-turn-primary { display: grid; grid-template-columns: 1fr 96px; }
        .lynn-cbe-turn-primary .lynn-cbe-btn { grid-column: 1 / -1; }
        .lynn-cbe-turn-start { width: auto; min-width: 0; }

        .lynn-cbe-diff { grid-template-columns: 1fr; }
        .lynn-cbe-diff .d-before { display: none; }
        .lynn-cbe-diff .d-after { display: block; }
        .lynn-cbe-diff .d-inline { display: block; }

        .lynn-cbe-turn-item { flex-wrap: wrap; }
        .lynn-cbe-turn-item .lynn-cbe-text { flex-basis: 0; }
        .lynn-cbe-turn-item .lynn-cbe-item-actions {
          display: flex;
          flex: 1 0 100%;
          justify-content: flex-end;
          padding-top: 2px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  function ensureUi() {
    injectStyles();

    if (document.getElementById(ID.overlay)) return;

    const overlay = document.createElement('div');
    overlay.id = ID.overlay;

    overlay.innerHTML = `
      <div id="${ID.panel}" role="dialog" aria-modal="true" aria-label="로그 편집">
        <div class="lynn-cbe-head">
          <strong><span class="lynn-cbe-heart" aria-hidden="true">♥</span>로그 편집<span class="lynn-cbe-heart" aria-hidden="true">♥</span></strong>
          <button type="button" class="lynn-cbe-icon" data-lynn-cbe-close aria-label="닫기"><svg class="ic ic-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6.4 6.4 11.2 11.2M17.6 6.4 6.4 17.6"/></svg></button>
        </div>

        <div class="lynn-cbe-tabs">
          <button id="${ID.tabTurn}" type="button" class="lynn-cbe-tab active">연속 번호</button>
          <button id="${ID.tabRepeat}" type="button" class="lynn-cbe-tab">반복 검사</button>
          <button id="${ID.tabReroll}" type="button" class="lynn-cbe-tab">빠진 리롤</button>
        </div>

        <div id="${ID.status}" data-type="neutral" hidden>
          <span id="${ID.statusText}"></span>
          <span id="${ID.statusExtra}"></span>
          <span id="${ID.statusActions}">
            <button id="${ID.turnApply}" type="button" class="lynn-cbe-btn primary" disabled>재번호 적용</button>
            <button id="${ID.rerollApply}" type="button" class="lynn-cbe-btn primary" disabled hidden>리롤 삭제</button>
            <button id="${ID.cancel}" type="button" class="lynn-cbe-btn" disabled style="display:none">중단</button>
          </span>
        </div>

        <div id="${ID.progress}" hidden><i></i></div>

        <div class="lynn-cbe-body">
          <section id="${ID.paneTurn}" class="lynn-cbe-pane">
            <div class="lynn-cbe-setup lynn-cbe-turn-setup">
              <div class="lynn-cbe-turn-primary">
                <label class="lynn-cbe-control-field grow lynn-cbe-turn-pattern">
                  <span class="lynn-cbe-control-label">턴 번호 형식</span>
                  <input id="${ID.turnPattern}" type="text" autocomplete="off"
                         placeholder="예: **[{N}]**"
                         title="실제 숫자가 들어가는 자리를 {N}으로 적습니다">
                </label>

                <label class="lynn-cbe-control-field lynn-cbe-turn-start">
                  <span class="lynn-cbe-control-label">시작 턴</span>
                  <input id="${ID.turnStartNumber}" type="number" step="1" placeholder="자동">
                </label>

                <button id="${ID.turnAnalyze}" type="button" class="lynn-cbe-btn primary">턴 로그 분석</button>
              </div>

              <div class="lynn-cbe-turn-hint">
                <span>AI 메시지만 셉니다.</span>
                <span>숫자 자리만 <code>{N}</code>으로 바꿔 입력하세요.</span>
              </div>
            </div>

            <div class="lynn-cbe-check off" id="lynn-cbe-check-line" hidden>
              <span id="${ID.turnSummary}"></span>
            </div>

            <div class="lynn-cbe-tools" data-lynn-cbe-turn-tools hidden>
              <input id="${ID.turnFilter}" type="text" autocomplete="off"
                     class="lynn-cbe-search" placeholder="후보 안에서 번호 · 본문 검색">
              <label class="lynn-cbe-toggle">
                <input id="${ID.turnOnlyReview}" type="checkbox">
                검토 필요만
              </label>
              <details class="lynn-cbe-menu" id="${ID.turnMenu}">
                <summary title="더보기">⋯</summary>
                <div>
                  <button id="${ID.turnFirstAnchor}" type="button">첫 후보를 시작점으로</button>
                  <button id="${ID.turnLatestAnchor}" type="button">마지막 후보를 끝점으로</button>
                  <button id="${ID.turnExcludeFiltered}" type="button">검색결과 모두 제외</button>
                  <button id="${ID.turnIncludeFiltered}" type="button">검색결과 모두 포함</button>
                </div>
              </details>
            </div>

            <div id="${ID.turnCandidateList}" class="lynn-cbe-preview-list" style="margin-top:10px">
              <div class="lynn-cbe-empty">
                <strong>턴 번호 구간을 다시 매깁니다</strong>
                위에서 턴 번호 형식과 시작 턴을 정한 뒤 분석하세요.
              </div>
            </div>
          </section>

          <section id="${ID.paneRepeat}" class="lynn-cbe-pane" hidden>
            <div class="lynn-cbe-setup lynn-cbe-repeat-setup">
              <div class="lynn-cbe-turn-hint">
                <span>화면에 남아 있는 AI 메시지 중 본문이 완전히 같은 것을 찾습니다.</span>
                <span>빠진 리롤은 세지 않습니다.</span>
              </div>
              <div class="lynn-cbe-replace-meta">
                <span class="lynn-cbe-setup-spacer"></span>
                <button id="${ID.repeatScan}" type="button" class="lynn-cbe-btn primary">AI 반복 검사</button>
              </div>
            </div>

            <div id="${ID.repeatList}" class="lynn-cbe-preview-list" style="margin-top:10px">
              <div class="lynn-cbe-empty">
                <strong>같은 AI 메시지를 찾습니다</strong>
                화면에 남아 있는 AI 메시지 중 본문이 완전히 같은 것을 검사합니다.
              </div>
            </div>
          </section>

          <section id="${ID.paneReroll}" class="lynn-cbe-pane" hidden>
            <div class="lynn-cbe-setup lynn-cbe-repeat-setup">
              <div class="lynn-cbe-turn-hint">
                <span>로그에는 있지만 지금 화면에 없는 AI 리롤을 찾습니다.</span>
                <span>보이는 답은 남기고, 그 답의 다른 버전만 지웁니다.</span>
              </div>
              <div class="lynn-cbe-replace-meta">
                <span class="lynn-cbe-setup-spacer"></span>
                <button id="${ID.rerollScan}" type="button" class="lynn-cbe-btn primary">빠진 리롤 찾기</button>
              </div>
            </div>

            <div id="${ID.rerollList}" class="lynn-cbe-preview-list" style="margin-top:10px">
              <div class="lynn-cbe-empty">
                <strong>화면에 없는 리롤을 지웁니다</strong>
                로그에는 남아 있지만 지금 보이지 않는 AI 답변을 찾아 서버에서 삭제합니다.
              </div>
            </div>
          </section>
        </div>

      </div>
    `;

    overlay.addEventListener('click', event => {
      if (event.target === overlay) closePanel();
    });

    overlay.querySelector('[data-lynn-cbe-close]')?.addEventListener('click', closePanel);
    document.body.appendChild(overlay);
    syncCbeTheme();
    ensureCbeThemeObserver();

    document.getElementById(ID.tabTurn)?.addEventListener('click', () => switchTab('turn'));
    document.getElementById(ID.tabRepeat)?.addEventListener('click', () => switchTab('repeat'));
    document.getElementById(ID.tabReroll)?.addEventListener('click', () => switchTab('reroll'));

    document.getElementById(ID.repeatScan)?.addEventListener('click', handleRepeatScan);
    document.getElementById(ID.repeatList)?.addEventListener('click', (event) => {
      const header = event.target.closest('.lynn-cbe-preview-item > header');
      if (header) header.parentElement.classList.toggle('collapsed');
    });

    document.getElementById(ID.rerollScan)?.addEventListener('click', handleRerollScan);
    document.getElementById(ID.rerollApply)?.addEventListener('click', handleRerollApply);
    document.getElementById(ID.rerollList)?.addEventListener('click', (event) => {
      const excludeButton = event.target.closest('[data-reroll-exclude]');
      const includeButton = event.target.closest('[data-reroll-include]');
      if (excludeButton || includeButton) {
        event.preventDefault();
        event.stopPropagation();
        const rawIndex = (excludeButton || includeButton).getAttribute(
          excludeButton ? 'data-reroll-exclude' : 'data-reroll-include'
        );
        setRerollItemExcluded(Number(rawIndex), !!excludeButton);
        return;
      }

      const header = event.target.closest('.lynn-cbe-preview-item > header');
      if (header) header.parentElement.classList.toggle('collapsed');
    });

    document.getElementById(ID.turnAnalyze)?.addEventListener('click', handleTurnAnalyze);
    document.getElementById(ID.turnApply)?.addEventListener('click', handleTurnApply);
    document.getElementById(ID.turnPattern)?.addEventListener('input', invalidateTurnAnalysis);
    document.getElementById(ID.turnStartNumber)?.addEventListener('input', handleTurnStartNumberInput);
    document.getElementById(ID.turnFilter)?.addEventListener('input', renderTurnCandidates);
    document.getElementById(ID.turnOnlyReview)?.addEventListener('change', renderTurnCandidates);
    document.getElementById(ID.turnCandidateList)?.addEventListener('click', handleTurnCandidateListClick);
    document.getElementById(ID.turnFirstAnchor)?.addEventListener('click', handleTurnFirstAnchor);
    document.getElementById(ID.turnLatestAnchor)?.addEventListener('click', handleTurnLatestAnchor);
    document.getElementById(ID.turnExcludeFiltered)?.addEventListener(
      'click', () => handleBulkTurnCandidateMode('exclude')
    );
    document.getElementById(ID.turnIncludeFiltered)?.addEventListener(
      'click', () => handleBulkTurnCandidateMode('include')
    );

    document.getElementById(ID.cancel)?.addEventListener('click', handleCancel);

    document.addEventListener('keydown', event => {
      if (
        event.key === 'Escape' &&
        document.getElementById(ID.overlay)?.style.display !== 'none'
      ) {
        closePanel();
      }
    });

    switchTab(state.activeTab);
  }

  const CBE_NATIVE_BUTTON_FALLBACK_CLASS = 'relative inline-flex items-center gap-1 rounded-full text-sm font-medium leading-none transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:fill-current min-w-7 border border-border bg-card text-line-gray-1 hover:bg-secondary p-0 size-7 justify-center';

  function findCbeChatInput() {
    const selectors = [
      '.__chat_input_textarea',
      'p[data-placeholder*="메시지"], p[data-placeholder*="Message"], p[data-placeholder*="message"]',
      'textarea[placeholder*="메시지"], textarea[placeholder*="Message"], textarea[placeholder*="message"]',
      'div.ProseMirror[contenteditable="true"], div.tiptap[contenteditable="true"]',
    ];

    for (const selector of selectors) {
      const nodes = Array.from(document.querySelectorAll(selector));
      for (let i = nodes.length - 1; i >= 0; i--) {
        let el = nodes[i];
        if (el.matches?.('p[data-placeholder]')) el = el.closest('[contenteditable="true"]');
        if (!(el instanceof Element) || !el.isConnected || !el.closest('main')) continue;
        if (el.closest(`#${ID.panel}`)) continue;
        return el;
      }
    }

    return null;
  }

  function isUserscriptToolbarButton(btn) {
    const id = String(btn?.id || '');
    if (id === ID.launch) return true;
    if (btn?.getAttribute?.('data-lynn-cbe-toolbar-button') || btn?.getAttribute?.('data-cbe-toolbar-button')) return true;
    return /^(lynn-|cbe-|csp-|cap-|txt-|hlp-|cmu-|lore-|crack-pure|crack-ui|fullscreen)/.test(id);
  }

  function isCrackDefaultIconButton(btn) {
    if (!(btn instanceof HTMLButtonElement)) return false;
    if (isUserscriptToolbarButton(btn)) return false;
    if (btn.closest(`#${ID.panel}, #${ID.overlay}, #lynn-settings-panel, #lynn-bottom-model-popup`)) return false;
    if (typeof isChatComposerSendButton === 'function' && isChatComposerSendButton(btn)) return false;

    const label = String(btn.getAttribute('aria-label') || '');
    if (label.includes('단축어')) return true;

    const cls = String(btn.className || '');
    return cls.includes('rounded-full') && (cls.includes('size-7') || cls.includes('min-w-7'));
  }

  function findDefaultIconRow(scope) {
    if (!(scope instanceof Element)) return null;
    const shortcut = scope.querySelector('button[aria-label*="단축어"]');
    const parent = shortcut?.parentElement;
    if (!parent || !scope.contains(parent)) return null;

    const natives = [...parent.children].filter(isCrackDefaultIconButton);
    if (!natives.length) return null;

    return {
      toolbar: parent,
      base: natives[0],
      anchor: natives.length >= 3 ? natives[2] : natives[natives.length - 1],
    };
  }

  function findCbeToolbarInfo() {
    const scopes = [];
    const cmuWrapper = document.getElementById('cmu-toolbar-wrapper');
    if (cmuWrapper instanceof HTMLElement) scopes.push(cmuWrapper);

    const input = findCbeChatInput();
    if (input) {
      const form = input.closest('form');
      const scope = form || input.parentElement?.parentElement || input.parentElement;
      if (scope instanceof Element) scopes.push(scope);
    }

    for (const scope of scopes) {
      const row = findDefaultIconRow(scope);
      if (row) return row;
    }

    const fallbackScope = scopes[0];
    if (!(fallbackScope instanceof Element)) return null;
    const buttons = [...fallbackScope.querySelectorAll('button')].filter(isCrackDefaultIconButton);
    const base = buttons.find((btn) => btn.querySelector('svg')) || buttons[0] || null;
    if (!base?.parentElement) return null;
    const natives = [...base.parentElement.children].filter(isCrackDefaultIconButton);
    if (!natives.length) return null;
    return {
      toolbar: base.parentElement,
      base: natives[0],
      anchor: natives.length >= 3 ? natives[2] : natives[natives.length - 1],
    };
  }

  function createCbeLaunchButton(baseBtn) {
    const button = document.createElement('button');
    button.id = ID.launch;
    button.type = 'button';
    button.className = baseBtn instanceof HTMLButtonElement
      ? baseBtn.className
      : CBE_NATIVE_BUTTON_FALLBACK_CLASS;
    button.classList.add('lynn-cbe-native-toolbar-btn');
    button.setAttribute('data-lynn-cbe-toolbar-button', 'bulk-editor');
    button.title = '연속번호 · 반복 검사 · 빠진 리롤';
    button.setAttribute('aria-label', '연속번호 · 반복 검사 · 빠진 리롤');
    button.innerHTML = '<span class="lynn-cbe-launch-icon" aria-hidden="true">⇄</span>';
    button.addEventListener('mousedown', event => {
      event.preventDefault();
      event.stopPropagation();
    });
    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      openPanel();
    });
    return button;
  }

  function ensureLaunchButton() {
    injectStyles();

    const chatId = parseChatId();
    let button = document.getElementById(ID.launch);

    if (!logToolsEnabled || !chatId) {
      button?.remove?.();
      return false;
    }

    const info = findCbeToolbarInfo();
    if (!info?.toolbar) {
      button?.remove?.();
      return false;
    }

    if (!(button instanceof HTMLButtonElement)) {
      button?.remove?.();
      button = createCbeLaunchButton(info.base);
    }

    if (info.base instanceof HTMLButtonElement && button.dataset.cbeBaseClass !== info.base.className) {
      const keep = 'lynn-cbe-native-toolbar-btn';
      button.className = info.base.className;
      button.classList.add(keep);
      button.dataset.cbeBaseClass = info.base.className;
    }

    const anchor = info.anchor?.parentElement === info.toolbar ? info.anchor : null;
    if (anchor) {
      if (anchor.nextSibling !== button) info.toolbar.insertBefore(button, anchor.nextSibling);
    } else if (button.parentElement !== info.toolbar) {
      info.toolbar.appendChild(button);
    }

    ensureFullscreenButton();
    return true;
  }

  function init() {
    ensureLaunchButton();
    setInterval(ensureLaunchButton, 1000);
  }

  window.LynnLogTools = { open: openPanel, syncButton: ensureLaunchButton };
  ready(init);
  })();

  (function() {
    'use strict';

    const CONFIG = {
        apiBase: 'https://crack-api.wrtn.ai/crack-gen/v3',
        cursorKey: 'HCD_saveCursors',
        incrFormatKey: 'HCD_incrFormat',
        clipboardKey: 'HCD_clipboardOn',
        retryCount: 3,
        retryBaseDelay: 1500,
        chunkSize: 300,
        incrChunkSize: 50,
        hardLimit: 20000,
    };

    const ICONS = {
        close: `<svg class="ic ic-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6.4 6.4 11.2 11.2M17.6 6.4 6.4 17.6"/></svg>`,
        note: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`,
        edit: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
        trash: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
        copy: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`,
        check: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>`,
        disk: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`,
        spinner: `<svg class="spin" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>`,
        menu: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
        bookmark: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
        highlight: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
        highlightSmall: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
        settings: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
        sidebar: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="15" y1="3" x2="15" y2="21"/></svg>`,
        pencil: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>`,
        search: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
        moon: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
        sun: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`,
        forward: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/></svg>`,
        play: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="5 3 19 12 5 21 5 3"/></svg>`,
        stop: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>`,
    };

    const styles = `
        @import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css');
        @import url('https://fonts.googleapis.com/css2?family=Jua&display=block');
        .hcd-ctrl-bar{display:none;align-items:center;gap:8px;margin-top:12px;padding:10px 12px;background:var(--hcd-surface);border:1px solid var(--hcd-border);border-radius:12px}
        .hcd-ctrl-bar.active{display:flex}
        .hcd-ctrl-progress{flex:1;min-width:0}
        .hcd-ctrl-text{font-size:12px;font-weight:600;color:var(--hcd-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .hcd-ctrl-sub{font-size:10.5px;color:var(--hcd-text3);margin-top:1px}
        .hcd-stop-btn{width:34px;height:34px;border-radius:10px;border:none;background:var(--hcd-danger);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:.2s}.hcd-stop-btn:hover{opacity:.85}
        .hcd-clip-row{display:flex;align-items:center;gap:8px;margin-top:10px;padding:8px 12px;background:var(--hcd-surface);border:1px solid var(--hcd-border2);border-radius:12px;cursor:pointer;transition:.15s;-webkit-tap-highlight-color:transparent}
        .hcd-clip-row:hover{background:var(--hcd-accent-soft)}
        .hcd-clip-cb{width:16px;height:16px;accent-color:var(--hcd-accent);cursor:pointer;flex-shrink:0;margin:0}
        .hcd-clip-label{font-size:11.5px;font-weight:600;color:var(--hcd-text2);flex:1}
        .hcd-panel-overlay{--hcd-bg:#1c1c1e;--hcd-bg2:#1c1c1e;--hcd-surface:rgba(255,255,255,.04);--hcd-surface2:rgba(255,255,255,.02);--hcd-border:rgba(255,255,255,.14);--hcd-border2:rgba(255,255,255,.1);--hcd-text:#e9e9f1;--hcd-text2:#e9e9f1;--hcd-text3:#b5b5c4;--hcd-text4:#858596;--hcd-accent:#f3b4cf;--hcd-accent2:#f7c6dc;--hcd-accent-glow:rgba(243,180,207,.28);--hcd-accent-soft:rgba(243,180,207,.16);--hcd-accent-text:#f7c6dc;--hcd-accent-text2:#ffe4ef;--hcd-danger:#f0a0a8;--hcd-danger-soft:rgba(240,160,168,.12);--hcd-danger-text:#f0a0a8;--hcd-overlay:rgba(0,0,0,.62);--hcd-panel-shadow:0 34px 70px -26px rgba(0,0,0,.45),0 0 18px rgba(243,180,207,.08);--hcd-tab-active-bg:rgba(255,255,255,.04);--hcd-tab-active-color:#e9e9f1;--hcd-tab-active-shadow:0 1px 1px rgba(0,0,0,.25),0 12px 26px -20px rgba(0,0,0,.8);--hcd-btn-sec-bg:rgba(255,255,255,.04);--hcd-btn-sec-color:#b5b5c4;--hcd-btn-sec-border:rgba(255,255,255,.14);--hcd-input-bg:#2a272c;--hcd-input-focus:rgba(243,180,207,.16);--hcd-incr-bg:rgba(243,180,207,.16);--hcd-incr-border:rgba(243,180,207,.5);--hcd-incr-text:#f7c6dc;--hcd-incr-strong:#ffe4ef;--hcd-tag-html-bg:rgba(243,180,207,.2);--hcd-tag-html:#f7c6dc;--hcd-tag-txt-bg:rgba(255,255,255,.06);--hcd-tag-txt:#9ca3af;--hcd-tag-json-bg:rgba(141,206,176,.14);--hcd-tag-json:#8dceb0;--hcd-tag-incr-bg:rgba(243,180,207,.2);--hcd-tag-incr:#f7c6dc;--hcd-tag-full-bg:rgba(240,160,168,.12);--hcd-tag-full:#f0a0a8;--hcd-close-hover:rgba(255,255,255,.02);--hcd-close-hover-color:#e9e9f1;--hcd-warn-bg:rgba(240,194,122,.12);--hcd-warn-border:rgba(240,194,122,.35);--hcd-warn-text:#f0c27a;--hcd-status-ok:#8dceb0;--hcd-status-err:#f0a0a8;--hcd-grp-cnt-bg:rgba(255,255,255,.05);--hcd-scroll-thumb:rgba(255,255,255,.14);--hcd-rename-hover-bg:rgba(243,180,207,.14);--hcd-rename-hover-color:#f7c6dc;--hcd-spring:cubic-bezier(.34,1.42,.5,1);--hcd-ease:cubic-bezier(.2,.8,.3,1)}
        .hcd-panel-overlay,.hcd-panel-overlay.hcd-light{color-scheme:dark}
        .hcd-panel-overlay{position:fixed;inset:0;background:var(--hcd-overlay);z-index:2147483600;display:grid;place-items:center;padding:16px;box-sizing:border-box;opacity:0;animation:hcdOvlIn .3s var(--hcd-ease) both}
        .hcd-panel{position:relative;isolation:isolate;background:var(--hcd-bg);width:min(400px,100%);max-width:none;border-radius:16px;padding:0;border:1px solid rgba(243,180,207,.45);box-shadow:var(--hcd-panel-shadow);font:12.5px/1.55 'Pretendard','Pretendard Variable','Noto Sans KR',-apple-system,BlinkMacSystemFont,sans-serif;max-height:calc(100% - 8px);overflow:hidden;display:flex;flex-direction:column;min-height:0;color:#e9e9f1;color-scheme:dark;animation:hcdSheetIn .46s var(--hcd-spring) both;-webkit-font-smoothing:antialiased}
        .hcd-panel::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background:var(--lynn-panel-bg)}
        .hcd-header,.hcd-body{position:relative;z-index:1}
        .hcd-body{flex:1;min-height:0;overflow:auto;padding:12px 14px 14px;overscroll-behavior:contain;scrollbar-width:none;-ms-overflow-style:none;-webkit-overflow-scrolling:touch}
        .hcd-body::-webkit-scrollbar{width:0;height:0;display:none;background:transparent}
        .hcd-header{display:flex;align-items:center;gap:8px;margin:0;padding:12px 12px 10px 16px;border-bottom:1px solid rgba(255,255,255,.1);background:transparent;flex:none}
        .hcd-title{flex:1;min-width:0;font-size:20px;font-weight:400;color:#e9e9f1;letter-spacing:.01em;line-height:1;font-family:'Jua',sans-serif}
        .hcd-title-heart{margin:0 .14em;font-weight:500;color:#f7c6dc}
        .hcd-close-btn{width:30px;height:30px;min-width:30px;min-height:30px;padding:0;border:0;border-radius:8px;background:transparent;color:#858596;cursor:pointer;display:grid;place-items:center;flex:none;transition:background .18s,color .18s,transform .3s var(--hcd-spring)}
        .hcd-close-btn svg.ic{width:15px;height:15px;display:block}
        .hcd-close-btn svg.ic>*{transform-box:view-box;transform-origin:12px 12px;transition:transform .5s var(--hcd-spring)}
        .hcd-close-btn:hover{background:rgba(255,255,255,.02);color:#e9e9f1;transform:translateY(-1px)}
        .hcd-close-btn:hover svg.ic>*{transform:rotate(90deg)}
        .hcd-close-btn:active{transform:scale(.9)}
        .hcd-label{display:block;font-size:11.5px;font-weight:500;color:#b5b5c4;margin-bottom:5px;text-transform:none;letter-spacing:0}
        .hcd-select-wrap{position:relative;flex:1;min-width:0}
        .hcd-select{width:100%;padding:7px 10px;border:1px solid rgba(255,255,255,.14);border-radius:10px;font-size:12px;font-weight:500;background:var(--hcd-input-bg);color:#e9e9f1;cursor:pointer;outline:none;min-height:32px;font-family:inherit;transition:border-color .24s,box-shadow .24s;display:flex;align-items:center;justify-content:space-between;gap:8px;box-sizing:border-box;text-align:left}
        .hcd-select-label{flex:1;min-width:0;text-align:left}
        .hcd-select::after{content:"";width:10px;height:10px;flex:none;background:center/contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23f3b4cf' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")}
        .hcd-select:focus,.hcd-select[aria-expanded="true"]{border-color:rgba(243,180,207,.5);box-shadow:0 0 0 3px rgba(243,180,207,.16)}
        .hcd-select-menu{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:5;display:none;flex-direction:column;gap:2px;padding:6px;margin:0;list-style:none;background:var(--lynn-panel-bg);border:1px solid rgba(243,180,207,.45);border-radius:12px;box-shadow:0 14px 38px rgba(0,0,0,.44),0 0 18px rgba(243,180,207,.08);overflow:hidden}
        .hcd-select-wrap.is-open .hcd-select-menu{display:flex}
        .hcd-select-option{width:100%;margin:0;padding:8px 12px;border:0;border-radius:8px;background:transparent;color:#e9e9f1;font:inherit;font-size:12px;font-weight:500;text-align:left;cursor:pointer}
        .hcd-select-option:hover,.hcd-select-option:focus,.hcd-select-option[aria-selected="true"],.hcd-select-option.is-active{background:rgba(243,180,207,.28);color:#ffe4ef;outline:none}
        .hcd-actions{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:12px}
        .hcd-btn{padding:7px 10px;border:1px solid transparent;border-radius:10px;font-weight:600;cursor:pointer;background:#f3b4cf;color:#3a2430;display:flex;align-items:center;justify-content:center;gap:5px;font-size:12px;transition:transform .22s var(--hcd-spring),box-shadow .25s,background .2s,border-color .2s,color .2s;min-height:32px;-webkit-tap-highlight-color:transparent;font-family:inherit;box-shadow:none;letter-spacing:0}
        .hcd-btn:hover{transform:translateY(-1px);box-shadow:0 8px 18px -10px #f3b4cf}.hcd-btn:active{transform:scale(.96)}
        .hcd-btn.secondary{background:rgba(255,255,255,.04);color:#b5b5c4;box-shadow:none;border:1px solid rgba(255,255,255,.14);font-weight:500}
        .hcd-btn.secondary:hover{background:rgba(255,255,255,.02);color:#e9e9f1;border-color:rgba(243,180,207,.5);transform:translateY(-1px);box-shadow:none}
        .hcd-status{margin-top:10px;font-size:11.5px;color:var(--hcd-text3);text-align:center;min-height:18px}
        .hcd-incr-box{background:var(--hcd-incr-bg);border:1px solid var(--hcd-incr-border);padding:11px 13px;border-radius:12px;margin-bottom:12px;font-size:12px;line-height:1.5;color:var(--hcd-incr-text)}
        .hcd-incr-box strong{font-weight:700;color:var(--hcd-incr-strong)}
        .hcd-incr-row{display:flex;gap:6px;margin-top:10px;align-items:center}
        .hcd-incr-btn{flex:1;background:#f3b4cf;color:#3a2430;border:none;padding:7px 10px;border-radius:10px;font-weight:600;cursor:pointer;min-height:32px;font-size:12px;display:flex;align-items:center;justify-content:center;gap:5px;font-family:inherit;box-shadow:none;transition:transform .22s cubic-bezier(.34,1.42,.5,1),box-shadow .25s}
        .hcd-incr-btn:hover{transform:translateY(-1px);box-shadow:0 6px 18px rgba(229,154,184,.42)}
        @keyframes hcdOvlIn{from{opacity:0}to{opacity:1}}
        @keyframes hcdSheetIn{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
        .spin{animation:spin 1s linear infinite}@keyframes spin{100%{transform:rotate(360deg)}}`;

    const Platform = {
        async download(content, fileName, mime) {
            const fullMime = (mime.startsWith('text/') || mime === 'application/json') ? `${mime};charset=utf-8` : mime;
            const blob = new Blob([content], { type: fullMime });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = fileName; a.style.display = 'none';
            document.body.appendChild(a); a.click();
            setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 300);
        }
    };

    const Clipboard = {
        isOn() { try { return localStorage.getItem(CONFIG.clipboardKey) === '1'; } catch { return false; } },
        setOn(v) { try { localStorage.setItem(CONFIG.clipboardKey, v ? '1' : '0'); } catch {} },
        async copy(text) {
            try {
                if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
                return this._fallbackCopy(text);
            } catch { return this._fallbackCopy(text); }
        },
        _fallbackCopy(text) {
            const ta = document.createElement('textarea');
            ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px';
            document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); return true; }
            catch { return false; }
            finally { document.body.removeChild(ta); }
        }
    };

    const History = {
        _loadCursors() { try { return JSON.parse(localStorage.getItem(CONFIG.cursorKey) || '{}'); } catch { return {}; } },
        _saveCursors(obj) { try { localStorage.setItem(CONFIG.cursorKey, JSON.stringify(obj)); } catch {} },
        getCursor(chatroomId) { return this._loadCursors()[chatroomId] || null; },
        setCursor(chatroomId, data) { const c = this._loadCursors(); c[chatroomId] = data; this._saveCursors(c); },
        getIncrFormat() { try { return localStorage.getItem(CONFIG.incrFormatKey) || 'txt'; } catch { return 'txt'; } },
        setIncrFormat(f) { try { localStorage.setItem(CONFIG.incrFormatKey, f); } catch {} },
    };
    const API = {
        getCookie(name) { const v = `; ${document.cookie}`; const p = v.split(`; ${name}=`); return p.length === 2 ? decodeURIComponent(p.pop().split(';').shift()) : null; },
        getUrlInfo() {
            const path = String(window.location.pathname || '').replace(/\/+$/, '');
            let match = path.match(/\/stories\/([^/]+)\/episodes\/([^/]+)/);
            if (match) return { characterId: decodeURIComponent(match[1]), chatroomId: decodeURIComponent(match[2]) };
            match = path.match(/\/characters\/[^/]+\/chats\/([^/]+)/) || path.match(/\/u\/[^/]+\/c\/([^/]+)/);
            return match ? { characterId: '', chatroomId: decodeURIComponent(match[1]) } : null;
        },
                async _rawRequest(endpoint) {
            const token = this.getCookie('access_token');
            if (!token) throw new Error('로그인이 필요합니다.');
            const wrtnId = this.getCookie('__w_id');
            const headers = {
                Accept: 'application/json, text/plain, */*',
                Authorization: 'Bearer ' + token,
                platform: 'web',
                'wrtn-locale': 'ko-KR',
            };
            if (wrtnId) headers['x-wrtn-id'] = wrtnId;
            let res;
            try {
                res = await fetch(CONFIG.apiBase + endpoint, { credentials: 'include', headers });
            } catch {
                throw new Error('네트워크 오류');
            }
            if (res.status === 429) throw new Error('RATE_LIMITED');
            if (!res.ok) throw new Error('API 오류: ' + res.status);
            try { return await res.json(); } catch { throw new Error('JSON 파싱 실패'); }
        },
                async request(endpoint) {
            let lastError;
            for (let attempt = 0; attempt < CONFIG.retryCount; attempt++) {
                try { return await this._rawRequest(endpoint); } catch (e) { lastError = e; if (attempt < CONFIG.retryCount - 1) { await new Promise(r => setTimeout(r, CONFIG.retryBaseDelay * Math.pow(2, attempt))); } }
            }
            throw lastError;
        },
        async fetchAllMessages(chatroomId, cancelToken, onProgress) {
            const collected = []; const seen = new Set();
            let cursor = null; let chunk = 0;
            while (true) {
                if (cancelToken?.cancelled) throw new Error('USER_CANCELLED');
                const url = `/chats/${chatroomId}/messages?limit=${CONFIG.chunkSize}${cursor ? `&cursor=${cursor}` : ''}`;
                const data = await this.request(url);
                const msgs = data.data?.messages || [];
                chunk++;
                if (!msgs.length) break;
                for (const m of msgs) { if (!seen.has(m._id)) { seen.add(m._id); collected.push(m); } }
                if (onProgress) onProgress(collected.length, chunk);
                if (collected.length >= CONFIG.hardLimit) { console.warn(`[HCD] 하드리밋 도달 (${CONFIG.hardLimit}개)`); break; }
                cursor = data.data?.nextCursor;
                if (!cursor) break;
                await new Promise(r => setTimeout(r, 300));
            }
            return collected.reverse();
        },
        async fetchDetail(chatroomId) { return (await this.request(`/chats/${chatroomId}`)).data; },
        async fetchMessagesUntilId(chatroomId, targetId, onProgress) {
            const collected = [];
            const seen = new Set();
            let cursor = null;
            let chunk = 0;

            while (true) {
                const url = `/chats/${chatroomId}/messages?limit=${CONFIG.incrChunkSize}${cursor ? `&cursor=${cursor}` : ''}`;
                const data = await this.request(url);
                const msgs = data.data?.messages || [];
                chunk++;

                if (!msgs.length) break;
                if (chunk > 40) { console.warn('[HCD] 청크 역탐색 안전 제한 도달 (2000개). targetId를 찾지 못해 중단합니다.'); break; }

                let foundTarget = false;
                for (const m of msgs) {
                    if (m._id === targetId) { foundTarget = true; break; }
                    if (!seen.has(m._id)) { seen.add(m._id); collected.push(m); }
                }

                if (onProgress) onProgress(collected.length, chunk);
                if (foundTarget) break;

                cursor = data.data?.nextCursor;
                if (!cursor) break;

                await new Promise(r => setTimeout(r, 300));
            }

            return collected.reverse();
        }
    };

    const Generator = {
        escapeHtml(text) { return (text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;'); },
        getEmbeddedScript(userNote, title) {
            return `
                var userNote = ${JSON.stringify(userNote || '')};
                var docTitle = ${JSON.stringify(title || 'Chat')};
                var editMode = false; var bookmarks = []; var isDark = false;
                try { isDark = localStorage.getItem('hcd_dark') === '1'; } catch(e) {}
                var renderer = new marked.Renderer();
                renderer.code = function(code, language) { if (language) return '<div class="code-header">' + language + '</div><pre class="has-header"><code>' + code + '</code></pre>'; return '<pre><code>' + code + '</code></pre>'; };
                function parseContent(text) { if (!text) return ''; return marked.parse(text.replace(/&&(.+?)&&/g, '<mark>$1</mark>'), { renderer: renderer, breaks: true }); }
                function autoResize(ta) { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 5) + 'px'; }
                function getScrollContainer() { return document.querySelector('.content-area'); }
                window.toggleDarkMode = function() { isDark = !isDark; document.body.classList.toggle('dark-mode', isDark); try { localStorage.setItem('hcd_dark', isDark ? '1' : '0'); } catch(e) {} var btn = document.getElementById('darkModeBtn'); if (btn) btn.innerHTML = isDark ? '${ICONS.sun}' : '${ICONS.moon}'; var badge = document.getElementById('darkModeStatus'); if (badge) { badge.textContent = isDark ? 'ON' : 'OFF'; badge.className = 'mode-badge ' + (isDark ? 'on' : 'off'); } };
                if (isDark) document.body.classList.add('dark-mode');
                document.addEventListener('DOMContentLoaded', function() { if (isDark) { var btn = document.getElementById('darkModeBtn'); if (btn) btn.innerHTML = '${ICONS.sun}'; var badge = document.getElementById('darkModeStatus'); if (badge) { badge.textContent = 'ON'; badge.className = 'mode-badge on'; } } });
                var _searchTimer = null;
                window.onSearchInput = function(val) { clearTimeout(_searchTimer); _searchTimer = setTimeout(function() { performSearch(val); }, 250); };
                function performSearch(query) { var list = document.getElementById('searchResults'); var countEl = document.getElementById('searchCount'); if (!list) return; document.querySelectorAll('.msg-wrapper').forEach(function(w) { w.classList.remove('search-match'); }); if (!query || query.length < 2) { list.innerHTML = '<div class="rsb-empty">2글자 이상 입력하세요</div>'; if (countEl) countEl.textContent = ''; return; } var wrappers = document.querySelectorAll('.msg-wrapper'); var results = []; var lq = query.toLowerCase(); wrappers.forEach(function(w, idx) { var mc = w.querySelector('.msg-content'); if (!mc) return; var text = mc.textContent || ''; if (text.toLowerCase().indexOf(lq) === -1) return; var role = w.classList.contains('user') ? 'User' : 'AI'; var pos = text.toLowerCase().indexOf(lq); var start = Math.max(0, pos - 20); var end = Math.min(text.length, pos + query.length + 30); var preview = (start > 0 ? '...' : '') + text.substring(start, end) + (end < text.length ? '...' : ''); results.push({ idx: idx, role: role, preview: preview }); w.classList.add('search-match'); }); if (countEl) countEl.textContent = results.length + '건'; if (!results.length) { list.innerHTML = '<div class="rsb-empty">검색 결과가 없습니다</div>'; return; } list.innerHTML = results.map(function(r) { var safe = r.preview.replace(/</g,'&lt;').replace(/>/g,'&gt;'); var esc = query.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&'); safe = safe.replace(new RegExp('(' + esc + ')', 'gi'), '<span class="search-match-text">$1</span>'); return '<div class="search-item" onclick="scrollToSearch(' + r.idx + ')"><span class="bm-role ' + r.role.toLowerCase() + '">' + r.role + '</span><span class="search-preview">' + safe + '</span></div>'; }).join(''); }
                window.clearSearch = function() { var input = document.getElementById('searchInput'); if (input) input.value = ''; performSearch(''); };
                window.scrollToSearch = function(idx) { var w = document.querySelectorAll('.msg-wrapper')[idx]; if (!w) return; w.classList.add('flash'); setTimeout(function(){ w.classList.remove('flash'); }, 1500); var input = document.getElementById('searchInput'); var query = input ? input.value.trim() : ''; var mc = w.querySelector('.msg-content'); if (query && mc) { var walker = document.createTreeWalker(mc, NodeFilter.SHOW_TEXT, null, false); var lq = query.toLowerCase(); var node, found = false; while (node = walker.nextNode()) { var pos = node.textContent.toLowerCase().indexOf(lq); if (pos === -1) continue; var range = document.createRange(); range.setStart(node, pos); range.setEnd(node, pos + query.length); var span = document.createElement('span'); span.className = 'search-flash'; span.style.cssText = 'background:#ff6b6b;color:#fff;padding:0 2px;border-radius:3px;transition:background 0.3s'; try { range.surroundContents(span); } catch(e) { break; } span.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(function(s){ s.style.background = '#ffe066'; s.style.color = '#333'; }, 300, span); setTimeout(function(s){ s.style.background = '#ff6b6b'; s.style.color = '#fff'; }, 600, span); setTimeout(function(s){ s.style.background = '#ffe066'; s.style.color = '#333'; }, 900, span); setTimeout(function(s){ var parent = s.parentNode; if (parent) { parent.replaceChild(document.createTextNode(s.textContent), s); parent.normalize(); } }, 1500, span); found = true; break; } if (found) return; } var bubble = w.querySelector('.msg-bubble'); if (bubble) bubble.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
                window.toggleRightSidebar = function() { document.body.classList.toggle('rsb-open'); };
                window.showPanel = function(panelId) { document.querySelectorAll('.rsb-panel').forEach(function(p){ p.classList.remove('active'); }); document.querySelectorAll('.rsb-icon').forEach(function(i){ i.classList.remove('active'); }); var panel = document.getElementById('panel-' + panelId); var icon = document.querySelector('[data-panel="' + panelId + '"]'); if (panel) panel.classList.add('active'); if (icon) icon.classList.add('active'); if (!document.body.classList.contains('rsb-open')) document.body.classList.add('rsb-open'); if (panelId === 'search') { var si = document.getElementById('searchInput'); if (si) setTimeout(function(){ si.focus(); }, 100); } };
                window.toggleEditMode = function() { var sc = getScrollContainer(); var anchor = null, anchorTop = 0; if (sc) { var wrappers = document.querySelectorAll('.msg-wrapper'); var viewMid = sc.getBoundingClientRect().top + sc.clientHeight / 2; var bestDist = Infinity; wrappers.forEach(function(w) { var r = w.getBoundingClientRect(); var d = Math.abs(r.top + r.height / 2 - viewMid); if (d < bestDist) { bestDist = d; anchor = w; } }); if (anchor) anchorTop = anchor.getBoundingClientRect().top; } editMode = !editMode; document.body.classList.toggle('edit-mode-on', editMode); document.getElementById('editModeStatus').textContent = editMode ? 'ON' : 'OFF'; document.getElementById('editModeStatus').className = 'mode-badge ' + (editMode ? 'on' : 'off'); if (sc && anchor) { void sc.offsetHeight; sc.scrollTop += (anchor.getBoundingClientRect().top - anchorTop); } };
                window.enterEditMode = function(btn) { var wrapper = btn.closest('.msg-wrapper'); var contentDiv = wrapper.querySelector('.msg-content'); var bubble = wrapper.querySelector('.msg-bubble'); var rawText = decodeURIComponent(contentDiv.dataset.raw); var sc = getScrollContainer(); var rect = bubble.getBoundingClientRect(); bubble.style.width = rect.width + 'px'; bubble.style.maxWidth = rect.width + 'px'; bubble.style.minWidth = rect.width + 'px'; var bottomBefore = bubble.getBoundingClientRect().bottom; var editor = document.createElement('textarea'); editor.className = 'edit-area'; editor.value = rawText; editor.addEventListener('input', function() { autoResize(this); }); var actions = wrapper.querySelector('.msg-actions'); actions.innerHTML = '<button onclick="saveEdit(this)" class="action-btn save" title="확인">${ICONS.check}</button><button onclick="cancelEdit(this)" class="action-btn cancel" title="취소">${ICONS.close}</button><button onclick="applyHighlightInEditor(this)" class="action-btn hl-apply" title="형광펜 (&&)">${ICONS.highlightSmall}</button>'; wrapper.classList.add('editing'); contentDiv.style.display = 'none'; bubble.insertBefore(editor, contentDiv); autoResize(editor); editor.focus(); if (sc) { void sc.offsetHeight; sc.scrollTop += (bubble.getBoundingClientRect().bottom - bottomBefore); } };
                window.applyHighlightInEditor = function(btn) { var wrapper = btn.closest('.msg-wrapper'); var editor = wrapper.querySelector('.edit-area'); if (!editor) return; var start = editor.selectionStart, end = editor.selectionEnd; if (start === end) { alert('형광펜을 적용할 텍스트를 드래그로 선택해주세요.'); return; } var text = editor.value, selected = text.substring(start, end); if (text.substring(start - 2, start) === '&&' && text.substring(end, end + 2) === '&&') { editor.value = text.substring(0, start - 2) + selected + text.substring(end + 2); editor.selectionStart = start - 2; editor.selectionEnd = end - 2; } else { editor.value = text.substring(0, start) + '&&' + selected + '&&' + text.substring(end); editor.selectionStart = start + 2; editor.selectionEnd = end + 2; } autoResize(editor); editor.focus(); };
                window.saveEdit = function(btn) { var wrapper = btn.closest('.msg-wrapper'); var bubble = wrapper.querySelector('.msg-bubble'); var editor = wrapper.querySelector('.edit-area'); var contentDiv = wrapper.querySelector('.msg-content'); var sc = getScrollContainer(); var bottomBefore = bubble.getBoundingClientRect().bottom; contentDiv.dataset.raw = encodeURIComponent(editor.value); contentDiv.innerHTML = parseContent(editor.value); editor.remove(); contentDiv.style.display = 'block'; bubble.style.width = ''; bubble.style.maxWidth = ''; bubble.style.minWidth = ''; wrapper.classList.remove('editing'); restoreButtons(wrapper); renderHighlightList(); if (sc) { void sc.offsetHeight; sc.scrollTop += (bubble.getBoundingClientRect().bottom - bottomBefore); } };
                window.cancelEdit = function(btn) { var wrapper = btn.closest('.msg-wrapper'); var bubble = wrapper.querySelector('.msg-bubble'); var sc = getScrollContainer(); var bottomBefore = bubble.getBoundingClientRect().bottom; wrapper.querySelector('.edit-area').remove(); wrapper.querySelector('.msg-content').style.display = 'block'; bubble.style.width = ''; bubble.style.maxWidth = ''; bubble.style.minWidth = ''; wrapper.classList.remove('editing'); restoreButtons(wrapper); if (sc) { void sc.offsetHeight; sc.scrollTop += (bubble.getBoundingClientRect().bottom - bottomBefore); } };
                window.deleteMsg = function(btn) { if(!confirm('이 메시지를 삭제하시겠습니까?')) return; var wrapper = btn.closest('.msg-wrapper'); var idx = Array.from(document.querySelectorAll('.msg-wrapper')).indexOf(wrapper); var bmIdx = bookmarks.findIndex(function(b){return b.idx===idx;}); if(bmIdx > -1) bookmarks.splice(bmIdx, 1); bookmarks.forEach(function(b){ if(b.idx > idx) b.idx--; }); wrapper.remove(); renderBookmarkList(); renderHighlightList(); };
                function restoreButtons(wrapper) { wrapper.querySelector('.msg-actions').innerHTML = '<button onclick="enterEditMode(this)" class="action-btn" title="수정">${ICONS.edit}</button><button onclick="deleteMsg(this)" class="action-btn delete" title="삭제">${ICONS.trash}</button><button onclick="toggleBookmark(this)" class="action-btn bm-btn" title="북마크">${ICONS.bookmark}</button>'; }
                document.addEventListener('mouseup', function() { if (!editMode) return; var sel = window.getSelection(); if (!sel.rangeCount || sel.isCollapsed) return; var range = sel.getRangeAt(0); var container = range.commonAncestorContainer; var msgContent = (container.nodeType === 3 ? container.parentNode : container).closest('.msg-content'); if (!msgContent || msgContent.closest('.right-sidebar')) return; var mark = document.createElement('mark'); try { range.surroundContents(mark); } catch(e) {} sel.removeAllRanges(); syncRawFromDom(msgContent); renderHighlightList(); });
                function syncRawFromDom(msgContent) { var raw = decodeURIComponent(msgContent.dataset.raw); var newRaw = raw; msgContent.querySelectorAll('mark').forEach(function(m) { var t = m.textContent; if (newRaw.includes('&&' + t + '&&')) return; var idx = newRaw.indexOf(t); if (idx !== -1) newRaw = newRaw.substring(0, idx) + '&&' + t + '&&' + newRaw.substring(idx + t.length); }); msgContent.dataset.raw = encodeURIComponent(newRaw); }
                window.clearAllHighlights = function() { if(!confirm('모든 형광펜을 제거하시겠습니까?')) return; document.querySelectorAll('.msg-content').forEach(function(mc) { mc.querySelectorAll('mark').forEach(function(m) { m.parentNode.replaceChild(document.createTextNode(m.textContent), m); }); mc.normalize(); mc.dataset.raw = encodeURIComponent(decodeURIComponent(mc.dataset.raw).replace(/&&(.+?)&&/g, '$1')); }); renderHighlightList(); };
                function renderHighlightList() { var list = document.getElementById('highlightList'); if (!list) return; var items = []; document.querySelectorAll('.msg-wrapper').forEach(function(w, idx) { var marks = w.querySelectorAll('.msg-content mark'); if (!marks.length) return; var role = w.classList.contains('user') ? 'User' : 'AI'; marks.forEach(function(m, mi) { items.push({ idx: idx, markIdx: mi, role: role, text: m.textContent.substring(0, 50) }); }); }); if (!items.length) { list.innerHTML = '<div class="rsb-empty">형광펜이 없습니다</div>'; return; } list.innerHTML = items.map(function(item) { var safeText = item.text.replace(/</g,'&lt;').replace(/>/g,'&gt;'); return '<div class="hl-item" onclick="scrollToMark(' + item.idx + ',' + item.markIdx + ')"><span class="bm-role ' + item.role.toLowerCase() + '">' + item.role + '</span><span class="hl-text" title="' + safeText + '"><mark>' + safeText + '</mark></span><button class="bm-remove" onclick="event.stopPropagation();removeHighlight(' + item.idx + ',' + item.markIdx + ')" title="제거">✕</button></div>'; }).join(''); }
                window.scrollToMark = function(wrapperIdx, markIdx) { var wrapper = document.querySelectorAll('.msg-wrapper')[wrapperIdx]; if (!wrapper) return; var target = wrapper.querySelectorAll('.msg-content mark')[markIdx]; if (!target) { scrollToMsg(wrapperIdx); return; } target.scrollIntoView({ behavior: 'smooth', block: 'center' }); target.style.transition = 'background 0.3s'; target.style.background = '#ff6b6b'; setTimeout(function() { target.style.background = '#ffe066'; }, 300); setTimeout(function() { target.style.background = '#ff6b6b'; }, 600); setTimeout(function() { target.style.background = ''; target.style.transition = ''; }, 900); };
                window.removeHighlight = function(wrapperIdx, markIdx) { var wrapper = document.querySelectorAll('.msg-wrapper')[wrapperIdx]; if (!wrapper) return; var msgContent = wrapper.querySelector('.msg-content'); var target = msgContent.querySelectorAll('mark')[markIdx]; if (!target) return; target.parentNode.replaceChild(document.createTextNode(target.textContent), target); msgContent.normalize(); var raw = decodeURIComponent(msgContent.dataset.raw); var regex = /&&(.+?)&&/g; var match, count = 0, newRaw = raw; while ((match = regex.exec(raw)) !== null) { if (count === markIdx) { newRaw = raw.substring(0, match.index) + match[1] + raw.substring(match.index + match[0].length); break; } count++; } msgContent.dataset.raw = encodeURIComponent(newRaw); renderHighlightList(); };
                window.toggleBookmark = function(btn) { var wrapper = btn.closest('.msg-wrapper'); var idx = Array.from(document.querySelectorAll('.msg-wrapper')).indexOf(wrapper); var bmIdx = bookmarks.findIndex(function(b){return b.idx===idx;}); if (bmIdx > -1) { bookmarks.splice(bmIdx, 1); wrapper.classList.remove('bookmarked'); renderBookmarkList(); } else { var preview = (wrapper.querySelector('.msg-content')?.textContent || '').substring(0, 40).trim() || '북마크'; var name = prompt('북마크 이름을 입력하세요:', preview); if (name === null) return; bookmarks.push({ idx: idx, name: name || preview }); wrapper.classList.add('bookmarked'); renderBookmarkList(); } };
                function renderBookmarkList() { var list = document.getElementById('bookmarkList'); if (!list) return; if (!bookmarks.length) { list.innerHTML = '<div class="rsb-empty">북마크가 없습니다</div>'; return; } var sorted = bookmarks.slice().sort(function(a,b){return a.idx-b.idx;}); var wrappers = document.querySelectorAll('.msg-wrapper'); list.innerHTML = sorted.map(function(bm) { var w = wrappers[bm.idx]; if(!w) return ''; var role = w.classList.contains('user') ? 'User' : 'AI'; var safeName = bm.name.replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); return '<div class="bm-item" onclick="scrollToMsg(' + bm.idx + ')"><span class="bm-role ' + role.toLowerCase() + '">' + role + '</span><span class="bm-text" title="' + safeName + '">' + safeName + '</span><button class="bm-edit" onclick="event.stopPropagation();renameBm(' + bm.idx + ')" title="이름 변경">${ICONS.pencil}</button><button class="bm-remove" onclick="event.stopPropagation();removeBm(' + bm.idx + ')" title="삭제">✕</button></div>'; }).join(''); }
                window.scrollToMsg = function(idx) { var w = document.querySelectorAll('.msg-wrapper')[idx]; if (!w) return; var bubble = w.querySelector('.msg-bubble'); if (bubble) bubble.scrollIntoView({ behavior: 'smooth', block: 'start' }); w.classList.add('flash'); setTimeout(function(){ w.classList.remove('flash'); }, 1500); };
                window.renameBm = function(idx) { var bm = bookmarks.find(function(b){return b.idx===idx;}); if(!bm) return; var n = prompt('북마크 이름 변경:', bm.name); if(n === null) return; bm.name = n || bm.name; renderBookmarkList(); };
                window.removeBm = function(idx) { var i = bookmarks.findIndex(function(b){return b.idx===idx;}); if(i > -1) bookmarks.splice(i, 1); document.querySelectorAll('.msg-wrapper')[idx]?.classList.remove('bookmarked'); renderBookmarkList(); };
                window.downloadModifiedHtml = function() { if(document.querySelector('.edit-area')) { alert('편집 중인 메시지가 있습니다. 먼저 확인 또는 취소를 눌러주세요.'); return; } var clone = document.documentElement.cloneNode(true); clone.querySelector('body')?.classList.remove('rsb-open','edit-mode-on'); clone.querySelectorAll('.search-match').forEach(function(el) { el.classList.remove('search-match'); }); var si = clone.querySelector('#searchInput'); if (si) si.value = ''; var sr = clone.querySelector('#searchResults'); if (sr) sr.innerHTML = '<div class="rsb-empty">2글자 이상 입력하세요</div>'; var sc = clone.querySelector('#searchCount'); if (sc) sc.textContent = ''; var htmlStr = '<!DOCTYPE html>' + clone.outerHTML; var blob = new Blob([htmlStr], { type: 'text/html;charset=utf-8' }); var url = URL.createObjectURL(blob); var a = document.createElement('a'); a.href = url; a.download = docTitle + '_edited.html'; document.body.appendChild(a); a.click(); setTimeout(function() { document.body.removeChild(a); URL.revokeObjectURL(url); }, 300); };
            `;
        },
        buildHtml(title, messages, userNote) {
            const renderer = new marked.Renderer();
            renderer.code = function(code, language) { if (language) return `<div class="code-header">${language}</div><pre class="has-header"><code>${code}</code></pre>`; return `<pre><code>${code}</code></pre>`; };
            const contentHtml = messages.map((msg, i) => { const rawContent = encodeURIComponent(msg.content); const roleClass = msg.role === 'user' ? 'user' : 'assistant'; const rendered = marked.parse(msg.content.replace(/&&(.+?)&&/g, '<mark>$1</mark>'), { renderer, breaks: true }); return `<div class="msg-wrapper ${roleClass}" data-idx="${i}"><div class="msg-bubble"><div class="msg-content" data-raw="${rawContent}">${rendered}</div><div class="msg-actions"><button onclick="enterEditMode(this)" class="action-btn" title="수정">${ICONS.edit}</button><button onclick="deleteMsg(this)" class="action-btn delete" title="삭제">${ICONS.trash}</button><button onclick="toggleBookmark(this)" class="action-btn bm-btn" title="북마크">${ICONS.bookmark}</button></div></div></div>`; }).join('');
            const escapedNote = this.escapeHtml(userNote).replace(/\n/g, '<br>');
            return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"><title>${this.escapeHtml(title)}</title><script src="https://cdn.jsdelivr.net/npm/marked@4.3.0/marked.min.js"><\/script><style>:root { --bg: #f8f9fa; --user-bg: #495057; --user-text: white; --ai-bg: #e7f5ff; --text: #333; --header-bg: white; --header-border: #eee; --sidebar-bg: white; --sidebar-icon-bg: #f8f9fa; --sidebar-border: #eee; --panel-header-bg: #fff; --input-bg: #fff; --input-border: #dee2e6; --input-text: #333; --item-hover: #f8f9fa; --item-border: #f1f3f5; --muted: #868e96; --shadow: rgba(0,0,0,0.1); } body.dark-mode { --bg: #1a1b1e; --user-bg: #4dabf7; --user-text: #1a1b1e; --ai-bg: #25262b; --text: #c1c2c5; --header-bg: #25262b; --header-border: #373a40; --sidebar-bg: #25262b; --sidebar-icon-bg: #1a1b1e; --sidebar-border: #373a40; --panel-header-bg: #2c2e33; --input-bg: #2c2e33; --input-border: #495057; --input-text: #c1c2c5; --item-hover: #2c2e33; --item-border: #373a40; --muted: #909296; --shadow: rgba(0,0,0,0.3); } * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; } html, body { margin: 0; padding: 0; height: 100%; overflow: hidden; } body { font-family: -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif; background: var(--bg); display: flex; flex-direction: column; transition: background 0.3s, color 0.3s; } .header { background: var(--header-bg); padding: 12px 20px; padding-top: max(12px, env(safe-area-inset-top)); border-bottom: 1px solid var(--header-border); display: flex; justify-content: space-between; align-items: center; z-index: 100; box-shadow: 0 2px 5px var(--shadow); flex-shrink: 0; } .header h1 { margin: 0; font-size: 18px; color: var(--text); flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .header-actions { display: flex; gap: 6px; align-items: center; flex-shrink: 0; } .rsb-toggle-btn, .dark-toggle-btn { background: none; border: 1px solid var(--input-border); border-radius: 8px; padding: 6px 10px; cursor: pointer; display: flex; align-items: center; gap: 4px; font-size: 13px; color: var(--muted); transition: 0.2s; min-width: 44px; min-height: 44px; justify-content: center; } .rsb-toggle-btn:hover, .dark-toggle-btn:hover { background: var(--item-hover); } .main-wrap { display: flex; flex: 1; min-height: 0; } .content-area { flex: 1; overflow-y: auto; min-width: 0; -webkit-overflow-scrolling: touch; } .container { max-width: 950px; margin: 0 auto; padding: 24px 20px; display: flex; flex-direction: column; gap: 16px; padding-bottom: max(50px, env(safe-area-inset-bottom)); } .right-sidebar { width: 0; overflow: hidden; border-left: none; background: var(--sidebar-bg); transition: width 0.3s, border 0.3s; display: flex; flex-shrink: 0; height: 100%; } body.rsb-open .right-sidebar { width: 320px; border-left: 1px solid var(--sidebar-border); } .rsb-icons { width: 48px; background: var(--sidebar-icon-bg); border-right: 1px solid var(--sidebar-border); display: flex; flex-direction: column; align-items: center; padding: 10px 0; gap: 4px; flex-shrink: 0; height: 100%; overflow: hidden; } .rsb-icon { width: 38px; height: 38px; border: none; background: none; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; color: var(--muted); transition: 0.2s; position: relative; flex-shrink: 0; min-width: 38px; min-height: 38px; } .rsb-icon:hover { background: var(--item-hover); color: var(--text); } .rsb-icon.active { background: #d0ebff; color: #1971c2; } body.dark-mode .rsb-icon.active { background: #1c3a5c; color: #74c0fc; } .rsb-icon .icon-tooltip { position: absolute; right: 110%; top: 50%; transform: translateY(-50%); background: #333; color: white; padding: 4px 8px; border-radius: 4px; font-size: 11px; white-space: nowrap; opacity: 0; pointer-events: none; transition: 0.15s; } .rsb-icon:hover .icon-tooltip { opacity: 1; } .rsb-divider { width: 28px; height: 1px; background: var(--sidebar-border); margin: 4px 0; flex-shrink: 0; } .rsb-content { flex: 1; display: flex; flex-direction: column; min-width: 0; height: 100%; overflow: hidden; } .rsb-panel { display: none; flex-direction: column; height: 100%; overflow: hidden; } .rsb-panel.active { display: flex; } .rsb-panel-header { padding: 14px 16px; font-weight: 700; font-size: 15px; border-bottom: 1px solid var(--sidebar-border); color: var(--text); background: var(--panel-header-bg); flex-shrink: 0; } .rsb-panel-body { padding: 12px 16px; flex: 1; overflow-y: auto; font-size: 14px; line-height: 1.7; color: var(--text); min-height: 0; -webkit-overflow-scrolling: touch; } .rsb-empty { color: var(--muted); text-align: center; padding: 30px 10px; font-size: 13px; } .bm-item, .hl-item, .search-item { padding: 10px 12px; border-bottom: 1px solid var(--item-border); cursor: pointer; display: flex; align-items: center; gap: 8px; transition: 0.15s; min-height: 44px; } .bm-item:hover, .hl-item:hover, .search-item:hover { background: var(--item-hover); } .bm-role { font-size: 11px; font-weight: 700; padding: 2px 6px; border-radius: 4px; flex-shrink: 0; } .bm-role.user { background: #495057; color: white; } .bm-role.ai { background: #d0ebff; color: #1971c2; } body.dark-mode .bm-role.user { background: #4dabf7; color: #1a1b1e; } body.dark-mode .bm-role.ai { background: #1c3a5c; color: #74c0fc; } .bm-text, .hl-text { flex: 1; font-size: 13px; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .hl-text mark { background: #ffe066; color: #333; padding: 0 2px; border-radius: 2px; font-size: 12px; } .bm-edit { background: none; border: none; color: var(--muted); cursor: pointer; padding: 4px; flex-shrink: 0; display: flex; align-items: center; min-width: 30px; min-height: 30px; justify-content: center; } .bm-edit:hover { color: #339af0; } .bm-remove { background: none; border: none; color: var(--muted); cursor: pointer; font-size: 14px; padding: 4px; flex-shrink: 0; min-width: 30px; min-height: 30px; display: flex; align-items: center; justify-content: center; } .bm-remove:hover { color: #fa5252; } .search-bar { display: flex; gap: 6px; padding: 12px 16px; border-bottom: 1px solid var(--sidebar-border); flex-shrink: 0; align-items: center; } .search-input { flex: 1; padding: 10px; border: 1px solid var(--input-border); border-radius: 6px; font-size: 16px; background: var(--input-bg); color: var(--input-text); outline: none; -webkit-appearance: none; min-width: 0; } .search-input:focus { border-color: #339af0; } .search-input::placeholder { color: var(--muted); } .search-clear { background: none; border: none; color: var(--muted); cursor: pointer; font-size: 16px; padding: 4px; flex-shrink: 0; min-width: 30px; min-height: 30px; display: flex; align-items: center; justify-content: center; } .search-clear:hover { color: #fa5252; } .search-count { font-size: 11px; color: var(--muted); flex-shrink: 0; min-width: 30px; text-align: right; } .search-preview { flex: 1; font-size: 12px; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1.4; } .search-match-text { background: #ffe066; color: #333; padding: 0 1px; border-radius: 2px; } .edit-panel-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid var(--item-border); } .edit-panel-row:last-child { border-bottom: none; } .edit-panel-label { font-size: 14px; color: var(--text); display: flex; align-items: center; gap: 6px; } .mode-badge { font-size: 11px; padding: 2px 8px; border-radius: 10px; font-weight: 700; } .mode-badge.on { background: #d3f9d8; color: #2b8a3e; } .mode-badge.off { background: var(--item-border); color: var(--muted); } .edit-panel-btn { padding: 8px 14px; border: 1px solid var(--input-border); border-radius: 6px; background: var(--input-bg); color: var(--text); cursor: pointer; font-size: 13px; font-weight: 600; transition: 0.2s; min-height: 36px; } .edit-panel-btn:hover { background: var(--item-hover); } .edit-panel-btn.danger { color: #fa5252; border-color: #ffc9c9; } .edit-panel-btn.danger:hover { background: #fff5f5; } body.dark-mode .edit-panel-btn.danger:hover { background: #3b1515; } .edit-panel-btn.primary { background: #339af0; color: white; border-color: #339af0; } .edit-panel-btn.primary:hover { background: #228be6; } .msg-wrapper { display: flex; width: 100%; position: relative; margin-bottom: 12px; } .msg-wrapper.user { justify-content: flex-end; } .msg-wrapper.assistant { justify-content: flex-start; } .msg-wrapper.bookmarked::before { content: ''; position: absolute; left: -8px; top: 0; bottom: 0; width: 4px; background: #ffd43b; border-radius: 2px; } .msg-wrapper.flash { animation: flashAnim 1.5s ease; } @keyframes flashAnim { 0%,100% { background: transparent; } 30% { background: rgba(255,212,59,0.25); } } body.edit-mode-on .msg-wrapper { margin-bottom: 42px; } .msg-bubble { max-width: 95%; padding: 14px 20px; border-radius: 18px; position: relative; font-size: 15.5px; line-height: 1.7; box-shadow: 0 1px 2px var(--shadow); overflow: visible; } .user .msg-bubble { background: var(--user-bg); color: var(--user-text); border-bottom-right-radius: 4px; } .assistant .msg-bubble { background: var(--ai-bg); color: var(--text); border: 1px solid var(--sidebar-border); border-bottom-left-radius: 4px; } .msg-content p { margin: 0 0 16px 0; } .msg-content p:last-child { margin-bottom: 0; } em { font-style: normal; color: var(--muted); } .user em { color: rgba(255,255,255,0.7); } body.dark-mode .user em { color: rgba(26,27,30,0.6); } mark { background-color: #ffe066; color: #333; padding: 0 2px; border-radius: 2px; } img { max-width: 100%; border-radius: 8px; } pre { background: #1e1e1e; color: #d4d4d4; padding: 10px; border-radius: 8px; overflow-x: auto; white-space: pre-wrap; word-break: break-word; margin: 10px 0; } pre.has-header { border-top-left-radius: 0; border-top-right-radius: 0; margin-top: 0; } .code-header { background-color: #2d2d2d; color: #ccc; padding: 6px 12px; font-size: 12px; border-top-left-radius: 8px; border-top-right-radius: 8px; font-family: monospace; font-weight: bold; margin-top: 10px; } code { font-family: monospace; white-space: pre-wrap; word-break: break-word; } .edit-area { width: 100%; box-sizing: border-box; min-height: 50px; padding: 10px; border-radius: 8px; border: 2px solid #339af0; background-color: var(--input-bg); color: var(--input-text); resize: vertical; font-family: inherit; font-size: 16px; line-height: 1.6; outline: none; margin-bottom: 5px; -webkit-appearance: none; } .msg-actions { position: absolute; bottom: -30px; left: 0; display: none; gap: 5px; z-index: 5; } .user .msg-actions { left: auto; right: 0; } body.edit-mode-on .msg-wrapper .msg-actions { display: flex; } .action-btn { background: rgba(0,0,0,0.6); border: none; border-radius: 50%; width: 32px; height: 32px; color: white; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: background 0.15s; } .action-btn:hover { background: rgba(0,0,0,0.8); } .action-btn.delete { background: #fa5252; } .action-btn.save { background: #40c057; } .action-btn.cancel { background: #868e96; } .action-btn.bm-btn { background: #fcc419; } .action-btn.hl-apply { background: #fab005; } .bookmarked .bm-btn { background: #f59f00; } body.edit-mode-on .msg-content { cursor: text; } body.edit-mode-on .msg-content::selection { background: #ffe066; } .rsb-backdrop { display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.4); z-index: 199; cursor: pointer; } .rsb-close-mobile { display: none; } @media (max-width: 768px) { .container { padding: 10px 6px; gap: 10px; padding-bottom: max(50px, env(safe-area-inset-bottom)); } .msg-bubble { max-width: 100%; width: 100%; font-size: 15px; padding: 12px 14px; border-radius: 14px; } .msg-wrapper.user, .msg-wrapper.assistant { justify-content: center; } .edit-area { min-width: 100%; } .header h1 { font-size: 15px; } .rsb-toggle-btn .rsb-toggle-label { display: none; } .right-sidebar { position: fixed !important; right: 0; top: 0; bottom: 0; z-index: 201; width: 85vw !important; max-width: 320px; transform: translateX(100%); transition: transform 0.25s ease !important; overflow: visible; border-left: 1px solid var(--sidebar-border); box-shadow: none; } body.rsb-open .right-sidebar { transform: translateX(0); box-shadow: -4px 0 15px rgba(0,0,0,0.15); } body.rsb-open .rsb-backdrop { display: block; } .rsb-close-mobile { display: flex; width: 44px; height: 44px; border: none; background: none; border-radius: 8px; cursor: pointer; align-items: center; justify-content: center; color: #fa5252; flex-shrink: 0; } .rsb-close-mobile:hover { background: #fff5f5; } }</style></head><body><div class="header"><h1>${this.escapeHtml(title)}</h1><div class="header-actions"><button class="dark-toggle-btn" id="darkModeBtn" onclick="toggleDarkMode()" title="다크모드">${ICONS.moon}</button><button class="rsb-toggle-btn" onclick="toggleRightSidebar()">${ICONS.sidebar}<span class="rsb-toggle-label"> 도구</span></button></div></div><div class="main-wrap"><div class="content-area"><div class="container">${contentHtml}</div></div><div class="right-sidebar" id="rightSidebar"><div class="rsb-icons"><button class="rsb-close-mobile" onclick="toggleRightSidebar()" title="닫기">${ICONS.close}</button><button class="rsb-icon" data-panel="search" onclick="showPanel('search')" title="검색">${ICONS.search}<span class="icon-tooltip">검색</span></button><button class="rsb-icon active" data-panel="note" onclick="showPanel('note')" title="유저 노트">${ICONS.note}<span class="icon-tooltip">유저 노트</span></button><button class="rsb-icon" data-panel="bookmark" onclick="showPanel('bookmark')" title="북마크">${ICONS.bookmark}<span class="icon-tooltip">북마크</span></button><button class="rsb-icon" data-panel="highlight" onclick="showPanel('highlight')" title="형광펜" style="color:#f59f00;">${ICONS.highlight}<span class="icon-tooltip">형광펜</span></button><div class="rsb-divider"></div><button class="rsb-icon" data-panel="edit" onclick="showPanel('edit')" title="편집 설정">${ICONS.settings}<span class="icon-tooltip">편집 설정</span></button></div><div class="rsb-content"><div class="rsb-panel" id="panel-search"><div class="rsb-panel-header">🔍 검색</div><div class="search-bar"><input type="text" id="searchInput" class="search-input" placeholder="메시지 내용 검색..." oninput="onSearchInput(this.value)" enterkeyhint="search"><span class="search-count" id="searchCount"></span><button class="search-clear" onclick="clearSearch()" title="초기화">✕</button></div><div class="rsb-panel-body" id="searchResults"><div class="rsb-empty">2글자 이상 입력하세요</div></div></div><div class="rsb-panel active" id="panel-note"><div class="rsb-panel-header">📝 유저 노트</div><div class="rsb-panel-body">${userNote ? escapedNote : '<span class="rsb-empty">유저 노트가 없습니다</span>'}</div></div><div class="rsb-panel" id="panel-bookmark"><div class="rsb-panel-header">🔖 북마크</div><div class="rsb-panel-body" id="bookmarkList"><div class="rsb-empty">북마크가 없습니다</div></div></div><div class="rsb-panel" id="panel-highlight"><div class="rsb-panel-header">🖍️ 형광펜</div><div class="rsb-panel-body" id="highlightList"><div class="rsb-empty">형광펜이 없습니다</div></div></div><div class="rsb-panel" id="panel-edit"><div class="rsb-panel-header">⚙️ 편집 설정</div><div class="rsb-panel-body"><div class="edit-panel-row"><span class="edit-panel-label">${ICONS.edit} 편집 모드 <span id="editModeStatus" class="mode-badge off">OFF</span></span><button class="edit-panel-btn" onclick="toggleEditMode()">전환</button></div><div class="edit-panel-row"><span class="edit-panel-label">${ICONS.moon} 다크 모드 <span id="darkModeStatus" class="mode-badge off">OFF</span></span><button class="edit-panel-btn" onclick="toggleDarkMode()">전환</button></div><div class="edit-panel-row"><span class="edit-panel-label">형광펜 전체 제거</span><button class="edit-panel-btn danger" onclick="clearAllHighlights()">초기화</button></div><div style="margin-top:20px;"><button class="edit-panel-btn primary" onclick="downloadModifiedHtml()" style="width:100%; padding:10px; display:flex; align-items:center; justify-content:center; gap:6px;">${ICONS.disk} 변경 사항 저장 (다운로드)</button></div></div></div></div></div></div><div class="rsb-backdrop" onclick="toggleRightSidebar()" ontouchend="event.preventDefault();toggleRightSidebar()"></div><script>${this.getEmbeddedScript(userNote, title)}<\/script></body></html>`;
        }
    };

    function isBackupLightTheme() {
        const nodes = [document.documentElement, document.body];
        for (const node of nodes) {
            const theme = String(node?.getAttribute?.('data-theme') || '');
            if (theme === 'light') return true;
            if (theme === 'dark') return false;
        }
        return !window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    function loadBackupLib(src, name) {
        if (window[name]) return Promise.resolve();
        return new Promise((resolve, reject) => {
            const existing = document.querySelector('script[data-lynn-lib="' + name + '"]');
            if (existing) {
                existing.addEventListener('load', () => resolve(), { once: true });
                existing.addEventListener('error', () => reject(new Error('필요한 도구를 불러오지 못했습니다.')), { once: true });
                return;
            }
            const script = document.createElement('script');
            script.src = src;
            script.async = true;
            script.dataset.lynnLib = name;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('필요한 도구를 불러오지 못했습니다.'));
            (document.head || document.documentElement).appendChild(script);
        });
    }

    async function ensureBackupLibs() {
        await loadBackupLib('https://cdn.jsdelivr.net/npm/marked@4.3.0/marked.min.js', 'marked');
        if (!window.marked) throw new Error('필요한 도구를 불러오지 못했습니다.');
    }

    const UI = {
        init() {
            document.getElementById('lynn-backup-launch')?.remove();
            if (!document.getElementById('lynn-backup-style')) {
                const style = document.createElement('style');
                style.id = 'lynn-backup-style';
                style.textContent = styles;
                (document.head || document.documentElement).appendChild(style);
            }
        },
        openPanel() {
            if (document.querySelector('.hcd-panel-overlay')) return;
            this._cancelToken = null;
            const info = API.getUrlInfo();
            const cursor = info ? History.getCursor(info.chatroomId) : null;
            const savedFormat = History.getIncrFormat();

            const overlay = document.createElement('div');
            overlay.className = 'hcd-panel-overlay' + (isBackupLightTheme() ? ' hcd-light' : '');

            const incrBlock = cursor ? `
                <div class="hcd-incr-box">
                    <strong>🤍 이어서 저장 가능</strong><br>
                    마지막 저장: ${new Date(cursor.savedAt).toLocaleString('ko-KR')}<br>
                    저장된 메시지: ${cursor.totalSaved}개
                    <div class="hcd-incr-row">
                        <div class="hcd-select-wrap" id="hcd-incr-format-wrap">
                            <button type="button" class="hcd-select" id="hcd-incr-format" aria-haspopup="listbox" aria-expanded="false" data-value="${savedFormat === 'json' || savedFormat === 'html' ? savedFormat : 'txt'}"><span class="hcd-select-label">${savedFormat === 'json' ? 'JSON' : savedFormat === 'html' ? 'HTML' : 'TXT'}</span></button>
                            <div class="hcd-select-menu" role="listbox" aria-label="저장 형식">
                                <button type="button" class="hcd-select-option${savedFormat !== 'json' && savedFormat !== 'html' ? ' is-active' : ''}" role="option" data-value="txt" aria-selected="${savedFormat !== 'json' && savedFormat !== 'html' ? 'true' : 'false'}">TXT</button>
                                <button type="button" class="hcd-select-option${savedFormat === 'json' ? ' is-active' : ''}" role="option" data-value="json" aria-selected="${savedFormat === 'json' ? 'true' : 'false'}">JSON</button>
                                <button type="button" class="hcd-select-option${savedFormat === 'html' ? ' is-active' : ''}" role="option" data-value="html" aria-selected="${savedFormat === 'html' ? 'true' : 'false'}">HTML</button>
                            </div>
                        </div>
                        <button class="hcd-incr-btn" id="hcd-incr-save">${ICONS.forward} 이어서 저장</button>
                    </div>
                </div>` : '';

            overlay.innerHTML = `
                <div class="hcd-panel">
                                        <div class="hcd-header"><div class="hcd-title"><span class="hcd-title-heart" aria-hidden="true">♥</span>채팅 백업<span class="hcd-title-heart" aria-hidden="true">♥</span></div><button type="button" class="hcd-close-btn" aria-label="닫기">${ICONS.close}</button></div>
                    <div class="hcd-body">
                        ${incrBlock}
                        <div class="hcd-label" style="margin-bottom:12px">전체 대화 저장 (최대 ${CONFIG.hardLimit.toLocaleString()}개)</div>
                        <div id="hcd-current-actions" class="hcd-actions">
                            <button class="hcd-btn" data-type="html">${ICONS.play} HTML</button>
                            <button class="hcd-btn secondary" data-type="txt">${ICONS.play} TXT</button>
                            <button class="hcd-btn secondary" data-type="json">${ICONS.play} JSON</button>
                        </div>
                        <div class="hcd-ctrl-bar" id="hcd-current-ctrl">
                            <div class="hcd-ctrl-progress"><div class="hcd-ctrl-text" id="hcd-ctrl-text">수집 준비 중...</div><div class="hcd-ctrl-sub" id="hcd-ctrl-sub"></div></div>
                            <button class="hcd-stop-btn" id="hcd-stop-current" title="중지">${ICONS.stop}</button>
                        </div>
                        <label class="hcd-clip-row" for="hcd-clip-cb">
                            <input type="checkbox" class="hcd-clip-cb" id="hcd-clip-cb"${Clipboard.isOn() ? ' checked' : ''}>
                            <span class="hcd-clip-label">TXT/JSON 저장 시 클립보드에도 복사</span>
                        </label>
                        <div class="hcd-status"></div>
                    </div>
                </div>`;

            document.body.appendChild(overlay);
            overlay.querySelector('.hcd-close-btn').onclick = () => { if (this._cancelToken) { if (!confirm('다운로드가 진행 중입니다. 정말 닫으시겠습니까?')) return; this._cancelToken.cancelled = true; } overlay.remove(); };
            overlay.onclick = (e) => { if (e.target === overlay && !this._cancelToken) overlay.remove(); };
            overlay.querySelectorAll('#hcd-current-actions .hcd-btn').forEach(b => {
                b.onclick = () => this.processCurrentChat(b.dataset.type);
            });
            overlay.querySelector('#hcd-stop-current').onclick = () => { if (this._cancelToken && confirm('다운로드를 취소하시겠습니까?\n수집된 데이터는 저장되지 않습니다.')) this._cancelToken.cancelled = true; };
            const clipCb = overlay.querySelector('#hcd-clip-cb');
            if (clipCb) clipCb.onchange = () => Clipboard.setOn(clipCb.checked);
            const incrWrap = overlay.querySelector('#hcd-incr-format-wrap');
            const incrFmtEl = overlay.querySelector('#hcd-incr-format');
            if (incrWrap && incrFmtEl) {
                const closeFmt = () => {
                    incrWrap.classList.remove('is-open');
                    incrFmtEl.setAttribute('aria-expanded', 'false');
                };
                const setFmt = (value) => {
                    const next = value === 'json' || value === 'html' ? value : 'txt';
                    const label = next === 'json' ? 'JSON' : next === 'html' ? 'HTML' : 'TXT';
                    incrFmtEl.dataset.value = next;
                    const labelEl = incrFmtEl.querySelector('.hcd-select-label');
                    if (labelEl) labelEl.textContent = label;
                    incrWrap.querySelectorAll('.hcd-select-option').forEach((opt) => {
                        const on = opt.dataset.value === next;
                        opt.classList.toggle('is-active', on);
                        opt.setAttribute('aria-selected', on ? 'true' : 'false');
                    });
                    History.setIncrFormat(next);
                    closeFmt();
                };
                incrFmtEl.onclick = (e) => {
                    e.stopPropagation();
                    const open = !incrWrap.classList.contains('is-open');
                    incrWrap.classList.toggle('is-open', open);
                    incrFmtEl.setAttribute('aria-expanded', open ? 'true' : 'false');
                };
                incrWrap.querySelectorAll('.hcd-select-option').forEach((opt) => {
                    opt.onclick = (e) => {
                        e.stopPropagation();
                        setFmt(opt.dataset.value);
                    };
                });
                overlay.addEventListener('click', (e) => {
                    if (!incrWrap.contains(e.target)) closeFmt();
                });
            }
            const incrBtn = overlay.querySelector('#hcd-incr-save');
            if (incrBtn) incrBtn.onclick = () => {
                const fmt = overlay.querySelector('#hcd-incr-format')?.dataset.value || 'txt';
                this.processIncrementalSave(info.chatroomId, fmt);
            };
        },

        updateStatus(msg, type = 'info') { const el = document.querySelector('.hcd-status'); if (!el) return; el.innerHTML = type === 'loading' ? `${ICONS.spinner} ${msg}` : msg; el.style.color = type === 'error' ? 'var(--hcd-status-err)' : (type === 'success' ? 'var(--hcd-status-ok)' : 'var(--hcd-text3)'); },

        async processCurrentChat(type) {
            const actionsEl = document.getElementById('hcd-current-actions');
            const ctrlEl = document.getElementById('hcd-current-ctrl');
            const ctrlText = document.getElementById('hcd-ctrl-text');
            const ctrlSub = document.getElementById('hcd-ctrl-sub');
            try {
                const info = API.getUrlInfo(); if (!info) throw new Error('채팅방 정보를 찾을 수 없습니다.');
                this._cancelToken = { cancelled: false };
                if (actionsEl) actionsEl.style.display = 'none';
                if (ctrlEl) ctrlEl.classList.add('active');
                ctrlText.textContent = '채팅방 정보 확인 중...'; ctrlSub.textContent = '';

                const detail = await API.fetchDetail(info.chatroomId);
                const charName = detail.story?.name || detail.character?.name || 'Unknown';
                ctrlText.textContent = `${charName} 수집 중...`;

                const messages = await API.fetchAllMessages(info.chatroomId, this._cancelToken,
                    (count, chunks) => { ctrlText.textContent = `${charName} (${count.toLocaleString()}개 수집)`; ctrlSub.textContent = `${chunks}회 요청 · ${type.toUpperCase()} 형식`; }
                );

                if (!messages.length) throw new Error('대화 내용이 없습니다.');
                ctrlText.textContent = '파일 생성 중...'; ctrlSub.textContent = `${messages.length.toLocaleString()}개 메시지`;

                const now = new Date(); const dateSuffix = now.toISOString().slice(0, 10) + '_' + String(now.getHours()).padStart(2,'0') + String(now.getMinutes()).padStart(2,'0');
                const fileName = `${charName}_${dateSuffix}`;
                let clipText = null;
                if (type === 'html') {
                    await ensureBackupLibs();
                    const userNote = detail.story?.userNote?.content || detail.character?.userNote?.content || null;
                    await Platform.download(Generator.buildHtml(charName, messages, userNote), `${fileName}.html`, 'text/html');
                } else if (type === 'json') {
                    const { story, character, ...metaNoNote } = detail; const cleanMeta = { ...metaNoNote };
                    if (story) { const { userNote, ...rest } = story; cleanMeta.story = rest; }
                    if (character) { const { userNote, ...rest } = character; cleanMeta.character = rest; }
                    clipText = JSON.stringify({ meta: cleanMeta, messages }, null, 2);
                    await Platform.download(clipText, `${fileName}.json`, 'application/json');
                } else {
                    clipText = messages.map(m => `[${m.role === 'user' ? 'User' : charName}]\n${m.content}\n`).join('\n===\n\n');
                    await Platform.download(clipText, `${fileName}.txt`, 'text/plain');
                }

                let clipStatus = '';
                if (clipText && Clipboard.isOn() && await Clipboard.copy(clipText)) clipStatus = ' + 클립보드 복사됨';
                const lastMsg = messages[messages.length - 1];
                History.setCursor(info.chatroomId, { lastMessageId: lastMsg._id, totalSaved: messages.length, savedAt: new Date().toISOString(), charName });
                this.updateStatus(`저장 완료! (${messages.length.toLocaleString()}개 메시지${clipStatus})`, 'success');
            } catch (e) {
                if (e.message === 'USER_CANCELLED') { this.updateStatus('다운로드가 취소되었습니다.', 'info'); }
                else { console.error(e); this.updateStatus(e.message, 'error'); }
            } finally {
                this._cancelToken = null;
                if (actionsEl) actionsEl.style.display = '';
                if (ctrlEl) ctrlEl.classList.remove('active');
            }
        },

        async processIncrementalSave(chatroomId, format) {
            try {
                if (!chatroomId) throw new Error('채팅방 정보를 찾을 수 없습니다.');
                const cursor = History.getCursor(chatroomId);
                if (!cursor) throw new Error('이전 저장 기록이 없습니다. 먼저 전체 저장을 해주세요.');
                this.updateStatus('새 메시지 확인 중...', 'loading');
                const newMessages = await API.fetchMessagesUntilId(chatroomId, cursor.lastMessageId,
                    (count, chunks) => this.updateStatus(`새 메시지 탐색 중... (${count}개 발견, ${chunks}회 요청)`, 'loading')
                );
                await new Promise(r => setTimeout(r, 300));
                const detail = await API.fetchDetail(chatroomId);
                if (!newMessages.length) { this.updateStatus('새로운 메시지가 없습니다.', 'info'); return; }
                const charName = detail.story?.name || detail.character?.name || 'Unknown';
                const now = new Date(); const dateSuffix = now.toISOString().slice(0, 10) + '_' + String(now.getHours()).padStart(2,'0') + String(now.getMinutes()).padStart(2,'0');
                const type = format || 'txt';
                const fileName = `${charName}_이어서_${dateSuffix}`;
                History.setIncrFormat(type);
                let clipText = null;
                if (type === 'html') {
                    await ensureBackupLibs();
                    const userNote = detail.story?.userNote?.content || detail.character?.userNote?.content || null;
                    await Platform.download(Generator.buildHtml(charName, newMessages, userNote), `${fileName}.html`, 'text/html');
                } else if (type === 'json') {
                    clipText = JSON.stringify({ messages: newMessages, incremental: true, previouslySaved: cursor.totalSaved }, null, 2);
                    await Platform.download(clipText, `${fileName}.json`, 'application/json');
                } else {
                    clipText = newMessages.map(m => `[${m.role === 'user' ? 'User' : charName}]\n${m.content}\n`).join('\n===\n\n');
                    await Platform.download(clipText, `${fileName}.txt`, 'text/plain');
                }
                let clipStatus = '';
                if (clipText && Clipboard.isOn() && await Clipboard.copy(clipText)) clipStatus = ' + 복사됨';
                const newLastMsg = newMessages[newMessages.length - 1];
                History.setCursor(chatroomId, { lastMessageId: newLastMsg._id, totalSaved: cursor.totalSaved + newMessages.length, savedAt: new Date().toISOString(), charName });
                this.updateStatus(`이어서 저장 완료! (새 메시지 ${newMessages.length}개${clipStatus})`, 'success');
            } catch (e) {
                console.error(e);
                if (e.message === '네트워크 오류') this.updateStatus('⚠ 인터넷 연결이 끊겼습니다. 네트워크 확인 후 다시 시도해주세요.', 'error');
                else if (e.message === 'RATE_LIMITED') this.updateStatus('⚠ 서버 요청 제한에 걸렸습니다. 잠시 후 다시 시도해주세요.', 'error');
                else if (e.message === '로그인이 필요합니다.') this.updateStatus('⚠ 로그인이 만료되었습니다. 페이지를 새로고침해주세요.', 'error');
                else this.updateStatus('⚠ 이어서 저장 실패: ' + e.message, 'error');
            }
        }
    };
    UI.init();
    window.LynnBackup = {
        open() {
            if (!API.getUrlInfo()) {
                alert('크랙 채팅방 안에서만 사용할 수 있습니다.');
                return;
            }
            UI.openPanel();
        },
    };
})();

})();

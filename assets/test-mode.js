/*
 * 琴行大亨 — 舊測試模式存檔還原
 *
 * 測試模式而家已經內置喺遊戲主畫面（沙盒模式之下，入密碼開新局），
 * 呢個檔案唔再提供新入口，只係保留俾更新之前已經開咗舊測試模式、
 * 未退出嘅玩家：佢哋原本存檔備份咗喺另一條 localStorage key，
 * 要俾佢哋退出還原，唔可以就咁刪走。
 */
(function () {
  'use strict';

  var SAVE_KEY = 'qin-xing-da-heng-web-save-v2';
  var SAVE_AT_KEY = 'qin-xing-da-heng-web-save-v2-at';
  var LEGACY_SAVE_KEYS = ['qin-xing-da-heng-web-save-v1', 'qin-xing-da-heng-web-save'];
  /* 舊存檔 key 而家係存檔位 1；備份／還原只掂位 1，唔影響位 2、3。 */
  var ALL_SAVE_KEYS = [SAVE_KEY, SAVE_AT_KEY].concat(LEGACY_SAVE_KEYS);
  /* 切換存檔 reload 嗰陣，連位 2、3 嘅自動儲存都要擋住，免得覆寫。 */
  var BLOCK_SAVE_KEYS = ALL_SAVE_KEYS.concat([
    'qin-xing-da-heng-web-save-v2-slot2', 'qin-xing-da-heng-web-save-v2-slot2-at',
    'qin-xing-da-heng-web-save-v2-slot3', 'qin-xing-da-heng-web-save-v2-slot3-at'
  ]);
  var BACKUP_KEY = 'qin-xing-da-heng-test-mode-backup-v1';
  var ACTIVE_KEY = 'qin-xing-da-heng-test-mode-active-v1';
  var TEST_CASH = 50000000;
  var TEST_REPUTATION = 999;
  var TEST_XP = 4860; /* Lv.10 門檻：1 + floor(sqrt(4860 / 60)) = 10 */
  var ALL_DEPTS = [
    'piano', 'guitar', 'acoustic', 'effects', 'hiphop', 'drums',
    'horns', 'strings', 'small', 'books', 'accessory'
  ];

  /* ---------- localStorage 基本操作 ---------- */

  var rawSetItem = null;
  var rawRemoveItem = null;
  var blockGameSaveWrites = false;

  try {
    rawSetItem = window.Storage.prototype.setItem;
    rawRemoveItem = window.Storage.prototype.removeItem;
    /*
     * 切換存檔之後即刻 reload；reload 期間遊戲嘅 visibilitychange
     * 自動儲存可能用舊嘅 in-memory 狀態覆寫啱啱寫好嘅存檔，
     * 所以切換嗰一刻要擋住遊戲對存檔 key 嘅寫入。
     * 我哋自己嘅寫入用 raw 方法，唔受影響。
     */
    window.Storage.prototype.setItem = function (key, value) {
      if (blockGameSaveWrites && BLOCK_SAVE_KEYS.indexOf(String(key)) !== -1) return;
      return rawSetItem.call(this, key, value);
    };
    window.Storage.prototype.removeItem = function (key) {
      if (blockGameSaveWrites && BLOCK_SAVE_KEYS.indexOf(String(key)) !== -1) return;
      return rawRemoveItem.call(this, key);
    };
  } catch (e) {
    rawSetItem = null;
    rawRemoveItem = null;
  }

  function storageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function storageSet(key, value) {
    if (rawSetItem) rawSetItem.call(window.localStorage, key, value);
    else window.localStorage.setItem(key, value);
  }

  function storageRemove(key) {
    if (rawRemoveItem) rawRemoveItem.call(window.localStorage, key);
    else window.localStorage.removeItem(key);
  }

  function isActive() {
    return storageGet(ACTIVE_KEY) === '1';
  }

  function parseSave(raw) {
    if (!raw) return null;
    try {
      var state = JSON.parse(raw);
      if (state && state.version === 1 && Array.isArray(state.branches) && state.branches.length > 0) {
        return state;
      }
    } catch (e) { /* 唔係有效存檔 */ }
    return null;
  }

  function currentSaveState() {
    var state = parseSave(storageGet(SAVE_KEY));
    if (state) return state;
    for (var i = 0; i < LEGACY_SAVE_KEYS.length; i++) {
      state = parseSave(storageGet(LEGACY_SAVE_KEYS[i]));
      if (state) return state;
    }
    return null;
  }

  function snapshotEntries() {
    var entries = {};
    ALL_SAVE_KEYS.forEach(function (key) {
      entries[key] = storageGet(key);
    });
    return entries;
  }

  function restoreEntries(entries) {
    ALL_SAVE_KEYS.forEach(function (key) {
      var value = entries ? entries[key] : null;
      if (value === null || value === undefined) storageRemove(key);
      else storageSet(key, value);
    });
  }

  function readBackup() {
    var raw = storageGet(BACKUP_KEY);
    if (!raw) return null;
    try {
      var data = JSON.parse(raw);
      if (data && data.entries && typeof data.entries === 'object') {
        return { createdAt: data.createdAt || null, entries: data.entries };
      }
    } catch (e) { /* 備份損壞 */ }
    return { createdAt: null, entries: null, corrupt: true };
  }

  /* ---------- 測試資源 ---------- */

  function applyTestResources(state, logText) {
    var day = typeof state.day === 'number' && state.day > 0 ? state.day : 1;
    state.cash = Math.max(Number(state.cash) || 0, TEST_CASH);
    state.reputation = Math.max(Number(state.reputation) || 0, TEST_REPUTATION);
    state.xp = Math.max(Number(state.xp) || 0, TEST_XP);
    state.rouletteSeenLevel = Math.max(Number(state.rouletteSeenLevel) || 1, 10);
    /* EXP 輪盤改制：補滿資源唔排抽獎，唔好一入 game 係咁彈。 */
    state.rouletteCountedXp = Math.max(Number(state.rouletteCountedXp) || 0, state.xp);
    state.roulettePendingLevels = [];
    state.tutorialStep = 99;
    state.debt = 0;
    state.loanDebt = 0;
    state.creditDebt = 0;
    state.complaintHeat = 0;

    var unlocked = Array.isArray(state.unlockedDepts) ? state.unlockedDepts.slice() : [];
    ALL_DEPTS.forEach(function (dept) {
      if (unlocked.indexOf(dept) === -1) unlocked.push(dept);
    });
    state.unlockedDepts = unlocked;

    if (!state.contracts || typeof state.contracts !== 'object') state.contracts = {};
    ALL_DEPTS.forEach(function (dept) {
      var existing = state.contracts[dept];
      var existingExpiry = existing && typeof existing.expiresDay === 'number' ? existing.expiresDay : 0;
      state.contracts[dept] = { expiresDay: Math.max(existingExpiry, day + 3650) };
    });

    if (!Array.isArray(state.log)) state.log = [];
    state.log = [{ day: day, text: logText, kind: 'event' }].concat(state.log).slice(0, 40);
    state.lastSavedAt = Date.now();
    return state;
  }

  /* ---------- 切換存檔 ---------- */

  function wait(ms) {
    return new Promise(function (resolve) { window.setTimeout(resolve, ms); });
  }

  function pauseAndSave() {
    var pauseBtn = document.querySelector('button[aria-label="暫停遊戲"]');
    if (pauseBtn) pauseBtn.click();
    var saveBtn = document.querySelector('button[aria-label="儲存遊戲"]');
    if (!saveBtn) return Promise.resolve();
    saveBtn.click();
    /* 等遊戲將最新 in-memory 狀態寫入 localStorage 先影快照 */
    return wait(450);
  }

  function reloadPage() {
    window.location.reload();
  }

  function exitTestMode() {
    var backup = readBackup();
    if (!backup || backup.corrupt || !backup.entries) {
      throw new Error('搵唔到原本存檔備份，無法還原。');
    }
    blockGameSaveWrites = true;
    try {
      restoreEntries(backup.entries);
      storageRemove(ACTIVE_KEY);
      storageRemove(BACKUP_KEY);
    } catch (e) {
      blockGameSaveWrites = false;
      throw new Error('還原失敗，請再試一次。備份仲喺度，唔好清除瀏覽器資料。');
    }
    reloadPage();
  }

  function refillTestResources() {
    return pauseAndSave().then(function () {
      var state = currentSaveState();
      if (!state) throw new Error('搵唔到測試存檔，無法補滿資源。');
      var testState = applyTestResources(
        JSON.parse(JSON.stringify(state)),
        '測試模式資源已補滿：現金、聲望、等級、部門同代理合約回復到測試上限。'
      );
      blockGameSaveWrites = true;
      try {
        storageSet(SAVE_KEY, JSON.stringify(testState));
        storageSet(SAVE_AT_KEY, new Date().toISOString());
      } catch (e) {
        blockGameSaveWrites = false;
        throw new Error('補滿失敗，請再試一次。');
      }
      reloadPage();
    });
  }

  function clearTestMarkers() {
    storageRemove(ACTIVE_KEY);
    storageRemove(BACKUP_KEY);
  }

  /* ---------- 樣式 ---------- */

  function injectStyles() {
    if (document.getElementById('qin-test-mode-style')) return;
    var style = document.createElement('style');
    style.id = 'qin-test-mode-style';
    style.textContent = [
      '.qin-test-copy{margin-top:2px;font-size:14px;font-weight:700;line-height:1.55;color:#334155}',
      '.qin-test-label{display:block;margin-top:12px;font-size:13px;font-weight:900;color:#173f3a}',
      '.qin-test-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}',
      '.qin-test-input{flex:1 1 140px;min-width:0;min-height:48px;padding:10px 14px;',
      'border:1.5px solid #94a3b8;border-radius:14px;background:#fff;color:#0f172a;',
      'font-size:16px;font-weight:800;letter-spacing:.35em}',
      '.qin-test-input:focus-visible{outline:2.5px solid #14b8a6;outline-offset:2px}',
      '.qin-test-btn{min-height:48px;padding:10px 18px;font-size:15px}',
      '.qin-test-primary{background:#ffd400}',
      '.qin-test-danger{background:#fff;color:#a31621}',
      '.qin-test-error{margin-top:10px;padding:9px 12px;border-radius:12px;background:#ffe3e3;',
      'color:#a31621;font-size:14px;font-weight:900;line-height:1.5}',
      '.qin-test-confirm{margin-top:12px;padding:12px;border-radius:16px;background:#fff7e0;',
      'border:1px solid #f0d48a}',
      '.qin-test-confirm p{font-size:14px;font-weight:900;line-height:1.55;color:#713f12}',
      '#qin-test-mode-badge{position:fixed;left:10px;z-index:70;',
      'bottom:calc(76px + max(env(safe-area-inset-bottom, 0px), var(--bottom-padding, 0px)));',
      'min-height:44px;padding:9px 14px;border:2px solid #fff;border-radius:999px;',
      'background:#a31621;color:#fff;font-size:14px;font-weight:900;',
      'box-shadow:0 8px 22px rgba(15,23,42,.35);cursor:pointer}',
      '#qin-test-mode-badge:focus-visible{outline:2.5px solid #14b8a6;outline-offset:2px}',
      '.qin-test-overlay{position:fixed;inset:0;z-index:80;display:flex;align-items:center;',
      'justify-content:center;padding:16px;background:rgba(15,23,42,.5)}',
      '.qin-test-dialog{width:100%;max-width:24rem;max-height:92dvh;overflow-y:auto;padding:20px}',
      '.qin-test-dialog h2{font-size:20px;font-weight:900;color:#173f3a}',
      '.qin-test-dialog p{margin-top:8px;font-size:15px;font-weight:700;line-height:1.6;color:#334155}',
      '.qin-test-dialog-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}',
      '.qin-test-dialog-actions .qin-test-btn{flex:1 1 120px}'
    ].join('');
    document.head.appendChild(style);
  }

  /* ---------- DOM 小工具 ---------- */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function formatBackupTime(iso) {
    if (!iso) return '';
    var date = new Date(iso);
    if (isNaN(date.getTime())) return '';
    try {
      return date.toLocaleString('zh-HK', {
        month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    } catch (e) {
      return '';
    }
  }

  /* ---------- 設定頁面板 ---------- */

  var panelEl = null;

  function rebuildPanel() {
    if (!panelEl || !panelEl.parentElement) return;
    var fresh = buildPanel();
    panelEl.parentElement.replaceChild(fresh, panelEl);
    panelEl = fresh;
    ensureBadge();
  }

  function buildPanel() {
    var active = isActive();
    var backup = readBackup();
    var panel = el('section', 'pixel-panel p-3');
    panel.id = 'qin-test-mode-panel';
    panel.setAttribute('aria-label', '測試模式');

    var heading = el('h2', 'retro-heading text-lg font-black',
      active ? '測試模式（開緊）' : '測試模式');
    panel.appendChild(heading);

    var errorBox = el('p', 'qin-test-error');
    errorBox.id = 'qin-test-mode-error';
    errorBox.setAttribute('role', 'alert');
    errorBox.hidden = true;

    function showError(message) {
      errorBox.textContent = message;
      errorBox.hidden = false;
    }

    if (active && backup && !backup.corrupt && backup.entries) {
      var when = formatBackupTime(backup.createdAt);
      panel.appendChild(el('p', 'qin-test-copy',
        '而家係測試存檔，原本存檔已經備份好' + (when ? '（' + when + '）' : '') +
        '。去底部「分店」就可以開上海、日本、美國、南極、太空；退出測試模式會還原原本存檔，測試進度唔會保留。'));

      var actions = el('div', 'qin-test-row');
      var refillBtn = el('button', 'pixel-btn qin-test-btn qin-test-primary', '補滿測試資源');
      refillBtn.type = 'button';
      refillBtn.setAttribute('aria-label', '補滿測試模式現金、聲望、等級、部門同代理合約');
      var exitBtn = el('button', 'pixel-btn qin-test-btn qin-test-danger', '退出並還原存檔');
      exitBtn.type = 'button';
      exitBtn.setAttribute('aria-label', '退出測試模式，還原原本存檔');
      actions.appendChild(refillBtn);
      actions.appendChild(exitBtn);
      panel.appendChild(actions);

      var confirmBox = el('div', 'qin-test-confirm');
      confirmBox.hidden = true;
      confirmBox.appendChild(el('p', null,
        '真係退出測試模式？測試進度會捨棄，還原開啟測試模式之前嘅存檔。'));
      var confirmRow = el('div', 'qin-test-row');
      var confirmExitBtn = el('button', 'pixel-btn qin-test-btn qin-test-primary', '確定退出，還原存檔');
      confirmExitBtn.type = 'button';
      var cancelExitBtn = el('button', 'pixel-btn qin-test-btn', '唔好住');
      cancelExitBtn.type = 'button';
      confirmRow.appendChild(confirmExitBtn);
      confirmRow.appendChild(cancelExitBtn);
      confirmBox.appendChild(confirmRow);
      panel.appendChild(confirmBox);
      panel.appendChild(errorBox);

      refillBtn.addEventListener('click', function () {
        refillBtn.disabled = true;
        exitBtn.disabled = true;
        refillBtn.textContent = '補緊…';
        errorBox.hidden = true;
        refillTestResources().catch(function (err) {
          refillBtn.disabled = false;
          exitBtn.disabled = false;
          refillBtn.textContent = '補滿測試資源';
          showError(err && err.message ? err.message : '補滿失敗，請再試一次。');
        });
      });

      exitBtn.addEventListener('click', function () {
        confirmBox.hidden = false;
        confirmExitBtn.focus();
      });
      cancelExitBtn.addEventListener('click', function () {
        confirmBox.hidden = true;
        exitBtn.focus();
      });
      confirmExitBtn.addEventListener('click', function () {
        confirmExitBtn.disabled = true;
        cancelExitBtn.disabled = true;
        refillBtn.disabled = true;
        exitBtn.disabled = true;
        confirmExitBtn.textContent = '還原緊…';
        errorBox.hidden = true;
        try {
          exitTestMode();
        } catch (err) {
          confirmExitBtn.disabled = false;
          cancelExitBtn.disabled = false;
          refillBtn.disabled = false;
          exitBtn.disabled = false;
          confirmExitBtn.textContent = '確定退出，還原存檔';
          showError(err && err.message ? err.message : '還原失敗，請再試一次。');
        }
      });
      return panel;
    }

    if (active && (!backup || backup.corrupt || !backup.entries)) {
      panel.appendChild(el('p', 'qin-test-copy',
        '測試模式標記開緊，但搵唔到原本存檔備份，所以無法還原。' +
        '你可以只關閉測試標記，保留而家嘅進度繼續玩。'));
      var clearRow = el('div', 'qin-test-row');
      var clearBtn = el('button', 'pixel-btn qin-test-btn qin-test-primary', '只關閉測試標記，保留而家進度');
      clearBtn.type = 'button';
      clearRow.appendChild(clearBtn);
      panel.appendChild(clearRow);
      panel.appendChild(errorBox);
      clearBtn.addEventListener('click', function () {
        clearTestMarkers();
        rebuildPanel();
      });
      return panel;
    }

    if (!active && backup) {
      panel.appendChild(el('p', 'qin-test-copy',
        '搵到一份測試模式備份存檔，但測試模式冇開緊。' +
        '為免覆寫原本進度，請先揀還原備份，定係清除備份再開新一輪測試。'));
      var backupRow = el('div', 'qin-test-row');
      var restoreBtn = el('button', 'pixel-btn qin-test-btn qin-test-primary', '還原備份存檔');
      restoreBtn.type = 'button';
      var discardBtn = el('button', 'pixel-btn qin-test-btn qin-test-danger', '清除備份');
      discardBtn.type = 'button';
      backupRow.appendChild(restoreBtn);
      backupRow.appendChild(discardBtn);
      panel.appendChild(backupRow);
      panel.appendChild(errorBox);
      restoreBtn.addEventListener('click', function () {
        restoreBtn.disabled = true;
        discardBtn.disabled = true;
        restoreBtn.textContent = '還原緊…';
        errorBox.hidden = true;
        try {
          exitTestMode();
        } catch (err) {
          restoreBtn.disabled = false;
          discardBtn.disabled = false;
          restoreBtn.textContent = '還原備份存檔';
          showError(err && err.message ? err.message : '還原失敗，請再試一次。');
        }
      });
      discardBtn.addEventListener('click', function () {
        clearTestMarkers();
        rebuildPanel();
      });
      return panel;
    }

    return panel;
  }

  function findSettingsContainer() {
    var headings = document.querySelectorAll('h2');
    for (var i = 0; i < headings.length; i++) {
      if (headings[i].textContent.trim() === '新手說明輔助') {
        var panel = headings[i].closest('.pixel-panel');
        if (panel && panel.parentElement) return panel.parentElement;
      }
    }
    return null;
  }

  function ensurePanel() {
    // 新玩家用遊戲內置嘅主畫面測試模式；呢度只喺舊測試模式未退出
    // （開緊或者有備份未還原）嗰陣先出面板，唔好同內置嗰個重複。
    if (!isActive() && !readBackup()) {
      if (panelEl) {
        panelEl.remove();
        panelEl = null;
      }
      return;
    }
    var container = findSettingsContainer();
    if (!container) return;
    if (panelEl && document.contains(panelEl) && panelEl.parentElement === container) return;
    if (panelEl) panelEl.remove();
    panelEl = buildPanel();
    container.insertBefore(panelEl, container.firstChild);
  }

  /* ---------- 浮動標記 + 退出對話框 ---------- */

  var badgeEl = null;

  function ensureBadge() {
    if (!isActive()) {
      if (badgeEl) {
        badgeEl.remove();
        badgeEl = null;
      }
      return;
    }
    if (badgeEl && document.contains(badgeEl)) return;
    badgeEl = el('button', null, '測試模式 · 退出');
    badgeEl.id = 'qin-test-mode-badge';
    badgeEl.type = 'button';
    badgeEl.setAttribute('aria-label', '測試模式開緊，撳嚟退出並還原原本存檔');
    badgeEl.addEventListener('click', openExitDialog);
    document.body.appendChild(badgeEl);
  }

  function openExitDialog() {
    if (document.getElementById('qin-test-mode-overlay')) return;
    var backup = readBackup();
    var canRestore = Boolean(backup && !backup.corrupt && backup.entries);

    var overlay = el('div', 'qin-test-overlay');
    overlay.id = 'qin-test-mode-overlay';
    var dialog = el('div', 'pixel-panel qin-test-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'qin-test-mode-dialog-title');
    dialog.setAttribute('aria-describedby', 'qin-test-mode-dialog-desc');

    var title = el('h2', null, '退出測試模式？');
    title.id = 'qin-test-mode-dialog-title';
    var desc = el('p', null, canRestore
      ? '測試進度會捨棄，還原開啟測試模式之前嘅存檔。'
      : '搵唔到原本存檔備份，無法還原。可以只關閉測試標記，保留而家嘅進度。');
    desc.id = 'qin-test-mode-dialog-desc';
    var errorBox = el('p', 'qin-test-error');
    errorBox.setAttribute('role', 'alert');
    errorBox.hidden = true;

    var actions = el('div', 'qin-test-dialog-actions');
    var cancelBtn = el('button', 'pixel-btn qin-test-btn', '唔好住');
    cancelBtn.type = 'button';
    var confirmBtn = el('button', 'pixel-btn qin-test-btn qin-test-primary',
      canRestore ? '確定退出，還原存檔' : '只關閉測試標記');
    confirmBtn.type = 'button';
    actions.appendChild(cancelBtn);
    actions.appendChild(confirmBtn);

    dialog.appendChild(title);
    dialog.appendChild(desc);
    dialog.appendChild(errorBox);
    dialog.appendChild(actions);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    function close() {
      overlay.remove();
      document.removeEventListener('keydown', onKeydown, true);
      if (badgeEl && document.contains(badgeEl)) badgeEl.focus();
    }
    function onKeydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    }
    document.addEventListener('keydown', onKeydown, true);
    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) close();
    });
    cancelBtn.addEventListener('click', close);
    confirmBtn.addEventListener('click', function () {
      if (!canRestore) {
        clearTestMarkers();
        close();
        ensureBadge();
        rebuildPanel();
        return;
      }
      confirmBtn.disabled = true;
      cancelBtn.disabled = true;
      confirmBtn.textContent = '還原緊…';
      errorBox.hidden = true;
      try {
        exitTestMode();
      } catch (err) {
        confirmBtn.disabled = false;
        cancelBtn.disabled = false;
        confirmBtn.textContent = '確定退出，還原存檔';
        errorBox.textContent = err && err.message ? err.message : '還原失敗，請再試一次。';
        errorBox.hidden = false;
      }
    });

    cancelBtn.focus();
  }

  /* ---------- 啟動 ---------- */

  var scanTimer = null;
  function scan() {
    injectStyles();
    ensureBadge();
    ensurePanel();
  }
  function scheduleScan() {
    if (scanTimer !== null) return;
    scanTimer = window.setTimeout(function () {
      scanTimer = null;
      scan();
    }, 30);
  }

  function init() {
    scan();
    if (window.MutationObserver && document.body) {
      var observer = new MutationObserver(scheduleScan);
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

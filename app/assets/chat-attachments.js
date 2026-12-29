/* 同路 · 聊天页「发送文件」附件面板
 * 沿用现有本机会话数据；附件文件本体保存在 IndexedDB，消息元数据写入现有会话记录。
 * 当前项目没有实时消息/文件上传服务，因此明确标注为本机保存，不伪装成跨设备送达。
 */
(function () {
  'use strict';

  if (window.__TL_CHAT_FILE_SHEET_INSTALLED__) return;
  window.__TL_CHAT_FILE_SHEET_INSTALLED__ = true;

  const CHAT_KEY = 'tonglu-v4-local-consultations';
  const ACTIVE_KEY = 'tonglu-v8-active-conversation';
  const DB_NAME = 'tonglu-chat-attachments-v1';
  const STORE_NAME = 'files';
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const ALLOWED_EXTENSIONS = new Set([
    'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
    'txt', 'csv', 'png', 'jpg', 'jpeg'
  ]);
  const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg';

  let selectedFile = null;
  let recipient = null;
  let sending = false;
  let dbPromise = null;

  const escapeHtml = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));

  const notify = (message) => {
    if (typeof appToast === 'function') appToast(message);
    else if (typeof window.toast === 'function') window.toast(message);
    else if (typeof window.alert === 'function') window.alert(message);
  };

  // app.js 可能通过全局词法绑定暴露 toast，而不一定挂在 window 上。
  const appToast = typeof toast === 'function' ? toast : null;

  function activeChat() {
    const T = window.__TL;
    if (!T || typeof T.consults !== 'function') return null;

    let id = '';
    try {
      id = sessionStorage.getItem(ACTIVE_KEY) || localStorage.getItem(ACTIVE_KEY) || '';
    } catch (_) {}
    if (!id) return null;

    const chat = T.consults().find(item => item && item.id === id);
    if (!chat) return null;

    if (T.role === 'mentor') {
      let mentorId = '';
      try { mentorId = window.TongluMarket?.auth?.()?.mentorId || ''; } catch (_) {}
      if (!mentorId || chat.providerId !== mentorId) return null;
    }
    return chat;
  }

  function persistChats() {
    try {
      const T = window.__TL;
      if (!T || typeof T.consults !== 'function') return false;
      localStorage.setItem(CHAT_KEY, JSON.stringify(T.consults().slice(0, 60)));
      return true;
    } catch (_) {
      notify('文件消息未能保存，请检查设备存储空间后重试');
      return false;
    }
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('当前浏览器不支持本地附件保存'));
        return;
      }
      const request = window.indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('无法打开本地附件存储'));
      request.onblocked = () => reject(new Error('附件存储正在升级，请关闭其他同路页面后重试'));
    });
    dbPromise.catch(() => { dbPromise = null; });
    return dbPromise;
  }

  async function putFile(id, file, name) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({
        id,
        name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        blob: file.slice(0, file.size, file.type || 'application/octet-stream'),
        createdAt: new Date().toISOString()
      });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('附件保存失败'));
      tx.onabort = () => reject(tx.error || new Error('附件保存已取消'));
    });
  }

  async function getFile(id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('无法读取附件'));
    });
  }

  async function deleteFile(id) {
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {}
  }

  function formatBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024) return value + ' B';
    if (value < 1024 * 1024) return (value / 1024).toFixed(1) + ' KB';
    return (value / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function fileExtension(name) {
    const part = String(name || '').split('.').pop();
    return part && part !== name ? part.toUpperCase().slice(0, 5) : 'FILE';
  }

  function fileId() {
    return 'att-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }

  function sheetMarkup() {
    return `<div class="tl-chat-file-backdrop" id="tl-chat-file-backdrop" hidden aria-hidden="true">
      <section class="tl-chat-file-sheet" role="dialog" aria-modal="true" aria-labelledby="tl-chat-file-title">
        <div class="tl-chat-file-handle" aria-hidden="true"><i></i></div>
        <header class="tl-chat-file-head">
          <h2 id="tl-chat-file-title">会话工具</h2>
          <button type="button" class="tl-chat-file-close" data-tl-chat-file-action="close" aria-label="关闭">×</button>
        </header>

        <div class="tl-chat-file-empty" id="tl-chat-file-empty">
          <span class="tl-chat-file-hero-icon" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 5h16l10 10v27H12a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4Z"/>
              <path d="M28 5v11h10M16 26h16M16 33h16"/>
            </svg>
          </span>
          <p>从设备中选择文件，确认后添加到当前会话。</p>
        </div>

        <div class="tl-chat-file-selected" id="tl-chat-file-selected" hidden aria-live="polite">
          <span class="tl-chat-file-selected-icon" id="tl-chat-file-ext">PDF</span>
          <span class="tl-chat-file-selected-meta">
            <b id="tl-chat-file-name"></b>
            <small id="tl-chat-file-size"></small>
          </span>
          <button type="button" class="tl-chat-file-rechoose" data-tl-chat-file-action="choose">更换</button>
        </div>

        <input type="file" id="tl-chat-file-input" accept="${ACCEPT}" hidden />
        <button type="button" class="tl-chat-file-choose" data-tl-chat-file-action="choose">选择本地文件</button>
        <div class="u-tools">
          <button type="button" onclick="TL13.image()">＋ 图片</button>
          ${window.__TL?.role==='mentor'?'<button type="button" onclick="TL13.quote()">发送订单方案</button>':''}
        </div>
        <button type="button" class="tl-chat-file-confirm" id="tl-chat-file-confirm" data-tl-chat-file-action="send" hidden>确认发送文件</button>

        <p class="tl-chat-file-safety">
          <span aria-hidden="true">◇</span>
          发送前请确认文件内容和接收对象，注意保护隐私。
        </p>
        <p class="tl-chat-file-local-note">单个文件最多 10 MB，仅保存在此浏览器。</p>
      </section>
    </div>`;
  }

  function attachmentCard(entry) {
    const attachment = entry.attachment;
    if (!attachment || entry.hiddenByAdmin) return '';
    const id = String(attachment.id || '');
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) return '';
    const extension = fileExtension(attachment.name);
    const card = `<span class="tl-chat-attachment-card">
      <span class="tl-chat-attachment-type">${escapeHtml(extension)}</span>
      <span class="tl-chat-attachment-meta">
        <b>${escapeHtml(attachment.name || '聊天附件')}</b>
        <small>${escapeHtml(formatBytes(attachment.size))} · 本机保存</small>
      </span>
      <button type="button" class="tl-chat-attachment-download" data-tl-chat-download="${id}">下载</button>
    </span>`;
    return card;
  }

  function plusButtonMarkup() {
    return `<button type="button" class="tl-chat-attach-trigger" data-tl-chat-file-action="open" aria-label="添加附件" title="发送文件">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9"></circle><path d="M12 7v10M7 12h10"></path>
      </svg>
    </button>`;
  }
  window.TongluChatFiles = {attachmentCard, sheetMarkup, plusButtonMarkup};

  function setSheetOpen(open) {
    const backdrop = document.getElementById('tl-chat-file-backdrop');
    selectedFile = null;
    recipient = open ? {chat: activeChat(), role: window.__TL.role} : null;
    if (!backdrop) return;
    backdrop.hidden = !open;
    backdrop.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) {
      backdrop.querySelector('.tl-chat-file-close')?.focus();
    } else {
      if (backdrop.contains(document.activeElement)) document.querySelector('.tl-chat-attach-trigger')?.focus();
      const input = document.getElementById('tl-chat-file-input');
      if (input) input.value = '';
      const empty = document.getElementById('tl-chat-file-empty');
      const selected = document.getElementById('tl-chat-file-selected');
      const confirm = document.getElementById('tl-chat-file-confirm');
      const choose = backdrop.querySelector('.tl-chat-file-choose');
      if (empty) empty.hidden = false;
      if (selected) selected.hidden = true;
      if (confirm) {
        confirm.hidden = true;
        confirm.disabled = false;
        confirm.textContent = '确认发送文件';
      }
      if (choose) choose.textContent = '选择本地文件';
    }
  }

  function selectFile(file) {
    if (!file || sending) return;
    selectedFile = null;
    document.getElementById('tl-chat-file-selected').hidden = true;
    document.getElementById('tl-chat-file-empty').hidden = false;
    document.getElementById('tl-chat-file-confirm').hidden = true;
    const name = String(file.name || '');
    const extension = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      notify('暂不支持该文件格式，请选择 PDF、Office、TXT、CSV 或常见图片文件');
      return;
    }
    if (file.size <= 0) {
      notify('这个文件为空，请重新选择');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      notify('单个文件不能超过 10 MB，请压缩后重试');
      return;
    }

    selectedFile = file;
    const empty = document.getElementById('tl-chat-file-empty');
    const selected = document.getElementById('tl-chat-file-selected');
    const ext = document.getElementById('tl-chat-file-ext');
    const fileName = document.getElementById('tl-chat-file-name');
    const fileSize = document.getElementById('tl-chat-file-size');
    const confirm = document.getElementById('tl-chat-file-confirm');
    const choose = document.querySelector('#tl-chat-file-backdrop .tl-chat-file-choose');

    if (empty) empty.hidden = true;
    if (selected) selected.hidden = false;
    if (ext) ext.textContent = fileExtension(name);
    if (fileName) fileName.textContent = name.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 180);
    if (fileSize) fileSize.textContent = formatBytes(file.size) + ' · 等待确认';
    if (confirm) confirm.hidden = false;
    if (choose) choose.textContent = '重新选择文件';
  }

  async function sendSelectedFile() {
    if (sending) return;
    if (!selectedFile) {
      notify('请先选择一个文件');
      return;
    }

    if(window.TL13.restricted(activeChat()))return notify('请等待对方回复并保持授权');
    const chat = activeChat();
    const target = recipient;
    if (!chat || chat !== target?.chat || target.role !== window.__TL.role || !window.__TL.consults().slice(0,60).includes(chat)) {
      notify('没有找到当前会话，请返回消息列表后重试');
      setSheetOpen(false);
      return;
    }

    const confirm = document.getElementById('tl-chat-file-confirm');
    if (confirm) {
      confirm.disabled = true;
      confirm.textContent = '正在保存…';
    }

    const file = selectedFile;
    const safeName = String(file.name || '聊天附件')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .slice(0, 180);
    const id = fileId();

    try {
      sending = true;
      await putFile(id, file, safeName);
      if (recipient !== target || activeChat() !== chat || window.__TL.role !== target.role || !confirm?.isConnected) {
        await deleteFile(id);
        return;
      }
      const previousTime = chat.updatedAt;
      chat.entries = Array.isArray(chat.entries) ? chat.entries : [];
      const entry = {
        who: window.__TL?.role === 'mentor' ? 'mentor' : 'me',
        text: '【文件】' + safeName,
        attachment: {
          id,
          name: safeName,
          size: file.size,
          type: file.type || 'application/octet-stream'
        },
        at: new Date().toISOString(),
        status: '本机保存'
      };
      chat.entries.push(entry);
      chat.updatedAt = new Date().toISOString();

      if (!persistChats()) {
        chat.entries.pop();
        chat.updatedAt = previousTime;
        await deleteFile(id);
        if (confirm) {
          confirm.disabled = false;
          confirm.textContent = '确认发送文件';
        }
        return;
      }

      const draft = document.querySelector('.v8-chat-compose textarea')?.value;
      setSheetOpen(false);
      if (typeof render === 'function') render();
      else if (typeof window.render === 'function') window.render();
      const input = document.querySelector('.v8-chat-compose textarea');
      if (draft && input) { input.value = draft; input.dispatchEvent(new Event('input')); }
      const log = document.querySelector('.v8-chat-log');
      if (log) log.scrollTop = log.scrollHeight;
      notify('文件已添加到当前会话，仅保存在此设备');
    } catch (error) {
      if (confirm) {
        confirm.disabled = false;
        confirm.textContent = '确认发送文件';
      }
      notify(error && error.message ? error.message : '文件保存失败，请重试');
    } finally { sending = false; }
  }

  async function downloadAttachment(id) {
    const safeId = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeId || !activeChat()?.entries?.some(e => !e.hiddenByAdmin && e.attachment?.id === safeId)) return;
    try {
      const record = await getFile(safeId);
      if (!record || !record.blob) {
        notify('没有找到附件文件，可能已被设备清理');
        return;
      }
      const blob = record.blob instanceof Blob
        ? record.blob
        : new Blob([record.blob], { type: record.type || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = record.name || 'tonglu-attachment';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (error) {
      notify(error && error.message ? error.message : '附件读取失败，请稍后重试');
    }
  }

  document.addEventListener('click', event => {
    const actionNode = event.target.closest('[data-tl-chat-file-action]');
    if (actionNode) {
      const action = actionNode.getAttribute('data-tl-chat-file-action');
      if (action === 'open') setSheetOpen(true);
      if (action === 'close') setSheetOpen(false);
      if (action === 'choose') document.getElementById('tl-chat-file-input')?.click();
      if (action === 'send') sendSelectedFile();
      return;
    }

    const downloadNode = event.target.closest('[data-tl-chat-download]');
    if (downloadNode) downloadAttachment(downloadNode.getAttribute('data-tl-chat-download'));

    const backdrop = document.getElementById('tl-chat-file-backdrop');
    if (backdrop && event.target === backdrop) setSheetOpen(false);
  });

  document.addEventListener('change', event => {
    if (event.target && event.target.id === 'tl-chat-file-input') {
      selectFile(event.target.files && event.target.files[0]);
    }
  });

  document.addEventListener('keydown', event => {
    const backdrop = document.getElementById('tl-chat-file-backdrop');
    if (!backdrop || backdrop.hidden) return;
    if (event.key === 'Tab') {
      const actions = [...backdrop.querySelectorAll('button:not(:disabled)')].filter(b => b.offsetParent);
      const first = actions[0], last = actions[actions.length-1];
      if (event.shiftKey && document.activeElement === first) {event.preventDefault();last.focus();}
      if (!event.shiftKey && document.activeElement === last) {event.preventDefault();first.focus();}
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setSheetOpen(false);
    }
  });

  window.addEventListener('hashchange', () => setSheetOpen(false));
  if (location.hash.split('/')[1] === 'conversation') render();
})();

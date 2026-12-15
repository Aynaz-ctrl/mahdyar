/* ==========================================================================
   مهدیار — منطق صفحهٔ «پیام‌ها» (پنل مدیر)
   پیام‌های هر کودک جداگانه نمایش داده می‌شود و مدیر می‌تواند پاسخ بدهد.
   ========================================================================== */
(function () {
  'use strict';

  const SESSION_KEY = 'mahdyar:session';
  const PAGES = {
    home: 'dashboard.html',
    children: 'children.html',
    groups: 'groups.html',
    attendance: 'attendance.html',
    checkin: 'checkin.html',
    activities: 'activities.html',
    tuition: 'tuition.html',
    messages: 'messages.html'
  };

  const $ = (sel) => document.querySelector(sel);
  const fa = (n) => Jalali.toFa(n);

  let state = MahdyarData.getState();

  // پیام‌هایی که تازه بوده‌اند، برای نشان «جدید» در همین نمایش
  let newIds = {};
  MahdyarData.unreadForManager(state).forEach((m) => { newIds[m.id] = true; });
  let markedRead = false;

  /* ---------- پیام شناور ---------- */
  let toastTimer = null;
  function toast(message) {
    const box = $('#toast');
    const text = $('#toastText');
    if (!box || !text) return;
    text.textContent = message;
    box.classList.add('toast--show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('toast--show'), 2800);
  }

  /* ---------- سرصفحه ---------- */
  function renderHeader() {
    const el = $('#todayLine');
    if (!el) return;
    const now = new Date();
    const j = Jalali.toJalali(now);
    el.textContent = Jalali.weekdayName(now) + '، ' + fa(j.jd) + ' ' + Jalali.MONTHS[j.jm - 1] + ' ' + fa(j.jy);
  }

  function renderBadge() {
    const badge = $('#unreadBadge');
    if (!badge) return;
    const count = MahdyarData.unreadForManager(state).length;
    if (count > 0) {
      badge.textContent = fa(count);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  }

  /* ---------- اعلان‌های ثبت‌نام (پیام سیستمی به مدیر) ---------- */
  function renderNotices() {
    const box = $('#noticeBox');
    const list = $('#noticeList');
    if (!list) return;
    const notices = MahdyarData.noticesForManager(state);
    list.innerHTML = '';
    if (box) box.hidden = !notices.length;
    if (!notices.length) return;

    notices.forEach((notice) => {
      const item = document.createElement('li');
      item.className = 'notice' + (newIds[notice.id] ? ' notice--new' : '');
      item.dataset.kind = 'notice';

      const icon = document.createElement('span');
      icon.className = 'notice__icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20c.6-3.4 3.2-5.3 6.5-5.3s5.9 1.9 6.5 5.3"/><path d="M19 8v6M16 11h6"/></svg>';

      const text = document.createElement('p');
      text.className = 'notice__text';
      text.textContent = notice.text;

      const meta = document.createElement('time');
      meta.className = 'notice__time num';
      meta.textContent = notice.at
        ? Jalali.formatDate(new Date(notice.at)) + ' ' + Jalali.formatTime(new Date(notice.at))
        : '';

      item.append(icon, text, meta);

      if (newIds[notice.id]) {
        const tag = document.createElement('span');
        tag.className = 'conv__new';
        tag.textContent = 'جدید';
        item.appendChild(tag);
      }

      list.appendChild(item);
    });
  }

  /* ---------- رندر گفتگوها ---------- */
  function render() {
    renderBadge();
    renderNotices();

    const list = $('#convList');
    const empty = $('#messagesEmpty');
    const hasNotices = MahdyarData.noticesForManager(state).length > 0;
    if (list) {
      list.innerHTML = '';

      const children = MahdyarData.conversationChildren(state);

      // گفتگوهایی که پیام تازه‌تری دارند بالاتر می‌آیند
      children.sort((a, b) => latestAt(b).localeCompare(latestAt(a)));

      if (!children.length) {
        if (empty) empty.hidden = hasNotices;
      } else {
        if (empty) empty.hidden = true;
        children.forEach((child) => list.appendChild(buildConversation(child)));
      }
    }

    // با باز شدن صفحه، پیام‌های جدید خوانده‌شده حساب می‌شوند؛
    // نشان «جدید» در همین نمایش می‌ماند و در نمایش بعدی (مثلاً بعد از پاسخ) برداشته می‌شود.
    if (!markedRead) {
      markedRead = true;
      let changed = false;
      MahdyarData.conversationChildren(state).forEach((child) => {
        if (MahdyarData.markConversationRead(state, child.id)) changed = true;
      });
      if (MahdyarData.markNoticesRead(state)) changed = true;
      if (changed) MahdyarData.saveState(state);
      newIds = {};
      renderBadge();
    }
  }

  function latestAt(child) {
    const msgs = MahdyarData.conversationFor(state, child.id);
    return msgs.length ? String(msgs[msgs.length - 1].at || '') : '';
  }

  function hasNew(child) {
    return MahdyarData.conversationFor(state, child.id).some((m) => newIds[m.id]);
  }

  function buildConversation(child) {
    const card = document.createElement('section');
    card.className = 'conv' + (hasNew(child) ? ' conv--new' : '');
    card.dataset.child = child.id;

    const head = document.createElement('div');
    head.className = 'conv__head';

    const avatar = document.createElement('span');
    avatar.className = 'conv__avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = String(child.name || 'ک').trim().charAt(0);

    const who = document.createElement('div');
    who.className = 'conv__who';
    const name = document.createElement('span');
    name.className = 'conv__name';
    name.textContent = child.name;
    const group = document.createElement('span');
    group.className = 'conv__group';
    group.textContent = 'گروه: ' + MahdyarData.groupName(state, child);
    who.append(name, group);
    head.append(avatar, who);

    if (hasNew(child)) {
      const tag = document.createElement('span');
      tag.className = 'conv__new';
      tag.textContent = 'پیام جدید';
      head.appendChild(tag);
    }

    card.appendChild(head);

    const chat = document.createElement('div');
    chat.className = 'conv__chat';

    const msgs = MahdyarData.conversationFor(state, child.id);
    if (!msgs.length) {
      const none = document.createElement('p');
      none.className = 'conv__empty';
      none.textContent = 'هنوز پیامی نیست.';
      chat.appendChild(none);
    } else {
      msgs.forEach((msg) => chat.appendChild(buildBubble(msg)));
      chat.scrollTop = chat.scrollHeight;
    }
    card.appendChild(chat);

    // فرم پاسخ
    const form = document.createElement('form');
    form.className = 'conv__reply';
    form.noValidate = true;

    const label = document.createElement('label');
    label.className = 'field__label';
    const inputId = 'reply-' + child.id;
    label.setAttribute('for', inputId);
    label.textContent = 'پاسخ به ' + child.name;

    const control = document.createElement('div');
    control.className = 'field__control';
    const textarea = document.createElement('textarea');
    textarea.className = 'input';
    textarea.id = inputId;
    textarea.rows = 3;
    textarea.placeholder = 'پاسخ را بنویس...';
    control.appendChild(textarea);

    const err = document.createElement('span');
    err.className = 'field__error';
    err.setAttribute('role', 'alert');

    const btn = document.createElement('button');
    btn.type = 'submit';
    btn.className = 'btn';
    btn.textContent = 'ارسال پاسخ';

    textarea.addEventListener('input', () => {
      if (textarea.hasAttribute('aria-invalid')) {
        textarea.removeAttribute('aria-invalid');
        err.textContent = '';
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const text = textarea.value.replace(/\s+/g, ' ').trim();
      const current = (state.children || []).find((c) => c.id === child.id) || child;

      if (!text) {
        textarea.setAttribute('aria-invalid', 'true');
        err.textContent = 'پاسخ را بنویس.';
        textarea.focus();
        return;
      }
      if (text.length > 600) {
        textarea.setAttribute('aria-invalid', 'true');
        err.textContent = 'پاسخ طولانی است؛ حداکثر ۶۰۰ نویسه بنویس.';
        textarea.focus();
        return;
      }
      textarea.removeAttribute('aria-invalid');
      err.textContent = '';

      // پاسخ به آخرین پیام کودک وصل می‌شود
      let lastChildMsg = null;
      MahdyarData.conversationFor(state, child.id).forEach((m) => {
        if (m.kind === 'message') lastChildMsg = m;
      });

      MahdyarData.sendManagerReply(state, current, text, lastChildMsg ? lastChildMsg.id : null);
      MahdyarData.saveState(state);
      render();
      toast('پاسخ برای ' + current.name + ' فرستاده شد.');

      const same = document.querySelector('.conv[data-child="' + child.id + '"] textarea');
      if (same) same.focus();
    });

    form.append(label, control, err, btn);
    card.appendChild(form);

    return card;
  }

  function buildBubble(msg) {
    const bubble = document.createElement('div');
    let label = 'مدیر';
    if (msg.kind === 'message') {
      bubble.className = 'chat-bubble chat-bubble--me';
      label = msg.childName || 'کودک';
    } else if (msg.kind === 'reply') {
      bubble.className = 'chat-bubble chat-bubble--manager';
    } else if (msg.kind === 'thanks') {
      bubble.className = 'chat-bubble chat-bubble--tuition';
      label = 'مدیر · تشکر شهریه';
    } else {
      bubble.className = 'chat-bubble chat-bubble--reminder';
      label = 'مدیر · یادآوری شهریه';
    }
    bubble.dataset.kind = msg.kind;
    if (newIds[msg.id]) bubble.dataset.isNew = 'true';

    const text = document.createElement('p');
    text.className = 'chat-bubble__text';
    text.textContent = msg.text;

    const meta = document.createElement('div');
    meta.className = 'chat-bubble__meta num';
    meta.textContent = label +
      (msg.at ? ' · ' + Jalali.formatDate(new Date(msg.at)) + ' ' + Jalali.formatTime(new Date(msg.at)) : '') +
      (newIds[msg.id] ? ' · جدید' : '');

    bubble.append(text, meta);
    return bubble;
  }

  /* ---------- منو و خروج ---------- */
  function bindMenu() {
    document.querySelectorAll('[data-menu]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.menu;
        if (key === 'messages') return;
        if (PAGES[key]) {
          window.location.href = PAGES[key];
          return;
        }
        toast('بخش «' + key + '» هنوز ساخته نشده است.');
      });
    });
  }

  function bindLogout() {
    const btn = $('#logoutBtn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* بی‌اهمیت */ }
      window.location.href = 'index.html';
    });
  }

  function applySession() {
    let session = null;
    try {
      session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch (e) {
      return;
    }
    if (!session || session.role !== 'manager') return;
    const logout = $('#logoutBtn');
    if (logout) logout.lastChild.textContent = ' خروج (' + session.name + ')';
  }

  /* اگر کودک در تب دیگری پیام تازه بفرستد، همین صفحه بی‌نیاز به بارگذاری دوباره به‌روز می‌شود */
  window.addEventListener('storage', (event) => {
    if (event.key !== null && event.key !== MahdyarData.STORAGE_KEY) return;
    state = MahdyarData.getState();
    MahdyarData.unreadForManager(state).forEach((m) => { newIds[m.id] = true; });
    markedRead = false;
    render();
  });

  renderHeader();
  render();
  bindMenu();
  bindLogout();
  applySession();
})();

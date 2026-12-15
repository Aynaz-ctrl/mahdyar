/* ==========================================================================
   مهدیار — منطق صفحهٔ «خانهٔ مهدکودک»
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
    tuition: 'tuition.html'
  };

  const LABELS = {
    messages: 'پیام‌ها'
  };

  const $ = (sel) => document.querySelector(sel);
  const fa = (n) => Jalali.toFa(n);

  const state = MahdyarData.getState();
  const stats = MahdyarData.summary(state);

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

  /* ---------- کارت‌های آماری ---------- */
  function renderStats() {
    const map = {
      statTotal: stats.total,
      statPresent: stats.present,
      statAbsent: stats.absent,
      statExited: stats.exited,
      statUnpaid: stats.unpaidTuition,
      statUnread: stats.unreadMessages
    };
    Object.keys(map).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = fa(map[id]);
    });

    const badge = $('#unreadBadge');
    if (badge) {
      if (stats.unreadMessages > 0) {
        badge.textContent = fa(stats.unreadMessages);
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }
    }
  }

  /* ---------- گروه‌ها ---------- */
  function renderGroups() {
    const list = $('#groupList');
    if (!list) return;
    list.innerHTML = '';

    if (!state.groups.length) {
      const empty = document.createElement('p');
      empty.className = 'panel__empty';
      empty.textContent = 'هنوز گروهی ساخته نشده است.';
      list.appendChild(empty);
      return;
    }

    state.groups.forEach((group) => {
      const info = MahdyarData.groupStats(state, group);
      const percent = info.count ? Math.round((info.present / info.count) * 100) : 0;

      const card = document.createElement('div');
      card.className = 'group';

      const title = document.createElement('div');
      title.className = 'group__title';
      title.textContent = group.name;

      const meta = document.createElement('div');
      meta.className = 'group__meta num';
      meta.textContent = fa(group.minAge) + ' تا ' + fa(group.maxAge) + ' سال · ' + fa(info.count) + ' کودک';

      const bar = document.createElement('div');
      bar.className = 'group__bar';
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', '100');
      bar.setAttribute('aria-valuenow', String(percent));
      bar.setAttribute('aria-label', 'حاضرین ' + group.name);

      const fill = document.createElement('div');
      fill.className = 'group__fill';
      fill.style.width = percent + '%';
      bar.appendChild(fill);

      const present = document.createElement('div');
      present.className = 'group__present num';
      present.textContent = fa(info.present) + ' حاضر';

      card.append(title, meta, bar, present);
      list.appendChild(card);
    });
  }

  /* ---------- فعالیت‌های امروز ---------- */
  function renderActivities() {
    const list = $('#activityList');
    if (!list) return;
    list.innerHTML = '';

    const todayActivities = MahdyarData.activitiesForDay(state);

    if (!todayActivities.length) {
      const empty = document.createElement('p');
      empty.className = 'panel__empty';
      empty.textContent = 'فعالیتی برای امروز ثبت نشده است.';
      list.appendChild(empty);
      return;
    }

    todayActivities.forEach((activity) => {
      const done = activity.done === true;
      const undone = activity.done === false;

      const row = document.createElement('div');
      row.className = 'activity';

      const text = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'activity__title';
      title.textContent = activity.title;
      const desc = document.createElement('div');
      desc.className = 'activity__desc';
      desc.textContent = activity.description || '';
      desc.hidden = !activity.description;
      text.append(title, desc);

      const status = document.createElement('span');
      status.className = 'status ' + (done ? 'status--done' : undone ? 'status--todo' : 'status--idle');
      status.textContent = done ? 'انجام شد ✓' : undone ? 'انجام نشد ✕' : 'ثبت نشده';

      row.append(text, status);
      list.appendChild(row);
    });
  }

  /* ---------- آخرین رویدادها ---------- */
  function renderEvents() {
    const list = $('#eventList');
    if (!list) return;
    list.innerHTML = '';

    if (!state.events.length) {
      const empty = document.createElement('li');
      empty.className = 'panel__empty';
      empty.textContent = 'هنوز رویدادی ثبت نشده است.';
      list.appendChild(empty);
      return;
    }

    state.events.forEach((event) => {
      const item = document.createElement('li');
      item.className = 'event';

      const text = document.createElement('span');
      text.className = 'event__text';
      text.textContent = event.text;

      const time = document.createElement('time');
      time.className = 'event__time num';
      time.textContent = event.time;

      item.append(text, time);
      list.appendChild(item);
    });
  }

  /* ---------- منو ---------- */
  function bindMenu() {
    document.querySelectorAll('[data-menu]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.menu;
        if (key === 'home') return;
        if (PAGES[key]) {
          window.location.href = PAGES[key];
          return;
        }
        toast('بخش «' + (LABELS[key] || key) + '» هنوز ساخته نشده است.');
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

  /* ---------- نام مدیر در عنوان (اگر وارد شده باشد) ---------- */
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

  renderHeader();
  renderStats();
  renderGroups();
  renderActivities();
  renderEvents();
  bindMenu();
  bindLogout();
  applySession();
})();

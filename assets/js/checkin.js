/* ==========================================================================
   مهدیار — منطق صفحهٔ «ورود و خروج»
   حالت ۱: انتخاب گروه (کارت گروه‌ها)
   حالت ۲: لیست اعضای گروه با ستون‌های ورود / خروج / ثبت زمان / امروز
   داده‌ها از ثبت‌نام واقعی می‌آید و هر روز رکورد جدا دارد.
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

  const UNGROUPED = '__none';

  const $ = (sel) => document.querySelector(sel);
  const fa = (n) => Jalali.toFa(n);

  const state = MahdyarData.getState();
  const todayKey = MahdyarData.dayKey(new Date());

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

  /* ---------- نشان پیام خوانده‌نشده ---------- */
  function renderBadge() {
    const badge = $('#unreadBadge');
    if (!badge) return;
    const count = MahdyarData.summary(state, todayKey).unreadMessages;
    if (count > 0) {
      badge.textContent = fa(count);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  }

  /* ---------- سطل‌های گروهی: گروه‌های ساخته‌شده + بدون گروه ---------- */
  function groupBuckets() {
    const buckets = state.groups.map((group) => ({
      id: group.id,
      name: group.name,
      ageRange: fa(group.minAge) + ' تا ' + fa(group.maxAge) + ' سال',
      children: state.children.filter((c) => c.groupId === group.id),
      isNone: false
    }));

    const ungrouped = state.children.filter((c) =>
      !c.groupId || !state.groups.some((g) => g.id === c.groupId)
    );
    if (ungrouped.length) {
      buckets.push({
        id: UNGROUPED,
        name: 'بدون گروه',
        ageRange: 'هنوز در هیچ گروهی نیستند',
        children: ungrouped,
        isNone: true
      });
    }

    return buckets;
  }

  /* ---------- انتخاب گروه از روی آدرس (#group=...) ---------- */
  function selectedGroupHash() {
    const m = /^#group=(.+)$/.exec(window.location.hash || '');
    return m ? decodeURIComponent(m[1]) : null;
  }

  function showGroup(id) {
    window.location.hash = id === null ? '' : 'group=' + encodeURIComponent(id);
    render();
  }

  /* ---------- کارت‌های انتخاب گروه ---------- */
  function renderGroupsView(buckets) {
    const box = $('#groupCards');
    const empty = $('#checkinEmpty');
    if (!box) return;
    box.innerHTML = '';

    if (!buckets.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    const ck = (state.daily[todayKey] && state.daily[todayKey].checkin) || {};

    buckets.forEach((bucket) => {
      const presentCount = bucket.children.filter((c) =>
        MahdyarData.isPresent(ck[c.id])
      ).length;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'group-card' + (bucket.isNone ? ' group-card--none' : '');
      card.dataset.group = bucket.id;
      card.dataset.pick = bucket.id;

      const name = document.createElement('span');
      name.className = 'group-card__name';
      name.textContent = bucket.name;

      const age = document.createElement('span');
      age.className = 'group-card__age num';
      age.textContent = bucket.ageRange;

      const present = document.createElement('span');
      present.className = 'group-card__present num';
      present.textContent = fa(presentCount) + ' از ' + fa(bucket.children.length) + ' حاضر';

      card.append(name, age, present);
      card.addEventListener('click', () => showGroup(bucket.id));
      box.appendChild(card);
    });
  }

  /* ---------- یک سلول زمان (ورود یا خروج) ---------- */
  function buildTimeCell(child, field, rec) {
    const td = document.createElement('td');
    td.className = 'cell-time';

    if (!rec[field]) {
      const dash = document.createElement('span');
      dash.className = 'time-dash';
      dash.textContent = '—';
      td.appendChild(dash);
      return td;
    }

    const wrap = document.createElement('span');
    wrap.className = 'time-value';

    const time = document.createElement('span');
    time.className = 'num';
    time.textContent = fa(rec[field]);

    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'time-clear';
    clear.textContent = '×';
    clear.title = field === 'in' ? 'پاک کردن ورود' : 'پاک کردن خروج';
    clear.setAttribute('aria-label',
      'پاک کردن ' + (field === 'in' ? 'ورود' : 'خروج') + ' ' + child.name);
    clear.addEventListener('click', () => {
      MahdyarData.setCheckin(state, child, field, false, todayKey);
      MahdyarData.saveState(state);
      render();
      toast((field === 'in' ? 'ورود ' : 'خروج ') + child.name + ' پاک شد.');
    });

    wrap.append(time, clear);
    td.appendChild(wrap);
    return td;
  }

  /* ---------- ستون «ثبت زمان»: یک دکمهٔ اصلی ---------- */
  function buildActionCell(child, rec) {
    const td = document.createElement('td');

    if (!rec.in) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'action-btn action-btn--in';
      btn.dataset.action = 'in';
      btn.textContent = 'ورود';
      btn.setAttribute('aria-label', 'ثبت ورود ' + child.name);
      btn.addEventListener('click', () => {
        MahdyarData.setCheckin(state, child, 'in', true, todayKey);
        MahdyarData.saveState(state);
        render();
        toast('ورود ' + child.name + ' ساعت ' + fa(MahdyarData.getCheckin(state, child.id, todayKey).in) + ' ثبت شد.');
      });
      td.appendChild(btn);
      return td;
    }

    if (!rec.out) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'action-btn action-btn--out';
      btn.dataset.action = 'out';
      btn.textContent = 'خروج';
      btn.setAttribute('aria-label', 'ثبت خروج ' + child.name);
      btn.addEventListener('click', () => {
        MahdyarData.setCheckin(state, child, 'out', true, todayKey);
        MahdyarData.saveState(state);
        render();
        toast('خروج ' + child.name + ' ساعت ' + fa(MahdyarData.getCheckin(state, child.id, todayKey).out) + ' ثبت شد.');
      });
      td.appendChild(btn);
      return td;
    }

    const done = document.createElement('span');
    done.className = 'action-done';
    done.innerHTML = '<span aria-hidden="true">✓</span> ثبت شد';
    td.appendChild(done);
    return td;
  }

  /* ---------- ستون «امروز»: تیک / ضربدر ---------- */
  function buildTodayCell(child, rec) {
    const td = document.createElement('td');

    const pair = document.createElement('div');
    pair.className = 'day-pair';
    pair.setAttribute('role', 'group');
    pair.setAttribute('aria-label', 'وضعیت امروز ' + child.name);

    const yesOn = MahdyarData.isPresent(rec);
    const noOn = rec.present === false;

    const yes = document.createElement('button');
    yes.type = 'button';
    yes.className = 'day-btn day-btn--yes' + (yesOn ? ' is-on' : '');
    yes.dataset.mark = 'yes';
    yes.textContent = '✓';
    yes.title = yesOn ? 'برداشتن تیک حضور' : 'علامت حاضر';
    yes.setAttribute('aria-label', (yesOn ? 'برداشتن تیک حضور ' : 'حاضر کردن ') + child.name);
    yes.setAttribute('aria-pressed', yesOn ? 'true' : 'false');
    yes.addEventListener('click', () => {
      MahdyarData.setPresent(state, child, rec.present === true ? null : true, todayKey);
      MahdyarData.saveState(state);
      render();
      toast(yesOn ? 'تیک حضور ' + child.name + ' برداشته شد.' : child.name + ' امروز حاضر شد.');
    });

    const no = document.createElement('button');
    no.type = 'button';
    no.className = 'day-btn day-btn--no' + (noOn ? ' is-on' : '');
    no.dataset.mark = 'no';
    no.textContent = '✕';
    no.title = noOn ? 'برداشتن ضربدر غیبت' : 'علامت غایب';
    no.setAttribute('aria-label', (noOn ? 'برداشتن ضربدر غیبت ' : 'غایب کردن ') + child.name);
    no.setAttribute('aria-pressed', noOn ? 'true' : 'false');
    no.addEventListener('click', () => {
      MahdyarData.setPresent(state, child, rec.present === false ? null : false, todayKey);
      MahdyarData.saveState(state);
      render();
      toast(noOn ? 'ضربدر غیبت ' + child.name + ' برداشته شد.' : child.name + ' امروز غایب شد.');
    });

    pair.append(yes, no);
    td.appendChild(pair);
    return td;
  }

  /* ---------- جدول اعضای گروه ---------- */
  function renderMembersView(bucket) {
    const title = $('#groupTitle');
    const count = $('#groupCount');
    const tbody = $('#memberRows');
    const empty = $('#membersEmpty');
    if (!tbody) return;

    if (title) title.textContent = bucket.name;
    if (count) count.textContent = fa(bucket.children.length) + ' کودک';

    tbody.innerHTML = '';
    const ck = (state.daily[todayKey] && state.daily[todayKey].checkin) || {};

    if (!bucket.children.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    bucket.children.forEach((child) => {
      const rec = ck[child.id] || {};
      const tr = document.createElement('tr');

      const nameTd = document.createElement('td');
      nameTd.className = 'checkin-name';
      nameTd.textContent = child.name;

      tr.append(
        nameTd,
        buildTimeCell(child, 'in', rec),
        buildTimeCell(child, 'out', rec),
        buildActionCell(child, rec),
        buildTodayCell(child, rec)
      );
      tbody.appendChild(tr);
    });
  }

  /* ---------- رندر کامل بر اساس حالت ---------- */
  function render() {
    renderBadge();

    const buckets = groupBuckets();
    const wanted = selectedGroupHash();
    const bucket = wanted ? buckets.find((b) => b.id === wanted) : null;

    const groupsView = $('#groupsView');
    const membersView = $('#membersView');

    if (bucket) {
      if (groupsView) groupsView.hidden = true;
      if (membersView) membersView.hidden = false;
      renderMembersView(bucket);
    } else {
      if (membersView) membersView.hidden = true;
      if (groupsView) groupsView.hidden = false;
      renderGroupsView(buckets);
    }
  }

  /* ---------- منو و خروج ---------- */
  function bindMenu() {
    document.querySelectorAll('[data-menu]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.menu;
        if (PAGES[key]) {
          window.location.hash = '';
          window.location.href = PAGES[key];
          return;
        }
        toast('بخش «' + (LABELS[key] || key) + '» هنوز ساخته نشده است.');
      });
    });
  }

  function bindBack() {
    const back = $('#backToGroups');
    if (!back) return;
    back.addEventListener('click', () => showGroup(null));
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

  window.addEventListener('hashchange', render);

  renderHeader();
  render();
  bindMenu();
  bindBack();
  bindLogout();
  applySession();
})();

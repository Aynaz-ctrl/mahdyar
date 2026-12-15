/* ==========================================================================
   مهدیار — منطق صفحهٔ «حضور و غیاب»
   حالت ۱: کارت گروه‌ها + آمار حاضر/غایب امروز
   حالت ۲: لیست بچه‌های گروه با دکمهٔ «حاضر»؛ هر کس دکمه نخورد غایب است.
   هر روز رکورد جدا دارد (کلید روز شمسی)؛ فردا دوباره از صفر شروع می‌شود.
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

  /* ---------- وضعیت حاضر/غایب امروز ---------- */
  function isPresentToday(childId) {
    const rec = MahdyarData.getCheckin(state, childId, todayKey);
    return MahdyarData.isPresent(rec);
  }

  function countPresent(children) {
    return children.filter((c) => isPresentToday(c.id)).length;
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
    const box = $('#attGroupCards');
    const empty = $('#attEmpty');
    if (!box) return;
    box.innerHTML = '';

    const totalPresent = countPresent(state.children);
    const elPresent = $('#attPresentCount');
    const elAbsent = $('#attAbsentCount');
    if (elPresent) elPresent.textContent = fa(totalPresent);
    if (elAbsent) elAbsent.textContent = fa(state.children.length - totalPresent);

    if (!buckets.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    buckets.forEach((bucket) => {
      const presentCount = countPresent(bucket.children);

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

  /* ---------- جدول اعضای گروه ---------- */
  function renderMembersView(bucket) {
    const title = $('#attGroupTitle');
    const count = $('#attGroupCount');
    const tbody = $('#attRows');
    const empty = $('#attMembersEmpty');
    if (!tbody) return;

    if (title) title.textContent = bucket.name;
    if (count) count.textContent = fa(bucket.children.length) + ' کودک';

    const presentCount = countPresent(bucket.children);
    const gp = $('#attGroupPresent');
    const ga = $('#attGroupAbsent');
    if (gp) gp.textContent = fa(presentCount);
    if (ga) ga.textContent = fa(bucket.children.length - presentCount);

    tbody.innerHTML = '';
    if (!bucket.children.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    bucket.children.forEach((child) => {
      const present = isPresentToday(child.id);
      const tr = document.createElement('tr');

      const nameTd = document.createElement('td');
      nameTd.className = 'checkin-name';
      nameTd.textContent = child.name;

      const ageTd = document.createElement('td');
      ageTd.className = 'att-age num';
      ageTd.textContent = fa(child.age) + ' سال';

      const statusTd = document.createElement('td');
      const status = document.createElement('span');
      status.className = 'att-status ' + (present ? 'att-status--present' : 'att-status--absent');
      status.textContent = present ? 'حاضر' : 'غایب';
      statusTd.appendChild(status);

      const actionTd = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'att-btn' + (present ? ' is-on' : '');
      btn.textContent = 'حاضر';
      btn.setAttribute('aria-pressed', present ? 'true' : 'false');
      btn.setAttribute('aria-label', (present ? 'برداشتن حضور ' : 'ثبت حضور ') + child.name);
      btn.title = present ? 'برداشتن علامت حاضر' : 'ثبت حاضر';
      btn.addEventListener('click', () => {
        if (present) {
          MahdyarData.setPresent(state, child, null, todayKey);
          MahdyarData.saveState(state);
          render();
          toast(child.name + ' از لیست حاضرها برداشته شد؛ امروز غایب حساب می‌شود.');
        } else {
          MahdyarData.setPresent(state, child, true, todayKey);
          MahdyarData.saveState(state);
          render();
          toast(child.name + ' امروز حاضر شد.');
        }
      });
      actionTd.appendChild(btn);

      tr.append(nameTd, ageTd, statusTd, actionTd);
      tbody.appendChild(tr);
    });
  }

  /* ---------- رندر کامل بر اساس حالت ---------- */
  function render() {
    renderBadge();

    const buckets = groupBuckets();
    const wanted = selectedGroupHash();
    const bucket = wanted ? buckets.find((b) => b.id === wanted) : null;

    const groupsView = $('#attGroupsView');
    const membersView = $('#attMembersView');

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
    const back = $('#attBack');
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

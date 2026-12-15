/* ==========================================================================
   مهدیار — منطق صفحهٔ «ورود و خروج»
   لیست کودکان از ثبت‌نام‌های واقعی می‌آید؛ هر روز رکورد جدا دارد.
   ========================================================================== */
(function () {
  'use strict';

  const SESSION_KEY = 'mahdyar:session';
  const PAGES = {
    home: 'dashboard.html',
    children: 'children.html',
    groups: 'groups.html',
    checkin: 'checkin.html'
  };

  const LABELS = {
    attendance: 'حضور و غیاب',
    activities: 'فعالیت روزانه',
    tuition: 'شهریه',
    messages: 'پیام‌ها'
  };

  const UNGROUPED = '__none';

  const $ = (sel) => document.querySelector(sel);
  const fa = (n) => Jalali.toFa(n);

  const state = MahdyarData.getState();
  const todayKey = MahdyarData.dayKey(new Date());
  let openGroupId = null;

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

  /* ---------- ساخت سطل‌های گروهی ---------- */
  function groupBuckets() {
    const buckets = state.groups.map((group) => ({
      id: group.id,
      title: group.name,
      meta: fa(group.minAge) + ' تا ' + fa(group.maxAge) + ' سال',
      children: state.children.filter((c) => c.groupId === group.id),
      isNone: false
    }));

    const ungrouped = state.children.filter((c) =>
      !c.groupId || !state.groups.some((g) => g.id === c.groupId)
    );
    if (ungrouped.length) {
      buckets.push({
        id: UNGROUPED,
        title: 'بدون گروه',
        meta: 'هنوز در هیچ گروهی نیستند',
        children: ungrouped,
        isNone: true
      });
    }

    return buckets;
  }

  /* ---------- یک سلول ورود/خروج ---------- */
  function buildCell(child, field, rec) {
    const cell = document.createElement('div');
    cell.className = 'checkin-cell';

    if (rec[field]) {
      const done = document.createElement('span');
      done.className = 'checkin-done checkin-done--' + field;
      done.innerHTML = '<span class="checkin-done__tick" aria-hidden="true">✓</span>' +
        '<span class="num">' + fa(rec[field]) + '</span>';

      const clear = document.createElement('button');
      clear.type = 'button';
      clear.className = 'checkin-clear';
      clear.setAttribute('aria-label', 'پاک کردن ' + (field === 'in' ? 'ورود' : 'خروج') + ' ' + child.name);
      clear.title = field === 'in' ? 'لغو ثبت ورود' : 'لغو ثبت خروج';
      clear.textContent = '×';
      clear.addEventListener('click', () => {
        MahdyarData.setCheckin(state, child, field, false, todayKey);
        MahdyarData.saveState(state);
        renderAll();
        toast((field === 'in' ? 'ورود ' : 'خروج ') + child.name + ' لغو شد.');
      });

      cell.append(done, clear);
      return cell;
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'checkin-toggle checkin-toggle--' + field;
    button.textContent = '✓ ثبت ' + (field === 'in' ? 'ورود' : 'خروج');

    if (field === 'out' && !rec.in) {
      button.disabled = true;
      button.title = 'اول ورود کودک را ثبت کن';
    }

    button.addEventListener('click', () => {
      MahdyarData.setCheckin(state, child, field, true, todayKey);
      MahdyarData.saveState(state);
      renderAll();
      const t = MahdyarData.getCheckin(state, child.id, todayKey)[field];
      toast((field === 'in' ? 'ورود ' : 'خروج ') + child.name + ' ساعت ' + fa(t) + ' ثبت شد.');
    });

    cell.appendChild(button);
    return cell;
  }

  /* ---------- رندر آکاردئون گروه‌ها ---------- */
  function renderGroups() {
    const box = $('#groupAccordion');
    const empty = $('#checkinEmpty');
    if (!box) return;

    box.innerHTML = '';
    const buckets = groupBuckets();

    if (!state.children.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    if (openGroupId === null || !buckets.some((b) => b.id === openGroupId)) {
      openGroupId = buckets.length ? buckets[0].id : null;
    }

    buckets.forEach((bucket) => {
      const ck = (state.daily[todayKey] && state.daily[todayKey].checkin) || {};
      const presentCount = bucket.children.filter((c) => ck[c.id] && ck[c.id].in).length;
      const isOpen = bucket.id === openGroupId;

      const section = document.createElement('div');
      section.className = 'group-acc' + (isOpen ? ' group-acc--open' : '');
      section.dataset.group = bucket.id;

      const head = document.createElement('button');
      head.type = 'button';
      head.className = 'group-acc__head';
      head.setAttribute('aria-expanded', isOpen ? 'true' : 'false');

      const info = document.createElement('span');
      info.className = 'group-acc__info';
      const title = document.createElement('span');
      title.className = 'group-acc__title';
      title.textContent = bucket.title;
      const meta = document.createElement('span');
      meta.className = 'group-acc__meta num';
      meta.textContent = bucket.meta + ' · ' + fa(bucket.children.length) + ' کودک';
      info.append(title, meta);

      const side = document.createElement('span');
      side.className = 'group-acc__side';
      const present = document.createElement('span');
      present.className = 'group-acc__present num';
      present.textContent = fa(presentCount) + ' حاضر';
      const chev = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      chev.setAttribute('viewBox', '0 0 24 24');
      chev.setAttribute('fill', 'none');
      chev.setAttribute('stroke', 'currentColor');
      chev.setAttribute('stroke-width', '2.2');
      chev.setAttribute('stroke-linecap', 'round');
      chev.setAttribute('stroke-linejoin', 'round');
      chev.setAttribute('aria-hidden', 'true');
      chev.classList.add('group-acc__chev');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M6 9l6 6 6-6');
      chev.appendChild(path);
      side.append(present, chev);

      head.append(info, side);
      head.addEventListener('click', () => {
        openGroupId = isOpen ? null : bucket.id;
        renderGroups();
      });

      const body = document.createElement('div');
      body.className = 'group-acc__body';

      if (!bucket.children.length) {
        const note = document.createElement('p');
        note.className = 'group-acc__empty';
        note.textContent = 'هنوز کودکی در این گروه نیست.';
        body.appendChild(note);
      } else {
        const scroll = document.createElement('div');
        scroll.className = 'checkin-scroll';
        const table = document.createElement('table');
        table.className = 'checkin-table';

        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');
        [
          { text: 'نام کودک', cls: '' },
          { text: 'ورود', cls: 'col-time' },
          { text: 'خروج', cls: 'col-time' }
        ].forEach((col) => {
          const th = document.createElement('th');
          th.scope = 'col';
          if (col.cls) th.className = col.cls;
          th.textContent = col.text;
          headRow.appendChild(th);
        });
        thead.appendChild(headRow);

        const tbody = document.createElement('tbody');
        bucket.children.forEach((child) => {
          const rec = ck[child.id] || {};
          const tr = document.createElement('tr');

          const nameTd = document.createElement('td');
          const wrap = document.createElement('div');
          wrap.className = 'checkin-name';
          const name = document.createElement('span');
          name.className = 'checkin-name__text';
          name.textContent = child.name;
          const age = document.createElement('span');
          age.className = 'age-chip num';
          age.textContent = fa(child.age) + ' سال';
          wrap.append(name, age);
          nameTd.appendChild(wrap);

          const inTd = document.createElement('td');
          inTd.appendChild(buildCell(child, 'in', rec));
          const outTd = document.createElement('td');
          outTd.appendChild(buildCell(child, 'out', rec));

          tr.append(nameTd, inTd, outTd);
          tbody.appendChild(tr);
        });

        table.append(thead, tbody);
        scroll.appendChild(table);
        body.appendChild(scroll);
      }

      section.append(head, body);
      box.appendChild(section);
    });

    // یادآوری ساخت گروه اگر هنوز گروهی نیست
    if (!state.groups.length) {
      const note = document.createElement('p');
      note.className = 'group-note';
      note.textContent = 'هنوز گروهی ساخته نشده؛ همهٔ بچه‌ها زیر «بدون گروه» هستند. ';
      const link = document.createElement('button');
      link.type = 'button';
      link.textContent = 'ساخت گروه در صفحهٔ گروه‌ها';
      link.addEventListener('click', () => { window.location.href = 'groups.html'; });
      note.appendChild(link);
      box.appendChild(note);
    }
  }

  function renderAll() {
    renderBadge();
    renderGroups();
  }

  /* ---------- منو و خروج ---------- */
  function bindMenu() {
    document.querySelectorAll('[data-menu]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.menu;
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
  renderAll();
  bindMenu();
  bindLogout();
  applySession();
})();

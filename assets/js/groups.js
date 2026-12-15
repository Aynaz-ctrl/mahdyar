/* ==========================================================================
   مهدیار — منطق صفحهٔ «گروه‌ها»
   گروه روی کودکان ثبت‌نام‌شده ساخته می‌شود و اعضا خودکار بر اساس سن انتخاب می‌شوند.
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

  /* ---------- پیش‌نمایش کودکان مناسب گروه ---------- */
  function readRange() {
    const minRaw = $('#groupMinAge') ? $('#groupMinAge').value.trim() : '';
    const maxRaw = $('#groupMaxAge') ? $('#groupMaxAge').value.trim() : '';
    const minAge = parseInt(Jalali.toEn(minRaw), 10);
    const maxAge = parseInt(Jalali.toEn(maxRaw), 10);
    const valid = minAge >= 1 && minAge <= 12 && maxAge >= 1 && maxAge <= 12 && minAge <= maxAge;
    return { minAge, maxAge, valid };
  }

  function renderCandidates() {
    const list = $('#candidatesList');
    if (!list) return;
    list.innerHTML = '';

    if (!state.children.length) {
      const span = document.createElement('span');
      span.className = 'candidates__empty';
      span.textContent = 'هنوز کودکی ثبت نام نکرده است.';
      list.appendChild(span);
      return;
    }

    const range = readRange();
    if (!range.valid) {
      const span = document.createElement('span');
      span.className = 'candidates__empty';
      span.textContent = 'محدودهٔ سنی را درست وارد کن (۱ تا ۱۲ سال).';
      list.appendChild(span);
      return;
    }

    const candidates = MahdyarData.candidatesForGroup(state, range.minAge, range.maxAge);
    if (!candidates.length) {
      const span = document.createElement('span');
      span.className = 'candidates__empty';
      span.textContent = 'کودک بدون گروهی در این محدودهٔ سنی نیست.';
      list.appendChild(span);
      return;
    }

    candidates.forEach((child) => {
      const chip = document.createElement('span');
      chip.className = 'candidate-chip';
      const name = document.createElement('span');
      name.textContent = child.name;
      const age = document.createElement('span');
      age.className = 'candidate-chip__age num';
      age.textContent = fa(child.age) + ' سال';
      chip.append(name, age);
      list.appendChild(chip);
    });
  }

  /* ---------- لیست گروه‌ها ---------- */
  function renderGroups() {
    const grid = $('#groupsList');
    const empty = $('#groupsEmpty');
    if (!grid) return;
    grid.innerHTML = '';

    if (!state.groups.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    state.groups.forEach((group) => {
      const stats = MahdyarData.groupStats(state, group, todayKey);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'group-card';
      card.dataset.group = group.id;
      card.setAttribute('aria-label', 'مشاهدهٔ اعضای گروه ' + group.name);
      card.addEventListener('click', () => showGroup(group.id));

      const head = document.createElement('div');
      head.className = 'group-card__head';

      const name = document.createElement('div');
      name.className = 'group-card__name';
      name.textContent = group.name;

      const present = document.createElement('span');
      present.className = 'group-card__present num';
      present.textContent = fa(stats.present) + ' حاضر امروز';

      head.append(name, present);

      const meta = document.createElement('div');
      meta.className = 'group-card__meta num';
      meta.textContent = fa(group.minAge) + ' تا ' + fa(group.maxAge) + ' سال · ' + fa(stats.count) + ' کودک';

      card.append(head, meta);

      if (stats.members.length) {
        const members = document.createElement('div');
        members.className = 'group-card__members';
        stats.members.forEach((child) => {
          const chip = document.createElement('span');
          chip.className = 'member-chip';
          const t = document.createElement('span');
          t.textContent = child.name;
          const a = document.createElement('span');
          a.className = 'member-chip__age num';
          a.textContent = fa(child.age) + ' سال';
          chip.append(t, a);
          members.appendChild(chip);
        });
        card.appendChild(members);
      } else {
        const none = document.createElement('p');
        none.className = 'group-card__empty';
        none.textContent = 'هنوز کودکی در این گروه نیست.';
        card.appendChild(none);
      }

      const more = document.createElement('span');
      more.className = 'group-card__more';
      more.textContent = 'مشاهدهٔ لیست اعضا ←';
      card.appendChild(more);

      grid.appendChild(card);
    });
  }

  /* ---------- لیست اعضای گروه انتخاب‌شده ---------- */
  function selectedGroupHash() {
    const m = /^#group=(.+)$/.exec(window.location.hash || '');
    return m ? decodeURIComponent(m[1]) : null;
  }

  function showGroup(id) {
    window.location.hash = id === null ? '' : 'group=' + encodeURIComponent(id);
    render();
  }

  function renderMembers() {
    const section = $('#groupMembers');
    const createBox = $('#groupNew');
    const listWrap = $('#groupsListWrap');
    const tbody = $('#membersRows');
    const empty = $('#membersEmpty');
    if (!section || !tbody) return;

    const wanted = selectedGroupHash();
    const group = wanted ? state.groups.find((g) => g.id === wanted) : null;

    if (!group) {
      section.hidden = true;
      if (createBox) createBox.hidden = false;
      if (listWrap) listWrap.hidden = false;
      return;
    }

    section.hidden = false;
    if (createBox) createBox.hidden = true;
    if (listWrap) listWrap.hidden = true;

    const children = state.children.filter((c) => c.groupId === group.id);
    const title = $('#membersTitle');
    const count = $('#membersCount');
    const age = $('#membersAge');
    if (title) title.textContent = group.name;
    if (count) count.textContent = fa(children.length) + ' کودک';
    if (age) age.textContent = fa(group.minAge) + ' تا ' + fa(group.maxAge) + ' سال';

    tbody.innerHTML = '';
    if (!children.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    children.forEach((child) => {
      const tr = document.createElement('tr');

      const nameTd = document.createElement('td');
      nameTd.className = 'members-name';
      nameTd.textContent = child.name;

      const ageTd = document.createElement('td');
      ageTd.className = 'members-age num';
      ageTd.textContent = fa(child.age) + ' سال';

      const phoneTd = document.createElement('td');
      phoneTd.className = 'members-phone num';
      phoneTd.textContent = fa(child.phone || '—');

      const todayTd = document.createElement('td');
      const rec = MahdyarData.getCheckin(state, child.id, todayKey);
      const present = MahdyarData.isPresent(rec);
      const badge = document.createElement('span');
      badge.className = 'members-today ' + (present ? 'members-today--present' : 'members-today--absent');
      badge.textContent = present ? 'حاضر' : 'غایب';
      todayTd.appendChild(badge);

      tr.append(nameTd, ageTd, phoneTd, todayTd);
      tbody.appendChild(tr);
    });
  }

  function render() {
    renderMembers();
  }

  function bindMembers() {
    const back = $('#backToGroups');
    if (!back) return;
    back.addEventListener('click', () => showGroup(null));
    window.addEventListener('hashchange', render);
  }

  /* ---------- خطاها ---------- */
  function setError(id, message) {
    const input = document.getElementById(id);
    const err = document.getElementById(id + 'Error');
    if (input) input.setAttribute('aria-invalid', 'true');
    if (err) err.textContent = message;
  }

  function clearError(id) {
    const input = document.getElementById(id);
    const err = document.getElementById(id + 'Error');
    if (input) input.removeAttribute('aria-invalid');
    if (err) err.textContent = '';
  }

  function clearFormErrors() {
    ['groupName', 'groupMinAge', 'groupMaxAge'].forEach(clearError);
  }

  function validateForm() {
    const nameInput = $('#groupName');
    let ok = true;

    const nameValue = MahdyarData.normalizeName(nameInput.value);
    if (nameValue.length < 2) {
      setError('groupName', 'نام گروه را بنویس.');
      ok = false;
    } else if (state.groups.some((g) => g.name === nameValue)) {
      setError('groupName', 'گروهی با این نام قبلاً ساخته شده است.');
      ok = false;
    } else {
      clearError('groupName');
    }

    const range = readRange();
    if (!(range.minAge >= 1 && range.minAge <= 12)) {
      setError('groupMinAge', 'از سن را بین ۱ تا ۱۲ سال بنویس.');
      ok = false;
    } else {
      clearError('groupMinAge');
    }

    if (!(range.maxAge >= 1 && range.maxAge <= 12)) {
      setError('groupMaxAge', 'تا سن را بین ۱ تا ۱۲ سال بنویس.');
      ok = false;
    } else if (range.minAge >= 1 && range.maxAge < range.minAge) {
      setError('groupMaxAge', 'تا سن نباید کمتر از از سن باشد.');
      ok = false;
    } else {
      clearError('groupMaxAge');
    }

    return ok ? { name: nameValue, minAge: range.minAge, maxAge: range.maxAge } : null;
  }

  function bindForm() {
    const form = $('#form-group');
    if (!form) return;

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const data = validateForm();
      if (!data) {
        const first = form.querySelector('[aria-invalid="true"]');
        if (first) first.focus();
        return;
      }

      const before = state.children.filter((c) => c.groupId === null).length;
      const group = MahdyarData.createGroup(state, data);
      MahdyarData.saveState(state);
      const after = state.children.filter((c) => c.groupId === null).length;
      const added = before - after;

      form.reset();
      clearFormErrors();
      renderCandidates();
      renderGroups();

      if (added > 0) {
        toast('گروه «' + group.name + '» ساخته شد و ' + fa(added) + ' کودک به آن اضافه شدند.');
      } else {
        toast('گروه «' + group.name + '» ساخته شد.');
      }
    });

    ['groupMinAge', 'groupMaxAge'].forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', () => {
        const converted = Jalali.toEn(input.value).replace(/\D/g, '').slice(0, 2);
        if (converted !== input.value) input.value = converted;
        if (input.hasAttribute('aria-invalid')) clearError(id);
        renderCandidates();
      });
    });

    ['groupName', 'groupMinAge', 'groupMaxAge'].forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', () => {
        if (input.hasAttribute('aria-invalid')) clearError(id);
      });
    });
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
  renderBadge();
  renderCandidates();
  renderGroups();
  renderMembers();
  bindMembers();
  bindForm();
  bindMenu();
  bindLogout();
  applySession();
})();

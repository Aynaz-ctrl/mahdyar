/* ==========================================================================
   مهدیار — منطق صفحهٔ «لیست کودکان»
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

  const state = MahdyarData.getState();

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

  /* ---------- نشان پیام خوانده‌نشده در سایدبار ---------- */
  function renderBadge() {
    const badge = $('#unreadBadge');
    if (!badge) return;
    const count = MahdyarData.summary(state).unreadMessages;
    if (count > 0) {
      badge.textContent = fa(count);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  }

  /* ---------- جدول کودکان ---------- */
  function matches(child, query) {
    if (!query) return true;
    const name = child.name.replace(/ي/g, 'ی').replace(/ك/g, 'ک');
    return name.includes(query);
  }

  function renderRows() {
    const tbody = $('#childRows');
    const empty = $('#tableEmpty');
    const input = $('#searchInput');
    if (!tbody) return;

    const query = (input ? input.value : '').trim().replace(/ي/g, 'ی').replace(/ك/g, 'ک');
    const list = state.children.filter((child) => matches(child, query));

    tbody.innerHTML = '';

    list.forEach((child) => {
      const tr = document.createElement('tr');

      const nameTd = document.createElement('td');
      nameTd.className = 'cell-name';
      nameTd.textContent = child.name;

      const ageTd = document.createElement('td');
      ageTd.className = 'cell-age';
      const chip = document.createElement('span');
      chip.className = 'age-chip num';
      chip.textContent = fa(child.age) + ' سال';
      ageTd.appendChild(chip);

      const phoneTd = document.createElement('td');
      phoneTd.className = 'cell-phone num';
      phoneTd.textContent = child.phone ? fa(child.phone) : '—';

      const groupTd = document.createElement('td');
      const hasGroup = !!child.groupId && state.groups.some((g) => g.id === child.groupId);
      groupTd.className = 'cell-group ' + (hasGroup ? 'cell-group--set' : 'cell-group--none');
      groupTd.textContent = MahdyarData.groupName(state, child);

      tr.append(nameTd, ageTd, phoneTd, groupTd);
      tbody.appendChild(tr);
    });

    if (empty) {
      empty.textContent = query
        ? 'کودکی با این نام پیدا نشد.'
        : 'هنوز کودکی ثبت نام نکرده است. از صفحهٔ اول یا دکمهٔ «افزودن کودک» ثبت‌نام کنید.';
      empty.hidden = list.length > 0;
    }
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

  /* ---------- پنجرهٔ افزودن کودک ---------- */
  function fillGroupOptions() {
    const select = $('#newChildGroup');
    if (!select) return;
    select.innerHTML = '<option value="auto">تشخیص خودکار با توجه به سن</option><option value="">بدون گروه</option>';
    state.groups.forEach((group) => {
      const option = document.createElement('option');
      option.value = group.id;
      option.textContent = group.name;
      select.appendChild(option);
    });
  }

  const modal = $('#childModal');
  let lastFocus = null;

  function openModal() {
    if (!modal) return;
    lastFocus = document.activeElement;
    fillGroupOptions();
    modal.hidden = false;
    const name = $('#newChildName');
    if (name) setTimeout(() => name.focus(), 30);
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    const form = $('#form-child');
    if (form) form.reset();
    clearFormErrors();
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  function clearFormErrors() {
    ['newChildName', 'newChildAge', 'newChildPhone'].forEach((id) => {
      const input = document.getElementById(id);
      const err = document.getElementById(id + 'Error');
      if (input) {
        input.removeAttribute('aria-invalid');
        if (err) err.textContent = '';
      }
    });
  }

  function setError(id, message) {
    const input = document.getElementById(id);
    const err = document.getElementById(id + 'Error');
    if (input) input.setAttribute('aria-invalid', 'true');
    if (err) err.textContent = message;
  }

  function validateForm() {
    const nameInput = $('#newChildName');
    const ageInput = $('#newChildAge');
    const phoneInput = $('#newChildPhone');
    let ok = true;

    const nameValue = nameInput.value.trim().replace(/\s+/g, ' ');
    if (nameValue.length < 3 || nameValue.split(' ').length < 2) {
      setError('newChildName', 'نام و نام خانوادگی کودک را کامل بنویس.');
      ok = false;
    } else {
      nameInput.removeAttribute('aria-invalid');
    }

    const ageValue = parseInt(Jalali.toEn(ageInput.value).trim(), 10);
    if (!ageValue || ageValue < 1 || ageValue > 12) {
      setError('newChildAge', 'سن را بین ۱ تا ۱۲ سال بنویس.');
      ok = false;
    } else {
      ageInput.removeAttribute('aria-invalid');
    }

    const phoneValue = Jalali.toEn(phoneInput.value).replace(/[\s\-()]/g, '');
    if (!/^09\d{9}$/.test(phoneValue)) {
      setError('newChildPhone', 'شمارهٔ موبایل باید ۱۱ رقم و با ۰۹ شروع شود.');
      ok = false;
    } else {
      phoneInput.removeAttribute('aria-invalid');
    }

    if (!ok) return null;

    // از ثبت دوبارهٔ کودکی که با همین نام و شماره قبلاً ثبت شده جلوگیری می‌شود
    if (MahdyarData.findChild(state, nameValue, phoneValue)) {
      setError('newChildName', 'کودکی با همین نام و شمارهٔ تماس قبلاً ثبت شده است.');
      return null;
    }

    const groupSelect = $('#newChildGroup');
    return {
      name: nameValue,
      age: ageValue,
      phone: phoneValue,
      groupId: groupSelect ? groupSelect.value : 'auto'
    };
  }

  function submitForm(event) {
    event.preventDefault();
    const data = validateForm();
    if (!data) {
      const first = document.querySelector('#form-child [aria-invalid="true"]');
      if (first) first.focus();
      return;
    }

    const child = MahdyarData.addChild(state, data);
    MahdyarData.saveState(state);

    closeModal();
    renderRows();
    if (child.groupId) {
      toast('کودک «' + child.name + '» به گروه ' + MahdyarData.groupName(state, child) + ' اضافه شد.');
    } else {
      toast('کودک «' + child.name + '» با موفقیت اضافه شد.');
    }
  }

  function bindModal() {
    const addBtn = $('#addChildBtn');
    const form = $('#form-child');
    if (addBtn) addBtn.addEventListener('click', openModal);
    if (form) form.addEventListener('submit', submitForm);

    document.querySelectorAll('[data-modal-close]').forEach((el) => {
      el.addEventListener('click', closeModal);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && modal && !modal.hidden) closeModal();
    });

    // ارقام فارسی در فیلدها
    const age = $('#newChildAge');
    if (age) {
      age.addEventListener('input', () => {
        const converted = Jalali.toEn(age.value).replace(/\D/g, '').slice(0, 2);
        if (converted !== age.value) age.value = converted;
      });
    }
    const phone = $('#newChildPhone');
    if (phone) {
      phone.addEventListener('input', () => {
        const converted = Jalali.toEn(phone.value).replace(/\D/g, '').slice(0, 11);
        if (converted !== phone.value) phone.value = converted;
      });
    }

    ['newChildName', 'newChildAge', 'newChildPhone'].forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', () => {
        if (input.hasAttribute('aria-invalid')) {
          input.removeAttribute('aria-invalid');
          const err = document.getElementById(id + 'Error');
          if (err) err.textContent = '';
        }
      });
    });
  }

  /* ---------- جست‌وجو ---------- */
  function bindSearch() {
    const input = $('#searchInput');
    if (!input) return;
    input.addEventListener('input', renderRows);
  }

  renderHeader();
  renderBadge();
  renderRows();
  bindMenu();
  bindLogout();
  bindModal();
  bindSearch();
  applySession();
})();

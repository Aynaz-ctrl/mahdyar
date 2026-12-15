/* ==========================================================================
   مهدیار — منطق صفحهٔ اول
   ========================================================================== */
(function () {
  'use strict';

  const SESSION_KEY = 'mahdyar:session';

  const ROLES = {
    child: {
      label: 'کودک',
      panel: 'داشبورد کودک',
      title: (n) => 'خوش آمدی، ' + n + '!',
      text: 'ثبت‌نامت کامل شد و اطلاعاتت در لیست کودکان مهد ثبت شد؛ مدیر مهد آن را می‌بیند. بار بعد که وارد شوی همین حساب شناخته می‌شود.'
    },
    manager: {
      label: 'مدیر مهد',
      panel: 'پنل مدیریت',
      title: (n) => 'خوش آمدی، ' + n + '!',
      text: 'اطلاعات ورودت ثبت شد. از پنل مدیریت، حاضرین و غایبین امروز، گروه‌بندی بچه‌ها، شهریه، اعلان‌ها و فعالیت روزانه را مدیریت می‌کنی.'
    }
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  /* ---------- تاریخ امروز ---------- */
  function renderToday() {
    const el = $('#todayDate');
    if (!el) return;
    const now = new Date();
    el.textContent = 'امروز، ' + Jalali.formatDateShort(now) + ' ' + Jalali.toFa(Jalali.toJalali(now).jy);
  }

  /* ---------- پیام شناور ---------- */
  let toastTimer = null;
  function toast(message) {
    const box = $('#toast');
    const text = $('#toastText');
    if (!box || !text) return;
    text.textContent = message;
    box.classList.add('toast--show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('toast--show'), 3200);
  }

  /* ---------- باز و بسته کردن فرم نقش ---------- */
  function card(role) {
    return document.querySelector('.role[data-role="' + role + '"]');
  }

  function openRole(role, scroll) {
    const el = card(role);
    if (!el) return;

    $$('.role').forEach((item) => {
      if (item !== el) item.classList.remove('role--open');
    });

    el.classList.remove('role--done');
    el.classList.add('role--open');

    if (!scroll) return;

    const input = el.querySelector('input');
    if (input) {
      setTimeout(() => input.focus({ preventScroll: true }), 240);
    }
    if (typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function closeRole(role) {
    const el = card(role);
    if (!el) return;
    el.classList.remove('role--open');
    clearErrors(el);
    el.querySelector('form').reset();
  }

  /* ---------- خطاها ---------- */
  function setError(input, errorEl, message) {
    input.setAttribute('aria-invalid', 'true');
    if (errorEl) errorEl.textContent = message;
  }

  function clearError(input, errorEl) {
    input.removeAttribute('aria-invalid');
    if (errorEl) errorEl.textContent = '';
  }

  function clearErrors(root) {
    $$('input', root).forEach((input) => {
      input.removeAttribute('aria-invalid');
      const err = input.parentElement.parentElement.querySelector('.field__error');
      if (err) err.textContent = '';
    });
  }

  /* ---------- اعتبارسنجی ---------- */
  function normalizePhone(value) {
    return Jalali.toEn(value).replace(/[\s\-()]/g, '');
  }

  function validateChild() {
    const name = $('#childName');
    const age = $('#childAge');
    const phone = $('#childPhone');
    const nameErr = $('#childNameError');
    const ageErr = $('#childAgeError');
    const phoneErr = $('#childPhoneError');
    let ok = true;

    const nameValue = name.value.trim().replace(/\s+/g, ' ');
    if (nameValue.length < 3) {
      setError(name, nameErr, 'نام و نام خانوادگی را کامل بنویس.');
      ok = false;
    } else if (nameValue.split(' ').length < 2) {
      setError(name, nameErr, 'لطفاً هم نام و هم نام خانوادگی را بنویس.');
      ok = false;
    } else {
      clearError(name, nameErr);
    }

    const ageValue = parseInt(Jalali.toEn(age.value).trim(), 10);
    if (!ageValue || ageValue < 1 || ageValue > 12) {
      setError(age, ageErr, 'سن را بین ۱ تا ۱۲ سال بنویس.');
      ok = false;
    } else {
      clearError(age, ageErr);
    }

    const phoneValue = normalizePhone(phone.value);
    if (!phoneValue) {
      setError(phone, phoneErr, 'شمارهٔ تماس لازم است.');
      ok = false;
    } else if (!/^09\d{9}$/.test(phoneValue)) {
      setError(phone, phoneErr, 'شمارهٔ موبایل باید ۱۱ رقم و با ۰۹ شروع شود.');
      ok = false;
    } else {
      clearError(phone, phoneErr);
    }

    return ok ? { name: nameValue, age: ageValue, phone: phoneValue } : null;
  }

  function validateManager() {
    const user = $('#managerUser');
    const pass = $('#managerPass');
    const userErr = $('#managerUserError');
    const passErr = $('#managerPassError');
    let ok = true;

    const userValue = user.value.trim();
    if (userValue.length < 3) {
      setError(user, userErr, 'نام کاربری حداقل ۳ نویسه باشد.');
      ok = false;
    } else {
      clearError(user, userErr);
    }

    const passValue = pass.value;
    if (passValue.length < 4) {
      setError(pass, passErr, 'رمز عبور حداقل ۴ نویسه باشد.');
      ok = false;
    } else {
      clearError(pass, passErr);
    }

    return ok ? { name: userValue, pass: passValue } : null;
  }

  /* ---------- ثبت ورود ---------- */
  function saveSession(role, data) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        role: role,
        name: data.name,
        age: data.age || null,
        phone: data.phone || null,
        childId: data.childId || null,
        groupName: data.groupName || null,
        at: new Date().toISOString()
      }));
    } catch (e) {
      /* ذخیره‌سازی محلی در دسترس نیست؛ ورود در همین صفحه ادامه می‌یابد. */
    }
  }

  function renderWelcome(role, data) {
    const el = card(role);
    const box = $('#welcome-' + role);
    const meta = ROLES[role];
    if (!el || !box) return;

    const now = new Date();
    box.innerHTML = '';

    const badge = document.createElement('span');
    badge.className = 'welcome__badge';
    badge.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>' +
      'ورود ثبت شد — ' + meta.label;

    const title = document.createElement('h4');
    title.className = 'welcome__title';
    title.textContent = meta.title(data.name);

    const text = document.createElement('p');
    text.className = 'welcome__text';
    text.textContent = meta.text;

    const chips = document.createElement('div');
    chips.className = 'welcome__meta';
    const chipLabels = [
      'امروز: ' + Jalali.formatDate(now),
      'نقش: ' + meta.label
    ];
    if (role === 'child') {
      chipLabels.push('گروه: ' + (data.groupName || 'بدون گروه'));
      chipLabels.push('ثبت‌نام در لیست کودکان ✓');
    } else {
      chipLabels.push('صفحهٔ بعد: ' + meta.panel);
    }
    chipLabels.forEach((label) => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = label;
      chips.appendChild(chip);
    });

    let go = null;
    if (role === 'child') {
      go = document.createElement('a');
      go.className = 'btn role__go';
      go.href = 'child.html';
      go.textContent = 'رفتن به پنل کودک (ورود و خروج، پروفایل، شهریه، پیام‌ها)';
    } else {
      // مدیر بعد از ورود، اگر به صفحهٔ اول برگردد، راهی برای بازگشت به پنل مدیریت داشته باشد
      go = document.createElement('a');
      go.className = 'btn role__go';
      go.href = 'dashboard.html';
      go.textContent = 'رفتن به پنل مدیریت';
    }

    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'role__back';
    back.textContent = 'خروج از این حساب';
    back.addEventListener('click', () => {
      try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* بی‌اهمیت */ }
      el.classList.remove('role--done');
      openRole(role, false);
      toast('از حساب خارج شدی.');
    });

    if (go) box.append(badge, title, text, chips, go, back);
    else box.append(badge, title, text, chips, back);
    el.classList.remove('role--open');
    el.classList.add('role--done');
  }

  /* ---------- اتصال رویدادها ---------- */
  function bind() {
    $$('[data-open]').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        openRole(link.dataset.open, true);
      });
    });

    $$('[data-toggle]').forEach((button) => {
      button.addEventListener('click', () => openRole(button.dataset.toggle, true));
    });

    $$('[data-close]').forEach((button) => {
      button.addEventListener('click', () => closeRole(button.dataset.close));
    });

    // ارقام فارسی در فیلدهای سن و شماره
    const age = $('#childAge');
    if (age) {
      age.addEventListener('input', () => {
        const converted = Jalali.toEn(age.value).replace(/[^\d]/g, '').slice(0, 2);
        if (converted !== age.value) age.value = converted;
      });
    }

    const phone = $('#childPhone');
    if (phone) {
      phone.addEventListener('input', () => {
        const converted = Jalali.toEn(phone.value).replace(/[^\d]/g, '').slice(0, 11);
        if (converted !== phone.value) phone.value = converted;
      });
    }

    const childForm = $('#form-child');
    if (childForm) {
      childForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const data = validateChild();
        if (!data) {
          const first = childForm.querySelector('[aria-invalid="true"]');
          if (first) first.focus();
          return;
        }

        // ثبت‌نام در مخزن مرکزی: کودکی که قبلاً با همین نام و شماره ثبت شده، تکراری اضافه نمی‌شود.
        const state = MahdyarData.getState();
        let child = MahdyarData.findChild(state, data.name, data.phone);
        const isNew = !child;
        if (!child) {
          child = MahdyarData.addChild(state, {
            name: data.name,
            age: data.age,
            phone: data.phone,
            groupId: 'auto'
          });
          MahdyarData.saveState(state);
        }

        const sessionData = {
          name: child.name,
          age: child.age,
          phone: child.phone,
          childId: child.id,
          groupName: MahdyarData.groupName(state, child)
        };

        saveSession('child', sessionData);
        renderWelcome('child', sessionData);
        toast(isNew ? 'ثبت‌نام شدی، ' + child.name + '!' : 'خوش آمدی، ' + child.name + '!');
      });

      ['childName', 'childAge', 'childPhone'].forEach((id) => {
        const input = document.getElementById(id);
        if (!input) return;
        input.addEventListener('input', () => {
          const err = document.getElementById(id + 'Error');
          if (input.hasAttribute('aria-invalid')) clearError(input, err);
        });
      });
    }

    const managerForm = $('#form-manager');
    if (managerForm) {
      managerForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const data = validateManager();
        if (!data) {
          const first = managerForm.querySelector('[aria-invalid="true"]');
          if (first) first.focus();
          return;
        }
        saveSession('manager', data);
        window.location.href = 'dashboard.html';
      });

      ['managerUser', 'managerPass'].forEach((id) => {
        const input = document.getElementById(id);
        if (!input) return;
        input.addEventListener('input', () => {
          const err = document.getElementById(id + 'Error');
          if (input.hasAttribute('aria-invalid')) clearError(input, err);
        });
      });
    }

    // بستن فرم با کلید Escape
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      $$('.role--open').forEach((el) => closeRole(el.dataset.role));
    });
  }

  function restoreSession() {
    let session = null;
    try {
      session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch (e) {
      return;
    }
    if (!session || !ROLES[session.role]) return;
    renderWelcome(session.role, session);
  }

  renderToday();
  bind();
  restoreSession();
})();

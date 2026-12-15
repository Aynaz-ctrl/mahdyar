/* ==========================================================================
   مهدیار — پنل کودک
   چهار بخش: ثبت ورود و خروج، پروفایل، شهریه (فرستادن عکس پرداخت)، پیام‌ها
   همه‌چیز روی همان مخزن مشترک مهدیار و برای همان کودکِ واردشده کار می‌کند.
   ========================================================================== */
(function () {
  'use strict';

  const SESSION_KEY = 'mahdyar:session';
  const SEEN_KEY = 'mahdyar:childSeen';
  const MAX_IMAGE_SIDE = 900;
  const MAX_FALLBACK_LENGTH = 1600000;

  const SECTIONS = ['checkin', 'profile', 'tuition', 'messages'];
  const TITLES = {
    checkin: 'ثبت ورود و خروج',
    profile: 'پروفایل',
    tuition: 'شهریه',
    messages: 'پیام‌ها'
  };

  const $ = (sel) => document.querySelector(sel);
  const fa = (n) => Jalali.toFa(n);

  let state = MahdyarData.getState();
  let session = null;
  try {
    session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch (e) {
    session = null;
  }

  let pendingDataUrl = null;
  let current = 'checkin';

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

  function todayKey() {
    return MahdyarData.dayKey(new Date());
  }

  function currentChild() {
    if (!session || session.role !== 'child' || !session.childId) return null;
    return (state.children || []).find((c) => c.id === session.childId) || null;
  }

  function initialOf(name) {
    const n = String(name || '').trim();
    return n ? n.charAt(0) : 'ک';
  }

  function dateFromKey(key) {
    const parts = String(key || '').split('-');
    if (parts.length !== 3) return null;
    const jy = parseInt(parts[0], 10);
    const jm = parseInt(parts[1], 10);
    const jd = parseInt(parts[2], 10);
    if (!jy || !jm || !jd) return null;
    return Jalali.toGregorian(jy, jm, jd);
  }

  /* ---------- بخش‌ها (ورود و خروج / پروفایل / شهریه / پیام‌ها) ---------- */
  function sectionFromHash() {
    const key = String(window.location.hash || '').replace(/^#/, '');
    return SECTIONS.indexOf(key) !== -1 ? key : 'checkin';
  }

  function showSection(key) {
    if (SECTIONS.indexOf(key) === -1) key = 'checkin';
    if (sectionFromHash() === key && String(window.location.hash || '') === '#' + key) {
      render();
      return;
    }
    window.location.hash = '#' + key;
    render();
  }

  function renderSection() {
    current = sectionFromHash();
    SECTIONS.forEach((key) => {
      const sec = $('#sec-' + key);
      if (sec) sec.hidden = key !== current;
    });
    document.querySelectorAll('[data-csection]').forEach((btn) => {
      if (btn.dataset.csection === current) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    const title = $('#sectionTitle');
    if (title) title.textContent = TITLES[current];
  }

  /* ---------- سایدبار: نام و گروهِ کودک ---------- */
  function renderSidebarChild(child) {
    const name = child ? child.name : 'کودک';
    const group = child ? MahdyarData.groupName(state, child) : 'بدون گروه';
    const sideName = $('#sideName');
    const sideGroup = $('#sideGroup');
    const avatar = $('#sideAvatar');
    if (sideName) sideName.textContent = name;
    if (sideGroup) sideGroup.textContent = child ? 'گروه: ' + group : 'وارد نشده';
    if (avatar) avatar.textContent = initialOf(name);
  }

  /* ---------- نشان پیام‌های تازه از مدیر ---------- */
  function readSeen() {
    try {
      return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  function writeSeen(map) {
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(map));
    } catch (e) {
      /* بی‌اهمیت */
    }
  }

  function unreadFromManager(child) {
    const seen = readSeen()[child.id] || '';
    return MahdyarData.conversationFor(state, child.id).filter((m) =>
      m.from === 'manager' && m.kind === 'reply' && String(m.at || '') > seen
    ).length;
  }

  function renderMsgBadge(child) {
    const badge = $('#childMsgBadge');
    if (!badge) return;
    const count = child ? unreadFromManager(child) : 0;
    if (count > 0) {
      badge.textContent = fa(count);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  }

  function markManagerMessagesSeen(child) {
    if (!child) return;
    const list = MahdyarData.conversationFor(state, child.id);
    let latest = '';
    list.forEach((m) => {
      if (m.from === 'manager' && String(m.at || '') > latest) latest = String(m.at || '');
    });
    if (!latest) return;
    const map = readSeen();
    if (map[child.id] !== latest) {
      map[child.id] = latest;
      writeSeen(map);
    }
  }

  /* ================= ۱) ثبت ورود و خروج ================= */
  function renderCheckin(child) {
    const key = todayKey();
    const rec = MahdyarData.getCheckin(state, child.id, key);

    const inEl = $('#todayIn');
    const outEl = $('#todayOut');
    const clearIn = $('#clearIn');
    const clearOut = $('#clearOut');
    const stateEl = $('#todayState');
    const hint = $('#checkinHint');
    const btn = $('#checkinBtn');
    const done = $('#checkinDone');

    if (inEl) inEl.textContent = rec.in ? fa(rec.in) : '—';
    if (outEl) outEl.textContent = rec.out ? fa(rec.out) : '—';
    if (clearIn) clearIn.hidden = !rec.in;
    if (clearOut) clearOut.hidden = !rec.out;

    const boxIn = inEl ? inEl.closest('.time-box') : null;
    const boxOut = outEl ? outEl.closest('.time-box') : null;
    if (boxIn) boxIn.classList.toggle('is-done', Boolean(rec.in));
    if (boxOut) boxOut.classList.toggle('is-done', Boolean(rec.out));

    if (!rec.in) {
      if (stateEl) {
        stateEl.textContent = 'هنوز ثبت نشده';
        stateEl.className = 'child-status child-status--idle';
      }
      if (hint) hint.textContent = 'وقتی به مهد رسیدی «ثبت ورود» را بزن و وقتی رفتی «ثبت خروج» را.';
      if (btn) {
        btn.hidden = false;
        btn.disabled = false;
        btn.className = 'btn child-btn checkin-main';
        btn.textContent = 'ثبت ورود';
      }
      if (done) done.hidden = true;
    } else if (!rec.out) {
      if (stateEl) {
        stateEl.textContent = 'در مهد است';
        stateEl.className = 'child-status child-status--blue';
      }
      if (hint) hint.textContent = 'ورودت ثبت شد. وقتی از مهد رفتی «ثبت خروج» را بزن.';
      if (btn) {
        btn.hidden = false;
        btn.disabled = false;
        btn.className = 'btn child-btn child-btn--yellow checkin-main';
        btn.textContent = 'ثبت خروج';
      }
      if (done) done.hidden = true;
    } else {
      if (stateEl) {
        stateEl.textContent = 'خارج شده';
        stateEl.className = 'child-status child-status--paid';
      }
      if (hint) hint.textContent = 'ورود و خروج امروزت ثبت شد. فردا دوباره از نو ثبت می‌شود.';
      if (btn) btn.hidden = true;
      if (done) done.hidden = false;
    }

    renderHistory(child);
  }

  function renderHistory(child) {
    const tbody = $('#historyRows');
    const empty = $('#historyEmpty');
    if (!tbody) return;
    tbody.innerHTML = '';

    const list = MahdyarData.childCheckinHistory(state, child.id);
    if (!list.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    list.forEach((item) => {
      const tr = document.createElement('tr');

      const dayTd = document.createElement('td');
      dayTd.className = 'child-table__day';
      const date = dateFromKey(item.key);
      dayTd.textContent = date ? Jalali.weekdayName(date) + ' ' + Jalali.formatDate(date) : item.key;

      const inTd = document.createElement('td');
      inTd.className = 'num';
      inTd.textContent = item.in ? fa(item.in) : '—';

      const outTd = document.createElement('td');
      outTd.className = 'num';
      outTd.textContent = item.out ? fa(item.out) : '—';

      const presentTd = document.createElement('td');
      const pill = document.createElement('span');
      if (item.present === true) {
        pill.className = 'child-pill child-pill--present';
        pill.textContent = 'حاضر';
      } else if (item.present === false) {
        pill.className = 'child-pill child-pill--absent';
        pill.textContent = 'غایب';
      } else {
        pill.className = 'child-pill child-pill--idle';
        pill.textContent = '—';
      }
      presentTd.appendChild(pill);

      tr.append(dayTd, inTd, outTd, presentTd);
      tbody.appendChild(tr);
    });
  }

  function bindCheckin(child) {
    const btn = $('#checkinBtn');
    if (btn) {
      btn.addEventListener('click', () => {
        const c = currentChild();
        if (!c) return;
        const key = todayKey();
        const rec = MahdyarData.getCheckin(state, c.id, key);
        if (!rec.in) {
          MahdyarData.setCheckin(state, c, 'in', true, key);
          MahdyarData.saveState(state);
          render();
          toast('ورودت ساعت ' + fa(MahdyarData.getCheckin(state, c.id, key).in) + ' ثبت شد.');
        } else if (!rec.out) {
          MahdyarData.setCheckin(state, c, 'out', true, key);
          MahdyarData.saveState(state);
          render();
          toast('خروجت ساعت ' + fa(MahdyarData.getCheckin(state, c.id, key).out) + ' ثبت شد.');
        }
      });
    }

    const clearIn = $('#clearIn');
    if (clearIn) {
      clearIn.addEventListener('click', () => {
        const c = currentChild();
        if (!c) return;
        const day = MahdyarData.getDay(state, todayKey());
        const rec = day.checkin[c.id];
        if (!rec) return;
        if (rec.out) {
          // خروج باقی می‌ماند و فقط ورود پاک می‌شود
          delete rec.in;
        } else {
          delete day.checkin[c.id];
        }
        MahdyarData.saveState(state);
        render();
        toast('ساعت ورود امروز پاک شد.');
      });
    }

    const clearOut = $('#clearOut');
    if (clearOut) {
      clearOut.addEventListener('click', () => {
        const c = currentChild();
        if (!c) return;
        const day = MahdyarData.getDay(state, todayKey());
        const rec = day.checkin[c.id];
        if (!rec || !rec.out) return;
        delete rec.out;
        if (!rec.in && typeof rec.present !== 'boolean') delete day.checkin[c.id];
        MahdyarData.saveState(state);
        render();
        toast('ساعت خروج امروز پاک شد.');
      });
    }
  }

  /* ================= ۲) پروفایل ================= */
  function renderProfile(child) {
    const name = child.name;
    const profileName = $('#profileName');
    const avatar = $('#profileAvatar');
    const groupChip = $('#profileGroupChip');
    const ageChip = $('#profileAgeChip');
    const dateChip = $('#profileDateChip');

    if (profileName) profileName.textContent = name;
    if (avatar) avatar.textContent = initialOf(name);
    if (groupChip) groupChip.textContent = 'گروه: ' + MahdyarData.groupName(state, child);
    if (ageChip) ageChip.textContent = 'سن: ' + fa(child.age) + ' سال';
    if (dateChip) {
      dateChip.textContent = child.registeredAt
        ? 'ثبت‌نام در ' + Jalali.formatDate(new Date(child.registeredAt))
        : '';
      dateChip.hidden = !child.registeredAt;
    }

    const nameInput = $('#profileNameInput');
    const ageInput = $('#profileAgeInput');
    const phoneInput = $('#profilePhoneInput');
    // فقط وقتی مقادیر ذخیره‌شده با فرم فرق دارد پر می‌شود تا نوشتهٔ در حال تایپ پاک نشود
    if (nameInput && nameInput.dataset.for !== child.id + ':' + child.name) {
      nameInput.value = name;
      nameInput.dataset.for = child.id + ':' + child.name;
    }
    if (ageInput && document.activeElement !== ageInput) ageInput.value = String(child.age);
    if (phoneInput && document.activeElement !== phoneInput) phoneInput.value = child.phone;
  }

  function setProfileError(id, message) {
    const input = document.getElementById(id);
    const err = document.getElementById(id + 'Error');
    if (input) {
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
    if (err) err.textContent = message || '';
  }

  function validateProfile(child) {
    let ok = true;
    const nameInput = $('#profileNameInput');
    const ageInput = $('#profileAgeInput');
    const phoneInput = $('#profilePhoneInput');

    const name = MahdyarData.normalizeName(nameInput.value);
    if (name.length < 3) {
      setProfileError('profileNameInput', 'نام و نام خانوادگی را کامل بنویس.');
      ok = false;
    } else if (name.split(' ').length < 2) {
      setProfileError('profileNameInput', 'لطفاً هم نام و هم نام خانوادگی را بنویس.');
      ok = false;
    } else {
      setProfileError('profileNameInput', '');
    }

    const age = parseInt(Jalali.toEn(ageInput.value).trim(), 10);
    if (!age || age < 1 || age > 12) {
      setProfileError('profileAgeInput', 'سن را بین ۱ تا ۱۲ سال بنویس.');
      ok = false;
    } else {
      setProfileError('profileAgeInput', '');
    }

    const phone = Jalali.toEn(phoneInput.value).replace(/[^\d]/g, '');
    if (!phone) {
      setProfileError('profilePhoneInput', 'شمارهٔ تماس لازم است.');
      ok = false;
    } else if (!/^09\d{9}$/.test(phone)) {
      setProfileError('profilePhoneInput', 'شمارهٔ موبایل باید ۱۱ رقم و با ۰۹ شروع شود.');
      ok = false;
    } else {
      setProfileError('profilePhoneInput', '');
    }

    if (ok && MahdyarData.findOtherChild(state, child.id, name, phone)) {
      setProfileError('profileNameInput', 'کودک دیگری با همین نام و شماره ثبت شده است.');
      ok = false;
    }

    return ok ? { name: name, age: age, phone: phone } : null;
  }

  function bindProfile() {
    const form = $('#form-profile');
    if (!form) return;

    const ageInput = $('#profileAgeInput');
    if (ageInput) {
      ageInput.addEventListener('input', () => {
        const converted = Jalali.toEn(ageInput.value).replace(/[^\d]/g, '').slice(0, 2);
        if (converted !== ageInput.value) ageInput.value = converted;
        if (ageInput.hasAttribute('aria-invalid')) setProfileError('profileAgeInput', '');
      });
    }

    const phoneInput = $('#profilePhoneInput');
    if (phoneInput) {
      phoneInput.addEventListener('input', () => {
        const converted = Jalali.toEn(phoneInput.value).replace(/[^\d]/g, '').slice(0, 11);
        if (converted !== phoneInput.value) phoneInput.value = converted;
        if (phoneInput.hasAttribute('aria-invalid')) setProfileError('profilePhoneInput', '');
      });
    }

    const nameInput = $('#profileNameInput');
    if (nameInput) {
      nameInput.addEventListener('input', () => {
        if (nameInput.hasAttribute('aria-invalid')) setProfileError('profileNameInput', '');
      });
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const child = currentChild();
      if (!child) return;

      const data = validateProfile(child);
      if (!data) {
        const first = form.querySelector('[aria-invalid="true"]');
        if (first) first.focus();
        return;
      }

      const beforeGroup = MahdyarData.groupName(state, child);
      const result = MahdyarData.updateChild(state, child, data);
      MahdyarData.saveState(state);

      // نشست فعلی هم با اطلاعات جدید هماهنگ می‌شود
      session.name = child.name;
      session.age = child.age;
      session.phone = child.phone;
      session.groupName = MahdyarData.groupName(state, child);
      try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) { /* بی‌اهمیت */ }

      render();
      const afterGroup = MahdyarData.groupName(state, child);
      if (result.group && beforeGroup !== afterGroup) {
        toast('اطلاعاتت ذخیره شد و به گروه ' + afterGroup + ' منتقل شدی.');
      } else {
        toast('اطلاعاتت ذخیره شد.');
      }
    });
  }

  /* ================= ۳) شهریه ================= */
  function setReceiptError(message) {
    const err = $('#receiptError');
    if (err) err.textContent = message || '';
  }

  function renderTuition(child) {
    const paid = Boolean(child.tuitionPaid);
    const rec = MahdyarData.getTuition(state, child.id);

    const status = $('#tuitionStatus');
    if (status) {
      status.textContent = paid ? 'پرداخت شده ✓' : 'پرداخت نشده';
      status.className = 'child-status' + (paid ? ' child-status--paid' : '');
    }

    const hint = $('#tuitionHint');
    if (hint) {
      hint.textContent = paid
        ? 'شهریه پرداخت شده است. اگر عکس جدیدی از رسید داری می‌توانی بفرستی تا مدیر ببیند.'
        : 'اگر شهریه را پرداخت کرده‌ای، عکس رسید پرداخت را انتخاب کن و بفرست تا مدیر مهد ببیند.';
    }

    const receiptBox = $('#receiptBox');
    const preview = $('#receiptPreview');
    const zoom = $('#receiptZoom');
    const receiptDate = $('#receiptDate');
    if (paid && rec.photo) {
      if (receiptBox) receiptBox.hidden = false;
      if (preview) preview.src = rec.photo;
      if (zoom) zoom.href = rec.photo;
      if (receiptDate) {
        receiptDate.textContent = rec.photoAt
          ? 'فرستاده‌شده در ' + Jalali.formatDate(new Date(rec.photoAt))
          : '';
      }
    } else if (receiptBox) {
      receiptBox.hidden = true;
    }

    const uploadLabel = $('#uploadLabel');
    if (uploadLabel) {
      uploadLabel.textContent = paid && rec.photo
        ? 'عکس جدید پرداخت شهریه را انتخاب کن'
        : 'عکس پرداخت شهریه را انتخاب کن';
    }
    const submit = $('#receiptSubmit');
    if (submit) submit.textContent = paid && rec.photo ? 'فرستادن عکس جدید' : 'فرستادن عکس پرداخت';

    // پیام‌های شهریه (تشکر / یادآوری مدیر)
    const box = $('#tuitionMessages');
    const empty = $('#tuitionMessagesEmpty');
    if (box) {
      box.innerHTML = '';
      const list = MahdyarData.tuitionMessagesFor(state, child.id);
      if (!list.length) {
        if (empty) empty.hidden = false;
      } else {
        if (empty) empty.hidden = true;
        list.slice().reverse().forEach((msg) => {
          const item = document.createElement('div');
          item.className = 'child-msg' + (msg.kind === 'reminder' ? ' child-msg--reminder' : '');

          const text = document.createElement('div');
          text.className = 'child-msg__text';
          text.textContent = msg.text;

          const meta = document.createElement('div');
          meta.className = 'child-msg__meta num';
          meta.textContent = (msg.kind === 'reminder' ? 'یادآوری شهریه' : 'تشکر از پرداخت شهریه') +
            (msg.at ? ' · ' + Jalali.formatDate(new Date(msg.at)) : '');

          item.append(text, meta);
          box.appendChild(item);
        });
      }
    }
  }

  /* کوچک‌کردن عکس قبل از ذخیره در حافظهٔ مرورگر */
  function compressImage(dataUrl, done) {
    let finished = false;
    const finish = (value) => {
      if (finished) return;
      finished = true;
      done(value);
    };

    const timer = setTimeout(() => finish(dataUrl), 1500);

    try {
      if (typeof Image === 'undefined') {
        clearTimeout(timer);
        return finish(dataUrl);
      }
      const img = new Image();
      img.onload = () => {
        clearTimeout(timer);
        try {
          const w = img.naturalWidth || img.width || 0;
          const h = img.naturalHeight || img.height || 0;
          if (!w || !h) return finish(dataUrl);
          const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(w, h));
          const cw = Math.max(1, Math.round(w * scale));
          const ch = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          const ctx = canvas.getContext && canvas.getContext('2d');
          if (!ctx) return finish(dataUrl);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          const out = canvas.toDataURL('image/jpeg', 0.72);
          finish(out && out.length < dataUrl.length ? out : dataUrl);
        } catch (e) {
          finish(dataUrl);
        }
      };
      img.onerror = () => {
        clearTimeout(timer);
        finish(dataUrl);
      };
      img.src = dataUrl;
    } catch (e) {
      clearTimeout(timer);
      finish(dataUrl);
    }
  }

  function bindTuition() {
    const form = $('#form-receipt');
    const input = $('#receiptFile');
    const previewBox = $('#newPreview');
    const previewImg = $('#newPreviewImg');
    if (!form || !input) return;

    input.addEventListener('change', () => {
      setReceiptError('');
      pendingDataUrl = null;
      const file = input.files && input.files[0];

      if (previewBox) previewBox.hidden = true;

      if (!file) return;
      if (!file.type || file.type.indexOf('image/') !== 0) {
        setReceiptError('فقط عکس (jpg، png و مانند آن) را انتخاب کن.');
        input.value = '';
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        setReceiptError('حجم عکس خیلی زیاد است؛ عکس دیگری انتخاب کن.');
        input.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        pendingDataUrl = String(reader.result || '');
        if (previewImg && pendingDataUrl) previewImg.src = pendingDataUrl;
        if (previewBox) previewBox.hidden = !pendingDataUrl;
      };
      reader.onerror = () => {
        setReceiptError('خواندن عکس ممکن نشد؛ دوباره امتحان کن.');
      };
      reader.readAsDataURL(file);
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      setReceiptError('');

      const child = currentChild();
      if (!child) return;

      const file = input.files && input.files[0];
      if (!file && !pendingDataUrl) {
        setReceiptError('اول عکس پرداخت شهریه را انتخاب کن.');
        return;
      }
      if (!pendingDataUrl) {
        setReceiptError('عکس هنوز آماده نشده؛ یک لحظه صبر کن و دوباره بزن.');
        return;
      }

      const submitBtn = $('#receiptSubmit');
      if (submitBtn) submitBtn.disabled = true;

      compressImage(pendingDataUrl, (dataUrl) => {
        if (dataUrl.length > MAX_FALLBACK_LENGTH) {
          if (submitBtn) submitBtn.disabled = false;
          setReceiptError('حجم عکس زیاد است؛ لطفاً عکس ساده‌تر یا کوچک‌تری انتخاب کن.');
          return;
        }

        // اگر ذخیره در حافظهٔ مرورگر جا نشد، تغییرات برمی‌گردند.
        const prevPaid = child.tuitionPaid;
        const prevRec = JSON.parse(JSON.stringify(MahdyarData.getTuition(state, child.id)));

        MahdyarData.setTuitionPhoto(state, child, dataUrl);
        const saved = MahdyarData.saveState(state);
        if (!saved) {
          child.tuitionPaid = prevPaid;
          if (!state.tuition) state.tuition = {};
          if (Object.keys(prevRec).length) state.tuition[child.id] = prevRec;
          else delete state.tuition[child.id];
          if (submitBtn) submitBtn.disabled = false;
          setReceiptError('ذخیرهٔ عکس در حافظهٔ مرورگر ممکن نشد؛ عکس کوچک‌تری انتخاب کن.');
          return;
        }

        pendingDataUrl = null;
        input.value = '';
        if (previewBox) previewBox.hidden = true;
        if (submitBtn) submitBtn.disabled = false;
        render();
        toast('عکس پرداخت شهریه فرستاده شد. مدیر مهد آن را می‌بیند.');
      });
    });
  }

  /* ================= ۴) پیام‌ها ================= */
  function renderMessages(child) {
    const box = $('#chatList');
    const empty = $('#chatEmpty');
    if (!box) return;
    box.innerHTML = '';

    const list = MahdyarData.conversationFor(state, child.id);
    if (!list.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    list.forEach((msg) => {
      const bubble = document.createElement('div');
      let who = 'manager';
      let label = 'مدیر مهد';

      if (msg.kind === 'message') {
        bubble.className = 'chat-bubble chat-bubble--me';
        label = 'تو';
      } else if (msg.kind === 'reply') {
        bubble.className = 'chat-bubble chat-bubble--manager';
      } else if (msg.kind === 'thanks') {
        bubble.className = 'chat-bubble chat-bubble--tuition';
        label = 'مدیر مهد · تشکر شهریه';
      } else {
        bubble.className = 'chat-bubble chat-bubble--reminder';
        label = 'مدیر مهد · یادآوری شهریه';
      }
      bubble.dataset.from = who;
      bubble.dataset.kind = msg.kind;

      const text = document.createElement('p');
      text.className = 'chat-bubble__text';
      text.textContent = msg.text;

      const meta = document.createElement('div');
      meta.className = 'chat-bubble__meta num';
      meta.textContent = label + (msg.at ? ' · ' + Jalali.formatDate(new Date(msg.at)) + ' ' + Jalali.formatTime(new Date(msg.at)) : '');

      bubble.append(text, meta);
      box.appendChild(bubble);
    });

    box.scrollTop = box.scrollHeight;
  }

  function bindMessages() {
    const form = $('#form-message');
    const input = $('#messageInput');
    if (!form || !input) return;

    input.addEventListener('input', () => {
      if (input.hasAttribute('aria-invalid')) {
        input.removeAttribute('aria-invalid');
        const err = $('#messageInputError');
        if (err) err.textContent = '';
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const child = currentChild();
      if (!child) return;

      const err = $('#messageInputError');
      const text = input.value.replace(/\s+/g, ' ').trim();
      if (!text) {
        input.setAttribute('aria-invalid', 'true');
        if (err) err.textContent = 'پیامت را بنویس.';
        input.focus();
        return;
      }
      if (text.length > 600) {
        input.setAttribute('aria-invalid', 'true');
        if (err) err.textContent = 'پیام طولانی است؛ حداکثر ۶۰۰ نویسه بنویس.';
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      if (err) err.textContent = '';

      MahdyarData.sendChildMessage(state, child, text);
      MahdyarData.saveState(state);
      input.value = '';
      render();
      toast('پیامت برای مدیر فرستاده شد.');
    });
  }

  /* ---------- رندر کامل ---------- */
  function render() {
    renderHeader();

    const guest = $('#guestBox');
    const child = currentChild();
    renderSection();
    renderSidebarChild(child);
    renderMsgBadge(child);

    if (!child) {
      if (guest) guest.hidden = false;
      SECTIONS.forEach((key) => {
        const sec = $('#sec-' + key);
        if (sec) sec.hidden = true;
      });
      return;
    }
    if (guest) guest.hidden = true;

    // در بخش پیام‌ها، پیام‌های تازهٔ مدیر خوانده‌شده حساب می‌شوند
    if (current === 'messages') {
      markManagerMessagesSeen(child);
      renderMsgBadge(child);
    }

    renderCheckin(child);
    renderProfile(child);
    renderTuition(child);
    renderMessages(child);
  }

  /* ---------- خروج ---------- */
  function bindLogout() {
    const btn = $('#logoutBtn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* بی‌اهمیت */ }
      window.location.href = 'index.html';
    });
  }

  function bindNav() {
    document.querySelectorAll('[data-csection]').forEach((btn) => {
      btn.addEventListener('click', () => showSection(btn.dataset.csection));
    });
    window.addEventListener('hashchange', render);
  }

  /* ---------- هماهنگی با تب‌های دیگر ----------
     اگر مدیر در تب دیگری پاسخ بدهد یا پرداخت را عوض کند، همین صفحه
     بدون نیاز به بارگذاری دوباره به‌روز می‌شود. */
  window.addEventListener('storage', (event) => {
    if (event.key !== null && event.key !== MahdyarData.STORAGE_KEY) return;
    state = MahdyarData.getState();
    render();
  });

  bindNav();
  bindCheckin();
  bindProfile();
  bindTuition();
  bindMessages();
  bindLogout();
  render();
})();

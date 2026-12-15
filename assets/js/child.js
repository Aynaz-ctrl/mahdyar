/* ==========================================================================
   مهدیار — منطق صفحهٔ کودک
   کودک بعد از ورود از صفحهٔ اول، اینجا عکس پرداخت شهریه را می‌فرستد
   و پیام‌های تشکر/یادآوری مدیر را می‌بیند.
   عکس قبل از ذخیره در localStorage کوچک می‌شود تا جا شود.
   ========================================================================== */
(function () {
  'use strict';

  const SESSION_KEY = 'mahdyar:session';
  const MAX_IMAGE_SIDE = 900;
  const MAX_FALLBACK_LENGTH = 1600000;

  const $ = (sel) => document.querySelector(sel);
  const fa = (n) => Jalali.toFa(n);

  let state = MahdyarData.getState();
  let session = null;
  try {
    session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch (e) {
    session = null;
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
    toastTimer = setTimeout(() => box.classList.remove('toast--show'), 2800);
  }

  function renderHeader() {
    const el = $('#todayLine');
    if (!el) return;
    const now = new Date();
    const j = Jalali.toJalali(now);
    el.textContent = Jalali.weekdayName(now) + '، ' + fa(j.jd) + ' ' + Jalali.MONTHS[j.jm - 1] + ' ' + fa(j.jy);
  }

  function currentChild() {
    if (!session || session.role !== 'child' || !session.childId) return null;
    return (state.children || []).find((c) => c.id === session.childId) || null;
  }

  let pendingDataUrl = null;

  function setError(message) {
    const err = $('#receiptError');
    if (err) err.textContent = message || '';
  }

  /* ---------- رندر صفحه ---------- */
  function render() {
    const guest = $('#guestBox');
    const box = $('#childBox');
    const child = currentChild();

    if (!child) {
      if (guest) guest.hidden = false;
      if (box) box.hidden = true;
      return;
    }
    if (guest) guest.hidden = true;
    if (box) box.hidden = false;

    const nameEl = $('#childHelloName');
    if (nameEl) nameEl.textContent = child.name;
    const groupChip = $('#childGroupChip');
    if (groupChip) groupChip.textContent = 'گروه: ' + MahdyarData.groupName(state, child);
    const ageChip = $('#childAgeChip');
    if (ageChip) ageChip.textContent = 'سن: ' + fa(child.age) + ' سال';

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

    renderMessages(child);
  }

  function renderMessages(child) {
    const box = $('#childMessages');
    const empty = $('#childMessagesEmpty');
    if (!box) return;
    box.innerHTML = '';

    const list = MahdyarData.tuitionMessagesFor(state, child.id);
    if (!list.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    list.slice().reverse().forEach((msg) => {
      const item = document.createElement('div');
      item.className = 'child-msg' + (msg.kind === 'reminder' ? ' child-msg--reminder' : '');
      item.dataset.kind = msg.kind;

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

  /* ---------- کوچک‌کردن عکس قبل از ذخیره ---------- */
  function compressImage(dataUrl, done) {
    let finished = false;
    const finish = (value) => {
      if (finished) return;
      finished = true;
      done(value);
    };

    // اگر مرورگر امکان رسم روی canvas نداشت، همان عکس اصلی استفاده می‌شود.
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

  /* ---------- فرم فرستادن عکس ---------- */
  function bindForm() {
    const form = $('#form-receipt');
    const input = $('#receiptFile');
    const previewBox = $('#newPreview');
    const previewImg = $('#newPreviewImg');
    if (!form || !input) return;

    input.addEventListener('change', () => {
      setError('');
      pendingDataUrl = null;
      const file = input.files && input.files[0];

      if (previewBox) previewBox.hidden = true;

      if (!file) return;
      if (!file.type || file.type.indexOf('image/') !== 0) {
        setError('فقط عکس (jpg، png و مانند آن) را انتخاب کن.');
        input.value = '';
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        setError('حجم عکس خیلی زیاد است؛ عکس دیگری انتخاب کن.');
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
        setError('خواندن عکس ممکن نشد؛ دوباره امتحان کن.');
      };
      reader.readAsDataURL(file);
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      setError('');

      const child = currentChild();
      if (!child) return;

      const file = input.files && input.files[0];
      if (!file && !pendingDataUrl) {
        setError('اول عکس پرداخت شهریه را انتخاب کن.');
        return;
      }
      if (!pendingDataUrl) {
        setError('عکس هنوز آماده نشده؛ یک لحظه صبر کن و دوباره بزن.');
        return;
      }

      const submitBtn = $('#receiptSubmit');
      if (submitBtn) submitBtn.disabled = true;

      compressImage(pendingDataUrl, (dataUrl) => {
        if (dataUrl.length > MAX_FALLBACK_LENGTH) {
          if (submitBtn) submitBtn.disabled = false;
          setError('حجم عکس زیاد است؛ لطفاً عکس ساده‌تر یا کوچک‌تری انتخاب کن.');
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
          setError('ذخیرهٔ عکس در حافظهٔ مرورگر ممکن نشد؛ عکس کوچک‌تری انتخاب کن.');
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

  function bindLogout() {
    const btn = $('#childLogout');
    if (!btn) return;
    btn.addEventListener('click', () => {
      try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* بی‌اهمیت */ }
      window.location.href = 'index.html';
    });
  }

  renderHeader();
  render();
  bindForm();
  bindLogout();
})();

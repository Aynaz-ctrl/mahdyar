/* ==========================================================================
   مهدیار — منطق صفحهٔ «فعالیت روزانه»
   ثبت فعالیت برای امروز + علامت ✓ (انجام شد) / ✕ (انجام نشد) برای هر فعالیت.
   هر روز فعالیت‌های خودش را دارد (کلید روز شمسی).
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

  /* ---------- لیست فعالیت‌های امروز ---------- */
  function renderActivities() {
    const box = $('#activityRows');
    const empty = $('#activityEmpty');
    const count = $('#actCount');
    if (!box) return;
    box.innerHTML = '';

    const list = MahdyarData.activitiesForDay(state, todayKey);
    if (count) count.textContent = fa(list.length) + ' فعالیت';

    if (!list.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    list.forEach((activity) => {
      const done = activity.done === true;
      const undone = activity.done === false;

      const row = document.createElement('div');
      row.className = 'act-row' + (done ? ' act-row--done' : '') + (undone ? ' act-row--undone' : '');
      row.dataset.activity = activity.id;

      const text = document.createElement('div');
      text.className = 'act-row__text';

      const title = document.createElement('div');
      title.className = 'act-row__title';
      title.textContent = activity.title;

      const desc = document.createElement('div');
      desc.className = 'act-row__desc';
      desc.textContent = activity.description || '';
      desc.hidden = !activity.description;

      text.append(title, desc);

      const stateLabel = document.createElement('span');
      stateLabel.className = 'act-row__state';
      stateLabel.textContent = done ? 'انجام شد' : undone ? 'انجام نشد' : 'ثبت نشده';

      const pair = document.createElement('div');
      pair.className = 'act-pair';
      pair.setAttribute('role', 'group');
      pair.setAttribute('aria-label', 'وضعیت فعالیت ' + activity.title);

      const yes = document.createElement('button');
      yes.type = 'button';
      yes.className = 'act-mark act-mark--yes' + (done ? ' is-on' : '');
      yes.dataset.mark = 'yes';
      yes.textContent = '✓';
      yes.title = done ? 'برداشتن تیک انجام شد' : 'انجام شد';
      yes.setAttribute('aria-pressed', done ? 'true' : 'false');
      yes.setAttribute('aria-label', (done ? 'برداشتن تیک انجام شد ' : 'انجام شد ') + activity.title);
      yes.addEventListener('click', () => {
        MahdyarData.setActivityDone(state, activity, done ? null : true);
        MahdyarData.saveState(state);
        renderActivities();
        toast(done
          ? 'تیک «' + activity.title + '» برداشته شد.'
          : '«' + activity.title + '» انجام شد ✓');
      });

      const no = document.createElement('button');
      no.type = 'button';
      no.className = 'act-mark act-mark--no' + (undone ? ' is-on' : '');
      no.dataset.mark = 'no';
      no.textContent = '✕';
      no.title = undone ? 'برداشتن ضربدر انجام نشد' : 'انجام نشد';
      no.setAttribute('aria-pressed', undone ? 'true' : 'false');
      no.setAttribute('aria-label', (undone ? 'برداشتن ضربدر انجام نشد ' : 'انجام نشد ') + activity.title);
      no.addEventListener('click', () => {
        MahdyarData.setActivityDone(state, activity, undone ? null : false);
        MahdyarData.saveState(state);
        renderActivities();
        toast(undone
          ? 'ضربدر «' + activity.title + '» برداشته شد.'
          : '«' + activity.title + '» انجام نشد ✕');
      });

      pair.append(yes, no);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'act-del';
      del.textContent = '×';
      del.title = 'حذف فعالیت';
      del.setAttribute('aria-label', 'حذف فعالیت ' + activity.title);
      del.addEventListener('click', () => {
        MahdyarData.removeActivity(state, activity.id);
        MahdyarData.saveState(state);
        renderActivities();
        toast('فعالیت «' + activity.title + '» حذف شد.');
      });

      row.append(text, stateLabel, pair, del);
      box.appendChild(row);
    });
  }

  /* ---------- فرم ثبت فعالیت ---------- */
  function setTitleError(message) {
    const input = $('#activityTitle');
    const err = $('#activityTitleError');
    if (input) {
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
    if (err) err.textContent = message || '';
  }

  function bindForm() {
    const form = $('#form-activity');
    if (!form) return;

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const titleInput = $('#activityTitle');
      const descInput = $('#activityDesc');
      const title = MahdyarData.normalizeName(titleInput.value);

      if (title.length < 2) {
        setTitleError('عنوان فعالیت را بنویس.');
        titleInput.focus();
        return;
      }
      setTitleError('');

      const activity = MahdyarData.addActivity(state, {
        title: title,
        description: descInput ? descInput.value : ''
      }, todayKey);
      MahdyarData.saveState(state);

      form.reset();
      renderActivities();
      toast('فعالیت «' + activity.title + '» ثبت شد.');
    });

    const titleInput = $('#activityTitle');
    if (titleInput) {
      titleInput.addEventListener('input', () => {
        if (titleInput.hasAttribute('aria-invalid')) setTitleError('');
      });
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
  renderActivities();
  bindForm();
  bindMenu();
  bindLogout();
  applySession();
})();

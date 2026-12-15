/* ==========================================================================
   مهدیار — منطق صفحهٔ «شهریه» (پنل مدیر)
   حالت ۱: کارت گروه‌ها + آمار پرداخت‌کرده/پرداخت‌نکرده
   حالت ۲: لیست بچه‌های گروه، وضعیت شهریه، عکس رسیدِ فرستاده‌شده توسط کودک
           و دکمهٔ «ارسال تشکر» (پرداخت‌کرده) یا «ارسال یادآوری» (پرداخت‌نکرده)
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

  const UNGROUPED = '__none';

  const $ = (sel) => document.querySelector(sel);
  const fa = (n) => Jalali.toFa(n);

  let state = MahdyarData.getState();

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
    const count = MahdyarData.summary(state).unreadMessages;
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
    const box = $('#tuitionGroupCards');
    const empty = $('#tuitionEmpty');
    if (!box) return;
    box.innerHTML = '';

    const total = MahdyarData.tuitionStats(state, state.children);
    const elPaid = $('#tuitionPaidCount');
    const elUnpaid = $('#tuitionUnpaidCount');
    if (elPaid) elPaid.textContent = fa(total.paid);
    if (elUnpaid) elUnpaid.textContent = fa(total.unpaid);

    if (!buckets.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    buckets.forEach((bucket) => {
      const stats = MahdyarData.tuitionStats(state, bucket.children);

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

      const line = document.createElement('span');
      line.className = 'group-card__present num';
      line.textContent = fa(stats.paid) + ' پرداخت‌کرده · ' + fa(stats.unpaid) + ' پرداخت‌نکرده';

      card.append(name, age, line);
      card.addEventListener('click', () => showGroup(bucket.id));
      box.appendChild(card);
    });
  }

  /* ---------- پنجرهٔ عکس رسید ---------- */
  function openReceipt(child, rec) {
    const modal = $('#receiptModal');
    const img = $('#receiptImg');
    const title = $('#receiptTitle');
    const meta = $('#receiptMeta');
    if (!modal || !img) return;
    img.src = rec.photo;
    img.alt = 'عکس رسید پرداخت شهریهٔ ' + child.name;
    if (title) title.textContent = 'عکس پرداخت شهریهٔ ' + child.name;
    if (meta) {
      let text = '';
      if (rec.photoAt) text = 'فرستاده‌شده در ' + Jalali.formatDate(new Date(rec.photoAt));
      meta.textContent = text;
    }
    modal.hidden = false;
    const close = $('#receiptClose');
    if (close) close.focus();
  }

  function closeReceipt() {
    const modal = $('#receiptModal');
    if (modal) modal.hidden = true;
  }

  function bindReceiptModal() {
    const modal = $('#receiptModal');
    const close = $('#receiptClose');
    if (close) close.addEventListener('click', closeReceipt);
    if (modal) {
      modal.addEventListener('click', (event) => {
        if (event.target === modal) closeReceipt();
      });
    }
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && modal && !modal.hidden) closeReceipt();
    });
  }

  /* ---------- جدول شهریهٔ اعضای گروه ---------- */
  function renderMembersView(bucket) {
    const title = $('#tuitionGroupTitle');
    const count = $('#tuitionGroupCount');
    const tbody = $('#tuitionRows');
    const empty = $('#tuitionMembersEmpty');
    if (!tbody) return;

    if (title) title.textContent = bucket.name;
    if (count) count.textContent = fa(bucket.children.length) + ' کودک';

    const stats = MahdyarData.tuitionStats(state, bucket.children);
    const gp = $('#tuitionGroupPaid');
    const gu = $('#tuitionGroupUnpaid');
    if (gp) gp.textContent = fa(stats.paid);
    if (gu) gu.textContent = fa(stats.unpaid);

    tbody.innerHTML = '';
    if (!bucket.children.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    bucket.children.forEach((child) => {
      const paid = Boolean(child.tuitionPaid);
      const rec = MahdyarData.getTuition(state, child.id);
      const tr = document.createElement('tr');

      const nameTd = document.createElement('td');
      nameTd.className = 'checkin-name';
      nameTd.textContent = child.name;

      const statusTd = document.createElement('td');
      const status = document.createElement('span');
      status.className = 'tuition-status ' + (paid ? 'tuition-status--paid' : 'tuition-status--unpaid');
      status.textContent = paid ? 'پرداخت کرده' : 'پرداخت نکرده';
      statusTd.appendChild(status);

      const photoTd = document.createElement('td');
      if (paid && rec.photo) {
        const thumb = document.createElement('button');
        thumb.type = 'button';
        thumb.className = 'receipt-thumb';
        thumb.title = 'بزرگ‌کردن عکس رسید';
        thumb.setAttribute('aria-label', 'مشاهدهٔ عکس رسید شهریهٔ ' + child.name);
        const img = document.createElement('img');
        img.src = rec.photo;
        img.alt = 'عکس رسید پرداخت شهریهٔ ' + child.name;
        thumb.appendChild(img);
        thumb.addEventListener('click', () => openReceipt(child, rec));
        photoTd.appendChild(thumb);
      } else {
        const none = document.createElement('span');
        none.className = 'receipt-none';
        none.textContent = paid ? 'عکسی نفرستاده' : '—';
        photoTd.appendChild(none);
      }

      const actionTd = document.createElement('td');
      const wrap = document.createElement('div');
      wrap.className = 'tuition-action';

      const btn = document.createElement('button');
      btn.type = 'button';
      const type = paid ? 'thanks' : 'reminder';
      btn.className = 'tuition-btn ' + (type === 'thanks' ? 'tuition-btn--thanks' : 'tuition-btn--reminder');
      btn.textContent = paid ? 'ارسال تشکر' : 'ارسال یادآوری';
      btn.dataset.send = type;
      btn.setAttribute('aria-label', (paid ? 'ارسال پیام تشکر برای ' : 'ارسال پیام یادآوری برای ') + child.name);
      btn.addEventListener('click', () => {
        MahdyarData.sendTuitionMessage(state, child, type);
        MahdyarData.saveState(state);
        render();
        toast(type === 'thanks'
          ? 'پیام تشکر برای ' + child.name + ' فرستاده شد.'
          : 'پیام یادآوری برای ' + child.name + ' فرستاده شد.');
      });
      wrap.appendChild(btn);

      const sentAt = type === 'thanks' ? rec.thanksAt : rec.reminderAt;
      if (sentAt) {
        const sent = document.createElement('span');
        sent.className = 'tuition-sent' + (type === 'reminder' ? ' tuition-sent--reminder' : '');
        sent.textContent = (type === 'thanks' ? 'تشکر ارسال شد ✓' : 'یادآوری ارسال شد ✓');
        wrap.appendChild(sent);
      }

      actionTd.appendChild(wrap);

      tr.append(nameTd, statusTd, photoTd, actionTd);
      tbody.appendChild(tr);
    });
  }

  /* ---------- رندر کامل بر اساس حالت ---------- */
  function render() {
    renderBadge();

    const buckets = groupBuckets();
    const wanted = selectedGroupHash();
    const bucket = wanted ? buckets.find((b) => b.id === wanted) : null;

    const groupsView = $('#tuitionGroupsView');
    const membersView = $('#tuitionMembersView');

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
        toast('بخش «' + key + '» هنوز ساخته نشده است.');
      });
    });
  }

  function bindBack() {
    const back = $('#tuitionBack');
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

  // اگر کودک در تب دیگری عکس رسید فرستاد، همین صفحه بدون بارگذاری دوباره به‌روز می‌شود
  window.addEventListener('storage', (event) => {
    if (event.key !== null && event.key !== MahdyarData.STORAGE_KEY) return;
    state = MahdyarData.getState();
    render();
  });

  renderHeader();
  render();
  bindMenu();
  bindBack();
  bindReceiptModal();
  bindLogout();
  applySession();
})();

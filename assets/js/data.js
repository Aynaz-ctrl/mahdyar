/* ==========================================================================
   مهدیار — داده و ذخیره‌سازی
   همه‌چیز از کودکانی می‌آید که واقعاً ثبت نام کرده‌اند؛ هیچ دادهٔ نمونه‌ای
   از پیش ساخته نمی‌شود. رکوردهای ورود و خروج و گروه‌ها به همین لیست وصل‌اند.
   ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'mahdyar:data:v3';

  function emptyState() {
    return {
      schema: 4,
      kindergarten: 'مهدکودک مهدیار',
      children: [],
      groups: [],
      activities: [],
      events: [],
      messages: [],
      daily: {},
      tuition: {}
    };
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  /**
   * داده‌های نسخه‌های قبلی که فقط «in» داشتند و علامت «امروز» نداشتند،
   * یک بار به شکل جدید (نوشتن present=true برای ورودهای ثبت‌شده) درمی‌آیند.
   */
  function migrateOnce(parsed) {
    if (parsed.schema === 4) return false;
    const days = parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {};
    Object.keys(days).forEach((k) => {
      const ck = days[k] && days[k].checkin;
      if (!ck) return;
      Object.keys(ck).forEach((id) => {
        const rec = ck[id];
        if (rec && typeof rec.present !== 'boolean' && rec.in) rec.present = true;
      });
    });
    parsed.schema = 4;
    return true;
  }

  function normalizeState(parsed) {
    const base = emptyState();
    if (!parsed || typeof parsed !== 'object') return base;
    return {
      schema: 4,
      kindergarten: parsed.kindergarten || base.kindergarten,
      children: Array.isArray(parsed.children) ? parsed.children : [],
      groups: Array.isArray(parsed.groups) ? parsed.groups : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      daily: parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {},
      tuition: parsed.tuition && typeof parsed.tuition === 'object' ? parsed.tuition : {}
    };
  }

  function getState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const migrated = migrateOnce(parsed);
        const state = normalizeState(parsed);
        if (migrated) saveState(state);
        return state;
      }
    } catch (e) {
      /* ذخیره‌سازی محلی در دسترس نیست؛ با حافظهٔ خالی ادامه می‌دهیم. */
    }
    return emptyState();
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      /* بی‌اهمیت: صفحه با دادهٔ حافظه ادامه می‌دهد؛ در ذخیرهٔ عکس از false استفاده می‌شود. */
      return false;
    }
  }

  function reset() {
    try {
      global.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      /* بی‌اهمیت */
    }
    return emptyState();
  }

  /** شناسهٔ یکتای بعدی برای هر نوع آیتم */
  function nextId(prefix, list) {
    let max = 0;
    (list || []).forEach((item) => {
      const n = parseInt(String(item.id).replace(/\D/g, ''), 10);
      if (!isNaN(n) && n > max) max = n;
    });
    return prefix + (max + 1);
  }

  function normalizeName(value) {
    return String(value || '').replace(/\s+/g, ' ').trim().replace(/ي/g, 'ی').replace(/ك/g, 'ک');
  }

  function normalizePhone(value) {
    return String(value || '').replace(/[^\d]/g, '');
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function nowTime() {
    const now = new Date();
    return pad(now.getHours()) + ':' + pad(now.getMinutes());
  }

  function dayKey(date) {
    return global.Jalali.dayKey(date || new Date());
  }

  /** افزودن رویداد به ابتدای لیست آخرین رویدادها */
  function addEvent(state, text, time) {
    if (!Array.isArray(state.events)) state.events = [];
    state.events.unshift({
      id: nextId('e', state.events),
      text: text,
      time: time || nowTime(),
      at: new Date().toISOString()
    });
    if (state.events.length > 40) state.events.length = 40;
  }

  /* ---------- کودکان ---------- */

  /** پیدا کردن کودکی که قبلاً با همین نام و شماره ثبت نام کرده است */
  function findChild(state, name, phone) {
    const n = normalizeName(name);
    const p = normalizePhone(phone);
    return (state.children || []).find((c) =>
      normalizeName(c.name) === n && normalizePhone(c.phone) === p
    ) || null;
  }

  /** گروهی که محدودهٔ سنی‌اش شامل این سن باشد */
  function groupForAge(state, age) {
    return (state.groups || []).find((g) => age >= g.minAge && age <= g.maxAge) || null;
  }

  /**
   * ثبت کودک جدید.
   * groupId === 'auto' یا undefined → گروه بر اساس سن خودکار انتخاب می‌شود.
   * groupId === '' یا null → با عضویت در هیچ گروهی («بدون گروه»).
   */
  function addChild(state, data) {
    if (!Array.isArray(state.children)) state.children = [];
    const age = parseInt(data.age, 10);
    let group = null;

    if (data.groupId === undefined || data.groupId === 'auto') {
      group = groupForAge(state, age);
    } else if (data.groupId) {
      group = (state.groups || []).find((g) => g.id === data.groupId) || null;
    }

    const child = {
      id: nextId('c', state.children),
      name: normalizeName(data.name),
      age: age,
      phone: normalizePhone(data.phone),
      groupId: group ? group.id : null,
      registeredAt: new Date().toISOString(),
      tuitionPaid: Boolean(data.tuitionPaid)
    };

    state.children.push(child);

    const faAge = global.Jalali.toFa(child.age);
    if (group) {
      addEvent(state, 'کودکی با نام ' + child.name + ' و سن ' + faAge + ' به گروه ' + group.name + ' اضافه شد');
      addManagerNotice(state, childAddedText(child, group));
    } else {
      addEvent(state, 'کودکی با نام ' + child.name + ' و سن ' + faAge + ' ثبت نام کرد');
      addManagerNotice(state, 'کودک «' + child.name + '» ثبت‌نام شد؛ هنوز در هیچ گروهی قرار نگرفته است.');
    }

    return child;
  }

  /** نام گروه یک کودک؛ اگر گروه ندارد: «بدون گروه» */
  function groupName(state, child) {
    if (!child.groupId) return 'بدون گروه';
    const group = (state.groups || []).find((g) => g.id === child.groupId);
    return group ? group.name : 'بدون گروه';
  }

  /* ---------- گروه‌ها ---------- */

  /** افزودن کودکانی که هنوز گروه ندارند و سنشان در محدودهٔ گروه است */
  function autoAssign(state, group) {
    const added = [];
    (state.children || []).forEach((child) => {
      if (!child.groupId && child.age >= group.minAge && child.age <= group.maxAge) {
        child.groupId = group.id;
        added.push(child);
        addEvent(state, 'کودکی با نام ' + child.name + ' و سن ' + global.Jalali.toFa(child.age) + ' به گروه ' + group.name + ' اضافه شد');
        addManagerNotice(state, childAddedText(child, group));
      }
    });
    return added;
  }

  function createGroup(state, data) {
    if (!Array.isArray(state.groups)) state.groups = [];
    const minAge = parseInt(data.minAge, 10);
    const maxAge = parseInt(data.maxAge, 10);
    const group = {
      id: nextId('g', state.groups),
      name: normalizeName(data.name),
      minAge: minAge,
      maxAge: maxAge
    };
    state.groups.push(group);
    addEvent(state, 'گروه «' + group.name + '» برای ' + global.Jalali.toFa(minAge) + ' تا ' + global.Jalali.toFa(maxAge) + ' سال ساخته شد');
    autoAssign(state, group);
    return group;
  }

  /** کودکانی که سنشان در محدودهٔ گروه است ولی هنوز عضو گروهی نیستند */
  function candidatesForGroup(state, minAge, maxAge) {
    return (state.children || []).filter((c) =>
      !c.groupId && c.age >= minAge && c.age <= maxAge
    );
  }

  function groupStats(state, group, key) {
    const k = key || dayKey();
    const ck = (state.daily && state.daily[k] && state.daily[k].checkin) || {};
    const members = (state.children || []).filter((c) => c.groupId === group.id);
    return {
      members: members,
      count: members.length,
      present: members.filter((c) => isPresent(ck[c.id])).length
    };
  }

  /* ---------- ورود و خروج روزانه ---------- */

  function getDay(state, key) {
    const k = key || dayKey();
    if (!state.daily) state.daily = {};
    if (!state.daily[k]) state.daily[k] = { checkin: {} };
    if (!state.daily[k].checkin) state.daily[k].checkin = {};
    return state.daily[k];
  }

  function getCheckin(state, childId, key) {
    const k = key || dayKey();
    const day = state.daily && state.daily[k];
    return (day && day.checkin && day.checkin[childId]) || {};
  }

  /** آیا کودک در این روز حاضر حساب می‌شود؟
      اگر تیک/ضربدر «امروز» زده شده باشد همان معیار است، وگرنه ثبت ورود. */
  function isPresent(rec) {
    return Boolean(rec) && rec.present === true;
  }

  /** ثبت یا پاک‌کردن زمان ورود/خروج یک کودک در یک روز */
  function setCheckin(state, child, field, checked, key) {
    const k = key || dayKey();
    const day = getDay(state, k);
    const rec = day.checkin[child.id] || (day.checkin[child.id] = {});

    if (checked) {
      rec[field] = nowTime();
      if (field === 'in') rec.present = true;
      addEvent(state, 'کودک ' + child.name + ' ساعت ' + global.Jalali.toFa(rec[field]) + (field === 'in' ? ' وارد شد' : ' خارج شد'));
    } else if (field === 'in') {
      // پاک کردن ورود یعنی پاک شدن کل رکورد آن روز (خروج و تیک هم بی‌معنا می‌شود)
      delete day.checkin[child.id];
    } else {
      delete rec.out;
      if (!rec.in && typeof rec.present !== 'boolean') delete day.checkin[child.id];
    }
    return state;
  }

  /** تیک/ضربدر «امروز»: true = حاضر، false = غایب، null = بی‌علامت */
  function setPresent(state, child, value, key) {
    const k = key || dayKey();
    const day = getDay(state, k);
    if (value === null || value === undefined) {
      const rec = day.checkin[child.id];
      if (rec) {
        delete rec.present;
        if (!rec.in && !rec.out) delete day.checkin[child.id];
      }
      return state;
    }
    const rec = day.checkin[child.id] || (day.checkin[child.id] = {});
    rec.present = Boolean(value);
    return state;
  }

  /* ---------- فعالیت‌های روزانه ---------- */

  /** فعالیت‌های یک روز (پیش‌فرض: امروز) */
  function activitiesForDay(state, key) {
    const k = key || dayKey();
    return (state.activities || []).filter((a) => (a.dayKey || k) === k);
  }

  /** ثبت فعالیت جدید برای یک روز */
  function addActivity(state, data, key) {
    if (!Array.isArray(state.activities)) state.activities = [];
    const k = key || dayKey();
    const activity = {
      id: nextId('a', state.activities),
      title: normalizeName(data.title),
      description: normalizeName(data.description),
      dayKey: k,
      done: null,
      createdAt: new Date().toISOString()
    };
    state.activities.push(activity);
    addEvent(state, 'فعالیت «' + activity.title + '» برای امروز ثبت شد');
    return activity;
  }

  /** تیک/ضربدر فعالیت: true = انجام شد، false = انجام نشد، null = بی‌علامت */
  function setActivityDone(state, activity, value) {
    activity.done = value === null || value === undefined ? null : Boolean(value);
    return activity;
  }

  function removeActivity(state, id) {
    if (!Array.isArray(state.activities)) return state;
    state.activities = state.activities.filter((a) => a.id !== id);
    return state;
  }

  /* ---------- شهریه ---------- */

  const TUITION_MESSAGES = {
    thanks: 'از اینکه شهریه را پرداخت کردید سپاسگزاریم. ممنون از همراهی شما.',
    reminder: 'یادآوری: لطفاً شهریه را پرداخت کنید و عکس رسید را در پنل کودک (بخش شهریه) بفرستید.'
  };

  /** رکورد شهریهٔ یک کودک (بدون ساختن رکورد در حافظه) */
  function getTuition(state, childId) {
    return (state.tuition && state.tuition[childId]) || {};
  }

  function tuitionRecord(state, childId) {
    if (!state.tuition || typeof state.tuition !== 'object') state.tuition = {};
    if (!state.tuition[childId]) state.tuition[childId] = {};
    return state.tuition[childId];
  }

  /** ثبت پرداخت: paid=true پرداخت کرده، paid=false پرداخت نکرده */
  function setTuitionPaid(state, child, paid) {
    child.tuitionPaid = Boolean(paid);
    const rec = tuitionRecord(state, child.id);
    rec.paid = Boolean(paid);
    rec.paidAt = paid ? new Date().toISOString() : null;
    if (!paid) rec.photo = null;
    addEvent(state, 'شهریهٔ ' + child.name + (paid ? ' پرداخت شد' : ' پرداخت‌نشده شد'));
    return state;
  }

  /** ثبت عکس رسید پرداخت که کودک فرستاده است */
  function setTuitionPhoto(state, child, dataUrl) {
    child.tuitionPaid = true;
    const rec = tuitionRecord(state, child.id);
    rec.paid = true;
    rec.paidAt = new Date().toISOString();
    rec.photo = dataUrl;
    rec.photoAt = new Date().toISOString();
    addEvent(state, child.name + ' عکس پرداخت شهریه را فرستاد');
    return state;
  }

  /** ارسال پیام تشکر یا یادآوری برای کودک و ذخیره در پیام‌ها */
  function sendTuitionMessage(state, child, type) {
    if (!Array.isArray(state.messages)) state.messages = [];
    const text = TUITION_MESSAGES[type] || TUITION_MESSAGES.thanks;
    const message = {
      id: nextId('m', state.messages),
      childId: child.id,
      childName: child.name,
      from: 'manager',
      to: 'child',
      kind: type,
      text: text,
      at: new Date().toISOString(),
      unread: false
    };
    state.messages.push(message);
    const rec = tuitionRecord(state, child.id);
    if (type === 'thanks') rec.thanksAt = message.at;
    else rec.reminderAt = message.at;
    addEvent(state, (type === 'thanks' ? 'پیام تشکر شهریه برای ' : 'پیام یادآوری شهریه برای ') + child.name + ' فرستاده شد');
    return message;
  }

  /** پیام‌های شهریه (تشکر/یادآوری) یک کودک */
  function tuitionMessagesFor(state, childId) {
    return (state.messages || []).filter((m) =>
      m && m.childId === childId && (m.kind === 'thanks' || m.kind === 'reminder')
    );
  }

  function tuitionStats(state, children) {
    const list = children || state.children || [];
    const paid = list.filter((c) => c.tuitionPaid).length;
    return { count: list.length, paid: paid, unpaid: list.length - paid };
  }

  /* ---------- پروفایل کودک از طرف خودش ---------- */

  /** کودک دیگری با همین نام و شماره (برای جلوگیری از تکراری شدن) */
  function findOtherChild(state, childId, name, phone) {
    const n = normalizeName(name);
    const p = normalizePhone(phone);
    return (state.children || []).find((c) =>
      c.id !== childId && normalizeName(c.name) === n && normalizePhone(c.phone) === p
    ) || null;
  }

  /**
   * به‌روزرسانی پروفایل کودک: نام، سن، شماره تماس.
   * اگر سن از محدودهٔ گروه فعلی خارج شود (یا گروه نداشته باشد) گروه بر اساس سن
   * دوباره انتخاب می‌شود.
   */
  function updateChild(state, child, data) {
    const oldName = child.name;
    child.name = normalizeName(data.name);
    child.age = parseInt(data.age, 10);
    child.phone = normalizePhone(data.phone);

    let group = (state.groups || []).find((g) => g.id === child.groupId) || null;
    const fits = group && child.age >= group.minAge && child.age <= group.maxAge;
    if (!fits) {
      group = groupForAge(state, child.age);
      child.groupId = group ? group.id : null;
    }

    if (oldName !== child.name) {
      // نام کودک در پیام‌های قبلی هم به‌روز می‌شود تا در پنل مدیر یکسان دیده شود
      (state.messages || []).forEach((m) => {
        if (m && m.childId === child.id) m.childName = child.name;
      });
    }
    addEvent(state, 'اطلاعات کودک ' + child.name + ' به‌روز شد');
    return { child: child, group: group };
  }

  /* ---------- پیام‌های کودک و مدیر ---------- */

  /** متن خبر اضافه‌شدن کودک به یک گروه */
  function childAddedText(child, group) {
    return 'کودک «' + child.name + '» به گروه «' + group.name + '» اضافه شد.';
  }

  /**
   * پیام سیستمی برای مدیر (مثلاً خبر اضافه‌شدن کودک جدید).
   * در صفحهٔ پیام‌ها و نشان پیام‌های خوانده‌نشدهٔ پنل مدیر دیده می‌شود.
   */
  function addManagerNotice(state, text) {
    if (!Array.isArray(state.messages)) state.messages = [];
    const notice = {
      id: nextId('m', state.messages),
      childId: null,
      childName: '',
      from: 'system',
      to: 'manager',
      kind: 'notice',
      text: String(text || '').trim(),
      at: new Date().toISOString(),
      unread: true
    };
    state.messages.push(notice);
    return notice;
  }

  /** پیام‌های سیستمی مدیر، تازه‌ترین اول */
  function noticesForManager(state) {
    return (state.messages || [])
      .filter((m) => m && m.kind === 'notice' && m.to === 'manager')
      .slice()
      .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  }

  /** علامت‌زدن همهٔ پیام‌های سیستمی به‌عنوان خوانده‌شده */
  function markNoticesRead(state) {
    let changed = false;
    (state.messages || []).forEach((m) => {
      if (m && m.kind === 'notice' && m.to === 'manager' && m.unread) {
        m.unread = false;
        changed = true;
      }
    });
    return changed;
  }

  /** پیام کودک به مدیر */
  function sendChildMessage(state, child, text) {
    if (!Array.isArray(state.messages)) state.messages = [];
    const message = {
      id: nextId('m', state.messages),
      childId: child.id,
      childName: child.name,
      from: 'child',
      to: 'manager',
      kind: 'message',
      text: String(text || '').trim(),
      at: new Date().toISOString(),
      unread: true
    };
    state.messages.push(message);
    addEvent(state, 'کودک ' + child.name + ' پیامی برای مدیر فرستاد');
    return message;
  }

  /** پاسخ مدیر به پیام کودک */
  function sendManagerReply(state, child, text, replyTo) {
    if (!Array.isArray(state.messages)) state.messages = [];
    const message = {
      id: nextId('m', state.messages),
      childId: child.id,
      childName: child.name,
      from: 'manager',
      to: 'child',
      kind: 'reply',
      replyTo: replyTo || null,
      text: String(text || '').trim(),
      at: new Date().toISOString(),
      unread: false
    };
    state.messages.push(message);
    addEvent(state, 'مدیر به پیام ' + child.name + ' پاسخ داد');
    return message;
  }

  /** همهٔ گفتگوی یک کودک: پیام‌های خودش، پاسخ‌های مدیر و پیام‌های شهریه */
  function conversationFor(state, childId) {
    return (state.messages || [])
      .filter((m) => m && m.childId === childId &&
        (m.kind === 'message' || m.kind === 'reply' || m.kind === 'thanks' || m.kind === 'reminder'))
      .slice()
      .sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')) || (parseInt(a.id.replace(/\D/g, ''), 10) - parseInt(b.id.replace(/\D/g, ''), 10)));
  }

  /** پیام‌های خوانده‌نشدهٔ مدیر (از طرف کودکان) */
  function unreadForManager(state) {
    return (state.messages || []).filter((m) =>
      m && m.unread && (m.to === 'manager' || (!m.to && m.from !== 'manager'))
    );
  }

  /** علامت‌زدن پیام‌های یک کودک به‌عنوان خوانده‌شده توسط مدیر */
  function markConversationRead(state, childId) {
    let changed = false;
    (state.messages || []).forEach((m) => {
      if (m && m.childId === childId && m.unread && (m.to === 'manager' || !m.to)) {
        m.unread = false;
        changed = true;
      }
    });
    return changed;
  }

  /** کودکانی که گفتگو دارند (برای صفحهٔ پیام‌های مدیر) */
  function conversationChildren(state) {
    const ids = [];
    (state.messages || []).forEach((m) => {
      if (m && m.childId && (m.kind === 'message' || m.kind === 'reply' || m.kind === 'thanks' || m.kind === 'reminder')) {
        if (ids.indexOf(m.childId) === -1) ids.push(m.childId);
      }
    });
    return (state.children || []).filter((c) => ids.indexOf(c.id) !== -1);
  }

  /* ---------- سابقهٔ ورود و خروج یک کودک ---------- */

  function childCheckinHistory(state, childId, limit) {
    const daily = state.daily || {};
    const list = [];
    Object.keys(daily).forEach((key) => {
      const rec = daily[key] && daily[key].checkin && daily[key].checkin[childId];
      if (rec && (rec.in || rec.out || typeof rec.present === 'boolean')) {
        list.push({ key: key, in: rec.in || null, out: rec.out || null, present: rec.present });
      }
    });
    list.sort((a, b) => String(b.key).localeCompare(String(a.key)));
    return limit ? list.slice(0, limit) : list;
  }

  /* ---------- خلاصهٔ آماری ---------- */

  function summary(state, key) {
    const k = key || dayKey();
    const children = state.children || [];
    const total = children.length;
    const ck = (state.daily && state.daily[k] && state.daily[k].checkin) || {};

    let present = 0;
    let exited = 0;
    children.forEach((c) => {
      const rec = ck[c.id];
      if (isPresent(rec)) present += 1;
      if (rec && rec.out) exited += 1;
    });

    return {
      total: total,
      present: present,
      absent: total - present,
      exited: exited,
      unpaidTuition: children.filter((c) => !c.tuitionPaid).length,
      unreadMessages: unreadForManager(state).length,
      children: children
    };
  }

  global.MahdyarData = {
    STORAGE_KEY: STORAGE_KEY,
    emptyState: emptyState,
    clone: clone,
    getState: getState,
    saveState: saveState,
    reset: reset,
    nextId: nextId,
    normalizeName: normalizeName,
    normalizePhone: normalizePhone,
    dayKey: dayKey,
    addEvent: addEvent,
    findChild: findChild,
    groupForAge: groupForAge,
    addChild: addChild,
    groupName: groupName,
    autoAssign: autoAssign,
    createGroup: createGroup,
    candidatesForGroup: candidatesForGroup,
    groupStats: groupStats,
    getDay: getDay,
    getCheckin: getCheckin,
    isPresent: isPresent,
    setCheckin: setCheckin,
    setPresent: setPresent,
    activitiesForDay: activitiesForDay,
    addActivity: addActivity,
    setActivityDone: setActivityDone,
    removeActivity: removeActivity,
    getTuition: getTuition,
    setTuitionPaid: setTuitionPaid,
    setTuitionPhoto: setTuitionPhoto,
    sendTuitionMessage: sendTuitionMessage,
    tuitionMessagesFor: tuitionMessagesFor,
    tuitionStats: tuitionStats,
    findOtherChild: findOtherChild,
    updateChild: updateChild,
    sendChildMessage: sendChildMessage,
    addManagerNotice: addManagerNotice,
    noticesForManager: noticesForManager,
    markNoticesRead: markNoticesRead,
    sendManagerReply: sendManagerReply,
    conversationFor: conversationFor,
    unreadForManager: unreadForManager,
    markConversationRead: markConversationRead,
    conversationChildren: conversationChildren,
    childCheckinHistory: childCheckinHistory,
    summary: summary
  };
})(window);

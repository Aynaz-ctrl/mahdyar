/* ==========================================================================
   مهدیار — دادهٔ نمونه و لایهٔ ذخیره‌سازی
   اعداد نمونه با صفحهٔ «خانهٔ مهدکودک» هم‌خوان‌اند:
   ۱۲ کودک · ۶ حاضر · ۶ غایب · ۱ خارج‌شده · ۴ شهریهٔ پرداخت‌نشده · ۱ پیام خوانده‌نشده
   و فهرست کودکان با صفحهٔ «لیست کودکان» هم‌خوان است.
   ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'mahdyar:data:v2';

  function seed() {
    return {
      kindergarten: 'مهدکودک مهدیار',
      groups: [
        { id: 'pish1', name: 'پیش‌۱', minAge: 6, maxAge: 8 }
      ],
      children: [
        // بدون گروه — ۶ کودک
        { id: 'c1', name: 'آرشا احمدی', age: 3, phone: '09121000001', groupId: null, present: true, exited: false, tuitionPaid: true },
        { id: 'c2', name: 'مهسا رضایی', age: 3, phone: '09121000002', groupId: null, present: true, exited: false, tuitionPaid: false },
        { id: 'c3', name: 'کیان موسوی', age: 4, phone: '09121000003', groupId: null, present: true, exited: false, tuitionPaid: true },
        { id: 'c4', name: 'نیکا حسینی', age: 4, phone: '09121000004', groupId: null, present: true, exited: true, tuitionPaid: true },
        { id: 'c5', name: 'پارمیس کاظمی', age: 5, phone: '09121000005', groupId: null, present: false, exited: false, tuitionPaid: false },
        { id: 'c6', name: 'علی شریفی', age: 5, phone: '09121000006', groupId: null, present: false, exited: false, tuitionPaid: true },

        // گروه پیش‌۱ — ۶ کودک، ۲ حاضر
        { id: 'c7', name: 'یاسمن نوری', age: 6, phone: '09121000007', groupId: 'pish1', present: false, exited: false, tuitionPaid: true },
        { id: 'c8', name: 'دانیال صادقی', age: 6, phone: '09121000008', groupId: 'pish1', present: false, exited: false, tuitionPaid: false },
        { id: 'c9', name: 'سینا جعفری', age: 8, phone: '09121000009', groupId: 'pish1', present: true, exited: false, tuitionPaid: true },
        { id: 'c10', name: 'ترانه فلاحی', age: 8, phone: '09121000010', groupId: 'pish1', present: true, exited: false, tuitionPaid: true },
        { id: 'c11', name: 'هومن قربانی', age: 7, phone: '09121000011', groupId: 'pish1', present: false, exited: false, tuitionPaid: false },
        { id: 'c12', name: 'ستایش یوسفی', age: 7, phone: '09121000012', groupId: 'pish1', present: false, exited: false, tuitionPaid: true }
      ],
      activities: [
        { id: 'a1', title: 'نقاشی', description: 'نقاشی آزاد با مداد شمعی', done: true },
        { id: 'a2', title: 'بازی گروهی', description: 'بازی دایره‌ای در حیاط', done: false }
      ],
      events: [
        { id: 'e1', text: 'کودکی با نام سینا جعفری و سن ۸ به گروه پیش‌۱ اضافه شد', time: '۲۲:۱۹' },
        { id: 'e2', text: 'کودکی با نام ترانه فلاحی و سن ۸ به گروه پیش‌۱ اضافه شد', time: '۲۲:۱۹' },
        { id: 'e3', text: 'کودکی با نام هومن قربانی و سن ۷ به گروه پیش‌۱ اضافه شد', time: '۲۲:۱۹' },
        { id: 'e4', text: 'کودکی با نام ستایش یوسفی و سن ۷ به گروه پیش‌۱ اضافه شد', time: '۲۲:۱۹' },
        { id: 'e5', text: 'کودکی با نام دانیال صادقی و سن ۶ به گروه پیش‌۱ اضافه شد', time: '۲۲:۱۹' },
        { id: 'e6', text: 'کودکی با نام یاسمن نوری و سن ۶ به گروه پیش‌۱ اضافه شد', time: '۲۲:۱۹' }
      ],
      messages: [
        { id: 'm1', childId: 'c9', parent: 'خانم جعفری', text: 'سلام، سینا امروز بعد از ناهار حالش خوب نبود؛ لطفاً حواستان باشد.', unread: true }
      ]
    };
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function getState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.children) && Array.isArray(parsed.groups)) {
          return parsed;
        }
      }
    } catch (e) {
      /* ذخیره‌سازی محلی در دسترس نیست؛ از دادهٔ نمونه استفاده می‌شود. */
    }
    return seed();
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      /* بی‌اهمیت: صفحه با دادهٔ حافظه ادامه می‌دهد. */
    }
  }

  function reset() {
    try {
      global.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      /* بی‌اهمیت */
    }
    return seed();
  }

  /** شناسهٔ یکتای بعدی برای کودک */
  function nextId(prefix, list) {
    let max = 0;
    (list || []).forEach((item) => {
      const n = parseInt(String(item.id).replace(/\D/g, ''), 10);
      if (!isNaN(n) && n > max) max = n;
    });
    return prefix + (max + 1);
  }

  /** خلاصهٔ آماری داشبورد خانه */
  function summary(state) {
    const children = state.children || [];
    const total = children.length;
    const present = children.filter((c) => c.present).length;
    const absent = total - present;
    const exited = children.filter((c) => c.present && c.exited).length;
    const unpaidTuition = children.filter((c) => !c.tuitionPaid).length;
    const unreadMessages = (state.messages || []).filter((m) => m.unread).length;

    return {
      total: total,
      present: present,
      absent: absent,
      exited: exited,
      unpaidTuition: unpaidTuition,
      unreadMessages: unreadMessages,
      children: children
    };
  }

  /** آمار هر گروه: تعداد اعضا و حاضرها */
  function groupStats(state, group) {
    const members = (state.children || []).filter((c) => c.groupId === group.id);
    return {
      members: members,
      count: members.length,
      present: members.filter((c) => c.present).length
    };
  }

  /** نام گروه یک کودک؛ اگر گروه ندارد: «بدون گروه» */
  function groupName(state, child) {
    if (!child.groupId) return 'بدون گروه';
    const group = (state.groups || []).find((g) => g.id === child.groupId);
    return group ? group.name : 'بدون گروه';
  }

  global.MahdyarData = {
    STORAGE_KEY: STORAGE_KEY,
    seed: seed,
    clone: clone,
    getState: getState,
    saveState: saveState,
    reset: reset,
    nextId: nextId,
    summary: summary,
    groupStats: groupStats,
    groupName: groupName
  };
})(window);

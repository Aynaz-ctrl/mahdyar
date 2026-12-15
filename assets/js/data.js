/* ==========================================================================
   مهدیار — دادهٔ نمونه و لایهٔ ذخیره‌سازی
   اعداد نمونه با صفحهٔ «خانهٔ مهدکودک» هم‌خوان‌اند:
   ۱۲ کودک · ۶ حاضر · ۶ غایب · ۱ خارج‌شده · ۴ شهریهٔ پرداخت‌نشده · ۱ پیام خوانده‌نشده
   ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'mahdyar:data:v1';

  function seed() {
    return {
      kindergarten: 'مهدکودک مهدیار',
      groups: [
        { id: 'pish1', name: 'پیش‌۱', minAge: 6, maxAge: 8 },
        { id: 'pish2', name: 'پیش‌۲', minAge: 4, maxAge: 6 }
      ],
      children: [
        // گروه پیش‌۱ — ۶ کودک، ۲ حاضر
        { id: 'c1', name: 'سینا جعفری', age: 8, groupId: 'pish1', present: true, exited: false, tuitionPaid: true },
        { id: 'c2', name: 'ترانه فلاحی', age: 8, groupId: 'pish1', present: true, exited: false, tuitionPaid: true },
        { id: 'c3', name: 'هومن قربانی', age: 7, groupId: 'pish1', present: false, exited: false, tuitionPaid: false },
        { id: 'c4', name: 'ستایش یوسفی', age: 7, groupId: 'pish1', present: false, exited: false, tuitionPaid: false },
        { id: 'c5', name: 'دانیال صادقی', age: 6, groupId: 'pish1', present: false, exited: false, tuitionPaid: true },
        { id: 'c6', name: 'یاسمن نوری', age: 6, groupId: 'pish1', present: false, exited: false, tuitionPaid: true },

        // گروه پیش‌۲ — ۶ کودک، ۴ حاضر (یکی خارج شده)
        { id: 'c7', name: 'آرین رضایی', age: 5, groupId: 'pish2', present: true, exited: false, tuitionPaid: true },
        { id: 'c8', name: 'نگار کاظمی', age: 5, groupId: 'pish2', present: true, exited: false, tuitionPaid: true },
        { id: 'c9', name: 'پارسا احمدی', age: 4, groupId: 'pish2', present: true, exited: false, tuitionPaid: true },
        { id: 'c10', name: 'هستی موسوی', age: 4, groupId: 'pish2', present: true, exited: true, tuitionPaid: true },
        { id: 'c11', name: 'بردیا شریفی', age: 6, groupId: 'pish2', present: false, exited: false, tuitionPaid: false },
        { id: 'c12', name: 'ملیکا حسینی', age: 4, groupId: 'pish2', present: false, exited: false, tuitionPaid: false }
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
        { id: 'm1', childId: 'c1', parent: 'خانم جعفری', text: 'سلام، سینا امروز بعد از ناهار حالش خوب نبود؛ لطفاً حواستان باشد.', unread: true }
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

  global.MahdyarData = {
    STORAGE_KEY: STORAGE_KEY,
    seed: seed,
    clone: clone,
    getState: getState,
    saveState: saveState,
    reset: reset,
    summary: summary,
    groupStats: groupStats
  };
})(window);

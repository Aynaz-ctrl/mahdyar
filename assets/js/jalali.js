/* ==========================================================================
   مهدیار — تقویم و قالب‌بندی شمسی
   تبدیل بدون وابستگی بیرونی؛ بر پایهٔ الگوریتم استاندارد جلالی.
   ========================================================================== */
(function (global) {
  'use strict';

  const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
    1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

  const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
    'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];

  // getDay(): 0 = یکشنبه
  const WEEKDAYS = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];

  const div = (a, b) => ~~(a / b);
  const mod = (a, b) => a - ~~(a / b) * b;

  function jalCal(jy, withoutLeap) {
    const bl = BREAKS.length;
    const gy = jy + 621;
    let leapJ = -14;
    let jp = BREAKS[0];
    let jm;
    let jump = 0;
    let leap = 0;
    let n;
    let i;

    if (jy < jp || jy >= BREAKS[bl - 1]) throw new Error('سال جلالی نامعتبر: ' + jy);

    for (i = 1; i < bl; i += 1) {
      jm = BREAKS[i];
      jump = jm - jp;
      if (jy < jm) break;
      leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }

    n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;

    const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    const march = 20 + leapJ - leapG;

    if (!withoutLeap) {
      if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
      leap = mod(mod(n + 1, 33) - 1, 4);
      if (leap === -1) leap = 4;
    }

    return { leap: leap, gy: gy, march: march };
  }

  function g2d(gy, gm, gd) {
    let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4)
      + div(153 * mod(gm + 9, 12) + 2, 5)
      + gd - 34840408;
    d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
    return d;
  }

  function d2g(jdn) {
    let j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    const i = div(mod(j, 1461), 4) * 5 + 308;
    const gd = div(mod(i, 153), 5) + 1;
    const gm = mod(div(i, 153), 12) + 1;
    const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy: gy, gm: gm, gd: gd };
  }

  function j2d(jy, jm, jd) {
    const r = jalCal(jy, true);
    return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  }

  function d2j(jdn) {
    const gy = d2g(jdn).gy;
    let jy = gy - 621;
    const r = jalCal(jy, false);
    const jdn1f = g2d(gy, 3, r.march);
    let k = jdn - jdn1f;
    let jm;
    let jd;

    if (k >= 0) {
      if (k <= 185) {
        jm = 1 + div(k, 31);
        jd = mod(k, 31) + 1;
        return { jy: jy, jm: jm, jd: jd };
      }
      k -= 186;
    } else {
      jy -= 1;
      k += 179;
      if (r.leap === 1) k += 1;
    }

    jm = 7 + div(k, 30);
    jd = mod(k, 30) + 1;
    return { jy: jy, jm: jm, jd: jd };
  }

  /* ---------- API عمومی ---------- */

  /** تاریخ میلادی → { jy, jm, jd } */
  function toJalali(date) {
    const d = date instanceof Date ? date : new Date(date);
    return d2j(g2d(d.getFullYear(), d.getMonth() + 1, d.getDate()));
  }

  /** { jy, jm, jd } → Date میلادی (ساعت ۰۰:۰۰ محلی) */
  function toGregorian(jy, jm, jd) {
    const g = d2g(j2d(jy, jm, jd));
    return new Date(g.gy, g.gm - 1, g.gd);
  }

  function isLeapYear(jy) {
    return jalCal(jy, false).leap === 0;
  }

  function monthLength(jy, jm) {
    if (jm <= 6) return 31;
    if (jm <= 11) return 30;
    return isLeapYear(jy) ? 30 : 29;
  }

  /** روز هفتهٔ شمسی: شنبه = ۰ … جمعه = ۶ */
  function weekdayIndex(date) {
    return (date.getDay() + 1) % 7;
  }

  function weekdayName(date) {
    return WEEKDAYS[date.getDay()];
  }

  /** کلید یکتای هر روز برای ذخیره‌سازی، مثل 1405-09-23 */
  function dayKey(date) {
    const j = toJalali(date);
    return j.jy + '-' + String(j.jm).padStart(2, '0') + '-' + String(j.jd).padStart(2, '0');
  }

  const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  /** ارقام لاتین → فارسی */
  function toFa(value) {
    return String(value).replace(/\d/g, (d) => FA_DIGITS[+d]);
  }

  /** ارقام فارسی/عربی → لاتین */
  function toEn(value) {
    return String(value)
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  }

  /** عدد با جداکنندهٔ هزارگان فارسی */
  function formatNumber(n) {
    const parts = String(Math.round(Number(n) || 0)).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
    return toFa(parts.join('.'));
  }

  /** مبلغ ریالی/تومانی */
  function formatMoney(n, unit) {
    return formatNumber(n) + (unit ? ' ' + unit : '');
  }

  /** ۲۳ آذر ۱۴۰۵ */
  function formatDate(date) {
    const j = toJalali(date);
    return toFa(j.jd) + ' ' + MONTHS[j.jm - 1] + ' ' + toFa(j.jy);
  }

  /** سه‌شنبه ۲۳ آذر */
  function formatDateShort(date) {
    const j = toJalali(date);
    return weekdayName(date) + ' ' + toFa(j.jd) + ' ' + MONTHS[j.jm - 1];
  }

  /** ۰۷:۴۵ */
  function formatTime(date) {
    const d = date instanceof Date ? date : new Date(date);
    return toFa(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'));
  }

  /** سن به شکل «۵ سال و ۷ ماه» */
  function ageLabel(birthDate, at) {
    const from = birthDate instanceof Date ? birthDate : new Date(birthDate);
    const to = at instanceof Date ? at : new Date(at || Date.now());
    let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
    if (to.getDate() < from.getDate()) months -= 1;
    if (months < 0) return '—';
    const years = Math.floor(months / 12);
    const rest = months % 12;
    if (years === 0) return toFa(rest) + ' ماه';
    if (rest === 0) return toFa(years) + ' سال';
    return toFa(years) + ' سال و ' + toFa(rest) + ' ماه';
  }

  /** افزودن روز به تاریخ */
  function addDays(date, days) {
    const d = new Date(date instanceof Date ? date.getTime() : new Date(date).getTime());
    d.setDate(d.getDate() + days);
    return d;
  }

  global.Jalali = {
    toJalali,
    toGregorian,
    isLeapYear,
    monthLength,
    weekdayIndex,
    weekdayName,
    dayKey,
    toFa,
    toEn,
    formatNumber,
    formatMoney,
    formatDate,
    formatDateShort,
    formatTime,
    ageLabel,
    addDays,
    MONTHS,
    WEEKDAYS
  };
})(window);

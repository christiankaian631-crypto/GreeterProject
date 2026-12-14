import { Reservation, ReservationStatus, MenuOrderType } from '../types';

const ENGLISH_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const ENGLISH_WEEKDAYS = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
];

const getLocalDateString = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatDateDayEnglish = (dateStr: string): string => {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const monthName = ENGLISH_MONTHS[dateObj.getMonth()];
  const weekdayName = ENGLISH_WEEKDAYS[dateObj.getDay()];
  return `${d} ${monthName} ${y} / ${weekdayName}`;
};

const formatOutletDisplay = (outletName?: string): string => {
  if (!outletName || !outletName.trim()) return 'Justus Steakhouse';
  const trimmed = outletName.trim();
  const upperKeep = new Set(['SH', 'LB', 'MIM', 'FCL', 'PVJ', 'SMB', 'PIK']);
  return trimmed
    .split(/\s+/)
    .map(word => {
      const upper = word.toUpperCase();
      if (upperKeep.has(upper)) return upper;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
};

const toTitleCase = (str?: string): string => {
  if (!str || !str.trim()) return '';
  return str
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const formatCurrencyRp = (amount: number): string => {
  return `Rp ${new Intl.NumberFormat('id-ID').format(amount || 0)}`;
};

const getReportHeading = (dateStr: string): string => {
  const now = new Date();
  const todayStr = getLocalDateString(now);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = getLocalDateString(tomorrow);

  if (dateStr === tomorrowStr) return '*RESERVATION TOMORROW*';
  if (dateStr === todayStr) return '*RESERVATION TODAY*';
  return '*RESERVATION REPORT*';
};

export const generateDailyWAReport = (
  reservations: Reservation[],
  dateStr: string,
  outletName?: string
): string => {
  const heading = getReportHeading(dateStr);
  const dateDay = formatDateDayEnglish(dateStr);
  const outlet = formatOutletDisplay(outletName);

  const dayBookings = reservations
    .filter(
      r =>
        r.reservationDate === dateStr &&
        !r.isWalkIn &&
        r.status !== ReservationStatus.CANCELLED
    )
    .sort((a, b) => (a.arrivalTime || '').localeCompare(b.arrivalTime || ''));

  const lines: string[] = [
    heading,
    '',
    `*Date/ Day* : ${dateDay}`,
    `*Outlet* : ${outlet}`,
    ''
  ];

  if (dayBookings.length === 0) {
    lines.push('1. *Guest Name* : ');
    lines.push('- *No. of Person* : ');
    lines.push('- *Time* :  ');
    lines.push('- *Venue* : ');
    lines.push('- *No. Telp* : ');
    lines.push('- *Menu Arrangement* : -');
    lines.push('- *Special Request* : ');
    lines.push('- *DP* : -');
    lines.push('');
  } else {
    dayBookings.forEach((res, idx) => {
      const guestName = toTitleCase(res.guestName);
      const pax = res.guestCount ? `${res.guestCount} Pax` : '';
      const time = res.arrivalTime ? res.arrivalTime.replace(':', '.') : '';
      const venue =
        res.locationPreference === 'Non-Smoking'
          ? 'Non Smoking'
          : (res.locationPreference || '');
      const phone =
        res.phoneNumber && res.phoneNumber.trim() !== '-'
          ? res.phoneNumber.trim()
          : '';

      let menuArrangement = '-';
      if (res.orderedMenuItems && res.orderedMenuItems.length > 0) {
        const prefix =
          res.menuOrderType && res.menuOrderType !== MenuOrderType.ON_THE_SPOT
            ? `${res.menuOrderType} — `
            : '';
        menuArrangement = `${prefix}${res.orderedMenuItems.join(', ')}`;
      } else if (
        res.menuOrderType &&
        res.menuOrderType !== MenuOrderType.ON_THE_SPOT
      ) {
        menuArrangement = res.menuOrderType;
      }

      const requestParts: string[] = [];
      if (res.otherRequirements && res.otherRequirements.trim() && res.otherRequirements.trim() !== '-') {
        requestParts.push(res.otherRequirements.trim());
      }
      if (res.menuNotes && res.menuNotes.trim() && res.menuNotes.trim() !== '-') {
        requestParts.push(res.menuNotes.trim());
      }
      const specialRequest = requestParts.join(' | ');

      let dpText = '-';
      if (res.isFullPayment) {
        dpText = res.downPaymentAmount
          ? `Full Payment (${formatCurrencyRp(res.downPaymentAmount)})`
          : 'Full Payment';
      } else if (res.hasDownPayment) {
        dpText = res.downPaymentAmount
          ? formatCurrencyRp(res.downPaymentAmount)
          : 'Sudah DP';
      }

      lines.push(`${idx + 1}. *Guest Name* : ${guestName}`);
      lines.push(`- *No. of Person* : ${pax}`);
      lines.push(`- *Time* :  ${time}`);
      lines.push(`- *Venue* : ${venue}`);
      lines.push(`- *No. Telp* : ${phone}`);
      lines.push(`- *Menu Arrangement* : ${menuArrangement}`);
      lines.push(`- *Special Request* : ${specialRequest}`);
      lines.push(`- *DP* : ${dpText}`);
      lines.push('');
    });
  }

  lines.push('*Thank You 😊🙏🏻*');
  return lines.join('\n');
};

export const generateRangeWAReport = (
  reservations: Reservation[],
  dateRange: { start: string; end: string },
  outletName?: string
): string => {
  const matchingDates = Array.from(
    new Set(
      reservations
        .filter(
          r =>
            r.reservationDate >= dateRange.start &&
            r.reservationDate <= dateRange.end &&
            !r.isWalkIn &&
            r.status !== ReservationStatus.CANCELLED
        )
        .map(r => r.reservationDate)
    )
  ).sort();

  if (matchingDates.length === 0) {
    return generateDailyWAReport(reservations, dateRange.start, outletName);
  }

  return matchingDates
    .map(date => generateDailyWAReport(reservations, date, outletName))
    .join('\n\n━━━━━━━━━━━━━━━━━━━━\n\n');
};

export const copyTextToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};

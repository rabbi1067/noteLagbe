const DHAKA_TIMEZONE = "Asia/Dhaka";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Parses backend timestamps into a UTC-anchored Date instance.
 * Spring/Jackson LocalDateTime serializes without a timezone suffix (e.g. "2026-11-19T02:29:00.123456"),
 * which browsers otherwise interpret as local wall-clock time instead of server UTC time.
 */
export function parseBackendTimestamp(
  dateVal: string | number | Date | null | undefined
): Date | null {
  if (dateVal === null || dateVal === undefined || dateVal === "") return null;
  if (dateVal instanceof Date) {
    return isNaN(dateVal.getTime()) ? null : dateVal;
  }
  if (typeof dateVal === "number") {
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? null : d;
  }

  let raw = String(dateVal).trim();
  if (!raw) return null;

  if (/^\d{11,13}$/.test(raw)) {
    const d = new Date(Number(raw));
    return isNaN(d.getTime()) ? null : d;
  }

  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(raw)) {
    raw = raw.replace(/\s+/, "T");
  }

  // Clamp nanoseconds/microseconds to milliseconds for universal JS Date compatibility.
  raw = raw.replace(/(\.\d{3})\d+/, "$1");

  const hasExplicitTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const isIsoDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw);
  if (isIsoDateTime && !hasExplicitTz) {
    raw = `${raw}Z`;
  }

  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Formats any backend timestamp deterministically in Bangladesh Standard Time (Asia/Dhaka, UTC+6)
 * as "DD Mon YYYY, hh:mm AM/PM" (e.g., "19 Nov 2026, 08:29 AM").
 */
export function formatDhaka12HourDateTime(
  dateVal: string | number | Date | null | undefined
): string {
  const d = parseBackendTimestamp(dateVal);
  if (!d) return "N/A";

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: DHAKA_TIMEZONE,
      year: "numeric",
      month: "numeric",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      hourCycle: "h12",
    }).formatToParts(d);

    const getPart = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === type)?.value || "";

    const monthIndex = Number(getPart("month")) - 1;
    const monthName = SHORT_MONTHS[monthIndex] || getPart("month");
    const day = getPart("day").padStart(2, "0");
    const year = getPart("year");
    const hour = getPart("hour").padStart(2, "0");
    const minute = getPart("minute").padStart(2, "0");
    const dayPeriod = getPart("dayPeriod").toUpperCase();

    return `${day} ${monthName} ${year}, ${hour}:${minute} ${dayPeriod}`;
  } catch {
    return "N/A";
  }
}

/**
 * Formats a backend timestamp date in Bangladesh Standard Time (Asia/Dhaka) as "DD Mon YYYY".
 */
export function formatDhakaDate(
  dateVal: string | number | Date | null | undefined
): string {
  const d = parseBackendTimestamp(dateVal);
  if (!d) return "N/A";

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: DHAKA_TIMEZONE,
      year: "numeric",
      month: "numeric",
      day: "2-digit",
    }).formatToParts(d);

    const getPart = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === type)?.value || "";

    const monthIndex = Number(getPart("month")) - 1;
    const monthName = SHORT_MONTHS[monthIndex] || getPart("month");
    const day = getPart("day").padStart(2, "0");
    const year = getPart("year");

    return `${day} ${monthName} ${year}`;
  } catch {
    return "N/A";
  }
}

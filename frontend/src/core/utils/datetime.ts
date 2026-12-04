export function formatNowDdmmyyHhmm(date = new Date()): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yy = String(date.getFullYear() % 100).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yy} ${hh}:${min}`;
}

export function chronoDateValue(stamp: string | null | undefined): number {
  if (!stamp) return 0;
  const match = /^(\d{2})\/(\d{2})\/(\d{2})\s+(\d{2}):(\d{2})$/.exec(stamp.trim());
  if (!match) return 0;
  const [, dd, mm, yy, hh, min] = match;
  return Number(`${yy}${mm}${dd}${hh}${min}`);
}

export function toReportMmyy(month: string, year: string): string {
  const cleanMonth = month.padStart(2, "0");
  const cleanYear = String(Number(year) % 100).padStart(2, "0");
  return `${cleanMonth}/${cleanYear}`;
}

export function currentMonthAndYear(): { month: string; year: string } {
  const now = new Date();
  return {
    month: String(now.getMonth() + 1).padStart(2, "0"),
    year: String(now.getFullYear()),
  };
}

export const MONTHS_LIST = [
  { value: "01", label: "01 - January" },
  { value: "02", label: "02 - February" },
  { value: "03", label: "03 - March" },
  { value: "04", label: "04 - April" },
  { value: "05", label: "05 - May" },
  { value: "06", label: "06 - June" },
  { value: "07", label: "07 - July" },
  { value: "08", label: "08 - August" },
  { value: "09", label: "09 - September" },
  { value: "10", label: "10 - October" },
  { value: "11", label: "11 - November" },
  { value: "12", label: "12 - December" },
];

export function buildYearsList(centerYear = new Date().getFullYear()): string[] {
  const years: string[] = [];
  for (let y = centerYear - 3; y <= centerYear + 2; y += 1) {
    years.push(String(y));
  }
  return years;
}

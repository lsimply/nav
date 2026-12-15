// 中国大陆放假调休安排，按年度维护，不推算未来年份。
// 2026: https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html
// 2027: https://www.shache.gov.cn/scx/c118335/202611/6dbd74b2ceba40f886c7decc9a81e527.shtml
type Schedule = { breaks: [string, string, string][]; workdays: string[] };
export const schedules: Record<number, Schedule> = {
  2027: {
    breaks: [
      ["01-01", "01-03", "元旦"],
      ["02-05", "02-13", "春节"],
      ["04-03", "04-05", "清明"],
      ["05-01", "05-05", "劳动节"],
      ["06-09", "06-09", "端午"],
      ["09-15", "09-15", "中秋"],
      ["10-01", "10-07", "国庆"],
    ],
    workdays: ["01-31", "02-14", "05-08", "09-26", "10-09"],
  },
  2026: {
    breaks: [
      ["01-01", "01-03", "元旦"],
      ["02-15", "02-23", "春节"],
      ["04-04", "04-06", "清明"],
      ["05-01", "05-05", "劳动节"],
      ["06-19", "06-21", "端午"],
      ["09-25", "09-27", "中秋"],
      ["10-01", "10-07", "国庆"],
    ],
    workdays: ["01-04", "02-14", "02-28", "05-09", "09-20", "10-10"],
  },
};
export function holidayOf(date: Date) {
  const schedule = schedules[date.getFullYear()];
  const key = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  if (schedule?.workdays.includes(key))
    return { label: "调休", status: "work" };
  const holiday = schedule?.breaks.find(
    ([start, end]) => key >= start && key <= end,
  );
  if (holiday) return { label: holiday[2], status: "rest" };
  return undefined;
}
// 使用英文区域及拉丁数字，避免部分浏览器将 day 返回为中文数字。
const lunarFormatter = new Intl.DateTimeFormat("en-US", {
  calendar: "chinese",
  numberingSystem: "latn",
  day: "numeric",
});
const digits = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
const lunarDays = Array.from({ length: 30 }, (_, index) => {
  const day = index + 1;
  if (day <= 10) return "初" + digits[day - 1];
  if (day < 20) return "十" + digits[day - 11];
  if (day === 20) return "二十";
  if (day < 30) return "廿" + digits[day - 21];
  return "三十";
});
export function lunarDayOf(date: Date) {
  if (!Number.isFinite(date.getTime())) return "";
  const value = lunarFormatter
    .formatToParts(date)
    .find((p) => p.type === "day")
    ?.value.trim();
  if (!value) return "";
  const day = Number(value);
  if (Number.isInteger(day) && day >= 1 && day <= 30) return lunarDays[day - 1];
  // 兼容仍返回“七”“初七”“二十一”等形式的实现；无法识别时留空。
  const index = lunarDays.findIndex(
    (label) =>
      label === value ||
      label.replace(/^初/, "") === value ||
      label.replace("廿", "二十") === value,
  );
  return index < 0 ? "" : lunarDays[index];
}

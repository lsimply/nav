import test from "node:test";
import assert from "node:assert/strict";
import { holidayOf, lunarDayOf } from "../src/holidays.ts";
test("农历只显示日，不显示月份", () => {
  assert.equal(lunarDayOf(new Date(2026, 11, 15)), "初七");
  assert.equal(lunarDayOf(new Date(2026, 11, 9)), "初一");
});
test("农历兼容中文日期，异常值不会全部显示三十", (t) => {
  let value = "七";
  t.mock.method(Intl.DateTimeFormat.prototype, "formatToParts", () => [
    { type: "day", value },
  ]);
  for (const [input, expected] of [
    ["七", "初七"],
    ["初七", "初七"],
    ["十", "初十"],
    ["二十一", "廿一"],
    ["廿九", "廿九"],
    ["30", "三十"],
    ["三十", "三十"],
    ["", ""],
    ["未知", ""],
    ["31", ""],
    ["0", ""],
  ]) {
    value = input;
    assert.equal(lunarDayOf(new Date(2026, 11, 15)), expected, input);
  }
  assert.equal(lunarDayOf(new Date(NaN)), "");
});
test("十二月农历连续变化并正确跨月", () => {
  assert.deepEqual(
    [7, 8, 9, 10, 15].map((day) => lunarDayOf(new Date(2026, 11, day))),
    ["廿九", "三十", "初一", "初二", "初七"],
  );
});
test("中国大陆节假日区分连休、补班和未收录年份", () => {
  assert.deepEqual(holidayOf(new Date(2026, 1, 15)), {
    label: "春节",
    status: "rest",
  });
  assert.deepEqual(holidayOf(new Date(2026, 1, 28)), {
    label: "调休",
    status: "work",
  });
  assert.equal(holidayOf(new Date(2027, 5, 10)), undefined);
  assert.deepEqual(holidayOf(new Date(2027, 1, 5)), {
    label: "春节",
    status: "rest",
  });
  assert.deepEqual(holidayOf(new Date(2027, 1, 13)), {
    label: "春节",
    status: "rest",
  });
  assert.deepEqual(holidayOf(new Date(2027, 1, 14)), {
    label: "调休",
    status: "work",
  });
  assert.equal(holidayOf(new Date(2028, 0, 1)), undefined);
});

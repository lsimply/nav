import { useEffect, useRef, useState } from "react";
import { holidayOf, schedules, lunarDayOf } from "./holidays";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export function Calendar({ today }: { today: Date }) {
  const [offset, move] = useState(0);
  const root = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      const element = root.current;
      if (element?.open && !element.contains(event.target as Node))
        element.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      const element = root.current;
      if (event.key !== "Escape" || !element?.open) return;
      event.preventDefault();
      element.open = false;
      element.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const month = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const start = (month.getDay() + 6) % 7;
  const count = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  return (
    <details
      ref={root}
      className="calendar"
      onToggle={(e) => {
        if (!e.currentTarget.open) move(0);
      }}
    >
      <summary>
        <CalendarDays size={15} />
        {today.toLocaleDateString("zh-CN", {
          month: "long",
          day: "numeric",
          weekday: "long",
        })}
        <ChevronDown size={13} className="calendar-chevron" />
      </summary>
      <div className="calendar-panel" role="region" aria-label="日历">
        <div className="calendar-heading">
          <button
            type="button"
            aria-label="上个月"
            onClick={() => move(offset - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <strong aria-live="polite">
            {month.getFullYear()} 年 {month.getMonth() + 1} 月
          </strong>
          <button
            type="button"
            aria-label="下个月"
            onClick={() => move(offset + 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="calendar-grid">
          {["一", "二", "三", "四", "五", "六", "日"].map((day) => (
            <span className="calendar-weekday" key={day}>
              {day}
            </span>
          ))}
          {Array.from(
            { length: Math.ceil((start + count) / 7) * 7 },
            (_, i) => {
              const date = new Date(
                month.getFullYear(),
                month.getMonth(),
                i - start + 1,
              );
              const current = date.getMonth() === month.getMonth();
              const isToday = date.toDateString() === today.toDateString();
              const holiday = holidayOf(date);
              return (
                <span
                  key={i}
                  className={
                    "calendar-day " + (!current ? "calendar-muted" : "")
                  }
                  data-holiday={holiday?.status}
                  title={
                    date.toLocaleDateString("zh-CN") +
                    (holiday
                      ? ` ${holiday.label} · ${holiday.status === "rest" ? "放假" : "上班"}`
                      : "")
                  }
                  aria-current={isToday ? "date" : undefined}
                >
                  <b>{date.getDate()}</b>
                  <small>{holiday?.label || lunarDayOf(date)}</small>
                  {holiday && (
                    <i aria-label={holiday.status === "rest" ? "放假" : "上班"}>
                      {holiday.status === "rest" ? "休" : "班"}
                    </i>
                  )}
                </span>
              );
            },
          )}
        </div>
        <p className="calendar-note">
          公历 · 中国大陆
          {schedules[month.getFullYear()]
            ? " · 休 放假 / 班 调休上班"
            : " · 本年放假安排未收录"}
        </p>
        <button
          className="calendar-today"
          type="button"
          onClick={() => move(0)}
        >
          回到今天
        </button>
      </div>
    </details>
  );
}

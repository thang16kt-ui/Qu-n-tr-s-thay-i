"use client";
// Rung trên điện thoại.
// - Android: navigator.vibrate().
// - iPhone: Safari không có lệnh rung, nhưng công tắc <input type="checkbox" switch> tự rung nhẹ khi bị bấm.
//   Từ iOS 26.5, chỉ cú chạm THẬT vào <label> của công tắc mới rung → dùng <HapticButton>.
//   Bấm bằng code (haptic()) chỉ còn chạy trên iOS 18 – 26.4.
import { useId } from "react";

export function haptic(pattern: number | number[] = [200, 100, 200]) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(pattern);
      return;
    }
    const times = Array.isArray(pattern) ? Math.ceil(pattern.length / 2) : 1;
    for (let i = 0; i < times; i++) {
      setTimeout(() => {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.setAttribute("switch", "");
        label.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none";
        label.appendChild(input);
        document.body.appendChild(label);
        label.click();
        label.remove();
      }, i * 160);
    }
  } catch {}
}

/** Một hồi rung kiểu chuông điện thoại: "rừ rừ … rừ rừ" (~2,1 giây).
 *  Android rung theo nhịp; iPhone (iOS 18 – 26.4) gõ nhịp bằng công tắc ẩn. */
export const RING_PATTERN = [450, 150, 450, 700, 450, 150, 450];
export function ringVibrate() {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(RING_PATTERN);
      return;
    }
    // iPhone: mỗi nhịp rung = 1 lần gõ; gõ đúng thời điểm bắt đầu mỗi nhịp
    let t = 0;
    RING_PATTERN.forEach((ms, i) => {
      if (i % 2 === 0) setTimeout(() => haptic(1), t);
      t += ms;
    });
  } catch {}
}

/** Nút có rung khi chạm (cả iPhone lẫn Android). Bên trong chỉ đặt chữ/biểu tượng, không đặt nút khác. */
export function HapticButton({ onClick, disabled, className, children, ...rest }: {
  onClick?: () => void; disabled?: boolean; className?: string; children: React.ReactNode; "aria-label"?: string;
}) {
  const id = useId();
  if (disabled) {
    return <button disabled className={className} aria-label={rest["aria-label"]}>{children}</button>;
  }
  return (
    <label
      htmlFor={id}
      role="button"
      tabIndex={0}
      aria-label={rest["aria-label"]}
      className={`${className ?? ""} relative inline-flex cursor-pointer touch-manipulation select-none items-center justify-center [-webkit-tap-highlight-color:transparent]`}
      onClick={() => { if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(30); onClick?.(); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick?.(); } }}
    >
      {/* công tắc ẩn: cú chạm vào label bật/tắt nó → iPhone rung nhẹ */}
      <input id={id} type="checkbox" {...{ switch: "" }} className="pointer-events-none invisible absolute m-0 size-px opacity-0" tabIndex={-1} aria-hidden onClick={(e) => e.stopPropagation()} />
      {children}
    </label>
  );
}

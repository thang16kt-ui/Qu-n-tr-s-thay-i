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

// ---------- Rung khi đơn xong: mỗi đợt rung liền 1,3 giây ở mức mạnh nhất, nghỉ 0,7 giây rồi lặp lại ----------
// (Web không chỉnh được lực mô-tơ; rung liền một mạch là cảm giác mạnh nhất.)
export const RING_PATTERN = [1300];
export const RING_INTERVAL = 2000;

/** Rung một đợt. Android rung liền 1,3 s; iPhone (iOS 18 – 26.4) gõ liên tục mỗi 80 ms trong 1,3 s. */
export function ringVibrate() {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(RING_PATTERN);
      return;
    }
    for (let k = 0; k < RING_PATTERN[0]; k += 80) setTimeout(() => haptic(1), k);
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

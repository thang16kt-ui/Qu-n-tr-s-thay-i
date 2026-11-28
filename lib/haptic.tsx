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

// ---------- Kiểu rung khi đơn xong (khách chọn ở Cá nhân → Cài đặt) ----------
export type VibeKey = "ring" | "urgent" | "long" | "soft" | "off";
export const VIBES: Record<VibeKey, { label: string; hint: string; pattern: number[] }> = {
  // Nhịp rung dài & dày hơn → cảm giác mạnh hơn (web không chỉnh được lực mô-tơ)
  ring:   { label: "Chuông điện thoại", hint: "rừừ rừừ … rừừ rừừ",    pattern: [800, 180, 800, 500, 800, 180, 800] },
  urgent: { label: "Dồn dập",           hint: "rừ-rừ-rừ-rừ-rừ-rừ",     pattern: [320, 70, 320, 70, 320, 70, 320, 70, 320, 70, 320] },
  long:   { label: "Rung dài",          hint: "rừừừừừ … rừừừừừ",       pattern: [2000, 350, 2000] },
  soft:   { label: "Nhẹ nhàng",         hint: "rừ … rừ",               pattern: [300, 400, 300] },
  off:    { label: "Tắt rung",          hint: "chỉ đổi màn hình xanh", pattern: [] },
};
const VIBE_KEY = "moc-vibe";

export function getVibe(): VibeKey {
  try {
    const v = localStorage.getItem(VIBE_KEY) as VibeKey | null;
    if (v && v in VIBES) return v;
  } catch {}
  return "ring";
}
export function setVibe(v: VibeKey) {
  try { localStorage.setItem(VIBE_KEY, v); } catch {}
}

/** Thời gian lặp lại một hồi rung: dài bằng nhịp + nghỉ 0,8 giây */
export function ringInterval(v: VibeKey = getVibe()) {
  return VIBES[v].pattern.reduce((a, b) => a + b, 0) + 800;
}

/** Rung một hồi theo kiểu khách đã chọn.
 *  Android rung theo nhịp; iPhone (iOS 18 – 26.4) gõ một cái ở đầu mỗi nhịp rung. */
export function ringVibrate(v: VibeKey = getVibe()) {
  const pattern = VIBES[v].pattern;
  if (!pattern.length) return;
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(pattern);
      return;
    }
    // iPhone: gõ liên tục mỗi 90 ms trong suốt nhịp rung → cảm giác rung dày, mạnh hơn
    let t = 0;
    pattern.forEach((ms, i) => {
      if (i % 2 === 0) for (let k = 0; k < ms; k += 90) setTimeout(() => haptic(1), t + k);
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

"use client";
import { useEffect, useState } from "react";
import { HapticButton, VIBES, getVibe, ringVibrate, setVibe, type VibeKey } from "@/lib/haptic";
import { useToast } from "./Toast";

/** Cài đặt kiểu rung khi đơn xong — lưu trên máy của khách */
export default function VibeSettings() {
  const [vibe, setV] = useState<VibeKey>("ring");
  const toast = useToast();
  useEffect(() => setV(getVibe()), []);

  function pick(k: VibeKey) {
    setV(k);
    setVibe(k);
    ringVibrate(k);
  }

  return (
    <div className="card p-4">
      <div className="font-medium text-bean-dark">Rung khi đơn xong</div>
      <p className="mt-0.5 text-xs text-muted">Điện thoại rung theo nhịp này, lặp lại tới khi bạn bấm “Tôi đã nhận món”.</p>
      <div className="mt-3 space-y-2">
        {(Object.keys(VIBES) as VibeKey[]).map((k) => {
          const on = vibe === k;
          return (
            <HapticButton key={k} onClick={() => pick(k)}
              className={`w-full !justify-between rounded-2xl border-2 px-4 py-3 text-left ${on ? "border-caramel bg-accent-soft" : "border-line bg-paper"}`}>
              <span>
                <span className={`block text-sm font-semibold ${on ? "text-caramel" : "text-bean-dark"}`}>{VIBES[k].label}</span>
                <span className="block text-xs text-muted">{VIBES[k].hint}</span>
              </span>
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-caramel" : "border-line"}`}>
                {on && <span className="h-2.5 w-2.5 rounded-full bg-caramel" />}
              </span>
            </HapticButton>
          );
        })}
      </div>
      {vibe !== "off" && (
        <HapticButton onClick={() => { ringVibrate(vibe); toast(`Thử rung: ${VIBES[vibe].label}`); }}
          className="btn-primary mt-3 h-11 w-full">Thử rung</HapticButton>
      )}
      <p className="mt-2 text-[11px] leading-snug text-muted">
        Android rung đúng nhịp. iPhone chỉ gõ nhẹ theo nhịp và từ iOS 26.5 không tự rung được khi đơn xong — màn hình sẽ chuyển xanh để báo.
      </p>
    </div>
  );
}

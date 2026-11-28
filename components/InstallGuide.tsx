"use client";
import { useEffect, useState } from "react";
import Sheet from "./Sheet";
import { IShare, IPlus } from "./Icons";
import { isIOS, isStandalone } from "@/lib/push";
import { LogoMark } from "./Logo";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> };
let deferred: BIP | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as BIP; });
}

/** Hướng dẫn "Thêm vào màn hình chính" — lọc iPhone / Android (tự chọn theo máy), nút cài app khi Chrome cho phép */
export default function InstallGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [os, setOs] = useState<"ios" | "android">("ios");
  const [installed, setInstalled] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);
  useEffect(() => {
    if (!open) return;
    setOs(isIOS() ? "ios" : "android");
    setInstalled(isStandalone());
    setCanPrompt(!!deferred);
  }, [open]);

  const iosSteps = [
    { icon: <span className="text-lg">🧭</span>, text: <>Mở trang này bằng <b>Safari</b> (không dùng Chrome hay Zalo/Facebook).</> },
    { icon: <IShare size={20} />, text: <>Bấm nút <b>Chia sẻ</b> ở thanh dưới cùng (ô vuông có mũi tên đi lên).</> },
    { icon: <IPlus size={20} />, text: <>Kéo xuống, chọn <b>“Thêm vào MH chính”</b> (Add to Home Screen), rồi bấm <b>Thêm</b>.</> },
    { icon: <LogoMark size={24} />, text: <>Mở <b>Mộc</b> từ màn hình chính và bấm <b>“Bật thông báo”</b> — iPhone chỉ cho nhận thông báo khi mở theo cách này (iOS 16.4 trở lên).</> },
  ];
  const androidSteps = [
    { icon: <span className="text-lg">🌐</span>, text: <>Mở trang này bằng <b>Chrome</b> (không mở trong Zalo/Facebook — bấm “Mở bằng trình duyệt” nếu đang ở đó).</> },
    { icon: <span className="text-xl font-bold leading-none">⋮</span>, text: <>Bấm nút <b>⋮</b> (ba chấm) ở góc trên bên phải.</> },
    { icon: <IPlus size={20} />, text: <>Chọn <b>“Cài đặt ứng dụng”</b> hoặc <b>“Thêm vào màn hình chính”</b>, rồi bấm <b>Cài đặt</b> / <b>Thêm</b>.</> },
    { icon: <LogoMark size={24} />, text: <>Mở <b>Mộc</b> từ màn hình chính, bấm <b>“Bật thông báo”</b> và chọn <b>Cho phép</b> để nhận báo khi đơn xong.</> },
  ];
  const steps = os === "ios" ? iosSteps : androidSteps;

  return (
    <Sheet open={open} onClose={onClose} title="Thêm Mộc vào màn hình chính">
      {installed ? (
        <p className="py-6 text-center text-muted">Bạn đang dùng Mộc từ màn hình chính rồi 🎉</p>
      ) : (
        <>
          <div className="flex rounded-full bg-cream-2 p-1">
            {([["ios", "iPhone"], ["android", "Android"]] as const).map(([k, label]) => (
              <button key={k} onClick={() => setOs(k)}
                className={`h-10 flex-1 rounded-full text-sm font-semibold transition ${os === k ? "bg-paper text-bean-dark shadow-sm" : "text-muted"}`}>
                {label}
              </button>
            ))}
          </div>

          {os === "android" && canPrompt && (
            <button className="btn-primary mt-4 h-12 w-full" onClick={async () => { await deferred?.prompt(); deferred = null; onClose(); }}>
              Cài đặt app Mộc ngay
            </button>
          )}

          <ol className="mt-4 space-y-3">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3 rounded-2xl bg-cream p-3.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper text-bean">{s.icon}</span>
                <span className="text-sm leading-relaxed"><b className="text-caramel">Bước {i + 1}.</b> {s.text}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </Sheet>
  );
}

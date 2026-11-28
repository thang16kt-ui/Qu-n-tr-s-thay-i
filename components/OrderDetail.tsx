"use client";
import { HapticButton, haptic } from "@/lib/haptic";
import { chime, loudMode, preloadOrderVoice, speakOrder, stopAnnounce } from "@/lib/sound";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { useCart } from "@/lib/cart";
import { buildQR } from "@/lib/qr";
import { ACTIVE, DONE_VISIBLE_MIN, ORDER_EXPIRE_MIN, STATUS_LABEL, endedInfo, viewStatus, type ViewStatus } from "@/lib/orders";
import { describeSelection } from "@/lib/pricing";
import { dateTime, vnd } from "@/lib/format";
import { currentSubscription } from "@/lib/push";
import { api, asset } from "@/lib/api";
import { sb } from "@/lib/supabase";
import { useMyOrders } from "@/lib/my-orders";
import type { Order } from "@/lib/types";
import QRCode from "./QRCode";
import PushCard from "./PushCard";
import Sheet from "./Sheet";
import { useToast } from "./Toast";
import { IBack, ICheck } from "./Icons";

const STEPS: { key: ViewStatus[]; label: string }[] = [
  { key: ["pending"], label: "Chờ xác nhận" },
  { key: ["confirmed", "making"], label: "Đã xác nhận" },
  { key: ["done"], label: "Đã xong" },
];

function Stepper({ status }: { status: ViewStatus }) {
  const idx = STEPS.findIndex((s) => s.key.includes(status));
  return (
    <div className="flex items-start">
      {STEPS.map((s, i) => {
        const done = i < idx || (i === idx && status === "done");
        const cur = i === idx;
        return (
          <div key={s.label} className="flex flex-1 flex-col items-center">
            <div className="flex w-full items-center">
              <div className={`h-1 flex-1 rounded ${i === 0 ? "opacity-0" : i <= idx ? "bg-caramel" : "bg-line"}`} />
              <div className={`grid h-8 w-8 place-items-center rounded-full text-sm font-bold ${done ? "bg-caramel text-white" : cur ? "border-[3px] border-caramel bg-paper text-caramel" : "bg-line text-muted"}`}>
                {done ? <ICheck size={16} /> : i + 1}
              </div>
              <div className={`h-1 flex-1 rounded ${i === STEPS.length - 1 ? "opacity-0" : i < idx ? "bg-caramel" : "bg-line"}`} />
            </div>
            <div className={`mt-1.5 text-center text-xs ${cur ? "font-bold text-bean-dark" : "text-muted"}`}>
              {s.label}
              {cur && (status === "confirmed" || status === "making") && <span className="block animate-pulse font-normal text-caramel">đang chuẩn bị…</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function OrderItems({ order }: { order: Order }) {
  return (
    <div className="card px-4 py-1">
      <ul className="divide-y divide-line">
        {order.items.map((l, i) => (
          <li key={i} className="flex gap-3 py-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset(l.image)} alt="" className="h-12 w-12 shrink-0 rounded-xl bg-cream-2" />
            <span className="flex-1 text-sm">
              <span className="font-semibold text-bean-dark">{l.qty}× {l.name}</span>
              <span className="block text-xs text-muted">{describeSelection(l)}</span>
              {l.note && <span className="block text-xs italic text-muted">“{l.note}”</span>}
            </span>
            <span className="shrink-0 text-sm font-medium">{vnd(l.lineTotal)}</span>
          </li>
        ))}
        {!!order.discount && (
          <li className="space-y-1 py-3 text-sm">
            <div className="flex justify-between text-muted"><span>Tạm tính</span><span>{vnd(order.subtotal ?? order.total + order.discount)}</span></div>
            <div className="flex justify-between text-caramel"><span>Ưu đãi · {order.voucher_title}</span><span>−{vnd(order.discount)}</span></div>
          </li>
        )}
        <li className="flex justify-between py-3 font-bold text-bean-dark">
          <span>Tổng · thanh toán tại quầy</span><span>{vnd(order.total)}</span>
        </li>
      </ul>
    </div>
  );
}

export default function OrderDetail({ order }: { order: Order }) {
  const { phone } = useSession();
  const cart = useCart();
  const router = useRouter();
  const toast = useToast();
  const { refresh } = useMyOrders();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // đồng hồ để đơn tự "hết hạn" mà không cần tải lại
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const vs = viewStatus(order, now);
  const active = ACTIVE.includes(vs as Order["status"]);
  const freshDone = vs === "done" && !!order.done_at && now - new Date(order.done_at).getTime() < DONE_VISIBLE_MIN * 60_000;
  const expired = vs === "expired" || vs === "cancelled";
  const ended = endedInfo(order, now);

  // Đã bật thông báo từ trước → gắn vào đơn đang chờ để server gửi được
  useEffect(() => {
    if (!active || !phone) return;
    currentSubscription().then((sub) => sub && api.attachPush(phone, order.id, sub)).catch(() => {});
  }, [active, phone, order.id]);

  // Giữ màn hình sáng khi đang chờ đơn
  useEffect(() => {
    if (!active) return;
    let lock: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof lock> } }).wakeLock
      ?.request("screen").then((l) => { lock = l; }).catch(() => {});
    return () => { lock?.release().catch(() => {}); };
  }, [active]);

  // Vị trí trong hàng chờ: số đơn đã quét trước mình mà chưa xong
  const [ahead, setAhead] = useState<number | null>(null);
  useEffect(() => {
    if (vs !== "confirmed" || !order.confirmed_at) { setAhead(null); return; }
    const load = () => sb().from("orders").select("id", { count: "exact", head: true })
      .in("status", ["confirmed", "making"]).lt("confirmed_at", order.confirmed_at!)
      .then(({ count }) => setAhead(count ?? 0));
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [vs, order.confirmed_at]);

  const back = () => router.push("/orders/");

  // ---------- Chuông báo đơn xong: kêu + rung + đọc to, lặp lại tới khi khách bấm "Tôi đã nhận món" ----------
  const ackKey = `moc-ack-${order.id}`;
  const [ringing, setRinging] = useState(false);
  useEffect(() => {
    if (!freshDone || !order.done_at) return;
    let acked = false;
    try { acked = localStorage.getItem(ackKey) === "1"; } catch {}
    // chỉ reo với đơn vừa xong (trong 5 phút), mở lại đơn cũ thì không reo
    if (!acked && Date.now() - new Date(order.done_at).getTime() < 5 * 60_000) setRinging(true);
  }, [freshDone, order.done_at, ackKey]);

  useEffect(() => {
    if (!ringing) return;
    const no = order.code ?? order.ref ?? "";
    loudMode(true);
    let i = 0;
    const ring = () => {
      chime();
      haptic([700, 250, 700, 250, 700]);
      if (i % 2 === 0) setTimeout(() => speakOrder(no), 1300);
      i++;
    };
    ring();
    const t = setInterval(ring, 6000);
    const stop = setTimeout(() => setRinging(false), 3 * 60_000);
    return () => { clearInterval(t); clearTimeout(stop); stopAnnounce(); loudMode(false); };
  }, [ringing, order.code, order.ref]);

  // tải trước giọng đọc khi đơn đã có số, để lúc xong đọc được ngay
  useEffect(() => { if (order.code && active) preloadOrderVoice(order.code); }, [order.code, active]);

  const ack = () => {
    try { localStorage.setItem(ackKey, "1"); } catch {}
    setRinging(false);
  };

  async function cancelOrder() {
    if (!phone || cancelling) return;
    setCancelling(true);
    try {
      await api.cancelOrder(phone, order.id);
      setConfirmCancel(false);
      await refresh();
      toast("Đã huỷ đơn");
      router.push("/orders/");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Không huỷ được đơn");
      setConfirmCancel(false);
      refresh();
    } finally {
      setCancelling(false);
    }
  }

  function reorder() {
    cart.replace(order.items);
    router.push("/order/");
  }

  // ---------- Đơn vừa xong: chỉ báo "Đã xong", không còn mã QR ----------
  if (freshDone) {
    return (
      <div className="-mb-28 flex min-h-dvh flex-col bg-done px-5 pb-32 pt-safe text-white">
        <button onClick={() => { ack(); back(); }} className="mt-4 grid h-10 w-10 place-items-center rounded-full bg-white/15" aria-label="Quay lại"><IBack /></button>
        <div className="animate-pop flex flex-1 flex-col items-center justify-center text-center">
          <div className="animate-ring grid h-24 w-24 place-items-center rounded-full bg-white text-done"><ICheck size={52} /></div>
          <div className="mt-6 text-lg font-semibold text-white/85">Đơn đã xong</div>
          <div className="text-7xl font-bold tracking-tight">#{order.code ?? order.ref}</div>
          <p className="mt-3 text-lg">Mời bạn ra quầy nhận món ☕</p>
          <HapticButton onClick={() => { ack(); back(); }} className="mt-10 h-12 w-full max-w-xs rounded-full bg-white font-bold text-done">Tôi đã nhận món</HapticButton>
          {ringing && (
            <HapticButton onClick={ack} className="mt-3 h-11 w-full max-w-xs rounded-full border-2 border-white/60 font-semibold text-white">Tắt chuông</HapticButton>
          )}
        </div>
      </div>
    );
  }

  const qrValue = phone ? buildQR(phone, order.ref ?? order.code) : "";

  return (
    <div className="px-5 pt-safe">
      <header className="flex items-center gap-3 pt-4">
        <button onClick={back} className="grid h-10 w-10 place-items-center rounded-full bg-paper text-bean shadow-sm" aria-label="Quay lại"><IBack /></button>
        <div className="flex-1">
          <div className="text-lg font-bold text-bean-dark">Chi tiết đơn</div>
          <div className="text-xs text-muted">{dateTime(order.created_at)}</div>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${expired ? "bg-danger-soft text-danger" : vs === "done" ? "bg-done/15 text-done" : "bg-accent-soft text-caramel"}`}>
          {STATUS_LABEL[vs]}
        </span>
      </header>

      {vs === "pending" && (
        <>
          <div className="mx-auto mt-5 w-fit rounded-[2rem] bg-white p-4 shadow-[0_20px_40px_-24px_rgba(42,22,14,0.35)]">
            {phone && <QRCode value={qrValue} size={224} />}
          </div>
          {order.scanned_at ? (
            <p className="mx-auto mt-3 max-w-xs rounded-2xl bg-done/15 px-4 py-2 text-center text-sm font-bold text-done">
              ✓ Quầy đã nhận mã — nhân viên đang xác nhận đơn của bạn.
            </p>
          ) : (
            <p className="mx-auto mt-3 max-w-xs text-center text-sm font-medium text-bean">
              Mang mã này đến quầy để nhân viên quét và nhận đơn.
            </p>
          )}
          <div className="card mt-3 p-4"><Stepper status={vs} /></div>
        </>
      )}

      {(vs === "confirmed" || vs === "making") && (
        <>
          <div className="mt-6 text-center">
            <div className="text-sm text-muted">Số thứ tự của bạn</div>
            <div className="text-7xl font-bold leading-none tracking-tight text-bean-dark">#{order.code}</div>
            <div className="mt-3 inline-block rounded-full bg-accent-soft px-4 py-1.5 text-sm font-semibold text-caramel">
              {ahead === null ? "Đang xếp hàng" : ahead === 0 ? "Bạn là đơn tiếp theo" : `Còn ${ahead} đơn trước bạn`}
            </div>
          </div>
          <div className="card mt-5 p-4"><Stepper status={vs} /></div>
        </>
      )}

      {!active && (
        <div className="mt-5 text-center text-5xl font-bold tracking-tight text-bean-dark">{order.code ? `#${order.code}` : order.ref}</div>
      )}

      {expired && (
        <div className="animate-pop mt-5 rounded-3xl border-2 border-danger/25 bg-danger-soft p-5 text-center">
          <div className="text-lg font-bold text-danger">
            {vs === "expired" ? "Đơn đã hết hạn, vui lòng đặt lại" : order.cancel_reason === "customer" ? "Bạn đã huỷ đơn này" : "Đơn đã bị huỷ"}
          </div>
          <p className="mt-1 text-sm text-danger/80">
            {vs === "expired" ? `Đơn chưa được quét trong ${ORDER_EXPIRE_MIN} phút.` : order.cancel_reason === "staff" ? "Quầy đã huỷ đơn." : ""}
            {ended && <span className="block font-semibold">{ended.label} lúc {dateTime(ended.at)}</span>}
          </p>
          <button onClick={reorder} className="btn-primary mt-4 h-11 w-full">Đặt lại các món này</button>
        </div>
      )}

      <h2 className="mt-6 mb-2 text-sm font-semibold uppercase tracking-wider text-muted">Món đã đặt</h2>
      <OrderItems order={order} />

      {active && (
        <>
          <div className="mt-3"><PushCard onSubscribed={(s) => phone && api.attachPush(phone, order.id, s).catch(() => {})} /></div>
        </>
      )}

      {vs === "pending" && (
        <button onClick={() => setConfirmCancel(true)} className="mt-4 h-12 w-full rounded-full border-2 border-line font-semibold text-muted">
          Huỷ đơn này
        </button>
      )}

      <Sheet open={confirmCancel} title="Huỷ đơn này?" onClose={() => !cancelling && setConfirmCancel(false)}>
        <div className="pb-safe">
          <p className="text-sm text-muted">
            Đơn sẽ chuyển sang “Đã huỷ” và lưu lại giờ huỷ{order.voucher_title ? ", ưu đãi được trả lại cho bạn" : ""}. Bạn có thể đặt lại bất cứ lúc nào.
          </p>
          <button onClick={cancelOrder} disabled={cancelling} className="btn-primary mt-5 h-12 w-full disabled:opacity-60">
            {cancelling ? "Đang huỷ…" : "Huỷ đơn"}
          </button>
          <button onClick={() => setConfirmCancel(false)} disabled={cancelling} className="mt-2 h-12 w-full rounded-full font-semibold text-bean-dark">
            Giữ lại
          </button>
        </div>
      </Sheet>

      {vs === "done" && (
        <button onClick={reorder} className="mt-4 h-12 w-full rounded-full border-2 border-line font-semibold text-bean-dark">Đặt lại các món này</button>
      )}
    </div>
  );
}

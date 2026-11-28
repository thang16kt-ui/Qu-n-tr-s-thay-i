"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMyOrders } from "@/lib/my-orders";
import { ACTIVE, STATUS_LABEL, endedInfo, orderNo, viewStatus } from "@/lib/orders";
import { dateTime, vnd } from "@/lib/format";
import { asset } from "@/lib/api";
import type { Order } from "@/lib/types";
import OrderDetail from "@/components/OrderDetail";
import { IChevron, IQR } from "@/components/Icons";

function pill(o: Order) {
  const vs = viewStatus(o);
  const cls = vs === "done" ? "bg-done/15 text-done" : vs === "expired" || vs === "cancelled" ? "bg-danger-soft text-danger" : "bg-accent-soft text-caramel";
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${cls}`}>{STATUS_LABEL[vs]}</span>;
}

function ActiveCard({ o }: { o: Order }) {
  return (
    <Link href={`/orders/?id=${o.id}`} className="relative block overflow-hidden rounded-3xl bg-gradient-to-br from-[#e0623f] to-caramel p-5 text-white shadow-[0_22px_44px_-24px_rgba(150,40,20,0.65)]">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-[#ffe3d6]">{o.code ? "Số thứ tự của bạn" : "Đơn chờ đến quầy"}</div>
          <div className="mt-1 text-5xl font-bold leading-none tracking-tight">{o.code ? `#${o.code}` : o.ref}</div>
        </div>
        <span className="rounded-full bg-mustard px-3 py-1 text-xs font-bold text-mustard-ink">{STATUS_LABEL[viewStatus(o)]}</span>
      </div>
      <div className="mt-3 line-clamp-1 text-sm text-white/85">{o.items.map((l) => `${l.qty}× ${l.name}`).join(", ")}</div>
      <div className="mt-4 flex items-center justify-between">
        <span className="font-semibold">{vnd(o.total)}</span>
        <span className="flex items-center gap-1.5 rounded-full bg-paper px-4 py-2 text-sm font-semibold text-bean-dark">
          <IQR size={18} /> {o.code ? "Xem tiến độ" : "Mở mã QR"}
        </span>
      </div>
    </Link>
  );
}

function OrderRow({ o }: { o: Order }) {
  const ended = endedInfo(o);
  return (
    <Link href={`/orders/?id=${o.id}`} className="flex items-center gap-3 py-3.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset(o.items[0]?.image)} alt="" className="h-12 w-12 shrink-0 rounded-xl bg-cream-2" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="whitespace-nowrap font-bold text-bean-dark">{orderNo(o)}</span>
          <span className="whitespace-nowrap text-xs text-muted">{dateTime(o.created_at)}</span>
        </span>
        <span className="block truncate text-sm text-muted">{o.items.map((l) => `${l.qty}× ${l.name}`).join(", ")}</span>
        {ended && <span className="block text-xs font-medium text-danger">{ended.label} lúc {dateTime(ended.at)}</span>}
      </span>
      <span className="flex flex-col items-end gap-1">
        {pill(o)}
        <span className="text-sm font-semibold text-bean">{vnd(o.total)}</span>
      </span>
      <IChevron size={18} className="text-muted" />
    </Link>
  );
}

function OrdersInner() {
  const params = useSearchParams();
  const id = params.get("id");
  const { orders, loaded } = useMyOrders();
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t); }, []);

  if (id) {
    const o = orders.find((x) => x.id === id);
    if (o) return <OrderDetail order={o} />;
    return <p className="px-5 pt-24 text-center text-muted">{loaded ? "Không tìm thấy đơn này." : "Đang tải đơn…"}</p>;
  }

  return <OrdersList orders={orders} loaded={loaded} />;
}

type Tab = "active" | "done" | "cancelled";
const TABS: [Tab, string][] = [["active", "Đang đặt"], ["done", "Đã xong"], ["cancelled", "Đã huỷ"]];

/** Đơn thuộc nhóm nào: đang đặt (chờ quầy/xếp hàng/đang pha) · đã xong · đã huỷ (gồm hết hạn) */
function tabOf(o: Order): Tab {
  const vs = viewStatus(o);
  if (ACTIVE.includes(vs as Order["status"])) return "active";
  return vs === "done" ? "done" : "cancelled";
}

function OrdersList({ orders, loaded }: { orders: Order[]; loaded: boolean }) {
  const groups: Record<Tab, Order[]> = { active: [], done: [], cancelled: [] };
  orders.forEach((o) => groups[tabOf(o)].push(o));
  // Chưa chọn thì tự mở "Đang đặt" nếu có đơn đang đặt, không thì "Đã xong"
  const [picked, setPicked] = useState<Tab | null>(null);
  const tab: Tab = picked ?? (groups.active.length ? "active" : "done");
  const list = groups[tab];

  return (
    <div className="px-5 pt-safe">
      <h1 className="pt-5 text-2xl font-bold text-bean-dark">Đơn hàng</h1>
      <p className="text-sm text-muted">Mang mã QR đến quầy — đơn vào hàng chờ theo thứ tự quét.</p>

      {loaded && orders.length === 0 ? (
        <div className="card mt-4 p-8 text-center">
          <p className="text-muted">Bạn chưa có đơn nào.</p>
          <Link href="/order/" className="btn-primary mt-4 inline-block px-6 py-3 text-sm">Đặt món ngay</Link>
        </div>
      ) : (
        <>
          <div className="sticky top-0 z-10 -mx-5 mt-4 flex gap-2 overflow-x-auto bg-cream px-5 py-2 [scrollbar-width:none]">
            {TABS.map(([k, label]) => {
              const on = tab === k;
              const n = groups[k].length;
              return (
                <button key={k} onClick={() => setPicked(k)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${on ? "bg-bean-dark text-cream" : "bg-paper text-bean shadow-sm"}`}>
                  {label}
                  {n > 0 && (
                    <span className={`min-w-5 rounded-full px-1.5 text-xs leading-5 ${on ? "bg-cream/20" : k === "active" ? "bg-caramel text-white" : "bg-cream-2 text-muted"}`}>{n}</span>
                  )}
                </button>
              );
            })}
          </div>

          {tab === "active" ? (
            <div className="mt-2 space-y-3">{list.map((o) => <ActiveCard key={o.id} o={o} />)}</div>
          ) : list.length > 0 && (
            <div className="card mt-2 divide-y divide-line px-4">{list.map((o) => <OrderRow key={o.id} o={o} />)}</div>
          )}

          {loaded && list.length === 0 && (
            <div className="mt-2 rounded-3xl border border-dashed border-line px-6 py-10 text-center text-sm text-muted">
              {tab === "active" ? (
                <>Không có đơn nào đang đặt.<Link href="/order/" className="btn-primary mx-auto mt-4 block w-fit px-6 py-2.5">Đặt món</Link></>
              ) : tab === "done" ? "Chưa có đơn nào đã xong." : "Không có đơn nào bị huỷ."}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return <Suspense fallback={null}><OrdersInner /></Suspense>;
}

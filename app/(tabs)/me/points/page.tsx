"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { useSession } from "@/lib/session";
import { dateTime } from "@/lib/format";
import type { PointLog } from "@/lib/types";
import { IBack } from "@/components/Icons";

type Filter = "all" | "earn" | "spend";
const FILTERS: [Filter, string][] = [["all", "Tất cả"], ["earn", "Tích điểm"], ["spend", "Đã dùng"]];

/** Lịch sử điểm: mọi lần cộng/trừ điểm của thành viên */
export default function PointsHistoryPage() {
  const { phone, member } = useSession();
  const router = useRouter();
  const [logs, setLogs] = useState<PointLog[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    if (!phone) return;
    sb().from("point_log").select("*").eq("member_phone", phone).order("created_at", { ascending: false }).limit(200)
      .then(({ data }) => setLogs((data ?? []) as PointLog[]));
  }, [phone, member?.points]);

  const list = (logs ?? []).filter((l) => filter === "all" || (filter === "earn" ? l.points >= 0 : l.points < 0));
  const earned = (logs ?? []).filter((l) => l.points > 0).reduce((a, l) => a + l.points, 0);
  const spent = (logs ?? []).filter((l) => l.points < 0).reduce((a, l) => a - l.points, 0);

  return (
    <div className="px-5 pt-safe">
      <header className="flex items-center gap-3 pt-4">
        <button onClick={() => router.push("/me/")} className="grid h-10 w-10 place-items-center rounded-full bg-paper text-bean shadow-sm" aria-label="Quay lại"><IBack /></button>
        <h1 className="text-lg font-bold text-bean-dark">Lịch sử điểm</h1>
      </header>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-paper p-3 shadow-sm"><div className="text-xs text-muted">Hiện có</div><div className="text-lg font-bold text-bean-dark">{member?.points ?? 0}</div></div>
        <div className="rounded-2xl bg-paper p-3 shadow-sm"><div className="text-xs text-muted">Đã tích</div><div className="text-lg font-bold text-done">+{earned}</div></div>
        <div className="rounded-2xl bg-paper p-3 shadow-sm"><div className="text-xs text-muted">Đã dùng</div><div className="text-lg font-bold text-danger">−{spent}</div></div>
      </div>

      <div className="mt-4 flex gap-2">
        {FILTERS.map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${filter === k ? "bg-bean-dark text-cream" : "bg-paper text-bean shadow-sm"}`}>{label}</button>
        ))}
      </div>

      <div className="card mt-3 px-4 py-1">
        <ul className="divide-y divide-line">
          {list.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-bean-dark">{l.note || (l.points >= 0 ? "Tích điểm" : "Dùng điểm")}</span>
                <span className="block text-xs text-muted">{dateTime(l.created_at)}</span>
              </span>
              <span className={`shrink-0 font-bold ${l.points >= 0 ? "text-done" : "text-danger"}`}>{l.points >= 0 ? "+" : ""}{l.points}</span>
            </li>
          ))}
          {logs !== null && list.length === 0 && <li className="py-10 text-center text-sm text-muted">Chưa có lịch sử điểm.</li>}
          {logs === null && <li className="py-10 text-center text-sm text-muted">Đang tải…</li>}
        </ul>
      </div>
    </div>
  );
}

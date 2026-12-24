import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { apiFetch } from "../../lib/api";
import { Nothing, Page, Waiting, day } from "./ui";

const ACTIONS: Record<string, string> = { UPDATE_ORDER_STATUS: "غيّر حالة أوردر", DELETE_ORDER: "مسح أوردر" };

export function AuditLogView() {
  const [logs, setLogs] = useState<any[] | null>(null);
  useEffect(() => { apiFetch("/api/admin/audit-logs").then((all) => setLogs(Array.isArray(all) ? all : [])).catch(() => { toast.error("السجل ما اتحملش"); setLogs([]); }); }, []);
  if (!logs) return <Waiting />;
  return (
    <Page title="سجل التعديلات" note="آخر 50 حاجة اتعملت من لوحة التحكم">
      {logs.length ? (
        <ul className="divide-y-2 divide-brand-card rounded-3xl border-2 border-brand-card px-4 md:px-6">
          {logs.map((log) => {
            const [, order, status] = String(log.details ?? "").match(/order ([\w-]+)(?: status to (.+))?/) ?? [];
            return <li key={log.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4"><p className="text-base font-bold">{ACTIONS[log.action] ?? log.action.replace(/_/g, " ")}{order ? <> <bdi dir="ltr" className="font-black text-ink-700">#{order.slice(-6).toUpperCase()}</bdi>{status && <> لـ {status}</>}</> : log.details && <>: <bdi>{log.details}</bdi></>}</p><time className="text-sm font-medium text-brand-dark/75">{day(log.created_at, true)}</time></li>;
          })}
        </ul>
      ) : <Nothing>لسه مفيش تعديلات</Nothing>}
    </Page>
  );
}

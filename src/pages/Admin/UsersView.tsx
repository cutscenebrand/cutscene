import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { apiFetch } from "../../lib/api";
import { cn } from "../../lib/utils";
import { Nothing, Page, SearchBox, Waiting, btn, count } from "./ui";

export function UsersView() {
  const [users, setUsers] = useState<any[] | null>(null), [words, setWords] = useState("");
  const load = () => apiFetch("/api/admin/users").then((all) => setUsers(Array.isArray(all) ? all : [])).catch(() => { toast.error("قايمة العملاء ما اتحملتش"); setUsers((u) => u ?? []); });
  useEffect(() => { load(); }, []);
  const toggle = async (user: any) => {
    if (user.is_active && !window.confirm(`توقف حساب ${user.name}؟`)) return;
    try { await apiFetch(`/api/admin/users/${user.id}/toggle`, { method: "PUT" }); toast.success(user.is_active ? "الحساب اتوقف" : "الحساب رجع شغال"); load(); } catch { toast.error("ما اتحفظش، جرّب تاني"); }
  };
  if (!users) return <Waiting />;
  const q = words.trim().toLowerCase(), shown = users.filter((u) => !q || `${u.name} ${u.phone}`.toLowerCase().includes(q));
  return (
    <Page title="العملاء" note={`${count(users.length)} حساب`}>
      <SearchBox value={words} set={setWords} hint="اسم أو موبايل" />
      {shown.length ? (
        <ul className="divide-y-2 divide-brand-card rounded-3xl border-2 border-brand-card px-4 md:px-6">
          {shown.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-light text-lg font-black">{String(user.name ?? "؟")[0]}</span>
              <div className="min-w-0 flex-1 basis-40"><p className="truncate text-lg font-black"><bdi>{user.name}</bdi></p><a href={`tel:${user.phone}`} dir="ltr" className="text-base font-bold tabular-nums text-brand-dark/75 hover:underline">{user.phone}</a></div>
              <p className="text-base font-bold">{user.role === "admin" ? "أدمن" : user.role === "guest" ? "زائر طلب" : "عميل"}</p>
              <p className="text-base font-bold tabular-nums">{count(user.points)} نقطة</p>
              {user.role !== "admin" && <button onClick={() => toggle(user)} className={cn(user.is_active ? btn.danger : btn.main, "h-11 px-5 text-sm")}>{user.is_active ? "وقّف الحساب" : "شغّل الحساب"}</button>}
            </li>
          ))}
        </ul>
      ) : <Nothing>مفيش عميل بالاسم ده</Nothing>}
    </Page>
  );
}

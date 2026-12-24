import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import toast from "react-hot-toast";
import { apiFetch } from "../../lib/api";
import { Bars, Page, Panel, Waiting, btn } from "./ui";

export function ReportsView() {
  const [rows, setRows] = useState<{ title: string; total_sold: number }[] | null>(null);
  useEffect(() => { apiFetch("/api/admin/sales-reports").then(setRows).catch(() => { toast.error("التقرير ما اتحملش"); setRows([]); }); }, []);
  if (!rows) return <Waiting />;
  // The mark at the start tells Excel that the file has Arabic in it.
  const save = () => {
    const link = document.createElement("a"), file = URL.createObjectURL(new Blob(["\ufeffالمنتج,اتباع\n" + rows.map((r) => `"${String(r.title).replace(/"/g, '""')}",${r.total_sold}`).join("\n")], { type: "text/csv;charset=utf-8" }));
    link.href = file; link.download = `cutscene-sales-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(file);
  };
  return (
    <Page title="التقارير" note="أكتر 10 منتجات اتباعت، من غير الأوردرات الملغية" actions={rows.length > 0 && <button onClick={save} className={btn.main}><Download className="h-5 w-5" /> نزّل ملف إكسل</button>}>
      <Panel className="max-w-4xl"><Bars rows={rows.map((r) => ({ name: r.title, value: Number(r.total_sold) }))} unit={(n) => `${n} قطعة`} empty="لسه مفيش مبيعات" /></Panel>
    </Page>
  );
}

export const STATUSES = ["في انتظار تأكيد الأوردر", "يتم التحضير", "تم التجهيز", "تم الشحن", "تم التوصيل", "ملغي"];
const OLD: Record<string, string> = { processing: STATUSES[0], pending: STATUSES[0], shipped: STATUSES[3], delivered: STATUSES[4], cancelled: STATUSES[5], canceled: STATUSES[5] };
/** Older orders keep their status in English. */
export const statusOf = (status: string) => (STATUSES.includes(status) ? status : OLD[String(status).toLowerCase()] ?? STATUSES[0]);

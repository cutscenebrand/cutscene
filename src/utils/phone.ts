export const latinDigits = (text: string) => text.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

/** 01xxxxxxxxx, however the customer writes it. */
export const normalizeEgyptianPhone = (phone: string) => {
  const digits = latinDigits(phone || "").replace(/\D/g, "");
  if (digits.startsWith("20") && digits.length === 13) return digits.slice(2);
  if (digits.startsWith("20") && digits.length === 12) return "0" + digits.slice(2);
  return digits;
};
export const isValidEgyptianPhone = (phone: string) => /^01[0125]\d{8}$/.test(normalizeEgyptianPhone(phone));

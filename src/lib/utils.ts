import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

import { format, isValid } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function safeFormatDate(dateStr: string | undefined | null, formatStr: string = "dd MMM yyyy", fallback: string = "-") {
  if (!dateStr) return fallback;
  const date = new Date(dateStr);
  if (!isValid(date)) return fallback;
  return format(date, formatStr);
}

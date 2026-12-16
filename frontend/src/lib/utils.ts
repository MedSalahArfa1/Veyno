import { type ClassValue, clsx } from "clsx";
import { format, formatDistanceToNowStrict, isPast } from "date-fns";
import { twMerge } from "tailwind-merge";
import { isAxiosError } from "axios";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatDate(value: string | null | undefined): string {
  return value ? format(new Date(value), "d MMMM yyyy") : "";
}

export function formatDateTime(value: string | null | undefined): string {
  return value ? format(new Date(value), "d MMM yyyy, HH:mm") : "";
}

export function timeAgo(value: string): string {
  return `${formatDistanceToNowStrict(new Date(value))} ago`;
}

export function expiresLabel(value: string): string {
  const date = new Date(value);
  return isPast(date) ? "Expired" : `Expires in ${formatDistanceToNowStrict(date)}`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/** Readable message from an API error ({ detail } bodies, FastAPI validation errors, network errors). */
export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (isAxiosError(error)) {
    if (!error.response) return "Cannot reach the server. Check your connection.";
    const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: string };
      return (first.msg ?? fallback).replace(/^Value error, /, "");
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/** Value for a <input type="datetime-local">, in local time. */
export function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}`;
}

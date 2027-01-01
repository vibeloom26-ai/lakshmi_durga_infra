export const apiConfig = {
  baseUrl: import.meta.env["VITE_API_BASE_URL"] ?? "",
};
/** A failed request, with its HTTP status. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}
export async function httpRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!apiConfig.baseUrl) throw new Error("The company service is not connected yet.");
  const response = await fetch(`${apiConfig.baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    const detail = error?.detail;
    throw new ApiError(
      typeof detail === "string"
        ? detail
        : Array.isArray(detail) && detail[0]?.msg
          ? `Please check ${detail[0].loc?.at(-1) ?? "the form"}: ${detail[0].msg}`
          : `Request could not be completed (${response.status}).`,
      response.status,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
export interface QuoteLine {
  quantity: number;
  rate: number;
  labour: number;
}
export function quotationTotal(lines: QuoteLine[], extra: number, discount: number, tax: number) {
  const subtotal = lines.reduce((sum, l) => sum + l.quantity * l.rate + l.labour, 0) + extra;
  const taxable = Math.max(0, subtotal - discount);
  return { subtotal, tax: (taxable * tax) / 100, total: taxable * (1 + tax / 100) };
}
export function approveVersion(version: number, identity: string, explicit: boolean) {
  if (!explicit || !identity.trim())
    throw new Error("Explicit approval and customer identity are required.");
  return {
    version,
    identity,
    date: new Date().toISOString(),
    status: "Approved" as const,
    demonstration: true,
  };
}
export const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { clearAdminSession, getAdminSession } from "./admin-auth";
import { ApiError, apiConfig, httpRequest, type QuoteLine } from "./api";

export type RecordModule =
  | "enquiries"
  | "leads"
  | "customers"
  | "projects"
  | "appointments"
  | "designs"
  | "quotations"
  | "testimonials";

interface Saved {
  id: string;
  created: string;
  sample?: boolean;
}
export interface BusinessRecord extends Saved {
  name: string;
  phone: string;
  email: string;
  service: string;
  status: string;
  date: string | null;
  time: string;
  assignee: string;
  notes: string;
  message?: string;
  source?: string;
  details?: Record<string, string>;
}
export interface QuotationLine extends QuoteLine {
  description: string;
  unit: string;
}
export interface Quotation extends Saved {
  number: string;
  name: string;
  phone: string;
  project: string;
  status: string;
  lines: QuotationLine[];
  extra: number;
  discount: number;
  tax: number;
  terms: string;
}
export interface DesignFile {
  url: string;
  public_id: string;
}
export interface Design extends Saved {
  name: string;
  customer: string;
  assignee: string;
  room: string;
  scene: string;
  status: string;
  brief: string;
  files: DesignFile[];
  evaluation: Record<string, string>;
  comments: string;
  evaluated: string | null;
  notes: string;
  version: number;
  history: { version: number; status: string; date: string }[];
}
export interface Testimonial extends Saved {
  name: string;
  phone: string;
  service: string;
  status: string;
  message: string;
  notes: string;
}
export interface Employee extends Saved {
  name: string;
  email: string;
  role: string;
  active: boolean;
}
export interface Summary {
  metrics: Record<
    | "enquiries"
    | "new_enquiries"
    | "active_leads"
    | "active_projects"
    | "completed_projects"
    | "pending_quotations"
    | "upcoming_appointments",
    number
  >;
  months: { month: string; enquiries: number }[];
  projects: { name: string; value: number }[];
  enquiries: BusinessRecord[];
}
export interface Access {
  roles: string[];
  areas: { area: string; roles: string[] }[];
  mine: string[];
}
/** What an editor sends back: the server owns the other fields. */
export type Draft<T extends Saved> = Omit<T, "id" | "created" | "sample"> & { id?: string };

const root = "/api/v1/workspace";

/** A signed-in request. An ended session returns to the login page. */
export async function workspaceRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  try {
    return await httpRequest<T>(root + path, {
      cache: "no-store",
      ...options,
      headers: { Authorization: `Bearer ${getAdminSession()?.access_token ?? ""}` },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      clearAdminSession();
      window.location.assign("/admin/login");
    }
    throw error;
  }
}
export function useWorkspace<T>(path: string) {
  return useQuery({
    queryKey: ["workspace", path],
    queryFn: ({ signal }) => workspaceRequest<T>(path, { signal }),
    retry: 1,
  });
}
export const useRecords = <T extends Saved>(module: RecordModule) =>
  useWorkspace<{ statuses: string[]; records: T[] }>(`/records/${module}`);

/** Runs a change, then refreshes every workspace view (lists, counts, audit log). */
export function useWorkspaceChange<Input, Output>(run: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => client.invalidateQueries({ queryKey: ["workspace"] }),
  });
}
export const useSaveRecord = <T extends Saved>(module: RecordModule) =>
  useWorkspaceChange(({ id, ...body }: Draft<T>) =>
    workspaceRequest<T>(`/records/${module}${id ? "/" + id : ""}`, {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(body),
    }),
  );
export const useDeleteRecord = (module: RecordModule) =>
  useWorkspaceChange((id: string) =>
    workspaceRequest<void>(`/records/${module}/${id}`, { method: "DELETE" }),
  );

const prefixes: Record<RecordModule, string> = {
  enquiries: "ENQ",
  leads: "LEAD",
  customers: "CUS",
  projects: "PRJ",
  appointments: "APT",
  designs: "DSN",
  quotations: "QT",
  testimonials: "REV",
};
export const reference = (module: RecordModule, id: string) =>
  `${prefixes[module]}-${id.slice(0, 6).toUpperCase()}`;
/** Today's date where the studio is, as YYYY-MM-DD. */
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

/** One CSV cell. Text that a spreadsheet would run as a formula is made plain. */
export function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
export const whatsappUrl = (phone: string, text: string) => {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 ? "91" : ""}${digits}?text=${encodeURIComponent(text)}`;
};

// --- public website ---------------------------------------------------------------
export interface PublicReview {
  id: string;
  name: string;
  service: string;
  message: string;
}
export const sendRequest = (
  kind: "enquiry" | "consultation" | "feedback" | "quote",
  data: Record<string, unknown>,
) =>
  httpRequest<{ received: boolean }>("/api/v1/enquiries", {
    method: "POST",
    body: JSON.stringify({ ...data, kind }),
  });
export const usePublicReviews = () =>
  useQuery({
    queryKey: ["public-reviews"],
    enabled: Boolean(apiConfig.baseUrl),
    queryFn: ({ signal }) => httpRequest<PublicReview[]>("/api/v1/testimonials", { signal }),
  });

export interface HomeContent {
  headline: string;
  seoTitle: string;
  metaDescription: string;
  featured: string[];
}
export interface HomeSnapshot {
  revision: number;
  content: HomeContent;
}
export const readHomeContent = (signal?: AbortSignal) =>
  httpRequest<HomeSnapshot>("/api/v1/home-content", { cache: "no-store", signal: signal ?? null });
/** For page loading: the built-in text is used when the service is slow or away. */
export const loadHomeContent = () =>
  apiConfig.baseUrl
    ? readHomeContent(AbortSignal.timeout(1500)).then(
        (saved) => saved.content,
        () => null,
      )
    : Promise.resolve(null);

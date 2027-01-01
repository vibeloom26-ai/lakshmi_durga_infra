import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { errorText } from "@/lib/platform/workspace";

/** Shows loading and failure states for a workspace request. */
export function Loaded<T>({
  query,
  children,
}: {
  query: { data: T | undefined; error: unknown; refetch: () => unknown };
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.error)
    return (
      <div className="empty-state" role="alert">
        <h2>Could not load this page</h2>
        <p>{errorText(query.error)}</p>
        <Button variant="outline" className="mt-5" onClick={() => query.refetch()}>
          Try again
        </Button>
      </div>
    );
  return (
    <p className="sample-note" role="status">
      Loading…
    </p>
  );
}
export const StatusBadge = ({ status }: { status: string }) => (
  <span className={`status-badge status-${status.toLowerCase().replaceAll(" ", "-")}`}>
    {status}
  </span>
);
export const SampleTag = ({ show }: { show?: boolean | undefined }) =>
  show ? <span className="sample-note ml-2">Sample</span> : null;
export const Notice = ({ children, bad = false }: { children: ReactNode; bad?: boolean }) =>
  children ? (
    <p
      role={bad ? "alert" : "status"}
      className={`text-xs my-4 ${bad ? "text-destructive" : "text-success"}`}
    >
      {children}
    </p>
  ) : null;
export function Drawer({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="drawer-backdrop" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="drawer" role="dialog" aria-modal="true" aria-label={label}>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="float-right"
          aria-label="Close details"
          onClick={onClose}
        >
          <X />
        </Button>
        {children}
      </div>
    </div>
  );
}

import { useState } from "react";
import { ArrowUpRight, Check, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { services } from "@/lib/platform/data";
import {
  errorText,
  reference,
  today,
  useDeleteRecord,
  useRecords,
  useSaveRecord,
  useWorkspaceChange,
  workspaceRequest,
  type BusinessRecord,
  type Draft,
} from "@/lib/platform/workspace";
import { Drawer, Loaded, Notice, SampleTag, StatusBadge } from "./parts";

type PeopleModule = "enquiries" | "leads" | "customers" | "projects" | "appointments";
const pageSize = 10;
const singular: Record<PeopleModule, string> = {
  enquiries: "enquiry",
  leads: "lead",
  customers: "customer",
  projects: "project",
  appointments: "appointment",
};
const detailLabels: Record<string, string> = {
  propertyType: "Property type",
  location: "Location",
  size: "Size",
  budget: "Budget",
};
const blank = (status: string): Draft<BusinessRecord> => ({
  name: "",
  phone: "",
  email: "",
  service: "",
  status,
  date: today(),
  time: "",
  assignee: "",
  notes: "",
});
export function EnquiryRows({
  module,
  rows,
  onOpen,
}: {
  module: PeopleModule;
  rows: BusinessRecord[];
  onOpen?: (row: BusinessRecord) => void;
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Reference</th>
            <th>{module === "projects" ? "Project" : "Customer"}</th>
            <th>Phone</th>
            <th>Service</th>
            <th>Status</th>
            <th>Date</th>
            <th>Assigned to</th>
            {onOpen && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="text-primary">{reference(module, r.id)}</td>
              <td>
                {r.name}
                <SampleTag show={r.sample} />
              </td>
              <td>{r.phone || "—"}</td>
              <td>{r.service || "—"}</td>
              <td>
                <StatusBadge status={r.status} />
              </td>
              <td>
                {r.date} {r.time}
              </td>
              <td>{r.assignee || "—"}</td>
              {onOpen && (
                <td>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`View ${r.name}`}
                    onClick={() => onOpen(r)}
                  >
                    <ArrowUpRight />
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The add/edit panel shared by the record table and the lead board. */
function RecordDrawer({
  module,
  statuses,
  initial,
  onClose,
}: {
  module: PeopleModule;
  statuses: string[];
  initial: Draft<BusinessRecord>;
  onClose: (notice?: string) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const save = useSaveRecord<BusinessRecord>(module);
  const remove = useDeleteRecord(module);
  const convert = useWorkspaceChange((id: string) =>
    workspaceRequest(`/enquiries/${id}/convert`, { method: "POST" }),
  );
  const busy = save.isPending || remove.isPending || convert.isPending;
  const error = save.error ?? remove.error ?? convert.error;
  const set = (change: Partial<BusinessRecord>) => setDraft({ ...draft, ...change });
  const details = Object.entries(initial.details ?? {});
  return (
    <Drawer label="Record details" onClose={() => onClose()}>
      <h2>{initial.name || `New ${singular[module]}`}</h2>
      {initial.id && <p className="text-primary text-xs">{reference(module, initial.id)}</p>}
      {initial.message && <p className="text-sm mt-4 whitespace-pre-wrap">“{initial.message}”</p>}
      {details.map(([key, value]) => (
        <p className="sample-note" key={key}>
          {detailLabels[key] ?? key}: {value}
        </p>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(draft, { onSuccess: () => onClose("Saved.") });
        }}
      >
        <label className="field">
          {module === "projects" ? "Project name" : "Customer name"}
          <input
            autoFocus
            required
            maxLength={120}
            value={draft.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </label>
        <label className="field">
          Phone
          <input
            type="tel"
            pattern="[+0-9 \(\)\-]{0,32}"
            value={draft.phone}
            onChange={(e) => set({ phone: e.target.value })}
          />
        </label>
        <label className="field">
          Email
          <input
            type="email"
            value={draft.email}
            onChange={(e) => set({ email: e.target.value })}
          />
        </label>
        <label className="field">
          Service
          <input
            list="record-services"
            maxLength={200}
            value={draft.service}
            onChange={(e) => set({ service: e.target.value })}
          />
          <datalist id="record-services">
            {services.map((s) => (
              <option key={s.slug} value={s.name} />
            ))}
          </datalist>
        </label>
        <label className="field">
          Status
          <select value={draft.status} onChange={(e) => set({ status: e.target.value })}>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Assigned employee
          <input
            maxLength={200}
            value={draft.assignee}
            onChange={(e) => set({ assignee: e.target.value })}
          />
        </label>
        <label className="field">
          {module === "appointments" ? "Appointment date" : "Follow-up / target date"}
          <input
            type="date"
            required={module === "appointments"}
            value={draft.date ?? ""}
            onChange={(e) => set({ date: e.target.value || null })}
          />
        </label>
        {module === "appointments" && (
          <label className="field">
            Time
            <input
              type="time"
              required
              value={draft.time}
              onChange={(e) => set({ time: e.target.value })}
            />
          </label>
        )}
        <label className="field">
          Internal notes
          <textarea
            maxLength={5000}
            value={draft.notes}
            onChange={(e) => set({ notes: e.target.value })}
          />
        </label>
        {error && <Notice bad>{errorText(error)}</Notice>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy}>
            <Check />
            {save.isPending ? "Saving…" : "Save changes"}
          </Button>
          {module === "enquiries" && initial.id && initial.status !== "Converted" && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() =>
                convert.mutate(initial.id!, {
                  onSuccess: () => onClose("Converted. It is now in Leads."),
                })
              }
            >
              Convert to lead
            </Button>
          )}
          {initial.id && (
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => {
                if (confirm(`Delete ${initial.name}? This cannot be undone.`))
                  remove.mutate(initial.id!, { onSuccess: () => onClose("Deleted.") });
              }}
            >
              Delete
            </Button>
          )}
        </div>
      </form>
    </Drawer>
  );
}

export function RecordTable({ module }: { module: PeopleModule }) {
  const query = useRecords<BusinessRecord>(module);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [byName, setByName] = useState(false);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Draft<BusinessRecord> | null>(null);
  const [notice, setNotice] = useState("");
  return (
    <Loaded query={query}>
      {({ statuses, records }) => {
        const shown = records.filter(
          (r) =>
            `${r.name} ${r.phone} ${r.service} ${reference(module, r.id)}`
              .toLowerCase()
              .includes(search.toLowerCase()) &&
            (filter === "All" || r.status === filter),
        );
        if (byName) shown.sort((a, b) => a.name.localeCompare(b.name));
        const last = Math.max(0, Math.ceil(shown.length / pageSize) - 1);
        const at = Math.min(page, last);
        return (
          <>
            <div className="filter-row no-print">
              <input
                className="search-input max-w-72"
                aria-label={`Search ${module}`}
                placeholder={`Search ${module}…`}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
              <select
                className="search-input max-w-44"
                aria-label="Filter by status"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option>All</option>
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <Button variant="outline" size="sm" onClick={() => setByName(!byName)}>
                Sort by {byName ? "newest" : "name"}
              </Button>
              <Button
                size="sm"
                className="ml-auto"
                onClick={() => setSelected(blank(statuses[0]!))}
              >
                <Plus />
                Add {singular[module]}
              </Button>
            </div>
            <Notice>{notice}</Notice>
            {shown.length ? (
              <EnquiryRows
                module={module}
                rows={shown.slice(at * pageSize, (at + 1) * pageSize)}
                onOpen={setSelected}
              />
            ) : (
              <div className="empty-state">
                <Search className="mx-auto" />
                <h2>{records.length ? "No matching records" : "Nothing here yet"}</h2>
                <p>
                  {records.length
                    ? "Try another search or status."
                    : `Add your first ${singular[module]}.`}
                </p>
              </div>
            )}
            <div className="flex justify-between items-center mt-4 text-xs text-muted-foreground">
              <span>
                {shown.length} {shown.length === 1 ? "record" : "records"}
              </span>
              <div className="flex gap-3">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={at === 0}
                  onClick={() => setPage(at - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={at >= last}
                  onClick={() => setPage(at + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
            {selected && (
              <RecordDrawer
                module={module}
                statuses={statuses}
                initial={selected}
                onClose={(message) => {
                  setSelected(null);
                  if (message) setNotice(message);
                }}
              />
            )}
          </>
        );
      }}
    </Loaded>
  );
}

export function LeadBoard() {
  const query = useRecords<BusinessRecord>("leads");
  const save = useSaveRecord<BusinessRecord>("leads");
  const [selected, setSelected] = useState<Draft<BusinessRecord> | null>(null);
  return (
    <Loaded query={query}>
      {({ statuses, records }) => (
        <>
          <div className="filter-row">
            <Button size="sm" className="ml-auto" onClick={() => setSelected(blank(statuses[0]!))}>
              <Plus />
              Add lead
            </Button>
          </div>
          {save.error && <Notice bad>{errorText(save.error)}</Notice>}
          <div className="kanban">
            {statuses.map((status) => {
              const column = records.filter((r) => r.status === status);
              return (
                <section className="kanban-col" key={status}>
                  <h3>
                    {status} <span className="text-muted-foreground">{column.length}</span>
                  </h3>
                  {column.map((r) => (
                    <article className="lead-card" key={r.id}>
                      <strong className="text-xs">{r.name}</strong>
                      <SampleTag show={r.sample} />
                      <p>{r.service}</p>
                      <p className="mt-3">Follow up: {r.date}</p>
                      <label className="field mt-3">
                        Pipeline stage
                        <select
                          value={r.status}
                          disabled={save.isPending}
                          onChange={(e) => save.mutate({ ...r, status: e.target.value })}
                        >
                          {statuses.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-2"
                        onClick={() => setSelected(r)}
                      >
                        Open
                      </Button>
                    </article>
                  ))}
                </section>
              );
            })}
          </div>
          {selected && (
            <RecordDrawer
              module="leads"
              statuses={statuses}
              initial={selected}
              onClose={() => setSelected(null)}
            />
          )}
        </>
      )}
    </Loaded>
  );
}

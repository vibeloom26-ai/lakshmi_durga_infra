import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAdminSession } from "@/lib/platform/admin-auth";
import { httpRequest } from "@/lib/platform/api";
import { titleCase } from "@/lib/platform/data";
import { listedProjects } from "@/lib/platform/projects";
import {
  errorText,
  readHomeContent,
  useDeleteRecord,
  useRecords,
  useSaveRecord,
  useWorkspace,
  useWorkspaceChange,
  workspaceRequest,
  type Access,
  type Employee,
  type HomeSnapshot,
  type Testimonial,
} from "@/lib/platform/workspace";
import { Drawer, Loaded, Notice, SampleTag, StatusBadge } from "./parts";

const moment = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

export function Integrations() {
  const query =
    useWorkspace<{ name: string; connected: boolean; detail: string; last: string | null }[]>(
      "/integrations",
    );
  return (
    <Loaded query={query}>
      {(items) => (
        <div className="grid md:grid-cols-2 gap-8">
          {items.map((item) => (
            <section className="border-b pb-7" key={item.name}>
              <h2 className="text-3xl">{item.name}</h2>
              <span className={`status-badge my-4 ${item.connected ? "status-completed" : ""}`}>
                {item.connected ? "Connected" : "Not connected"}
              </span>
              <p className="text-xs text-muted-foreground leading-7">{item.detail}</p>
              {item.last && <p className="sample-note">Last received: {moment(item.last)}</p>}
            </section>
          ))}
        </div>
      )}
    </Loaded>
  );
}

export function AuditLogs() {
  const query =
    useWorkspace<
      {
        id: string;
        user: string;
        action: string;
        entity: string;
        description: string;
        created: string;
      }[]
    >("/audit-logs");
  return (
    <Loaded query={query}>
      {(rows) => (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Action</th>
                  <th>Area</th>
                  <th>Time</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.user}</td>
                    <td>{row.action}</td>
                    <td>{titleCase(row.entity)}</td>
                    <td>{moment(row.created)}</td>
                    <td>{row.description || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="sample-note mt-4">Shows the latest 200 actions.</p>
        </>
      )}
    </Loaded>
  );
}

export function Testimonials() {
  const query = useRecords<Testimonial>("testimonials");
  const save = useSaveRecord<Testimonial>("testimonials");
  const remove = useDeleteRecord("testimonials");
  const busy = save.isPending || remove.isPending;
  const error = save.error ?? remove.error;
  return (
    <Loaded query={query}>
      {({ records }) => (
        <>
          <p className="sample-note mb-6">
            Reviews arrive from the website’s feedback page. Only approved reviews are shown to
            visitors; sample reviews are never shown.
          </p>
          {error && <Notice bad>{errorText(error)}</Notice>}
          {records.length === 0 && (
            <div className="empty-state">
              <h2>No reviews yet</h2>
              <p>New feedback from the website will appear here.</p>
            </div>
          )}
          <div className="grid md:grid-cols-2 gap-6">
            {records.map((r) => (
              <article className="lead-card" key={r.id}>
                <strong>{r.name}</strong>
                <SampleTag show={r.sample} />
                <p>{[r.service, r.phone].filter(Boolean).join(" · ")}</p>
                <blockquote className="text-sm my-4 whitespace-pre-wrap">{r.message}</blockquote>
                <StatusBadge status={r.status} />
                <div className="flex flex-wrap gap-3 mt-4">
                  {r.status !== "Approved" && (
                    <Button
                      size="sm"
                      disabled={busy || r.sample}
                      onClick={() => save.mutate({ ...r, status: "Approved" })}
                    >
                      <Check />
                      Approve
                    </Button>
                  )}
                  {r.status !== "Rejected" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => save.mutate({ ...r, status: "Rejected" })}
                    >
                      {r.status === "Approved" ? "Hide from website" : "Reject"}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      if (confirm(`Delete the review from ${r.name}? This cannot be undone.`))
                        remove.mutate(r.id);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </Loaded>
  );
}

const roleNames: Record<string, string> = {
  owner: "Owner",
  manager: "Manager",
  designer: "Designer",
  sales: "Sales executive",
  editor: "Content editor",
};
type EmployeeForm = { id?: string; name: string; email: string; role: string; active: boolean };

export function Employees() {
  const people = useWorkspace<Employee[]>("/employees");
  const access = useWorkspace<Access>("/access");
  const [open, setOpen] = useState<EmployeeForm | null>(null);
  const [notice, setNotice] = useState("");
  return (
    <>
      <Loaded query={people}>
        {(rows) => (
          <>
            <div className="filter-row">
              <Button
                size="sm"
                className="ml-auto"
                onClick={() => setOpen({ name: "", email: "", role: "designer", active: true })}
              >
                <Plus />
                Add employee
              </Button>
            </div>
            <Notice>{notice}</Notice>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Access</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((person) => (
                    <tr key={person.id}>
                      <td>
                        {person.name}
                        <SampleTag show={person.sample} />
                      </td>
                      <td>{person.email}</td>
                      <td>{roleNames[person.role]}</td>
                      <td>
                        <span className={`status-badge ${person.active ? "status-completed" : ""}`}>
                          {person.active ? "Can sign in" : "Off"}
                        </span>
                      </td>
                      <td>
                        <Button variant="outline" size="sm" onClick={() => setOpen(person)}>
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Loaded>
      <h2 className="text-3xl mt-9 mb-5">What each role can open</h2>
      <Loaded query={access}>
        {({ roles, areas }) => (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Area</th>
                  {roles.map((r) => (
                    <th key={r}>{roleNames[r]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {areas.map((row) => (
                  <tr key={row.area}>
                    <td>{titleCase(row.area)}</td>
                    {roles.map((r) => (
                      <td key={r}>
                        {row.roles.includes(r) ? (
                          <Check size={14} className="text-success" aria-label="Yes" />
                        ) : (
                          "—"
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Loaded>
      {open && (
        <EmployeeDrawer
          initial={open}
          onClose={(message) => {
            setOpen(null);
            if (message) setNotice(message);
          }}
        />
      )}
    </>
  );
}

function EmployeeDrawer({
  initial,
  onClose,
}: {
  initial: EmployeeForm;
  onClose: (notice?: string) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [password, setPassword] = useState("");
  const self = initial.id !== undefined && initial.id === getAdminSession()?.user.id;
  const save = useWorkspaceChange(() =>
    workspaceRequest(`/employees${initial.id ? "/" + initial.id : ""}`, {
      method: initial.id ? "PUT" : "POST",
      body: JSON.stringify(
        initial.id
          ? { name: draft.name, role: draft.role, active: draft.active, password: password || null }
          : { name: draft.name, email: draft.email, role: draft.role, password },
      ),
    }),
  );
  const remove = useWorkspaceChange(() =>
    workspaceRequest(`/employees/${initial.id}`, { method: "DELETE" }),
  );
  const error = save.error ?? remove.error;
  const busy = save.isPending || remove.isPending;
  return (
    <Drawer label="Employee details" onClose={() => onClose()}>
      <h2>{initial.name || "New employee"}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined, {
            onSuccess: () =>
              onClose(
                initial.id
                  ? "Employee saved."
                  : "Account created. Give them the email and password yourself; no email is sent.",
              ),
          });
        }}
      >
        <label className="field">
          Name
          <input
            autoFocus
            required
            maxLength={120}
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </label>
        <label className="field">
          Email
          <input
            type="email"
            required
            disabled={Boolean(initial.id)}
            value={draft.email}
            onChange={(e) => setDraft({ ...draft, email: e.target.value })}
          />
        </label>
        <label className="field">
          Role
          <select
            value={draft.role}
            disabled={self}
            onChange={(e) => setDraft({ ...draft, role: e.target.value })}
          >
            {Object.entries(roleNames).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {!self && (
          <label className="field">
            {initial.id ? "New password (leave empty to keep the current one)" : "Password"}
            <input
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required={!initial.id}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <span className="sample-note">At least 12 characters.</span>
          </label>
        )}
        {initial.id && !self && (
          <label className="field">
            <span>
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
              />{" "}
              Can sign in
            </span>
          </label>
        )}
        {error && <Notice bad>{errorText(error)}</Notice>}
        <div className="flex gap-3">
          <Button type="submit" disabled={busy}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
          {initial.id && !self && (
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => {
                if (confirm(`Delete the account for ${initial.name}?`))
                  remove.mutate(undefined, { onSuccess: () => onClose("Account deleted.") });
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

const homeKey = ["home-content"];
export function HomeContentEditor() {
  const query = useQuery({
    queryKey: homeKey,
    queryFn: ({ signal }) => readHomeContent(signal),
    refetchOnWindowFocus: false,
  });
  return (
    <section>
      <h2 className="mb-5">Home page</h2>
      <Loaded query={query}>{(data) => <HomeForm key={data.revision} saved={data} />}</Loaded>
    </section>
  );
}
function HomeForm({ saved }: { saved: HomeSnapshot }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState(saved.content);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  async function publish(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    try {
      const next = await httpRequest<HomeSnapshot>("/api/v1/home-content", {
        method: "PUT",
        headers: { Authorization: `Bearer ${getAdminSession()?.access_token ?? ""}` },
        body: JSON.stringify({ revision: saved.revision, content: draft }),
      });
      client.setQueryData(homeKey, next);
    } catch (error) {
      setProblem(errorText(error));
      setBusy(false);
    }
  }
  return (
    <form onSubmit={publish}>
      <p className="sample-note mb-5">
        Leave a field empty to use the website’s built-in text. The About text is above, the footer
        is in Settings, and the logo is in Gallery.
      </p>
      <div className="form-grid">
        <label className="field">
          Homepage headline
          <input
            maxLength={80}
            value={draft.headline}
            onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
          />
        </label>
        <label className="field">
          Page title in Google
          <input
            maxLength={120}
            value={draft.seoTitle}
            onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })}
          />
        </label>
        <label className="field span-all">
          Description in Google
          <textarea
            maxLength={320}
            value={draft.metaDescription}
            onChange={(e) => setDraft({ ...draft, metaDescription: e.target.value })}
          />
        </label>
        <fieldset className="span-all">
          <legend className="text-sm font-medium mb-3">Featured projects (up to 4)</legend>
          <div className="grid md:grid-cols-3 gap-3 text-sm">
            {listedProjects.map((project) => {
              const chosen = draft.featured.includes(project.slug);
              return (
                <label key={project.slug}>
                  <input
                    type="checkbox"
                    checked={chosen}
                    disabled={!chosen && draft.featured.length >= 4}
                    onChange={() =>
                      setDraft({
                        ...draft,
                        featured: chosen
                          ? draft.featured.filter((slug) => slug !== project.slug)
                          : [...draft.featured, project.slug],
                      })
                    }
                  />{" "}
                  {project.name}
                </label>
              );
            })}
          </div>
        </fieldset>
      </div>
      <Button type="submit" className="mt-5" disabled={busy}>
        {busy ? "Publishing…" : "Publish home page"}
      </Button>
      {problem ? (
        <Notice bad>{problem}</Notice>
      ) : (
        saved.revision > 0 && <Notice>Published. This is what the website shows now.</Notice>
      )}
    </form>
  );
}

import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { evaluationCategories } from "@/lib/platform/data";
import {
  errorText,
  today,
  useDeleteRecord,
  useRecords,
  useSaveRecord,
  workspaceRequest,
  type Design,
  type DesignFile,
  type Draft,
} from "@/lib/platform/workspace";
import { optimizedImageUrl } from "@/lib/platform/media";
import { Loaded, Notice, SampleTag, StatusBadge } from "./parts";

const rooms = ["Living Room", "Bedroom", "Kitchen", "Office", "Commercial space", "Other"];
const results = ["Not Reviewed", "Pass", "Needs Revision", "Requires Professional Verification"];
const maxBytes = 5 * 1024 * 1024;
const blank = (): Draft<Design> => ({
  name: "",
  customer: "",
  assignee: "",
  room: rooms[0]!,
  scene: "",
  status: "Draft",
  brief: "",
  files: [],
  evaluation: {},
  comments: "",
  evaluated: null,
  notes: "",
  version: 1,
  history: [],
});

export function DesignsWorkspace() {
  const query = useRecords<Design>("designs");
  const [open, setOpen] = useState<Draft<Design> | null>(null);
  return (
    <Loaded query={query}>
      {({ statuses, records }) =>
        open ? (
          <DesignForm
            key={open.id ?? "new"}
            initial={open}
            statuses={statuses}
            onClose={() => setOpen(null)}
          />
        ) : (
          <>
            <div className="filter-row">
              <Button size="sm" className="ml-auto" onClick={() => setOpen(blank())}>
                <Plus />
                New design
              </Button>
            </div>
            {records.length ? (
              <div className="image-grid">
                {records.map((d) => (
                  <article className="lead-card" key={d.id}>
                    {d.files[0] && (
                      <div className="image-wrap mb-4">
                        <img src={optimizedImageUrl(d.files[0].url)} alt={d.name} loading="lazy" />
                      </div>
                    )}
                    <strong>{d.name}</strong>
                    <SampleTag show={d.sample} />
                    <p>
                      {d.customer || "No customer yet"} · {d.room} · v{d.version}
                    </p>
                    <div className="flex justify-between items-center mt-4">
                      <StatusBadge status={d.status} />
                      <Button variant="outline" size="sm" onClick={() => setOpen(d)}>
                        Open
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <h2>No designs yet</h2>
                <p>Create your first design.</p>
              </div>
            )}
          </>
        )
      }
    </Loaded>
  );
}

function DesignForm({
  initial,
  statuses,
  onClose,
}: {
  initial: Draft<Design>;
  statuses: string[];
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const [uploading, setUploading] = useState(false);
  const save = useSaveRecord<Design>("designs");
  const remove = useDeleteRecord("designs");
  const busy = save.isPending || remove.isPending || uploading;
  const set = (change: Partial<Design>) => setDraft((old) => ({ ...old, ...change }));
  async function run(action: () => Promise<void>) {
    setNotice("");
    setProblem("");
    try {
      await action();
    } catch (error) {
      setProblem(errorText(error));
    }
  }
  const store = (change: Partial<Design>, message: string) =>
    run(async () => {
      setDraft(await save.mutateAsync({ ...draft, ...change }));
      setNotice(message);
    });
  const upload = (files: File[]) =>
    run(async () => {
      if (files.some((file) => file.size > maxBytes))
        throw new Error("Choose images up to 5 MB each.");
      if (draft.files.length + files.length > 20)
        throw new Error("A design can have up to 20 images.");
      setUploading(true);
      try {
        for (const file of files) {
          const body = new FormData();
          body.set("image", file);
          const saved = await workspaceRequest<DesignFile>("/files", { method: "POST", body });
          setDraft((old) => ({ ...old, files: [...old.files, saved] }));
        }
        setNotice("Images uploaded. Save the design to keep them.");
      } finally {
        setUploading(false);
      }
    });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void store({}, "Design saved.");
      }}
    >
      <Button type="button" variant="ghost" size="sm" className="mb-5" onClick={onClose}>
        ← All designs
      </Button>
      <div className="form-grid">
        <label className="field">
          Design title
          <input
            required
            maxLength={120}
            value={draft.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </label>
        <label className="field">
          Customer / project
          <input
            maxLength={200}
            value={draft.customer}
            onChange={(e) => set({ customer: e.target.value })}
          />
        </label>
        <label className="field">
          Assigned designer
          <input
            maxLength={200}
            value={draft.assignee}
            onChange={(e) => set({ assignee: e.target.value })}
          />
        </label>
        <label className="field">
          Room type
          <select value={draft.room} onChange={(e) => set({ room: e.target.value })}>
            {rooms.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Published 3D scene link
          <input
            type="url"
            pattern="https://.*"
            value={draft.scene}
            onChange={(e) => set({ scene: e.target.value })}
            placeholder="https://my.spline.design/…"
          />
        </label>
        <label className="field">
          Status
          <select value={draft.status} onChange={(e) => set({ status: e.target.value })}>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <span className="sample-note">Choose Approved only after the customer has agreed.</span>
        </label>
        <label className="field span-all">
          Design brief & measurements
          <textarea
            maxLength={5000}
            value={draft.brief}
            onChange={(e) => set({ brief: e.target.value })}
          />
        </label>
        <label className="field span-all">
          Rendered images / floor plans
          <input
            type="file"
            multiple
            disabled={busy}
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              if (files.length) void upload(files);
            }}
          />
          <span className="sample-note">
            JPEG, PNG or WebP, up to 5 MB each. Stored in Cloudinary.
          </span>
        </label>
      </div>
      {draft.files.length > 0 && (
        <div className="image-grid mt-5">
          {draft.files.map((file, i) => (
            <div key={file.public_id}>
              <div className="image-wrap">
                <a href={file.url} target="_blank" rel="noreferrer">
                  <img
                    src={optimizedImageUrl(file.url)}
                    alt={`${draft.name || "Design"} ${i + 1}`}
                  />
                </a>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => set({ files: draft.files.filter((f) => f !== file) })}
              >
                <X />
                Remove
              </Button>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-3 mt-5">
        <Button type="submit" disabled={busy}>
          <Check />
          {uploading ? "Uploading…" : save.isPending ? "Saving…" : "Save design"}
        </Button>
        {draft.id && (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void store(
                  {
                    version: draft.version + 1,
                    status: "Draft",
                    history: [
                      ...draft.history,
                      { version: draft.version, status: draft.status, date: today() },
                    ],
                  },
                  `Version ${draft.version + 1} created.`,
                )
              }
            >
              <Plus />
              Create version {draft.version + 1}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => {
                if (confirm(`Delete ${draft.name} and its images? This cannot be undone.`))
                  void run(async () => {
                    await remove.mutateAsync(draft.id!);
                    onClose();
                  });
              }}
            >
              Delete
            </Button>
          </>
        )}
      </div>
      {problem ? <Notice bad>{problem}</Notice> : <Notice>{notice}</Notice>}
      <div className="detail-grid">
        <div>
          <h2>Design evaluation</h2>
          <p className="sample-note mb-5">
            An internal check only. It does not certify engineering, structural or electrical
            safety.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Evaluation category</th>
                  <th>Review result</th>
                </tr>
              </thead>
              <tbody>
                {evaluationCategories.map((c) => (
                  <tr key={c}>
                    <td>{c}</td>
                    <td>
                      <select
                        className="search-input"
                        aria-label={`Evaluation: ${c}`}
                        value={draft.evaluation[c] ?? results[0]}
                        onChange={(e) =>
                          set({ evaluation: { ...draft.evaluation, [c]: e.target.value } })
                        }
                      >
                        {results.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <label className="field mt-5">
            Evaluator comments
            <textarea
              maxLength={5000}
              value={draft.comments}
              onChange={(e) => set({ comments: e.target.value })}
            />
          </label>
          <label className="field mt-5">
            Evaluation date
            <input
              type="date"
              value={draft.evaluated ?? ""}
              onChange={(e) => set({ evaluated: e.target.value || null })}
            />
          </label>
        </div>
        <aside>
          <h2>Version history</h2>
          {[
            { version: draft.version, status: draft.status, date: "Current" },
            ...[...draft.history].reverse(),
          ].map((v) => (
            <div className="timeline-row" key={v.version}>
              <span className="status-badge">v{v.version}</span>
              <div>
                <strong className="text-xs">{v.status}</strong>
                <p className="sample-note">{v.date}</p>
              </div>
            </div>
          ))}
          <h2 className="mt-6">Designer notes</h2>
          <label className="field">
            <textarea
              aria-label="Designer notes"
              maxLength={5000}
              value={draft.notes}
              onChange={(e) => set({ notes: e.target.value })}
            />
          </label>
        </aside>
      </div>
    </form>
  );
}

import { useState } from "react";
import { ArrowUpRight, FileText, MessageCircle, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { company } from "@/lib/platform/data";
import { money, quotationTotal } from "@/lib/platform/api";
import {
  errorText,
  today,
  useDeleteRecord,
  useRecords,
  useSaveRecord,
  whatsappUrl,
  type Draft,
  type Quotation,
  type QuotationLine,
} from "@/lib/platform/workspace";
import { Loaded, Notice, SampleTag, StatusBadge } from "./parts";

const blankLine = (): QuotationLine => ({
  description: "",
  quantity: 1,
  unit: "sq ft",
  rate: 0,
  labour: 0,
});
const totalsOf = (q: Draft<Quotation>) => quotationTotal(q.lines, q.extra, q.discount, q.tax);
const blank = (records: Quotation[]): Draft<Quotation> => {
  const year = today().slice(0, 4);
  const used = records.map((q) =>
    Number(q.number.match(new RegExp(`^QT-${year}-(\\d+)$`))?.[1] ?? 0),
  );
  return {
    number: `QT-${year}-${String(Math.max(0, ...used) + 1).padStart(3, "0")}`,
    name: "",
    phone: "",
    project: "",
    status: "Draft",
    lines: [blankLine()],
    extra: 0,
    discount: 0,
    tax: 0,
    terms: "",
  };
};
const messageFor = (q: Draft<Quotation>) =>
  [
    `Hello ${q.name}, here is your quotation ${q.number} from ${company.name}.`,
    "",
    ...q.lines.map(
      (l) =>
        `• ${l.description || "Item"}: ${l.quantity} ${l.unit} × ${money(l.rate)}${l.labour ? ` + labour ${money(l.labour)}` : ""}`,
    ),
    "",
    `Total: ${money(totalsOf(q).total)}`,
    ...(q.terms ? ["", q.terms] : []),
  ].join("\n");

export function QuotationBuilder() {
  const query = useRecords<Quotation>("quotations");
  const [open, setOpen] = useState<Draft<Quotation> | null>(null);
  return (
    <Loaded query={query}>
      {({ statuses, records }) =>
        open ? (
          <QuotationForm
            key={open.id ?? "new"}
            initial={open}
            statuses={statuses}
            onOpen={setOpen}
          />
        ) : (
          <>
            <div className="filter-row">
              <Button size="sm" className="ml-auto" onClick={() => setOpen(blank(records))}>
                <Plus />
                New quotation
              </Button>
            </div>
            {records.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Number</th>
                      <th>Customer</th>
                      <th>Project</th>
                      <th>Status</th>
                      <th>Total</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((q) => (
                      <tr key={q.id}>
                        <td className="text-primary">{q.number}</td>
                        <td>
                          {q.name}
                          <SampleTag show={q.sample} />
                        </td>
                        <td>{q.project || "—"}</td>
                        <td>
                          <StatusBadge status={q.status} />
                        </td>
                        <td>{money(totalsOf(q).total)}</td>
                        <td>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Open ${q.number}`}
                            onClick={() => setOpen(q)}
                          >
                            <ArrowUpRight />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">
                <h2>No quotations yet</h2>
                <p>Create your first quotation.</p>
              </div>
            )}
          </>
        )
      }
    </Loaded>
  );
}

function QuotationForm({
  initial,
  statuses,
  onOpen,
}: {
  initial: Draft<Quotation>;
  statuses: string[];
  onOpen: (quotation: Draft<Quotation> | null) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [notice, setNotice] = useState("");
  const save = useSaveRecord<Quotation>("quotations");
  const remove = useDeleteRecord("quotations");
  const busy = save.isPending || remove.isPending;
  const error = save.error ?? remove.error;
  const totals = totalsOf(draft);
  const set = (change: Partial<Quotation>) => setDraft({ ...draft, ...change });
  const setLine = (index: number, change: Partial<QuotationLine>) =>
    set({ lines: draft.lines.map((line, i) => (i === index ? { ...line, ...change } : line)) });
  const number = (
    value: number,
    label: string,
    onChange: (value: number) => void,
    className?: string,
    max?: number,
  ) => (
    <input
      className={className}
      type="number"
      min="0"
      max={max}
      step="any"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
    />
  );
  /** Keeps the saved id, so saving a new quotation twice updates it. */
  async function store(change: Partial<Quotation>, message: string) {
    setNotice("");
    const saved = await save.mutateAsync({ ...draft, ...change });
    setDraft(saved);
    setNotice(message);
  }
  async function send() {
    // Opened now, during the click, or the browser would block it as a pop-up.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      await store({ status: "Sent" }, "Saved as sent. Press send in WhatsApp to deliver it.");
      if (tab) tab.location.href = whatsappUrl(draft.phone, messageFor(draft));
    } catch {
      tab?.close();
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void store({}, "Quotation saved.").catch(() => undefined);
      }}
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mb-5 no-print"
        onClick={() => onOpen(null)}
      >
        ← All quotations
      </Button>
      <div className="form-grid mb-7">
        <label className="field">
          Quotation number
          <input
            required
            maxLength={120}
            value={draft.number}
            onChange={(e) => set({ number: e.target.value })}
          />
        </label>
        <label className="field">
          Customer
          <input
            required
            maxLength={120}
            value={draft.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </label>
        <label className="field">
          Customer WhatsApp number
          <input
            type="tel"
            pattern="[+0-9 \(\)\-]{0,32}"
            value={draft.phone}
            onChange={(e) => set({ phone: e.target.value })}
          />
        </label>
        <label className="field">
          Project reference
          <input
            maxLength={200}
            value={draft.project}
            onChange={(e) => set({ project: e.target.value })}
          />
        </label>
        <label className="field">
          Status
          <select value={draft.status} onChange={(e) => set({ status: e.target.value })}>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Material / service</th>
              <th>Quantity</th>
              <th>Unit</th>
              <th>Unit rate (₹)</th>
              <th>Labour (₹)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {draft.lines.map((line, i) => (
              <tr key={i}>
                <td>
                  <input
                    className="search-input"
                    aria-label={`Line ${i + 1} description`}
                    placeholder="Material description"
                    maxLength={200}
                    value={line.description}
                    onChange={(e) => setLine(i, { description: e.target.value })}
                  />
                </td>
                <td>
                  {number(
                    line.quantity,
                    `Line ${i + 1} quantity`,
                    (quantity) => setLine(i, { quantity }),
                    "search-input w-20",
                  )}
                </td>
                <td>
                  <select
                    className="search-input"
                    aria-label={`Line ${i + 1} unit`}
                    value={line.unit}
                    onChange={(e) => setLine(i, { unit: e.target.value })}
                  >
                    <option>sq ft</option>
                    <option>unit</option>
                    <option>running ft</option>
                  </select>
                </td>
                <td>
                  {number(
                    line.rate,
                    `Line ${i + 1} rate`,
                    (rate) => setLine(i, { rate }),
                    "search-input w-28",
                  )}
                </td>
                <td>
                  {number(
                    line.labour,
                    `Line ${i + 1} labour`,
                    (labour) => setLine(i, { labour }),
                    "search-input w-28",
                  )}
                </td>
                <td>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={draft.lines.length === 1}
                    aria-label={`Remove line ${i + 1}`}
                    onClick={() => set({ lines: draft.lines.filter((_, j) => j !== i) })}
                  >
                    <X />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button
        type="button"
        variant="outline"
        className="mt-4 no-print"
        onClick={() => set({ lines: [...draft.lines, blankLine()] })}
      >
        <Plus />
        Add line
      </Button>
      <div className="form-grid my-7">
        <label className="field">
          Additional charges (₹)
          {number(draft.extra, "Additional charges", (extra) => set({ extra }))}
        </label>
        <label className="field">
          Discount (₹)
          {number(draft.discount, "Discount", (discount) => set({ discount }))}
        </label>
        <label className="field">
          Tax (%)
          {number(draft.tax, "Tax percent", (tax) => set({ tax }), undefined, 100)}
        </label>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">
            Subtotal {money(totals.subtotal)} · Tax {money(totals.tax)}
          </p>
          <h2 className="text-4xl mt-3">{money(totals.total)}</h2>
        </div>
        <label className="field span-all">
          Notes & terms
          <textarea
            maxLength={5000}
            value={draft.terms}
            onChange={(e) => set({ terms: e.target.value })}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-3 no-print">
        <Button type="submit" disabled={busy}>
          {save.isPending ? "Saving…" : "Save quotation"}
        </Button>
        <Button type="button" variant="outline" onClick={() => window.print()}>
          <FileText />
          Print
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy || !draft.name.trim() || draft.phone.replace(/\D/g, "").length < 10}
          onClick={() => void send()}
        >
          <MessageCircle />
          Send on WhatsApp
        </Button>
        {draft.id && (
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => {
              if (confirm(`Delete quotation ${draft.number}? This cannot be undone.`))
                remove.mutate(draft.id!, { onSuccess: () => onOpen(null) });
            }}
          >
            Delete
          </Button>
        )}
      </div>
      {error ? <Notice bad>{errorText(error)}</Notice> : <Notice>{notice}</Notice>}
      <p className="sample-note mt-5 no-print">
        To send on WhatsApp, enter the customer’s name and 10-digit number.
      </p>
    </form>
  );
}

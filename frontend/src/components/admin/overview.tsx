import { useState } from "react";
import { ArrowUpRight, Download } from "lucide-react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { csvCell, reference, today, useWorkspace, type Summary } from "@/lib/platform/workspace";
import { Loaded } from "./parts";
import { EnquiryRows } from "./records";

const slices = [
  "var(--primary)",
  "var(--success)",
  "var(--slate-light)",
  "var(--destructive)",
  "var(--foreground)",
  "var(--slate-line)",
  "var(--muted-foreground)",
];
const headline = [
  ["Total enquiries", "enquiries"],
  ["Active leads", "active_leads"],
  ["Active projects", "active_projects"],
  ["Pending quotations", "pending_quotations"],
] as const;
const secondary = [
  ["Upcoming appointments", "upcoming_appointments"],
  ["Completed projects", "completed_projects"],
  ["New enquiries", "new_enquiries"],
] as const;

function Figures({ data, ranged = false }: { data: Summary; ranged?: boolean }) {
  return (
    <>
      <div className="metric-grid">
        {headline.map(([label, key]) => (
          <div className="metric-card" key={key}>
            <div className="flex justify-between">
              <span className="label">{label}</span>
              <ArrowUpRight className="text-primary" size={17} />
            </div>
            <div className="value">{data.metrics[key]}</div>
          </div>
        ))}
      </div>
      <div className="chart-grid">
        <div className="chart-panel">
          <h3>Monthly enquiries</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.months}>
              <XAxis dataKey="month" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="enquiries" fill="var(--primary)" radius={[3, 3, 0, 0]} barSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="chart-panel">
          <h3>Projects by stage</h3>
          {data.projects.length ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie
                    data={data.projects}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={50}
                    outerRadius={75}
                  >
                    {data.projects.map((p, i) => (
                      <Cell key={p.name} fill={slices[i % slices.length]!} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap justify-center gap-4 text-[10px] text-muted-foreground">
                {data.projects.map((p) => (
                  <span key={p.name}>
                    {p.name} {p.value}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="sample-note">No projects {ranged ? "in these dates" : "yet"}.</p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4 mb-7">
        {secondary.map(([label, key]) => (
          <div className="border-b pb-4" key={key}>
            <span className="text-xs text-muted-foreground">{label}</span>
            <p className="text-2xl mt-2">{data.metrics[key]}</p>
          </div>
        ))}
      </div>
      {data.enquiries.length > 0 && (
        <>
          <h3 className="font-sans text-sm mb-5">
            {ranged ? "Enquiries in these dates" : "Recent customer enquiries"}
          </h3>
          <EnquiryRows module="enquiries" rows={data.enquiries} />
        </>
      )}
    </>
  );
}
export function Dashboard() {
  return (
    <Loaded query={useWorkspace<Summary>("/summary")}>{(data) => <Figures data={data} />}</Loaded>
  );
}
export function Reports() {
  const [from, setFrom] = useState(today().slice(0, 8) + "01");
  const [to, setTo] = useState(today());
  const range = new URLSearchParams({ ...(from && { start: from }), ...(to && { end: to }) });
  const query = useWorkspace<Summary>(`/summary?${range}`);
  function download(rows: Summary["enquiries"]) {
    const csv = [
      ["Reference", "Customer", "Phone", "Email", "Service", "Status", "Date"],
      ...rows.map((r) => [
        reference("enquiries", r.id),
        r.name,
        r.phone,
        r.email,
        r.service,
        r.status,
        r.date ?? "",
      ]),
    ]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");
    const link = document.createElement("a");
    // The leading mark makes Excel read the file as UTF-8.
    link.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
    link.download = `enquiries-${from || "start"}-to-${to || "today"}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  return (
    <>
      <div className="filter-row">
        <label className="field">
          From
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field">
          To
          <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </label>
        <Button
          variant="outline"
          disabled={!query.data?.enquiries.length}
          onClick={() => download(query.data!.enquiries)}
        >
          <Download />
          Export enquiries
        </Button>
      </div>
      <Loaded query={query}>{(data) => <Figures data={data} ranged />}</Loaded>
    </>
  );
}

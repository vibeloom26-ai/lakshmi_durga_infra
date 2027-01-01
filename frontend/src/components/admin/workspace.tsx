import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Bell,
  Menu,
  LayoutDashboard,
  Users,
  FolderOpen,
  Palette,
  FileText,
  Calendar,
  Image,
  Settings,
  Boxes,
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  adminModules,
  titleCase,
  images,
  type AdminModule,
} from "@/lib/platform/data";
import { useWorkspace, type Access, type Summary } from "@/lib/platform/workspace";
import { DesignsWorkspace } from "./designs";
import { Dashboard, Reports } from "./overview";
import { QuotationBuilder } from "./quotations";
import { LeadBoard, RecordTable } from "./records";
import { AuditLogs, Employees, HomeContentEditor, Integrations, Testimonials } from "./studio";
import { ServicesEditor } from "./services-editor";
import { ProductsEditor } from "./products-editor";
import { CompanySectionsEditor } from "./company-sections-editor";
import { Brand } from "@/components/site/layout";
import { SettingsManager } from "./settings-manager";
import { ManagedImage } from "@/components/site/managed-image";
import { getAdminSession, signInAdmin, signOutAdmin } from "@/lib/platform/admin-auth";
import {
  deleteMedia,
  readMediaEditor,
  updateMedia,
  uploadMedia,
  type MediaItem,
} from "@/lib/platform/media";
const iconFor = (s: string) =>
  s === "dashboard"
    ? LayoutDashboard
    : s === "projects"
      ? FolderOpen
      : s === "designs"
        ? Palette
        : s === "quotations"
          ? FileText
          : s === "appointments"
            ? Calendar
            : s === "gallery"
              ? Image
              : s === "settings"
                ? Settings
                : s === "services"
                  ? Boxes
                  : Users;
export function AdminLogin() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (getAdminSession()) navigate({ to: "/admin/dashboard", replace: true });
  }, [navigate]);
  return (
    <div className="login-page">
      <div className="login-image">
        <ManagedImage source={images.living} alt="Illustrative living room" />
        <div className="absolute z-10 bottom-16 left-16 text-hero-foreground">
          <h2 className="text-5xl">
            Beautiful spaces.
            <br />
            Thoughtful business.
          </h2>
        </div>
      </div>
      <div className="login-content">
        <div>
          <Link to="/">
            <Brand />
          </Link>
          <div className="eyebrow text-primary mt-12">Studio administration</div>
          <h1>Welcome to your workspace.</h1>
          <p className="text-muted-foreground text-xs leading-6">
            Sign in with the administrator email and password configured for the studio.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              setError(null);
              setLoading(true);
              try {
                await signInAdmin(
                  String(form.get("email") ?? ""),
                  String(form.get("password") ?? ""),
                );
                navigate({ to: "/admin/dashboard" });
              } catch (reason) {
                setError(
                  reason instanceof Error ? reason.message : "Unable to sign in. Please try again.",
                );
              } finally {
                setLoading(false);
              }
            }}
          >
            <label className="field">
              Email address
              <input
                required
                name="email"
                type="email"
                autoComplete="username"
                placeholder="admin@company.com"
              />
            </label>
            <label className="field mt-4">
              Password
              <input
                required
                name="password"
                type="password"
                minLength={8}
                autoComplete="current-password"
              />
            </label>
            {error && (
              <p className="text-sm text-destructive mt-4" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" variant="hero" className="w-full" disabled={loading}>
              {loading ? "Signing in…" : "Sign in to workspace"}
              <ArrowUpRight />
            </Button>
          </form>
          <Link to="/" className="text-link mt-6">
            Back to website
          </Link>
        </div>
      </div>
    </div>
  );
}
/** The access area each page belongs to; Dashboard and Settings are open to all staff. */
const areaOf = (module: AdminModule) =>
  module === "services" || module === "gallery" || module === "cms" ? "website content" : module;
const openToAll = (module: AdminModule) => module === "dashboard" || module === "settings";

export function AdminLayout({ module, children }: { module: AdminModule; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const user = getAdminSession()?.user;
  const mine = useWorkspace<Access>("/access").data?.mine;
  const waiting = useWorkspace<Summary>("/summary").data?.metrics.new_enquiries ?? 0;
  const allowed = (m: AdminModule) => openToAll(m) || !mine || mine.includes(areaOf(m));
  return (
    <div className={`admin-shell ${collapsed ? "admin-collapsed mobile-admin-open" : ""}`}>
      <aside className="admin-sidebar">
        <Link to="/">
          <Brand />
        </Link>
        <p className="text-[9px] uppercase text-bronze px-3 mb-4">Studio workspace</p>
        <nav className="admin-nav" aria-label="Administration navigation">
          {adminModules.filter(allowed).map((m) => {
            const Icon = iconFor(m);
            return (
              <Link key={m} to={`/admin/${m}`} className={module === m ? "active" : ""}>
                <Icon size={15} />
                <span>{m === "services" ? "Services & Products" : titleCase(m)}</span>
              </Link>
            );
          })}
          <button
            type="button"
            className="w-full flex items-center gap-3 px-3 py-2 text-left"
            onClick={async () => {
              await signOutAdmin();
              window.location.assign("/admin/login");
            }}
          >
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="admin-topbar">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Toggle sidebar"
              onClick={() => setCollapsed(!collapsed)}
            >
              <Menu />
            </Button>
            <span className="text-xs text-muted-foreground">
              Workspace / <span className="text-foreground">{titleCase(module)}</span>
            </span>
          </div>
          <div className="flex items-center gap-3 relative">
            <Button
              variant="ghost"
              size="icon"
              aria-label={waiting ? `View notifications: ${waiting} new` : "View notifications"}
              onClick={() => setNotifications(!notifications)}
            >
              <Bell className={waiting ? "text-primary" : ""} />
            </Button>
            <span className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-xs text-primary">
              {(user?.name ?? "LD").split(" ").map((word) => word[0]).join("").slice(0, 2).toUpperCase()}
            </span>
            <span className="text-xs">{user?.name ?? "Studio"}</span>
            {notifications && (
              <div className="absolute z-40 top-12 right-0 w-64 bg-card border p-5">
                <strong className="text-xs">Notifications</strong>
                <p className="text-xs text-muted-foreground mt-3">
                  {waiting
                    ? `${waiting} new ${waiting === 1 ? "enquiry is" : "enquiries are"} waiting.`
                    : "Nothing new right now."}
                </p>
                {allowed("enquiries") && (
                  <Link to="/admin/enquiries" className="text-link">
                    View enquiries
                  </Link>
                )}
              </div>
            )}
          </div>
        </header>
        <main className="admin-content">
          {allowed(module) ? (
            children
          ) : (
            <div className="empty-state">
              <h2>You do not have access to this page</h2>
              <p>Ask the owner to change your role if you need it.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
function MediaManager() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [sectionFilter, setSectionFilter] = useState("all");
  const mediaSections = [
    "hero",
    "about",
    "services",
    "products",
    "gallery",
    "projects",
    "location",
    "company",
    "clients",
    "comparison",
  ];
  const refresh = async () => {
    try {
      setItems(await readMediaEditor());
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not load media.");
    }
  };
  useEffect(() => {
    void refresh();
  }, []);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setNotice("");
    try {
      await uploadMedia(new FormData(form));
      form.reset();
      await refresh();
      setNotice("Image uploaded and published to Cloudinary.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };
  const visibleItems =
    sectionFilter === "all" ? items : items.filter((item) => item.section === sectionFilter);
  return (
    <>
      <form className="form-grid mb-8" onSubmit={submit}>
        <label className="field">
          Section{" "}
          <select name="section" defaultValue="gallery">
            <option>hero</option>
            <option>about</option>
            <option>services</option>
            <option>products</option>
            <option>gallery</option>
            <option>projects</option>
            <option>location</option>
            <option>company</option>
            <option>clients</option>
            <option>comparison</option>
          </select>
        </label>
        <label className="field">
          Slot key (optional)
          <input name="slot_key" placeholder="home_hero" />
        </label>
        <label className="field">
          Title
          <input name="title" />
        </label>
        <label className="field">
          Alternative text
          <input name="alt_text" required />
        </label>
        <label className="field">
          Display order
          <input name="display_order" type="number" defaultValue="0" />
        </label>
        <label className="field">
          Upload image (JPEG, PNG, WebP; max 5 MB)
          <input name="image" type="file" accept="image/jpeg,image/png,image/webp" required />
        </label>
        <label className="field">
          <input name="is_active" type="checkbox" defaultChecked /> Visible on public website
        </label>
        <div>
          <Button type="submit" disabled={busy}>
            {busy ? "Uploading…" : "Upload to Cloudinary"}
          </Button>
        </div>
      </form>
      {notice && (
        <p className="text-xs mb-5" role="status">
          {notice}
        </p>
      )}
      <section className="media-library-controls" aria-label="Media library section selector">
        <div>
          <h2>Media library</h2>
          <p>
            {visibleItems.length} {visibleItems.length === 1 ? "image" : "images"} shown
          </p>
        </div>
        <label className="field media-section-select">
          View section
          <select value={sectionFilter} onChange={(event) => setSectionFilter(event.target.value)}>
            <option value="all">All sections</option>
            {mediaSections.map((section) => (
              <option value={section} key={section}>
                {titleCase(section)}
              </option>
            ))}
          </select>
        </label>
        <div className="media-section-switcher" aria-label="Switch media section">
          <Button
            type="button"
            size="sm"
            variant={sectionFilter === "all" ? "default" : "ghost"}
            onClick={() => setSectionFilter("all")}
          >
            All
          </Button>
          {mediaSections.map((section) => (
            <Button
              type="button"
              size="sm"
              variant={sectionFilter === section ? "default" : "ghost"}
              onClick={() => setSectionFilter(section)}
              key={section}
            >
              {titleCase(section)}
            </Button>
          ))}
        </div>
      </section>
      <div className="image-grid">
        {visibleItems.map((s) => (
          <article className="image-card" key={s.id}>
            <div className="image-wrap">
              <img src={s.cloudinary_url} alt={s.alt_text} />
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  await updateMedia(s.id, new FormData(e.currentTarget));
                  await refresh();
                  setNotice("Media updated.");
                } catch (reason) {
                  setNotice(reason instanceof Error ? reason.message : "Update failed.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label className="field mt-3">
                Title
                <input name="title" defaultValue={s.title} />
              </label>
              <label className="field mt-3">
                Alternative text
                <input name="alt_text" defaultValue={s.alt_text} />
              </label>
              <label className="field mt-3">
                Order
                <input name="display_order" type="number" defaultValue={s.display_order} />
              </label>
              <label className="field mt-3">
                <input name="is_active" type="checkbox" defaultChecked={s.is_active} /> Visible
              </label>
              <label className="field mt-3">
                Replace image
                <input name="image" type="file" accept="image/jpeg,image/png,image/webp" />
              </label>
              <Button type="submit" size="sm" disabled={busy}>
                Save changes
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="ml-2"
                disabled={busy}
                onClick={async () => {
                  if (!confirm("Delete this image permanently? Any page that uses it will show an empty space. To change it, use Replace image instead.")) return;
                  setBusy(true);
                  try {
                    await deleteMedia(s.id);
                    await refresh();
                  } catch (reason) {
                    setNotice(reason instanceof Error ? reason.message : "Delete failed.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Delete image
              </Button>
            </form>
          </article>
        ))}
      </div>
      {visibleItems.length === 0 && (
        <div className="empty-state">
          <h2>No images in this section.</h2>
          <p>Choose All sections or upload an image using the section above.</p>
        </div>
      )}
    </>
  );
}
export function AdminPage({ module }: { module: AdminModule }) {
  const navigate = useNavigate();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!getAdminSession()) {
      navigate({ to: "/admin/login", replace: true });
      return;
    }
    setAllowed(true);
  }, [navigate]);

  if (!allowed) return null;

  return (
    <AdminLayout module={module}>
      <div className="admin-heading">
        <div>
          <div className="eyebrow text-primary mb-3">Lakshmi Durga Interiors</div>
          <h1>
            {module === "dashboard"
              ? "Your studio, at a glance."
              : module === "services"
                ? "Services & Products"
                : titleCase(module)}
          </h1>
          <p>
            {module === "dashboard"
              ? "A clear view of your conversations, projects and next steps."
              : module === "services"
                ? "Manage the services and products displayed on the public website."
                : "Everything here is saved to the studio database."}
          </p>
        </div>
        {module === "dashboard" && (
          <Button asChild>
            <Link to="/admin/enquiries">
              View enquiries
            </Link>
          </Button>
        )}
      </div>
      {module === "dashboard" ? (
        <Dashboard />
      ) : module === "leads" ? (
        <LeadBoard />
      ) : module === "quotations" ? (
        <QuotationBuilder />
      ) : module === "designs" ? (
        <DesignsWorkspace />
      ) : module === "services" ? (
        <div className="space-y-10">
          <ServicesEditor />
          <ProductsEditor />
        </div>
      ) : module === "gallery" ? (
        <MediaManager />
      ) : module === "integrations" ? (
        <Integrations />
      ) : module === "employees" ? (
        <Employees />
      ) : module === "cms" ? (
        <div className="space-y-10">
          <CompanySectionsEditor />
          <HomeContentEditor />
        </div>
      ) : module === "settings" ? (
        <SettingsManager />
      ) : module === "reports" ? (
        <Reports />
      ) : module === "testimonials" ? (
        <Testimonials />
      ) : module === "audit-logs" ? (
        <AuditLogs />
      ) : (
        <RecordTable module={module} />
      )}
    </AdminLayout>
  );
}

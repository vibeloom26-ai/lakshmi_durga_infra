import { describe, it, expect } from "vitest";
import { approveVersion, quotationTotal } from "./api";
import { company, services } from "./data";
import { cloudImage, managedImage, type MediaItem } from "./media";
import { csvCell, reference, whatsappUrl } from "./workspace";
describe("Company rules", () => {
  it("uses the catalogue company phone", () => expect(company.phone).toBe("9948597692"));
  it("includes all twelve brief services", () =>
    expect(services.map((s) => s.name)).toEqual([
      "Artificial Grass Walls",
      "Vertical Gardens",
      "3D Wallpapers",
      "Customised Wallpapers",
      "Wooden Flooring",
      "Vinyl Flooring",
      "Window Blinds",
      "PVC Ceilings",
      "Profile Doors",
      "Modular Kitchens",
      "Cupboards",
      "Interior Decoration",
    ]));
  it("requires explicit customer approval", () =>
    expect(() => approveVersion(2, "Customer", false)).toThrow());
  it("requires a customer identity", () => expect(() => approveVersion(2, "", true)).toThrow());
  it("associates approval with a specific version", () =>
    expect(approveVersion(3, "Customer", true).version).toBe(3));
  it("calculates quantity, labour, extras, discount and configurable tax", () =>
    expect(quotationTotal([{ quantity: 2, rate: 100, labour: 50 }], 10, 20, 10)).toEqual({
      subtotal: 260,
      tax: 24,
      total: 264,
    }));
  it("does not assume material rates or tax", () =>
    expect(quotationTotal([{ quantity: 1, rate: 0, labour: 0 }], 0, 0, 0).total).toBe(0));
});
describe("Images", () => {
  const stable = "https://res.cloudinary.com/dhosjpop2/image/upload/f_auto,q_auto/lakshmi-durga/clients/apcpdcl";
  const saved = (id: string) =>
    [{ source_path: "/images/clients/apcpdcl.jpg", cloudinary_public_id: id, cloudinary_url: "https://res.cloudinary.com/x/image/upload/v1/new.jpg" }] as MediaItem[];
  it("serves site pictures from Cloudinary", () => expect(cloudImage("/images/clients/apcpdcl.jpg")).toBe(stable));
  it("leaves drawings, walkthrough frames and full links alone", () => {
    for (const path of ["/images/blueprints/apcpdcl.json", "/walkthrough/repair/0.webp", "https://example.com/a.jpg"])
      expect(cloudImage(path)).toBe(path);
  });
  it("uses a picture replaced in the admin panel", () => {
    expect(managedImage("/images/clients/apcpdcl.jpg", saved("lakshmi-durga/clients/new"))).toContain("/v1/new.jpg");
    expect(managedImage("/images/clients/apcpdcl.jpg", saved("lakshmi-durga/clients/apcpdcl"))).toBe(stable);
  });
});
describe("Workspace helpers", () => {
  it("keeps exported text from running as a spreadsheet formula", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell("Rao, A")).toBe('"Rao, A"');
  });
  it("adds the country code to ten-digit numbers", () =>
    expect(whatsappUrl("99485 97692", "Hi")).toBe("https://wa.me/919948597692?text=Hi"));
  it("makes short references", () => expect(reference("leads", "ab12cd34")).toBe("LEAD-AB12CD"));
});

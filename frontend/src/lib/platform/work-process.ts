/** The six steps of the "How we work" section. Edit titles and wording here. */
export const workProcess = [
  { icon: "consult", title: "Consultation", text: "We discuss your space, the scope of work and the finish you have in mind." },
  { icon: "measure", title: "Site Measurement", text: "Our team visits the site and records accurate measurements." },
  { icon: "design", title: "Design & Material Selection", text: "We finalise the design and help you choose materials and finishes." },
  { icon: "fabricate", title: "Fabrication", text: "Frames, panels and components are fabricated to the agreed details." },
  { icon: "install", title: "Installation", text: "Our installation team fits and finishes the work on site." },
  { icon: "handover", title: "Handover", text: "We walk through the completed work with you and hand it over." },
] as const;
export type WorkStepIcon = (typeof workProcess)[number]["icon"];

export const routes = {
  home: "/",
  explore: "/explore",
  skills: "/skills",
  highlights: "/highlights",
  highlight: (slug: string) => `/highlights/${slug}`,
  organise: "/organise",
  organiseNew: "/organise/new",
  howItWorks: "/#how-it-works",
  join: "/join",
  signIn: "/sign-in",
  forgot: "/forgot",
  me: "/me",
  terms: "/terms",
  privacy: "/privacy",
  guidelines: "/community-guidelines",
  professional: "/professional-volunteering-policy",
  disclaimer: "/participation-disclaimer",
  event: (slug: string) => `/events/${slug}`,
  manage: (slug: string) => `/events/${slug}/manage`,
  chat: (slug: string) => `/events/${slug}/chat`,
  profile: (handle: string) => `/@${handle}`,
  certificate: (id: string) => `/certificates/${id}`,
};

export const causes = {
  environment: { emoji: "🌱", color: "#1f9d55" },
  education: { emoji: "📚", color: "#2f6feb" },
  health: { emoji: "🩺", color: "#e0336e" },
  animals: { emoji: "🐾", color: "#b7791f" },
  disaster: { emoji: "⛑️", color: "#e4572e" },
  elderly: { emoji: "👵", color: "#7c5cdb" },
  womenChildren: { emoji: "👧", color: "#d6409f" },
  hunger: { emoji: "🍲", color: "#c98a00" },
  civic: { emoji: "🏙️", color: "#0f9aa8" },
  skills: { emoji: "🎓", color: "#4b57d1" },
  other: { emoji: "✨", color: "#64607a" },
} as const;
export type Cause = keyof typeof causes;
export const causeKeys = Object.keys(causes) as Cause[];
export const isCause = (v: unknown): v is Cause => typeof v === "string" && Object.hasOwn(causes, v);

export const skillFields = {
  health: "🩺",
  legal: "⚖️",
  education: "📚",
  tech: "💻",
  finance: "🧾",
  mind: "🧠",
  careers: "🧭",
  creative: "🎨",
  other: "➕",
} as const;
export type SkillField = keyof typeof skillFields;
export const skillKeys = Object.keys(skillFields) as SkillField[];
export const isSkill = (v: unknown): v is SkillField => typeof v === "string" && Object.hasOwn(skillFields, v);

export const orgTypes = ["ngo", "club", "school", "company", "informal", "other"] as const;

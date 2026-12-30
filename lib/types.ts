import type { Cause, SkillField } from "./constants";
import type { Place } from "./places";

export type ProfileKind = "person" | "org" | "pro";
export type JoinStatus = "parent" | "pending" | "going" | "waitlist" | "declined";
export type Host = { handle: string; name: string; kind: ProfileKind; verified: boolean };

export type Post = {
  slug: string;
  title: string;
  summary: string;
  tasks: string[];
  bring: string[];
  cause: Cause;
  causeOther?: string;
  kind: "event" | "campaign";
  mode: "venue" | "area" | "online";
  skill?: SkillField;
  skillOther?: string;
  host: Host;
  place: string;
  city?: string;
  country?: string;
  lat?: number;
  lng?: number;
  area?: Pick<Place, "name" | "type" | "country" | "within">;
  when: string;
  duration: string;
  going: number;
  needed: number;
  max: number;
  age: "all" | "guardian" | "16" | "18";
  approval: "auto" | "manual";
  image?: string;
  imageAlt?: string;
  photo?: string;
  comments: number;
  status: "live" | "cancelled" | "wrapped" | "hidden";
  mine?: JoinStatus;
  /** One of the made-up samples, labelled "Demo". */
  demo?: boolean;
};

export type Profile = {
  handle: string;
  name: string;
  kind: ProfileKind;
  verified: boolean;
  city: string;
  bio: string;
  causes: Cause[];
  field?: SkillField;
  profession?: string;
  demo?: boolean;
};

export type Session = {
  slug: string;
  title: string;
  field: SkillField;
  when: string;
  length: string;
  slots: number;
  slotsLeft: number;
  languages: string[];
  pro: { handle: string; name: string; profession: string };
  mine?: "requested" | "confirmed" | "declined" | "done";
  demo?: boolean;
};

export type Highlight = {
  slug: string;
  line: string;
  title: string;
  summary: string;
  achievements: string[];
  cause: Cause;
  city: string;
  hoursAgo: number;
  showedUp: number;
  hoursGiven: number;
  image?: string;
  photo?: string;
  host: Host;
  demo?: boolean;
};

export type Comment = { id: string; handle: string; text: string; fromHost: boolean; mine: boolean };
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; signIn?: boolean; fields?: Record<string, string> };

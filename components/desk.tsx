"use client";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { signOut } from "@/actions/auth";
import { askToVerify, deleteAccount, offerSession, saveProfile } from "@/actions/club";
import { decideAsParent, pinVenue, wrapUp } from "@/actions/posts";
import { causeKeys, causes, routes, skillFields, skillKeys } from "@/lib/constants";
import type { Result } from "@/lib/types";
import { FileButton, inputClass, Select, TextArea, TextField, upload } from "./fields";
import { locateNow, useProblem, offline } from "./hooks";
import { toast } from "./toaster";
import { buttonClass, ButtonLink, type ButtonLook } from "./ui";

const small = "px-4 py-2 text-sm";
export const smallOutline = "rounded-full border-2 border-ink px-4 py-1.5 font-semibold text-ink transition-colors hover:bg-ink hover:text-paper disabled:opacity-60";

/** A button that runs one server action. With `sure`, it asks once more before running. */
export function Act({ run, children, done, sure, look = "primary", go }: { run: () => Promise<Result<object>>; children: ReactNode; done?: string; sure?: string; look?: ButtonLook; go?: string }) {
  const problem = useProblem();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(false);
  const click = async () => {
    if (sure && !asked) return setAsked(true);
    setBusy(true);
    const r = await run().catch(() => ({ ok: false as const, error: "That didn't go through. Check your connection and try again." }));
    setBusy(false);
    setAsked(false);
    if (!r.ok) return problem(r);
    if (done) toast(done);
    if (go) router.push(go);
    router.refresh();
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <button type="button" disabled={busy} onClick={click} className={`${buttonClass(asked ? "dark" : look, small)} disabled:opacity-60`}>{asked ? sure : children}</button>
      {asked && <button type="button" onClick={() => setAsked(false)} className={buttonClass("quiet", small)}>No, go back</button>}
    </span>
  );
}

/** One text box and one button, sent to one server action. */
export function OneField({ run, label, hint, button, done, start = "", type = "text", placeholder, hideLabel, clear }: {
  run: (value: string) => Promise<Result<object>>; label: string; hint?: string; button: string; done: string; start?: string; type?: string; placeholder?: string; hideLabel?: boolean; clear?: boolean;
}) {
  const id = useId();
  const problem = useProblem();
  const router = useRouter();
  const [value, setValue] = useState(start);
  const [busy, setBusy] = useState(false);
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await run(value).catch(() => ({ ok: false as const, error: "That didn't go through. Check your connection and try again." }));
        setBusy(false);
        if (!r.ok) return problem(r);
        toast(done);
        if (clear) setValue("");
        router.refresh();
      }}
    >
      <label htmlFor={id} className={hideLabel ? "sr-only" : "block font-semibold text-ink"}>{label}</label>
      <div className="mt-1.5 flex items-center gap-2">
        <input id={id} type={type} step={type === "number" ? "any" : undefined} value={value} placeholder={placeholder} autoComplete="off" autoCapitalize="none" onChange={(e) => setValue(e.target.value)} className={`${inputClass} min-w-0 ${type === "number" ? "max-w-24 px-3 py-1.5" : ""}`} />
        <button type="submit" disabled={busy} className={`${smallOutline} shrink-0`}>{button}</button>
      </div>
      {hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
    </form>
  );
}

export function SignOut() {
  const router = useRouter();
  return <button type="button" onClick={async () => { await signOut().catch(() => {}); router.push("/"); router.refresh(); }} className={buttonClass("outline")}>Sign out</button>;
}
export const PrintButton = () => <button type="button" onClick={() => window.print()} className={buttonClass("outline")}>Print or save as PDF</button>;

export function PinVenue({ slug, pinned }: { slug: string; pinned: boolean }) {
  const [busy, setBusy] = useState(false);
  const problem = useProblem();
  const router = useRouter();
  return (
    <button
      type="button" disabled={busy} className={smallOutline}
      onClick={async () => {
        setBusy(true);
        const at = await locateNow().catch(() => null);
        const r = at ? await pinVenue(slug, at).catch(() => offline) : { ok: false as const, error: "We couldn't get your location. Turn it on and try again." };
        setBusy(false);
        if (!r.ok) return problem(r);
        toast("Venue pinned. Volunteers now check in within 1 km of here.");
        router.refresh();
      }}
    >
      {busy ? "Finding you…" : pinned ? "Move the pin to where I am" : "I'm at the venue, pin it"}
    </button>
  );
}

export function WrapUp({ slug }: { slug: string }) {
  const router = useRouter();
  const problem = useProblem();
  const [f, setF] = useState({ line: "", summary: "", done: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  return (
    <form
      noValidate className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await wrapUp(slug, f.line, f.summary, f.done).catch(() => offline);
        setBusy(false);
        if (!r.ok) return r.fields ? setErrors(r.fields) : problem(r);
        toast("Wrapped up. It's now in Highlights.");
        router.refresh();
      }}
    >
      <TextField label="What did you get done?" hint="A few words for the Highlights strip, like “collected 118 units of blood”." maxLength={90} value={f.line} error={errors.line} onChange={(e) => setF({ ...f, line: e.target.value })} />
      <TextArea label="How it went" hint="A sentence or two. Leave it empty to use your post's description." maxLength={400} value={f.summary} onChange={(summary) => setF({ ...f, summary })} />
      <TextArea label="Results" hint="One on each line." maxLength={1000} value={f.done} error={errors.done} onChange={(done) => setF({ ...f, done })} />
      <button type="submit" disabled={busy} className={buttonClass()}>Wrap it up</button>
    </form>
  );
}

export function ProfileForm({ kind, start }: { kind: string; start: { name: string; city: string; bio: string; causes: string[]; darpan: string | null; profession: string | null } }) {
  const cause = useTranslations("causes");
  const join = useTranslations("join");
  const problem = useProblem();
  const router = useRouter();
  const [f, setF] = useState({ ...start, darpan: start.darpan ?? "", profession: start.profession ?? "" });
  const [busy, setBusy] = useState(false);
  return (
    <form
      noValidate className="space-y-5"
      onSubmit={async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        const r = await saveProfile(f).catch(() => offline);
        setBusy(false);
        if (!r.ok) return problem(r);
        toast("Profile saved.");
        router.refresh();
      }}
    >
      <TextField label={join(kind === "org" ? "orgName" : "name")} value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <TextField label={join("city")} value={f.city} maxLength={80} onChange={(e) => setF({ ...f, city: e.target.value })} />
      {kind === "pro" && <TextField label={join("skill.profession")} value={f.profession} maxLength={120} hint="If you're verified, changing this means we check it again." onChange={(e) => setF({ ...f, profession: e.target.value })} />}
      {kind === "org" && <TextField label={join("darpan")} value={f.darpan} maxLength={40} onChange={(e) => setF({ ...f, darpan: e.target.value })} />}
      <TextArea label="About you" hint="A line or two that shows on your profile." maxLength={300} value={f.bio} onChange={(bio) => setF({ ...f, bio })} />
      <fieldset>
        <legend className="font-semibold text-ink">Causes you care about</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {causeKeys.map((c) => (
            <label key={c} className="cursor-pointer rounded-full border-2 border-line px-3.5 py-1.5 text-ink transition-colors hover:border-ink has-checked:border-ink has-checked:bg-brand-soft has-focus-visible:outline-3 has-focus-visible:outline-brand">
              <input type="checkbox" className="sr-only" checked={f.causes.includes(c)} onChange={() => setF({ ...f, causes: f.causes.includes(c) ? f.causes.filter((x) => x !== c) : [...f.causes, c] })} />
              <span aria-hidden="true">{causes[c].emoji} </span>{cause(c)}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" disabled={busy} className={buttonClass()}>Save</button>
    </form>
  );
}

export function DeleteAccount({ hasPassword, handle }: { hasPassword: boolean; handle: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="font-semibold text-red-700 underline underline-offset-4">Delete your account</button>;
  return (
    <form
      noValidate className="max-w-md space-y-4 rounded-3xl border-2 border-red-700 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await deleteAccount(value).catch(() => offline);
        if (!r.ok) return setError(r.error);
        toast("Your account has been deleted.");
        router.push("/");
        router.refresh();
      }}
    >
      <p className="text-ink">This removes your profile, posts, hours and certificates for good. It can&apos;t be undone.</p>
      <TextField label={hasPassword ? "Your password" : `Type ${handle} to confirm`} type={hasPassword ? "password" : "text"} autoComplete={hasPassword ? "current-password" : "off"} value={value} onChange={(e) => setValue(e.target.value)} error={error} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={buttonClass("dark")}>Delete for good</button>
        <button type="button" onClick={() => setOpen(false)} className={buttonClass("quiet")}>Keep it</button>
      </div>
    </form>
  );
}

export function VerifyForm({ kind }: { kind: string }) {
  const problem = useProblem();
  const router = useRouter();
  const [file, setFile] = useState<{ id: string; name: string } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      noValidate className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await askToVerify(note, file?.id ?? null).catch(() => offline);
        setBusy(false);
        if (!r.ok) return problem(r);
        toast("Sent. A person on our team will check it.");
        router.refresh();
      }}
    >
      <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-mist px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{kind === "pro" ? "Your registration or licence" : "Your registration certificate"}</p>
          <p className="truncate text-sm text-muted">{file ? `✓ ${file.name}` : "A photo or PDF, up to 3 MB. We delete it once we've decided."}</p>
        </div>
        <FileButton
          accept="image/*,application/pdf" busy={busy} className={smallOutline}
          onFile={async (f) => {
            setBusy(true);
            const id = await upload(f, "credential");
            setBusy(false);
            if (id) setFile({ id, name: f.name });
          }}
        >
          {file ? "Change" : "Choose a file"}
        </FileButton>
      </div>
      <TextArea label="Anything we should know?" hint="For example, your registration number and the council that issued it." maxLength={500} value={note} onChange={setNote} />
      <button type="submit" disabled={busy || !file} className={`${buttonClass()} disabled:opacity-50`}>Send for checking</button>
    </form>
  );
}

const blank = { title: "", field: "health", when: "", length: "", slots: "5", languages: "English, Hindi" };
export function SessionForm({ field }: { field: string }) {
  const name = useTranslations("skillFields");
  const problem = useProblem();
  const router = useRouter();
  const [f, setF] = useState({ ...blank, field });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const text = (k: Exclude<keyof typeof blank, "field">) => ({ value: f[k], error: errors[k], onChange: (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: "" }); } });
  return (
    <form
      noValidate className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await offerSession({ ...f, slots: Number(f.slots) }).catch(() => offline);
        setBusy(false);
        if (!r.ok) return r.fields ? setErrors(r.fields) : problem(r);
        toast("Your session is open for requests.");
        setF({ ...blank, field });
        router.refresh();
      }}
    >
      <TextField label="What can you help with?" placeholder="Tenant and consumer rights: know your options" maxLength={80} {...text("title")} />
      <Select label="Field" value={f.field} onChange={(v) => setF({ ...f, field: v })} options={skillKeys.map((k) => ({ value: k, label: `${skillFields[k]} ${name(`${k}.name`)}` }))} />
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <TextField label="When" placeholder="Saturdays, 5 to 7 pm" maxLength={80} {...text("when")} />
        <TextField label="How long" placeholder="20 minutes each" maxLength={60} {...text("length")} />
        <TextField label="Slots" type="number" inputMode="numeric" min={1} max={200} {...text("slots")} />
        <TextField label="Languages" hint="Separate them with commas." maxLength={120} {...text("languages")} />
      </div>
      <button type="submit" disabled={busy} className={buttonClass()}>Open the session</button>
    </form>
  );
}

export function ParentDecision({ id, name }: { id: string; name: string }) {
  const [said, setSaid] = useState<{ yes: boolean; status: string | null } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const decide = async (yes: boolean) => {
    setBusy(true);
    const r = await decideAsParent(id, yes).catch(() => offline);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setSaid({ yes, status: r.status });
  };
  if (said)
    return (
      <div role="status">
        <p className="text-xl font-bold text-ink">
          {!said.yes ? `Thanks. We've told ${name} it's a no this time.` : said.status === "going" ? `Done. ${name} is in.` : said.status === "waitlist" ? `Approved. It's full, so ${name} is on the waiting list.` : said.status === "pending" ? "Approved. The organiser will confirm next." : "This event has already wrapped up, so nobody was signed up."}
        </p>
        <ButtonLink href={routes.explore} look="outline" className="mt-5">Look around the Club</ButtonLink>
      </div>
    );
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={() => decide(true)} className={buttonClass()}>Yes, {name} can go</button>
        <button type="button" disabled={busy} onClick={() => decide(false)} className={buttonClass("outline")}>Not this time</button>
      </div>
      {error && <p role="alert" className="mt-4 font-semibold text-red-700">{error}</p>}
    </div>
  );
}

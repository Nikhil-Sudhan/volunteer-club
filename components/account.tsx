"use client";
import { offline } from "@/components/hooks";
import Link from "@/components/link";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { finishReset, googleSignIn, handleTaken, requestReset, resendCode, sendParentCode, signIn, startSignup, verifySignup } from "@/actions/auth";
import { orgTypes, routes, skillFields, skillKeys } from "@/lib/constants";
import type { Result } from "@/lib/types";
import { ageFrom, cleanHandle, handleProblem, isEmail } from "@/lib/validate";
import { Check, PasswordField, RadioCards, Select, TextField } from "./fields";
import { toast } from "./toaster";
import { buttonClass, ButtonLink } from "./ui";

const orDivider = "flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line";
const textLink = "font-semibold text-ink underline underline-offset-4";

function GoogleButton({ label, next }: { label: string; next: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const { googleToken } = await import("@/lib/firebase");
      const token = await googleToken();
      if (!token) return;
      const r = await googleSignIn(token).catch(() => offline);
      if (!r.ok) return toast(r.error);
      if (r.step === "in") router.push(next ?? routes.me);
      else router.push(`${routes.join}?google=1${next ? `&next=${encodeURIComponent(next)}` : ""}`);
      router.refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : offline.error);
    } finally {
      setBusy(false);
    }
  };
  return <button type="button" onClick={go} disabled={busy} className={`${buttonClass("outline", "w-full")} disabled:opacity-60`}>{label}</button>;
}

function CodeField({ value, onChange, label, error }: { value: string; onChange: (v: string) => void; label: string; error?: string }) {
  return (
    <TextField
      label={label} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} error={error}
      className="max-w-56 [&_input]:text-center [&_input]:text-2xl [&_input]:font-bold [&_input]:tracking-[0.4em]"
    />
  );
}
const ShownCode = ({ children }: { children: ReactNode }) => <p className="rounded-r-2xl border-l-4 border-brand bg-brand-soft px-4 py-3 text-ink">{children}</p>;

const blank = {
  name: "", orgName: "", orgType: "ngo", orgTypeOther: "", skillOn: false, skillField: "health", skillOther: "", profession: "", username: "", email: "", password: "",
  dob: "", city: "", darpan: "", parentEmail: "", code: "", adult: false, agree: false, truth: false,
};
type Form = typeof blank;
type Step = "choose" | "details" | "parent" | "code" | "under12";

export function JoinFlow({ as, next, google }: { as: string | null; next: string | null; google: { email: string; name: string } | null }) {
  const t = useTranslations("join");
  const fieldName = useTranslations("skillFields");
  const router = useRouter();
  const direct = !!as;
  const [step, setStep] = useState<Step>(direct ? "details" : "choose");
  const [kind, setKind] = useState<"person" | "org">(as === "org" ? "org" : "person");
  const [f, setF] = useState<Form>({ ...blank, skillOn: as === "pro", name: google?.name ?? "", email: google?.email ?? "" });
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [minor, setMinor] = useState(false);
  const [id, setId] = useState("");
  const [shown, setShown] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [taken, setTaken] = useState<string | null>(null);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setF((old) => ({ ...old, [key]: value }));
    const e = key === "truth" ? "agree" : key;
    setErrors((old) => (old[e] ? { ...old, [e]: undefined } : old));
  };
  const field = (key: "name" | "orgName" | "orgTypeOther" | "profession" | "skillOther" | "email" | "password" | "dob" | "city" | "darpan" | "parentEmail") => ({
    value: f[key], onChange: (e: { target: { value: string } }) => set(key, e.target.value), error: errors[key],
  });
  const handle = cleanHandle(f.username);
  const problem = handle ? (handleProblem(handle) ?? (taken === handle ? "taken" : null)) : null;
  useEffect(() => {
    if (!handle || handleProblem(handle)) return;
    let stale = false;
    const timer = setTimeout(() => handleTaken(handle).then((is) => !stale && is && setTaken(handle)).catch(() => {}), 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [handle]);
  const go = (s: Step) => {
    setStep(s);
    window.scrollTo({ top: 0 });
  };
  const failed = (r: Extract<Result, { ok: false }>) => {
    if (r.fields) setErrors(r.fields);
    toast(r.error);
  };
  const welcome = () => {
    toast(t("welcome"));
    router.push(next ?? routes.me);
    router.refresh();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (kind === "org" && !f.orgName.trim()) bad.orgName = t("errors.orgName");
    if (!f.name.trim()) bad.name = t("errors.name");
    if (!handle) bad.username = t("usernameProblems.short");
    else if (problem) bad.username = t(`usernameProblems.${problem}`);
    if (!isEmail(f.email)) bad.email = t("errors.email");
    if (!google && f.password.length < 8) bad.password = t("errors.password");
    if (!f.city.trim()) bad.city = t("errors.city");
    const age = kind === "person" ? ageFrom(f.dob) : null;
    if (kind === "person" && (age === null || age < 0 || age > 120)) bad.dob = t("errors.dob");
    if (kind === "org" && !f.adult) bad.adult = t("errors.adult");
    if (kind === "org" && f.orgType === "other" && !f.orgTypeOther.trim()) bad.orgTypeOther = t("errors.other");
    if (kind === "person" && f.skillOn) {
      if (!f.profession.trim()) bad.profession = t("errors.profession");
      if (f.skillField === "other" && !f.skillOther.trim()) bad.skillOther = t("errors.other");
    }
    if (!f.agree || !f.truth) bad.agree = t("errors.agree");
    setErrors(bad);
    if (Object.keys(bad).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
      return;
    }
    if (age !== null && age < 12) return go("under12");
    setBusy(true);
    const { parentEmail: _p, code: _c, ...rest } = f;
    const r = await startSignup({ ...rest, kind }).catch(() => offline);
    setBusy(false);
    if (!r.ok) return failed(r);
    if (r.step === "done") return welcome();
    setMinor(r.step === "parent");
    setId(r.id ?? "");
    setShown(r.shownCode ?? null);
    go(r.step);
  };
  const askParent = async (e: FormEvent) => {
    e.preventDefault();
    if (!isEmail(f.parentEmail) || f.parentEmail.trim().toLowerCase() === f.email.trim().toLowerCase()) return setErrors({ parentEmail: t("errors.parentEmail") });
    setErrors({});
    setBusy(true);
    const r = await sendParentCode(id, f.parentEmail).catch(() => offline);
    setBusy(false);
    if (!r.ok) return failed(r);
    setShown(r.shownCode ?? null);
    set("code", "");
    go("code");
  };
  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await verifySignup(id, f.code).catch(() => offline);
    setBusy(false);
    if (!r.ok) return setErrors({ code: r.error });
    welcome();
  };
  const back = (to: Step) => <button type="button" onClick={() => go(to)} className={buttonClass("quiet")}>{t("back")}</button>;
  const h1 = "text-5xl display text-ink sm:text-6xl";

  if (step === "under12")
    return (
      <div>
        <h1 className={h1}>{t("under12.title")}</h1>
        <p className="mt-5 text-xl text-muted">{t("under12.body")}</p>
        <ButtonLink href={routes.explore} className="mt-8">{t("under12.cta")}</ButtonLink>
      </div>
    );
  if (step === "parent")
    return (
      <form onSubmit={askParent} noValidate className="space-y-6">
        <div>
          <h1 className={h1}>{t("parent.title")}</h1>
          <p className="mt-5 text-lg text-muted">{t("parent.body")}</p>
        </div>
        <TextField label={t("parent.email")} type="email" autoComplete="off" inputMode="email" {...field("parentEmail")} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className={buttonClass()}>{t("parent.send")}</button>
          {back("details")}
        </div>
      </form>
    );
  if (step === "code")
    return (
      <form onSubmit={verify} noValidate className="space-y-6">
        <div>
          <h1 className={h1}>{t("code.title")}</h1>
          <p className="mt-5 text-lg text-muted">{minor ? t("code.parentBody", { email: f.parentEmail.trim() }) : t("code.body", { email: f.email.trim() })}</p>
        </div>
        <CodeField label={t("code.label")} value={f.code} onChange={(v) => set("code", v)} error={errors.code} />
        {shown && <ShownCode>{t("code.shown", { code: shown })}</ShownCode>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy || f.code.length < 6} className={`${buttonClass()} disabled:opacity-50`}>{t("code.verify")}</button>
          {back(minor ? "parent" : "details")}
          <button
            type="button" className={buttonClass("quiet")}
            onClick={async () => {
              const r = await resendCode(id).catch(() => offline);
              if (!r.ok) return toast(r.error);
              setShown(r.shownCode ?? null);
              setErrors({});
              toast("New code sent.");
            }}
          >
            {t("code.resend")}
          </button>
        </div>
      </form>
    );
  return (
    <div>
      <h1 className="text-6xl display text-ink sm:text-7xl">{t("title")}</h1>
      <p className="mt-4 text-xl text-muted">{t("lede")}</p>
      {step === "choose" ? (
        <div className="mt-8 space-y-6">
          <RadioCards
            legend={t("as.legend")} name="kind" value={kind} onChange={setKind}
            options={[
              { value: "person", emoji: "🙋", title: t("as.person.title"), body: t("as.person.body") },
              { value: "org", emoji: "🏛️", title: t("as.org.title"), body: t("as.org.body") },
            ]}
          />
          <p className="text-muted">{t("both")}</p>
          <button type="button" onClick={() => go("details")} className={buttonClass()}>{t("continue")}</button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-8 space-y-5">
          {google ? (
            <ShownCode>{t("googleReady", { email: google.email })}</ShownCode>
          ) : (
            <>
              <GoogleButton label={t("google")} next={next} />
              <p className={orDivider}>{t("or")}</p>
            </>
          )}
          {kind === "org" && (
            <>
              <TextField label={t("orgName")} autoComplete="organization" {...field("orgName")} />
              <Select label={t("orgType")} value={f.orgType} onChange={(v) => set("orgType", v)} options={orgTypes.map((o) => ({ value: o, label: t(`orgTypes.${o}`) }))} />
              {f.orgType === "other" && <TextField label={t("orgTypeOther")} {...field("orgTypeOther")} />}
            </>
          )}
          <TextField label={t(kind === "org" ? "contact" : "name")} autoComplete="name" {...field("name")} />
          <TextField
            label={t("username")} prefix="@" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={30} value={f.username} onChange={(e) => set("username", cleanHandle(e.target.value))}
            hint={handle && !problem ? <span className="font-semibold text-green-800">✓ {t("usernameOk", { name: handle })}</span> : t("usernameHint")}
            error={handle.length >= 3 && problem ? t(`usernameProblems.${problem}`) : errors.username}
          />
          {!google && (
            <>
              <TextField label={t("email")} type="email" inputMode="email" autoComplete="email" {...field("email")} />
              <PasswordField label={t("password")} autoComplete="new-password" hint={t("passwordHint")} labels={{ show: t("show"), hide: t("hide") }} {...field("password")} />
            </>
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            {kind === "person" && <TextField label={t("dob")} type="date" autoComplete="bday" hint={t("dobHint")} {...field("dob")} />}
            <TextField label={t("city")} autoComplete="address-level2" {...field("city")} />
            {kind === "org" && <TextField label={t("darpan")} hint={t("darpanHint")} {...field("darpan")} />}
          </div>
          {kind === "person" && (
            <div className="rounded-3xl bg-skill-soft p-5">
              <Check checked={f.skillOn} onChange={(v) => set("skillOn", v)}>
                <span className="font-bold">{t("skill.toggle")}</span>
                <span className="mt-0.5 block text-sm text-muted">{t("skill.hint")}</span>
              </Check>
              {f.skillOn && (
                <div className="mt-4 grid items-start gap-5 sm:grid-cols-2">
                  <Select label={t("skill.field")} value={f.skillField} onChange={(v) => set("skillField", v)} options={skillKeys.map((k) => ({ value: k, label: `${skillFields[k]} ${fieldName(`${k}.name`)}` }))} />
                  <TextField label={t("skill.profession")} placeholder={t("skill.professionPlaceholder")} {...field("profession")} />
                  {f.skillField === "other" && <TextField label={t("skill.other")} {...field("skillOther")} />}
                </div>
              )}
            </div>
          )}
          <div className="space-y-3 pt-2">
            {kind === "org" && <Check checked={f.adult} onChange={(v) => set("adult", v)} error={errors.adult}>{t("adult")}</Check>}
            <Check checked={f.truth} onChange={(v) => set("truth", v)}>{t("truth")}</Check>
            <Check checked={f.agree} onChange={(v) => set("agree", v)} error={errors.agree}>
              {t.rich("agree", {
                terms: (c) => <Link href={routes.terms} target="_blank" className="font-semibold underline underline-offset-4">{c}</Link>,
                privacy: (c) => <Link href={routes.privacy} target="_blank" className="font-semibold underline underline-offset-4">{c}</Link>,
              })}
            </Check>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="submit" disabled={busy} className={`${buttonClass()} disabled:opacity-60`}>{t("submit")}</button>
            {!direct && back("choose")}
          </div>
        </form>
      )}
      <p className="mt-8 text-muted">
        {t("haveAccount")} <Link href={next ? `${routes.signIn}?next=${encodeURIComponent(next)}` : routes.signIn} className={textLink}>{t("signIn")}</Link>
      </p>
    </div>
  );
}

export function SignInForm({ next }: { next: string | null }) {
  const t = useTranslations("signIn");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <h1 className="text-6xl display text-ink sm:text-7xl">{t("title")}</h1>
      <p className="mt-4 text-xl text-muted">{t("lede")}</p>
      <form
        noValidate className="mt-8 space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const bad = { ...(!isEmail(email) && { email: t("errors.email") }), ...(!password && { password: t("errors.password") }) };
          setErrors(bad);
          if (Object.keys(bad).length) return;
          setBusy(true);
          const r = await signIn(email, password).catch(() => offline);
          setBusy(false);
          if (!r.ok) return setErrors({ password: r.error });
          router.push(next ?? routes.me);
          router.refresh();
        }}
      >
        <GoogleButton label={t("google")} next={next} />
        <p className={orDivider}>{t("or")}</p>
        <TextField label={t("email")} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <TextField label={t("password")} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-2">
          <button type="submit" disabled={busy} className={`${buttonClass()} disabled:opacity-60`}>{t("submit")}</button>
          <Link href={routes.forgot} className={textLink}>{t("forgot")}</Link>
        </div>
      </form>
      <p className="mt-8 text-muted">
        {t("new")} <Link href={next ? `${routes.join}?next=${encodeURIComponent(next)}` : routes.join} className={textLink}>{t("join")}</Link>
      </p>
    </div>
  );
}

export function ForgotForm() {
  const t = useTranslations("join");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<{ id: string; shownCode?: string } | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<{ email?: string; code?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);
  const h1 = "text-5xl display text-ink sm:text-6xl";
  if (!sent)
    return (
      <form
        noValidate className="space-y-6"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const r = await requestReset(email).catch(() => offline);
          setBusy(false);
          if (!r.ok) return setError({ email: r.error });
          setSent(r);
          setError({});
        }}
      >
        <div>
          <h1 className={h1}>Forgot your password?</h1>
          <p className="mt-5 text-lg text-muted">Enter your email and we'll send you a code to choose a new one.</p>
        </div>
        <TextField label={t("email")} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error.email} />
        <button type="submit" disabled={busy} className={buttonClass()}>Send me a code</button>
      </form>
    );
  return (
    <form
      noValidate className="space-y-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (password.length < 8) return setError({ password: t("errors.password") });
        setBusy(true);
        const r = await finishReset(sent.id, code, password).catch(() => offline);
        setBusy(false);
        if (!r.ok) return setError(r.fields?.password ? { password: r.error } : { code: r.error });
        toast("Password changed. You're signed in.");
        router.push(routes.me);
        router.refresh();
      }}
    >
      <div>
        <h1 className={h1}>{t("code.title")}</h1>
        <p className="mt-5 text-lg text-muted">If {email.trim()} has an account, we've sent it a 6-digit code.</p>
      </div>
      <CodeField label={t("code.label")} value={code} onChange={setCode} error={error.code} />
      {sent.shownCode && <ShownCode>{t("code.shown", { code: sent.shownCode })}</ShownCode>}
      <PasswordField label="New password" autoComplete="new-password" hint={t("passwordHint")} labels={{ show: t("show"), hide: t("hide") }} value={password} onChange={(e) => setPassword(e.target.value)} error={error.password} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className={buttonClass()}>Change my password</button>
        <button type="button" onClick={() => { setSent(null); setCode(""); }} className={buttonClass("quiet")}>{t("back")}</button>
      </div>
    </form>
  );
}

"use client";
import Link from "@/components/link";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { publishPost } from "@/actions/posts";
import { causeKeys, causes, routes, skillFields, skillKeys, type Cause, type SkillField } from "@/lib/constants";
import { areaSizes, checkDraft, type Draft, type DraftErrors } from "@/lib/draft";
import { placeLabel } from "@/lib/places";
import type { Post } from "@/lib/types";
import { lines } from "@/lib/validate";
import { Check, FileButton, RadioCards, Select, TextArea, TextField, upload } from "./fields";
import { useDraft, useProblem } from "./hooks";
import { PlacePicker } from "./place";
import { buttonClass, ButtonLink, PostCard } from "./ui";

const steps = ["type", "basics", "whenWhere", "who", "review"] as const;
const ages = ["all", "guardian", "16", "18"] as const;

export function OrganiseStart() {
  const t = useTranslations("organise");
  const { hasDraft } = useDraft();
  return <ButtonLink href={routes.organiseNew} look="dark" className="px-8 py-5 text-lg">{t(hasDraft ? "resume" : "start")}</ButtonLink>;
}

const day = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" }) : "";
};
const clock = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return Number.isNaN(h) || Number.isNaN(m) ? "" : `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
};

export function OrganiseWizard({ me }: { me: { handle: string; name: string } | null }) {
  const t = useTranslations("wizard");
  const org = useTranslations("organise");
  const causeName = useTranslations("causes");
  const fieldName = useTranslations("skillFields");
  const opp = useTranslations("opp");
  const router = useRouter();
  const problem = useProblem();
  const { draft: d, hasDraft, update, discard } = useDraft();
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [safe, setSafe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photo, setPhoto] = useState<{ file: File; url: string; id?: string } | null>(null);
  const [live, setLive] = useState<string | null>(null);

  const set = (part: Partial<Draft>) => {
    update(part);
    setErrors((old) => {
      const next = { ...old };
      for (const k of Object.keys(part) as (keyof Draft)[]) delete next[k];
      return next;
    });
  };
  const err = (k: keyof DraftErrors) => (errors[k] ? t(`errors.${errors[k]}`) : undefined);
  const text = (k: "causeOther" | "skillOther" | "title" | "date" | "time" | "duration" | "schedule" | "address" | "city" | "areaCentre" | "needed" | "maxPeople") => ({
    value: d[k], onChange: (e: { target: { value: string } }) => set({ [k]: e.target.value }), error: err(k),
  });
  const mode = d.type === "online" ? "online" : d.where;
  const cause = (d.type === "skills" ? "skills" : d.cause) as Cause;
  const campaign = d.type === "campaign";
  const go = (n: number) => {
    setStep(n);
    window.scrollTo({ top: 0 });
  };
  const back = () => {
    setErrors({});
    if (step === 0) router.push(routes.organise);
    else go(step - 1);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const bad = step === 4 ? (safe ? {} : { safety: "safety" as const }) : checkDraft(d, step);
    setErrors(bad);
    if (Object.keys(bad).length) return;
    if (step < 4) return go(step + 1);
    if (!me) return problem({ ok: false, error: t("needAccount"), signIn: true }, routes.organiseNew);
    setBusy(true);
    let photoId = photo?.id ?? null;
    if (photo && !photoId) {
      photoId = await upload(photo.file, "post");
      if (!photoId) return setBusy(false);
      setPhoto({ ...photo, id: photoId });
    }
    const r = await publishPost(d, photoId).catch(() => ({ ok: false as const, error: "That didn't go through. Check your connection and try again." }));
    setBusy(false);
    if (!r.ok) return problem(r, routes.organiseNew);
    discard();
    setLive(r.slug);
    window.scrollTo({ top: 0 });
  };

  if (live)
    return (
      <div className="max-w-2xl">
        <p className="text-6xl" aria-hidden="true">🎉</p>
        <h1 className="mt-4 text-6xl display text-ink sm:text-7xl">{t("done.title")}</h1>
        <p className="mt-5 text-xl text-muted">{t("done.body")}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href={routes.event(live)}>{t("done.view")}</ButtonLink>
          <ButtonLink href={routes.manage(live)} look="outline">{t("done.manage")}</ButtonLink>
          <ButtonLink href={routes.explore} look="quiet">{t("done.explore")}</ButtonLink>
        </div>
      </div>
    );

  const place =
    mode === "online" ? opp("mode.online")
    : mode === "area" ? (d.areaSize === "place" ? (d.areaPlace ? placeLabel(d.areaPlace) : "") : [t(`when.areas.${d.areaSize}`), d.areaCentre.trim()].filter(Boolean).join(", "))
    : [d.address.trim(), d.city.trim()].filter(Boolean).join(", ");
  const about = d.type === "skills" ? (d.skill === "other" ? d.skillOther.trim() : fieldName(`${d.skill}.name`)) : d.cause === "other" ? d.causeOther.trim() : causeName(d.cause);
  const preview: Post = {
    slug: "preview", title: d.title.trim() || t("review.titleFallback"), summary: d.summary, tasks: lines(d.tasks), bring: lines(d.bring), cause,
    causeOther: cause === "other" ? d.causeOther.trim() : undefined, kind: campaign ? "campaign" : "event", mode, skill: d.type === "skills" ? (d.skill as SkillField) : undefined,
    skillOther: d.skill === "other" ? d.skillOther.trim() : undefined, host: { handle: me?.handle ?? t("review.yourHandle"), name: me?.name ?? "", kind: "person", verified: false },
    place: place || t("review.placeFallback"), when: campaign ? d.schedule : [day(d.date), clock(d.time)].filter(Boolean).join(", "), duration: d.duration, going: 0,
    needed: Number(d.needed) || 1, max: Number(d.maxPeople) || Number(d.needed) || 1, age: d.age, approval: d.approval, comments: 0, status: "live", photo: photo?.url,
  };
  return (
    <form onSubmit={submit} noValidate className="max-w-3xl">
      <div className="flex items-center gap-4">
        <button type="button" onClick={back} aria-label={t("backAria")} className="pop pop-lift grid size-12 shrink-0 place-items-center rounded-full bg-paper text-ink [--pop:4px]">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M19 12H5m6-6-6 6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div className="min-w-0">
          <p className="font-semibold text-brand-deep">{t("stepOf", { n: step + 1, total: steps.length })}</p>
          <h1 className="mt-0.5 text-5xl display text-ink sm:text-6xl">{t(`steps.${steps[step]}`)}</h1>
        </div>
      </div>
      <div role="progressbar" aria-label={t("progress")} aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} className="mt-5 flex gap-1.5">
        {steps.map((s, i) => <span key={s} className={`h-2 flex-1 rounded-full transition-colors duration-300 ${i <= step ? "bg-brand" : "bg-line"}`} />)}
      </div>
      <div className="mt-9 space-y-6">
        {step === 0 && (
          <>
            <RadioCards
              legend={t("type.legend")} name="type" value={d.type} onChange={(type) => set({ type })}
              options={([["event", "📍"], ["campaign", "🔁"], ["online", "💻"], ["skills", "🎓"]] as const).map(([value, emoji]) => ({ value, emoji, title: org(`types.${value}.title`), body: org(`types.${value}.body`) }))}
            />
            {d.type === "skills" ? (
              <>
                <Select label={t("type.skillField")} value={d.skill} onChange={(skill) => set({ skill })} options={skillKeys.map((k) => ({ value: k, label: `${skillFields[k]} ${fieldName(`${k}.name`)}: ${fieldName(`${k}.who`)}` }))} />
                {d.skill === "other" && <TextField label={t("type.otherSkill")} maxLength={60} {...text("skillOther")} />}
              </>
            ) : (
              <>
                <Select label={t("type.cause")} value={d.cause} onChange={(c) => set({ cause: c })} options={causeKeys.filter((c) => c !== "skills").map((c) => ({ value: c, label: `${causes[c].emoji} ${causeName(c)}` }))} />
                {d.cause === "other" && <TextField label={t("type.otherCause")} hint={t("type.otherCauseHint")} maxLength={60} {...text("causeOther")} />}
              </>
            )}
          </>
        )}
        {step === 1 && (
          <>
            <TextField label={t("basics.titleLabel")} hint={t("basics.titleHint")} maxLength={80} {...text("title")} />
            <TextArea label={t("basics.summaryLabel")} hint={t("basics.summaryHint")} value={d.summary} onChange={(summary) => set({ summary })} error={err("summary")} maxLength={1500} />
            <TextArea label={t("basics.tasksLabel")} hint={t("basics.tasksHint")} value={d.tasks} onChange={(tasks) => set({ tasks })} />
            <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-mist px-4 py-3">
              {photo && <img src={photo.url} alt="" className="aspect-[3/2] w-28 rounded-xl object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{t("basics.photoLabel")}</p>
                <p className="text-sm text-muted">{t("basics.photoNote")}</p>
              </div>
              <FileButton
                busy={uploading} className="rounded-full border-2 border-ink px-4 py-1.5 font-semibold text-ink hover:bg-ink hover:text-paper"
                onFile={async (file) => {
                  const next = { file, url: URL.createObjectURL(file) };
                  setPhoto(next);
                  if (!me) return;
                  setUploading(true);
                  const id = await upload(file, "post");
                  setUploading(false);
                  setPhoto(id ? { ...next, id } : null);
                }}
              >
                {t(photo ? "basics.photoChange" : "basics.photoPick")}
              </FileButton>
              {photo && <button type="button" onClick={() => setPhoto(null)} className="font-semibold text-ink underline underline-offset-4">{t("basics.photoRemove")}</button>}
            </div>
          </>
        )}
        {step === 2 && (
          <>
            {campaign ? (
              <TextField label={t("when.schedule")} placeholder={t("when.schedulePlaceholder")} {...text("schedule")} />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField label={t("when.date")} type="date" {...text("date")} />
                <TextField label={t("when.time")} type="time" {...text("time")} />
              </div>
            )}
            <TextField label={t("when.duration")} placeholder={t("when.durationPlaceholder")} {...text("duration")} />
            {d.type !== "online" && (
              <RadioCards legend={t("when.whereLegend")} name="where" columns={1} value={d.where} onChange={(where) => set({ where })} options={(["venue", "area", "online"] as const).map((w) => ({ value: w, title: t(`when.${w}.title`), body: t(`when.${w}.body`) }))} />
            )}
            {mode === "venue" && (
              <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
                <TextField label={t("when.address")} autoComplete="street-address" {...text("address")} />
                <TextField label={t("when.city")} autoComplete="address-level2" {...text("city")} />
              </div>
            )}
            {mode === "area" && (
              <div className="grid items-start gap-5 sm:grid-cols-2">
                <Select label={t("when.areaSize")} value={d.areaSize} onChange={(v) => set({ areaSize: v as Draft["areaSize"] })} options={areaSizes.map((a) => ({ value: a, label: t(`when.areas.${a}`) }))} />
                {d.areaSize === "place" ? (
                  <PlacePicker label={t("when.place")} hint={t("when.placeHint")} value={d.areaPlace} onChange={(areaPlace) => set({ areaPlace })} error={err("areaPlace")} />
                ) : (
                  <TextField label={t("when.areaCentre")} {...text("areaCentre")} />
                )}
              </div>
            )}
            {mode === "online" && <p className="text-muted">{t("when.online.body")}</p>}
          </>
        )}
        {step === 3 && (
          <>
            <div className="grid items-start gap-5 sm:grid-cols-2">
              <TextField label={t("who.needed")} type="number" inputMode="numeric" min={1} max={5000} {...text("needed")} />
              <TextField label={t("who.max")} hint={t("who.maxHint")} type="number" inputMode="numeric" min={1} max={10000} required {...text("maxPeople")} />
            </div>
            <Select label={t("who.age")} value={d.age} onChange={(v) => set({ age: v as Draft["age"] })} options={ages.map((a) => ({ value: a, label: opp(`age.${a}`) }))} />
            <RadioCards legend={t("who.approvalLegend")} name="approval" value={d.approval} onChange={(approval) => set({ approval })} options={(["auto", "manual"] as const).map((a) => ({ value: a, title: t(`who.${a}.title`), body: t(`who.${a}.body`) }))} />
            <TextArea label={t("who.bring")} hint={t("who.bringHint")} value={d.bring} onChange={(bring) => set({ bring })} />
          </>
        )}
        {step === 4 && (
          <>
            <p className="text-xl text-muted">{t("review.heading")}</p>
            <div className="grid items-start gap-6 sm:grid-cols-[minmax(0,22rem)_1fr]">
              <PostCard post={preview} href={null} />
              <dl className="divide-y divide-line border-y border-line">
                {([
                  [t("steps.type"), `${org(`types.${d.type}.title`)}, ${about}`, 0],
                  [t("steps.whenWhere"), [preview.when, preview.duration, preview.place].filter(Boolean).join(", "), 2],
                  [t("steps.who"), `${t("review.people", { needed: preview.needed, max: preview.max })}, ${opp(`age.${d.age}`)}`, 3],
                  [t("who.approvalLegend"), t(`who.${d.approval}.title`), 3],
                ] as const).map(([label, value, to]) => (
                  <div key={label} className="flex items-start justify-between gap-4 py-3">
                    <div>
                      <dt className="text-sm text-muted">{label}</dt>
                      <dd className="font-semibold text-ink">{value}</dd>
                    </div>
                    <button type="button" onClick={() => go(to)} className="shrink-0 font-semibold text-brand-deep underline underline-offset-4">{t("review.edit")}</button>
                  </div>
                ))}
              </dl>
            </div>
            <Check checked={safe} onChange={(v) => { setSafe(v); setErrors({}); }} error={err("safety")}>
              {t.rich("review.safety", { link: (c) => <Link href={routes.guidelines} target="_blank" className="font-semibold underline underline-offset-4">{c}</Link> })}
            </Check>
          </>
        )}
      </div>
      <div className="mt-10 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy || uploading} className={`${buttonClass("primary", "px-8")} disabled:opacity-60`}>{busy ? t("review.publishing") : step === 4 ? t("review.publish") : t("next")}</button>
        <button type="button" onClick={back} className={buttonClass("quiet")}>{t("back")}</button>
        {hasDraft && (
          <span className="ml-auto flex items-center gap-3 text-sm text-muted">
            <span>✓ {t("saved")}</span>
            <button type="button" onClick={() => { discard(); setPhoto(null); setErrors({}); go(0); }} className="font-semibold text-ink underline underline-offset-4">{t("discard")}</button>
          </span>
        )}
      </div>
    </form>
  );
}

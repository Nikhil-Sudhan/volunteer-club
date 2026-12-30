"use client";
import Link from "@/components/link";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { addComment, checkIn, hideComment, reportPost, sendMessage } from "@/actions/posts";
import { routes } from "@/lib/constants";
import type { Comment, Post } from "@/lib/types";
import { JoinButton, useJoin } from "./feed";
import { FileButton, inputClass, upload } from "./fields";
import { locateNow, useProblem, offline } from "./hooks";
import { toast } from "./toaster";
import { Avatar, Progress } from "./ui";

export function EventActions({ post, open }: { post: Pick<Post, "slug" | "mine" | "going" | "needed">; open: boolean }) {
  const t = useTranslations("event");
  const router = useRouter();
  const join = useJoin([post]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split("#")[0]);
      toast(t("copied"));
    } catch {
      toast(t("copyFail"));
    }
  };
  return (
    <div>
      <Progress going={join.going(post)} needed={post.needed} />
      <div className="mt-4 flex gap-2">
        {open && <JoinButton size="lg" status={join.status(post)} busy={!!join.busy} className="flex-1" onClick={() => join.toggle(post.slug).then(() => router.refresh())} />}
        <button type="button" onClick={copy} className="rounded-full border-2 border-ink px-5 py-3 font-semibold text-ink transition-colors hover:bg-ink hover:text-paper active:scale-[0.97]">{t("share")}</button>
      </div>
      {join.link && (
        <p className="mt-4 rounded-r-2xl border-l-4 border-brand bg-brand-soft px-4 py-3 text-sm text-ink">
          Email isn't connected yet, so here's the link the parent would get: <Link href={join.link} className="font-semibold underline underline-offset-4">open the approval page</Link>
        </p>
      )}
    </div>
  );
}

export function CheckIn({ slug, online, state }: { slug: string; online: boolean; state: "open" | "early" | "done" }) {
  const problem = useProblem();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const button = "pop pop-lift w-full rounded-full bg-brand px-6 py-3 font-bold text-ink [--pop:4px]";
  const go = async (file: File | null) => {
    let at = null, photo = null;
    if (file) {
      setBusy("Finding you…");
      at = await locateNow().catch(() => null);
      if (!at) {
        setBusy(null);
        return toast("Turn on location so we can confirm you're there.");
      }
      setBusy("Sending your photo…");
      photo = await upload(file, "checkin");
      if (!photo) return setBusy(null);
    } else setBusy("Logging your hours…");
    const r = await checkIn(slug, at, photo).catch(() => offline);
    setBusy(null);
    if (!r.ok) return problem(r);
    toast(`You're checked in. ${r.hours} ${r.hours === 1 ? "hour" : "hours"} logged.`);
    router.refresh();
  };
  return (
    <div className="mt-5 rounded-3xl bg-brand-soft p-4">
      <p className="text-lg font-bold text-ink">{state === "done" ? "✓ You're checked in" : online ? "Log your hours" : "Check in on the spot"}</p>
      <p className="mt-0.5 mb-3 text-sm text-muted">
        {state === "done" ? "Your hours are on your profile." : state === "early" ? "Opens an hour before the start." : online ? "Tap once you've done your part." : "Snap a photo at the venue. Your location confirms you're there."}
      </p>
      {state === "open" && (online
        ? <button type="button" disabled={!!busy} onClick={() => go(null)} className={`${button} disabled:opacity-60`}>{busy ?? "Log my hours"}</button>
        : <FileButton capture="environment" busy={!!busy} onFile={go} className={button}>{busy ?? "Take a photo and check in"}</FileButton>)}
    </div>
  );
}

export function Comments({ slug, initial, color, canHide }: { slug: string; initial: Comment[]; color: string; canHide: boolean }) {
  const t = useTranslations("event");
  const problem = useProblem();
  const id = useId();
  const [list, setList] = useState(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div>
      {list.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {list.map((c) => (
            <li key={c.id} className={`flex gap-3 rounded-3xl p-4 ${c.fromHost ? "bg-brand-soft" : "bg-mist"}`}>
              <Avatar name={c.handle} color={c.fromHost ? color : "var(--color-muted)"} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">
                  @{c.handle}
                  {c.fromHost && <span className="ml-2 rounded-full bg-ink px-2 py-0.5 text-xs text-paper">{t("organiser")}</span>}
                </p>
                <p className="mt-0.5 break-words text-ink">{c.text}</p>
              </div>
              {(canHide || c.mine) && (
                <button type="button" onClick={async () => { const r = await hideComment(c.id).catch(() => offline); if (r.ok) setList(r.comments); else problem(r); }} className="self-start text-sm font-semibold text-muted underline underline-offset-4 hover:text-ink">
                  {t("hide")}<span className="sr-only"> comment by @{c.handle}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-muted">{t("noComments")}</p>
      )}
      <form
        className="mt-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim() || busy) return;
          setBusy(true);
          const r = await addComment(slug, text).catch(() => offline);
          setBusy(false);
          if (!r.ok) return problem(r);
          setList(r.comments);
          setText("");
        }}
      >
        <label htmlFor={id} className="block font-semibold text-ink">{t("commentLabel")}</label>
        <textarea id={id} rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("commentPlaceholder")} className={`${inputClass} mt-1.5 resize-y`} />
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="submit" disabled={!text.trim() || busy} className="pop pop-lift rounded-full bg-brand px-6 py-2.5 font-bold text-ink [--pop:4px] disabled:pointer-events-none disabled:opacity-50">{t("commentPost")}</button>
          <p className="text-sm text-muted">{t("commentRule")}</p>
        </div>
      </form>
    </div>
  );
}

export function Report({ slug }: { slug: string }) {
  const t = useTranslations("event");
  const problem = useProblem();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <div className="mt-4 px-2 text-sm text-muted">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="underline underline-offset-4 hover:text-ink">{t("report")}</button>
      {open && (
        <form
          className="mt-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await reportPost(slug, text).catch(() => offline);
            if (!r.ok) return problem(r);
            toast(t("reported"));
            setOpen(false);
            setText("");
          }}
        >
          <label htmlFor={id} className="sr-only">{t("reportPlaceholder")}</label>
          <textarea id={id} rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("reportPlaceholder")} className={inputClass} />
          <button type="submit" className="mt-2 rounded-full border-2 border-ink px-4 py-1.5 font-semibold text-ink hover:bg-ink hover:text-paper">{t("reportSend")}</button>
        </form>
      )}
    </div>
  );
}

type Message = { id: number; text: string; handle: string; host: boolean; mine: boolean; at: string };
export function Chat({ slug, color }: { slug: string; color: string }) {
  const problem = useProblem();
  const id = useId();
  const [list, setList] = useState<Message[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const last = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const load = useRef(async () => {});
  useEffect(() => {
    let running = false, stopped = false;
    load.current = async () => {
      if (running || stopped) return;
      running = true;
      try {
        const res = await fetch(`/api/chat/${slug}?after=${last.current}`);
        const { messages } = (await res.json()) as { messages: Message[] };
        if (stopped) return;
        const fresh = messages.filter((m) => m.id > last.current);
        if (fresh.length) last.current = fresh[fresh.length - 1].id;
        setList((l) => (fresh.length || !l ? [...(l ?? []), ...fresh] : l));
      } catch {
      } finally {
        running = false;
      }
    };
    load.current();
    // Checks for new messages every few seconds, but only while the page is on screen.
    const timer = setInterval(() => document.visibilityState === "visible" && load.current(), 4000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [slug]);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [list]);
  return (
    <div>
      <div ref={box} role="log" aria-label="Group chat" tabIndex={0} className="h-[min(32rem,60svh)] space-y-3 overflow-y-auto rounded-[1.75rem] border-2 border-line p-4">
        {list?.length === 0 && <p className="py-10 text-center text-muted">No messages yet. Say hello.</p>}
        {list?.map((m) => (
          <div key={m.id} className={`flex gap-2.5 ${m.mine ? "flex-row-reverse" : ""}`}>
            <Avatar name={m.handle} color={m.host ? color : "var(--color-muted)"} />
            <div className={`max-w-[80%] rounded-3xl px-4 py-2.5 ${m.mine ? "bg-brand-field" : m.host ? "bg-brand-soft" : "bg-mist"}`}>
              <p className="text-xs text-muted"><Link href={routes.profile(m.handle)} className="font-semibold text-ink">@{m.handle}</Link>{m.host && ", organiser"} · {m.at}</p>
              <p className="break-words whitespace-pre-wrap text-ink">{m.text}</p>
            </div>
          </div>
        ))}
      </div>
      <form
        className="mt-4 flex items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim() || busy) return;
          setBusy(true);
          const r = await sendMessage(slug, text).catch(() => offline);
          setBusy(false);
          if (!r.ok) return problem(r);
          setText("");
          await load.current();
        }}
      >
        <label htmlFor={id} className="sr-only">Message</label>
        <input id={id} value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} autoComplete="off" placeholder="Message everyone going" className={inputClass} />
        <button type="submit" disabled={!text.trim() || busy} className="pop pop-lift shrink-0 rounded-full bg-brand px-6 py-2.5 font-bold text-ink [--pop:4px] disabled:pointer-events-none disabled:opacity-50">Send</button>
      </form>
    </div>
  );
}

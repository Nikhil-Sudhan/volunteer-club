"use client";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { nearestCity, placeLabel, searchPlaces, type Place } from "@/lib/places";
import { ErrorText, inputClass } from "./fields";
import { locate, useMyPlace } from "./hooks";
import { toast } from "./toaster";
import { Pin } from "./ui";

export function PlacePicker({ label, value, onChange, hint, error, variant = "field", placeholder }: {
  label: string; value: Place | null; onChange: (p: Place | null) => void; hint?: string; error?: string; variant?: "field" | "pill"; placeholder?: string;
}) {
  const t = useTranslations("places");
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const [found, setFound] = useState<Place[]>([]);
  const [focused, setFocused] = useState(false);
  const [at, setAt] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pill = variant === "pill";
  const text = typed ?? (value ? placeLabel(value) : "");
  const open = focused && typed !== null && typed.trim().length >= 2;
  const type = (s: string) => {
    setTyped(s);
    setFocused(true);
    setAt(0);
    if (value) onChange(null);
    clearTimeout(timer.current);
    if (s.trim().length < 2) return setFound([]);
    timer.current = setTimeout(() => setFound(searchPlaces(s)), 120);
  };
  const pick = (p: Place) => {
    onChange(p);
    setTyped(null);
    setFocused(false);
    setFound([]);
  };
  return (
    <div className={`relative ${pill ? "w-56" : ""}`}>
      <label htmlFor={id} className={pill ? "sr-only" : "block font-semibold text-ink"}>{label}</label>
      <div className={`relative ${pill ? "" : "mt-1.5"}`}>
        <Pin className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-ink ${pill ? "left-3.5" : "left-4"}`} />
        <input
          id={id} type="text" role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-activedescendant={open && found[at] ? `${id}-${at}` : undefined} aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined} autoComplete="off" spellCheck={false} value={text}
          placeholder={placeholder ?? (pill ? `${label}: ${t("anywhere")}` : t("placeholder"))}
          onChange={(e) => type(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (!open) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const by = e.key === "ArrowDown" ? 1 : -1;
              setAt((n) => (found.length ? (n + by + found.length) % found.length : 0));
            } else if (e.key === "Enter" && found[at]) {
              e.preventDefault();
              pick(found[at]);
            } else if (e.key === "Escape") setFocused(false);
          }}
          className={
            pill
              ? `w-full rounded-full border-2 bg-paper py-2 pr-4 pl-9 font-semibold text-ink transition-colors placeholder:font-semibold placeholder:text-ink hover:border-ink focus:border-ink focus:outline-none ${value ? "border-ink" : "border-line"}`
              : `${inputClass} pl-10`
          }
        />
        {open && (
          <ul id={`${id}-list`} role="listbox" aria-label={label} className="absolute inset-x-0 top-full z-30 mt-2 min-w-64 overflow-hidden rounded-2xl bg-paper py-1.5 text-left shadow-[0_18px_40px_-12px_rgb(29_21_55/0.4)] ring-1 ring-line">
            {found.length === 0 && <li className="px-4 py-2.5 text-muted">{t("noMatch")}</li>}
            {found.map((p, i) => (
              <li
                key={p.id} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)} onMouseEnter={() => setAt(i)}
                className={`cursor-pointer px-4 py-2.5 ${i === at ? "bg-brand-soft" : ""}`}
              >
                <span className="font-semibold text-ink">{p.name}</span>
                <span className="text-muted">{placeLabel(p).slice(p.name.length)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {hint && !error && !pill && <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>}
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </div>
  );
}

export function LocationControl() {
  const t = useTranslations("location");
  const [place, setPlace] = useMyPlace();
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const gps = () => {
    setBusy(true);
    locate()
      .then((at) => {
        setPlace({ ...nearestCity(at), ...at });
        setChanging(false);
      })
      .catch(() => toast(t("fail")))
      .finally(() => setBusy(false));
  };
  if (place && !changing)
    return (
      <button type="button" onClick={() => setChanging(true)} className="pop pop-lift inline-flex items-center gap-2 rounded-full bg-paper px-4 py-2 text-sm font-semibold text-ink [--pop:3px]">
        <Pin />
        {t("near", { place: place.name })}
        <span className="text-brand-deep underline underline-offset-4">{t("change")}</span>
      </button>
    );
  return (
    <div className="pop max-w-xl rounded-3xl bg-brand-soft p-4 text-center [--pop:4px] sm:p-5">
      <p className="flex items-center justify-center gap-2 text-lg font-bold text-ink"><Pin />{t("ask")}</p>
      <p className="mt-0.5 text-sm text-muted">{t("why")}</p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
        <button type="button" onClick={gps} disabled={busy} className="pop pop-lift rounded-full bg-brand px-4 py-2 font-bold text-ink [--pop:3px] disabled:opacity-70">{t(busy ? "locating" : "useGps")}</button>
        <PlacePicker
          variant="pill" label={t("city")} placeholder={t("city")} value={null}
          onChange={(p) => {
            if (!p) return;
            setPlace(p);
            setChanging(false);
          }}
        />
      </div>
    </div>
  );
}

"use client";
import { useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { toast } from "./toaster";

export const inputClass =
  "block w-full rounded-2xl border-2 border-line bg-paper px-4 py-3 text-base text-ink placeholder:text-muted/70 transition-colors hover:border-muted/50 focus:border-ink focus:outline-none aria-[invalid=true]:border-red-600";
const chevron =
  "appearance-none bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%231d1537%22%20stroke-width=%222.5%22%3E%3Cpath%20d=%22m6%209%206%206%206-6%22/%3E%3C/svg%3E')] bg-no-repeat";
export const pillSelectClass = `rounded-full border-2 border-line bg-paper py-2 pr-9 pl-4 font-semibold text-ink transition-colors hover:border-ink focus:border-ink focus:outline-none ${chevron} bg-[length:1rem] bg-[right_0.8rem_center]`;

export function ErrorText({ id, children }: { id?: string; children: ReactNode }) {
  return <p id={id} className="mt-1.5 text-sm font-semibold text-red-700">{children}</p>;
}
const Hint = ({ id, children }: { id: string; children: ReactNode }) => <p id={id} className="mt-1.5 text-sm text-muted">{children}</p>;

export function TextField({ label, hint, error, prefix, after, className = "", ...props }: Omit<ComponentProps<"input">, "prefix"> & {
  label: ReactNode; hint?: ReactNode; error?: string; prefix?: string; after?: ReactNode;
}) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className={className}>
      <label htmlFor={id} className="block font-semibold text-ink">{label}</label>
      <div className="relative mt-1.5">
        {prefix && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-lg font-semibold text-muted">{prefix}</span>}
        <input id={id} aria-invalid={error ? true : undefined} aria-describedby={described || undefined} className={`${inputClass} ${prefix ? "pl-9" : ""} ${after ? "pr-20" : ""}`} {...props} />
        {after && <span className="absolute inset-y-0 right-2 flex items-center">{after}</span>}
      </div>
      {hint && !error && <Hint id={`${id}-hint`}>{hint}</Hint>}
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </div>
  );
}

export function PasswordField(props: ComponentProps<typeof TextField> & { labels: { show: string; hide: string } }) {
  const { labels, ...rest } = props;
  const [shown, setShown] = useState(false);
  return (
    <TextField
      {...rest} type={shown ? "text" : "password"}
      after={
        <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink hover:bg-mist">
          {shown ? labels.hide : labels.show}
        </button>
      }
    />
  );
}

export function TextArea({ label, hint, error, value, onChange, rows = 3, ...props }: Omit<ComponentProps<"textarea">, "onChange"> & {
  label: ReactNode; hint?: ReactNode; error?: string; value: string; onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block font-semibold text-ink">{label}</label>
      <textarea
        id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined} className={`${inputClass} mt-1.5 resize-y`} {...props}
      />
      {hint && !error && <Hint id={`${id}-hint`}>{hint}</Hint>}
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </div>
  );
}

export function Select({ label, value, onChange, options, className = "" }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; className?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block font-semibold text-ink">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${inputClass} mt-1.5 ${chevron} bg-[length:1.1rem] bg-[right_1rem_center] pr-11`}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function RadioCards<T extends string>({ legend, name, value, onChange, options, columns = 2 }: {
  legend: string; name: string; value: T; onChange: (v: T) => void; options: { value: T; title: string; body?: string; emoji?: string }[]; columns?: 1 | 2;
}) {
  return (
    <fieldset>
      <legend className="font-semibold text-ink">{legend}</legend>
      <div className={`mt-2 grid gap-3 ${columns === 2 ? "sm:grid-cols-2" : ""}`}>
        {options.map((o) => (
          <label
            key={o.value}
            className="relative flex cursor-pointer gap-3 rounded-3xl border-2 border-line bg-paper p-4 transition-[border-color,background-color,transform] duration-200 hover:border-muted/50 active:scale-[0.99] has-checked:border-ink has-checked:bg-brand-soft has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="peer sr-only" />
            {o.emoji && <span aria-hidden="true" className="text-2xl leading-none">{o.emoji}</span>}
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-ink">{o.title}</span>
              {o.body && <span className="mt-0.5 block text-sm text-muted">{o.body}</span>}
            </span>
            <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-line text-sm font-bold text-transparent peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper">✓</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Check({ checked, onChange, children, error }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; error?: string }) {
  const id = useId();
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 text-ink">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} className="mt-1 size-5 shrink-0 accent-ink" />
        <span>{children}</span>
      </label>
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </div>
  );
}

export function PillTabs<T extends string>({ label, value, onChange, options, size = "md" }: {
  label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; size?: "md" | "lg";
}) {
  return (
    <div role="group" aria-label={label} className="-mx-5 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map((o) => (
        <button
          key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={`shrink-0 rounded-full border-2 font-semibold whitespace-nowrap transition-colors duration-200 active:scale-[0.97] ${size === "lg" ? "px-6 py-3.5 text-lg" : "px-4 py-2"} ${value === o.value ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink hover:border-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Shrinks big phone photos in the browser before they're sent. */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [Math.round(bmp.width * scale), Math.round(bmp.height * scale)];
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    // Re-drawing also drops the location data that phones hide in photos.
    return await new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no()), "image/jpeg", 0.82));
  } catch {
    return file;
  }
}
export async function upload(file: File, kind: "post" | "checkin" | "credential"): Promise<string | null> {
  const form = new FormData();
  form.set("kind", kind);
  form.set("file", new File([await shrink(file)], "upload"));
  try {
    const r = await (await fetch("/api/files", { method: "POST", body: form })).json();
    if (r.ok) return r.id;
    toast(r.error);
  } catch {
    toast("The upload didn't go through. Check your connection and try again.");
  }
  return null;
}
export function FileButton({ children, accept = "image/*", capture, busy, onFile, className }: {
  children: ReactNode; accept?: string; capture?: "environment"; busy?: boolean; onFile: (f: File) => void; className: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref} type="file" accept={accept} capture={capture} hidden data-file
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
      <button type="button" disabled={busy} onClick={() => ref.current?.click()} className={`${className} disabled:opacity-60`}>{children}</button>
    </>
  );
}

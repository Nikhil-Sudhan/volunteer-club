"use client";
import { useEffect, useState } from "react";

const EVENT = "tvc:toast";
export function toast(message: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));
}
export function Toaster() {
  const [now, setNow] = useState<{ id: number; message: string } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = (e: Event) => {
      setNow({ id: Date.now(), message: (e as CustomEvent<string>).detail });
      clearTimeout(timer);
      timer = setTimeout(() => setNow(null), 3800);
    };
    window.addEventListener(EVENT, show);
    return () => {
      window.removeEventListener(EVENT, show);
      clearTimeout(timer);
    };
  }, []);
  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-50 h-0">
      {now && (
        <p key={now.id} className="toast-in absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 w-max max-w-[calc(100vw-2.5rem)] -translate-x-1/2 rounded-3xl bg-ink px-5 py-3 text-center text-sm font-semibold text-paper shadow-lg">
          {now.message}
        </p>
      )}
    </div>
  );
}

"use client";

import { useId, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { Field } from "@/components/ui-bits";
import {
  filterSuggestions,
  joinSuggestions,
  splitSuggestions,
} from "@/lib/suggestions";
import { cn } from "@/lib/utils";

export function SuggestField({
  id,
  label,
  hint,
  value,
  onChange,
  suggestions,
  placeholder,
  required,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  required?: boolean;
}) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const selected = useMemo(() => splitSuggestions(value), [value]);
  const matches = useMemo(
    () => filterSuggestions(suggestions, selected, draft),
    [draft, selected, suggestions],
  );

  function commit(raw: string, keepFocus = true) {
    const next = raw.trim();
    if (!next) return;
    const already = selected.some((item) => item.toLowerCase() === next.toLowerCase());
    if (!already) onChange(joinSuggestions([...selected, next]));
    setDraft("");
    if (keepFocus) {
      setOpen(true);
      inputRef.current?.focus();
    }
  }

  function remove(item: string) {
    onChange(joinSuggestions(selected.filter((entry) => entry !== item)));
  }

  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <div className="relative">
        <div
          className={cn(
            "flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-white px-2 py-1.5",
            "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
          )}
        >
          {selected.map((item) => (
            <span
              key={item}
              className="inline-flex max-w-full items-center gap-1 rounded-md bg-ai px-2 py-1 text-xs font-medium text-ai-foreground"
            >
              <span className="truncate">{item}</span>
              <button
                type="button"
                aria-label={`Remove ${item}`}
                className="rounded-sm text-ai-foreground/80 hover:text-ai-foreground"
                onClick={() => remove(item)}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          <input
            ref={inputRef}
            id={id}
            role="combobox"
            aria-expanded={open && matches.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            required={required && selected.length === 0}
            value={draft}
            placeholder={selected.length === 0 ? placeholder : "Add another…"}
            className="h-8 min-w-32 flex-1 border-0 bg-transparent px-1 text-base text-foreground outline-none placeholder:text-muted-foreground"
            onFocus={() => setOpen(true)}
            onBlur={() => {
              if (draft.trim()) commit(draft, false);
              window.setTimeout(() => setOpen(false), 120);
            }}
            onChange={(event) => {
              setDraft(event.target.value);
              setOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === ",") {
                event.preventDefault();
                commit(draft.replace(/,/g, ""));
              } else if (event.key === "Backspace" && !draft && selected.length > 0) {
                remove(selected[selected.length - 1]);
              } else if (event.key === "Escape") {
                setOpen(false);
              }
            }}
          />
        </div>
        {open && matches.length > 0 ? (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-20 mt-1 max-h-52 w-full overflow-auto rounded-lg border border-border bg-card p-1 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.35)]"
          >
            {matches.map((item) => (
              <li key={item}>
                <button
                  type="button"
                  role="option"
                  className="flex w-full rounded-md px-2.5 py-2 text-left text-sm text-foreground hover:bg-ai hover:text-ai-foreground"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => commit(item)}
                >
                  {item}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Field>
  );
}

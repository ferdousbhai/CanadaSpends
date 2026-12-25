"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";

export interface SankeySearchOption {
  value: string;
  label: string;
}

interface SankeySearchInputProps {
  inputId?: string;
  value: SankeySearchOption | null;
  options: SankeySearchOption[];
  placeholder?: string;
  onChange: (selected: SankeySearchOption | null) => void;
}

export function SankeySearchInput({
  inputId = "sankey-search-input",
  value,
  options,
  placeholder = "Search...",
  onChange,
}: SankeySearchInputProps) {
  const [query, setQuery] = useState(value?.label ?? "");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value?.label ?? "");
  }, [value]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 60);
    return options
      .filter((opt) => opt.label.toLowerCase().includes(q))
      .slice(0, 60);
  }, [options, query]);

  const selectOption = (option: SankeySearchOption) => {
    onChange(option);
    setQuery(option.label);
    setOpen(false);
  };

  const clearSelection = () => {
    onChange(null);
    setQuery("");
    setActiveIndex(0);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="flex items-center rounded border border-[#A8A19B] bg-[#272727] px-2.5 py-1.5 text-sm text-[#f6ebe3]">
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          value={query}
          placeholder={placeholder}
          onFocus={() => {
            setOpen(true);
            setActiveIndex(0);
          }}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            setOpen(true);
            setActiveIndex(0);
            if (!next && value) {
              onChange(null);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActiveIndex((prev) =>
                filtered.length ? (prev + 1) % filtered.length : 0,
              );
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
              setActiveIndex((prev) =>
                filtered.length
                  ? (prev - 1 + filtered.length) % filtered.length
                  : 0,
              );
            } else if (e.key === "Enter" && open && filtered[activeIndex]) {
              e.preventDefault();
              selectOption(filtered[activeIndex]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className="w-full bg-transparent text-[#f6ebe3] placeholder-[#A8A19B] focus:outline-none"
        />
        {(query || value) && (
          <button
            type="button"
            onClick={clearSelection}
            aria-label="Clear search"
            className="ml-1.5 text-[#A8A19B] hover:text-[#f6ebe3]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && filtered.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1 max-h-64 overflow-y-auto rounded border border-[#A8A19B]/50 bg-[#272727] py-1 text-sm text-[#f6ebe3] shadow-lg"
        >
          {filtered.map((opt, idx) => (
            <li
              key={`${opt.value}-${opt.label}-${idx}`}
              role="option"
              aria-selected={value?.value === opt.value}
              onMouseDown={(e) => {
                e.preventDefault();
                selectOption(opt);
              }}
              onMouseEnter={() => setActiveIndex(idx)}
              className={`cursor-pointer px-3 py-1.5 ${
                idx === activeIndex
                  ? "bg-[#932f2f] text-white"
                  : "hover:bg-white/10"
              }`}
            >
              {opt.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

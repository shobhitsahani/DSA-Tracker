"use client";

import { useMemo, useRef, type KeyboardEvent } from "react";
import { RotateCcwIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { SandboxLanguage } from "@/types/dsa";

export const SANDBOX_LANGUAGE_OPTIONS: ReadonlyArray<{
  value: SandboxLanguage;
  label: string;
}> = [
  { value: "python", label: "Python" },
  { value: "javascript", label: "JavaScript" },
  { value: "typescript", label: "TypeScript" },
  { value: "java", label: "Java" },
  { value: "cpp", label: "C++" },
];

export const SANDBOX_LANGUAGE_LABELS: Record<SandboxLanguage, string> = {
  python: "Python",
  javascript: "JavaScript",
  typescript: "TypeScript",
  java: "Java",
  cpp: "C++",
};

type SandboxCodeEditorProps = {
  value: string;
  onChange: (nextValue: string) => void;
  starterCode: string;
  language?: SandboxLanguage;
  onLanguageChange?: (nextLanguage: SandboxLanguage) => void;
  disabled?: boolean;
  functionName?: string;
  isClassBased?: boolean;
};

const INDENT = "    ";

function formatEntrySignature(
  language: SandboxLanguage,
  functionName: string,
  isClassBased: boolean,
): string {
  if (isClassBased) return `class ${functionName}`;
  if (language === "python") return `def ${functionName}(...)`;
  if (language === "javascript" || language === "typescript") {
    return `function ${functionName}(...)`;
  }
  return `${functionName}(...)`;
}

export function SandboxCodeEditor({
  value,
  onChange,
  starterCode,
  language = "python",
  onLanguageChange,
  disabled = false,
  functionName,
  isClassBased = false,
}: SandboxCodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const lineNumbers = useMemo(() => {
    const count = Math.max(12, value.split("\n").length);
    return Array.from({ length: count }, (_, idx) => idx + 1);
  }, [value]);

  const isDirty = value !== starterCode;

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Tab") return;
    event.preventDefault();

    const el = event.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;

    if (event.shiftKey) {
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const before = value.slice(0, lineStart);
      const lineText = value.slice(lineStart, end);
      const after = value.slice(end);

      if (lineText.startsWith(INDENT)) {
        const next = `${before}${lineText.slice(INDENT.length)}${after}`;
        onChange(next);
        window.requestAnimationFrame(() => {
          if (!textareaRef.current) return;
          const nextStart = Math.max(lineStart, start - INDENT.length);
          const nextEnd = Math.max(lineStart, end - INDENT.length);
          textareaRef.current.setSelectionRange(nextStart, nextEnd);
        });
      }
      return;
    }

    const next = `${value.slice(0, start)}${INDENT}${value.slice(end)}`;
    onChange(next);
    window.requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      const cursor = start + INDENT.length;
      textareaRef.current.setSelectionRange(cursor, cursor);
    });
  }

  return (
    <div className="overflow-hidden rounded-sm border border-hairline-strong bg-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-raised px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {onLanguageChange ? (
            <Select
              value={language}
              disabled={disabled}
              onValueChange={(val) => {
                if (val) onLanguageChange(val as SandboxLanguage);
              }}
            >
              <SelectTrigger
                size="sm"
                aria-label="Sandbox language"
                className="min-w-[126px] font-mono text-micro"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SANDBOX_LANGUAGE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Badge variant="default">{SANDBOX_LANGUAGE_LABELS[language]}</Badge>
          )}
          {functionName && (
            <span className="font-mono text-micro text-ink-muted">
              {formatEntrySignature(language, functionName, isClassBased)}
            </span>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={disabled || !isDirty}
          onClick={() => onChange(starterCode)}
        >
          <RotateCcwIcon className="size-3" aria-hidden="true" />
          Reset to starter
        </Button>
      </div>

      <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] bg-panel">
        <div
          aria-hidden="true"
          className="border-r border-hairline bg-raised py-3 pr-2 text-right font-mono text-micro leading-6 text-ink-subtle tabular-nums select-none"
        >
          {lineNumbers.map((num) => (
            <div key={num}>{num}</div>
          ))}
        </div>

        <textarea
          ref={textareaRef}
          aria-label={`${SANDBOX_LANGUAGE_LABELS[language]} solution editor`}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={14}
          className={cn(
            "min-h-[300px] w-full resize-y bg-transparent px-3 py-3 font-mono text-caption leading-6 text-ink outline-none",
            "placeholder:text-ink-subtle disabled:cursor-not-allowed disabled:opacity-60",
          )}
        />
      </div>
    </div>
  );
}

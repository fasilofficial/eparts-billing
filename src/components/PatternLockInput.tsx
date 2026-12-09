import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Lock, Grid3X3, RotateCcw } from "lucide-react";

interface PatternLockInputProps {
  value?: string;
  onChange: (value: string) => void;
}

/**
 * Supports either a PIN/Password text or a 3x3 pattern sequence (stored as "pattern:1-2-5-8-9").
 */
export function PatternLockInput({ value = "", onChange }: PatternLockInputProps) {
  const isPatternValue = value.startsWith("pattern:");
  const [mode, setMode] = useState<"pin" | "pattern">(isPatternValue ? "pattern" : "pin");

  const nodes = isPatternValue
    ? value
        .replace(/^pattern:/, "")
        .split("-")
        .filter(Boolean)
        .map(Number)
    : [];

  const toggleNode = (n: number) => {
    const next = nodes.includes(n) ? nodes.filter((x) => x !== n) : [...nodes, n];
    onChange(next.length > 0 ? `pattern:${next.join("-")}` : "");
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant={mode === "pin" ? "default" : "outline"}
          className="h-7 px-2.5 text-xs"
          onClick={() => {
            setMode("pin");
            if (isPatternValue) onChange("");
          }}
        >
          <Lock className="size-3 mr-1" />
          PIN / Password
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mode === "pattern" ? "default" : "outline"}
          className="h-7 px-2.5 text-xs"
          onClick={() => {
            setMode("pattern");
            if (!isPatternValue) onChange("");
          }}
        >
          <Grid3X3 className="size-3 mr-1" />
          Pattern Grid
        </Button>
        {value && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs text-muted-foreground ml-auto"
            onClick={() => onChange("")}
            title="Clear lock"
          >
            <RotateCcw className="size-3 mr-1" />
            Clear
          </Button>
        )}
      </div>

      {mode === "pin" ? (
        <Input
          placeholder="e.g. 1234 or password"
          value={isPatternValue ? "" : value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <div className="flex items-center gap-4 rounded-md border border-border bg-muted/20 p-3">
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
              const idx = nodes.indexOf(n);
              const selected = idx !== -1;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => toggleNode(n)}
                  className={`size-8 rounded-full border text-xs font-medium transition flex items-center justify-center ${
                    selected
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-background text-muted-foreground border-border hover:border-primary/60"
                  }`}
                >
                  {selected ? idx + 1 : "•"}
                </button>
              );
            })}
          </div>
          <div className="text-xs text-muted-foreground space-y-1">
            <div className="font-medium text-foreground">Tap dots in order</div>
            <div>
              Sequence:{" "}
              <span className="font-mono text-foreground">
                {nodes.length > 0 ? nodes.join(" → ") : "None"}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { Sparkles, Loader2, ChevronDown, ChevronUp, BarChart3, AlertTriangle, Zap } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface AISummaryData {
  summary: string;
  stats: {
    total: number;
    statusCounts: Record<string, number>;
    totalPoints: number;
    completedPoints: number;
    velocity: number;
    overdue: number;
    highPriority: number;
  };
}

export function AISummaryPanel({ projectId }: { projectId: string }) {
  const [data, setData] = useState<AISummaryData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  async function generateSummary() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/ai/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, type: "project" }),
      });

      if (!response.ok) throw new Error("Failed to generate summary");

      const result = await response.json();
      setData(result);
      setExpanded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border bg-gradient-to-br from-card to-primary/[0.02] overflow-hidden">
      {/* Header */}
      <button
        onClick={data ? () => setExpanded(!expanded) : generateSummary}
        disabled={loading}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-accent/50 transition-colors"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
          ) : (
            <Sparkles className="h-4 w-4 text-primary" />
          )}
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium">AI Insights</p>
          <p className="text-xs text-muted-foreground">
            {data ? "Click to toggle" : "Generate project analysis"}
          </p>
        </div>
        {data && (expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />)}
      </button>

      {/* Error */}
      {error && (
        <div className="px-4 pb-3">
          <p className="text-xs text-destructive">{error}</p>
        </div>
      )}

      {/* Content */}
      <AnimatePresence>
        {data && expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="border-t px-4 py-4 space-y-4">
              {/* Stats row */}
              <div className="grid grid-cols-3 gap-3">
                <StatCard
                  icon={<BarChart3 className="h-3.5 w-3.5" />}
                  label="Velocity"
                  value={`${data.stats.velocity}%`}
                  color={data.stats.velocity >= 70 ? "text-emerald-600" : data.stats.velocity >= 40 ? "text-amber-600" : "text-red-600"}
                />
                <StatCard
                  icon={<AlertTriangle className="h-3.5 w-3.5" />}
                  label="Overdue"
                  value={String(data.stats.overdue)}
                  color={data.stats.overdue > 0 ? "text-red-600" : "text-emerald-600"}
                />
                <StatCard
                  icon={<Zap className="h-3.5 w-3.5" />}
                  label="Points"
                  value={`${data.stats.completedPoints}/${data.stats.totalPoints}`}
                  color="text-blue-600"
                />
              </div>

              {/* AI Summary */}
              <div className="prose prose-sm dark:prose-invert max-w-none text-sm leading-relaxed">
                <div dangerouslySetInnerHTML={{ __html: markdownToHtml(data.summary) }} />
              </div>

              {/* Regenerate */}
              <button
                onClick={generateSummary}
                disabled={loading}
                className="text-xs text-muted-foreground hover:text-primary transition-colors"
              >
                {loading ? "Regenerating..." : "↻ Regenerate"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="rounded-lg border bg-card/50 p-2.5 text-center">
      <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
        {icon}
        <span className="text-[10px] uppercase tracking-wider">{label}</span>
      </div>
      <p className={cn("text-lg font-bold", color)}>{value}</p>
    </div>
  );
}

function markdownToHtml(md: string): string {
  return md
    .replace(/^### (.+)$/gm, '<h3 class="text-sm font-semibold mt-3 mb-1">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-base font-semibold mt-3 mb-1">$1</h2>')
    .replace(/^> (.+)$/gm, '<blockquote class="border-l-2 border-primary pl-3 text-muted-foreground italic">$1</blockquote>')
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/^\d+\. (.+)$/gm, '<li class="ml-4 list-decimal">$1</li>')
    .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc">$1</li>')
    .replace(/\n/g, "<br />");
}

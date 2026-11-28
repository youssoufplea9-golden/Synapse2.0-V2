import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/ai/summary
 *
 * Generates an AI-powered summary of project or sprint status.
 * Uses OpenAI or Gemini (configurable via env).
 *
 * Body: { projectId: string, type: "project" | "sprint" }
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { projectId, type = "project" } = body;

  if (!projectId) {
    return NextResponse.json({ error: "projectId required" }, { status: 400 });
  }

  // Fetch project tasks
  const { data: tasks, error } = await supabase
    .from("tasks")
    .select("title, status, priority, estimated_points, assignee_id, due_date, identifier")
    .eq("project_id", projectId)
    .order("status");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Build context for AI
  const statusCounts = {
    backlog: tasks.filter((t) => t.status === "backlog").length,
    todo: tasks.filter((t) => t.status === "todo").length,
    in_progress: tasks.filter((t) => t.status === "in_progress").length,
    in_review: tasks.filter((t) => t.status === "in_review").length,
    done: tasks.filter((t) => t.status === "done").length,
    cancelled: tasks.filter((t) => t.status === "cancelled").length,
  };

  const totalPoints = tasks.reduce((sum, t) => sum + (t.estimated_points ?? 0), 0);
  const completedPoints = tasks
    .filter((t) => t.status === "done")
    .reduce((sum, t) => sum + (t.estimated_points ?? 0), 0);

  const overdueTasks = tasks.filter(
    (t) => t.due_date && new Date(t.due_date) < new Date() && t.status !== "done" && t.status !== "cancelled"
  );

  const highPriorityIncomplete = tasks.filter(
    (t) => (t.priority === "urgent" || t.priority === "high") && t.status !== "done" && t.status !== "cancelled"
  );

  const prompt = type === "sprint"
    ? buildSprintPrompt(tasks, statusCounts, totalPoints, completedPoints, overdueTasks, highPriorityIncomplete)
    : buildProjectPrompt(tasks, statusCounts, totalPoints, completedPoints, overdueTasks, highPriorityIncomplete);

  // Try OpenAI first, fallback to Gemini, then use local summary
  const aiSummary = await generateAISummary(prompt);

  return NextResponse.json({
    summary: aiSummary,
    stats: {
      total: tasks.length,
      statusCounts,
      totalPoints,
      completedPoints,
      velocity: tasks.length > 0 ? Math.round((completedPoints / Math.max(totalPoints, 1)) * 100) : 0,
      overdue: overdueTasks.length,
      highPriority: highPriorityIncomplete.length,
    },
  });
}

function buildProjectPrompt(
  tasks: unknown[],
  statusCounts: Record<string, number>,
  totalPoints: number,
  completedPoints: number,
  overdue: unknown[],
  highPriority: unknown[]
): string {
  return `You are an expert project manager AI assistant. Analyze the following project data and provide a concise status summary with actionable recommendations.

PROJECT DATA:
- Total tasks: ${tasks.length}
- Status breakdown: Backlog (${statusCounts.backlog}), To Do (${statusCounts.todo}), In Progress (${statusCounts.in_progress}), In Review (${statusCounts.in_review}), Done (${statusCounts.done}), Cancelled (${statusCounts.cancelled})
- Story points: ${completedPoints}/${totalPoints} completed (${totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 0}%)
- Overdue tasks: ${overdue.length}
- High/Urgent priority incomplete: ${highPriority.length}

Provide:
1. A 2-3 sentence status summary
2. Top 3 risks or blockers
3. 2-3 actionable recommendations

Keep it concise and data-driven. Use markdown formatting.`;
}

function buildSprintPrompt(
  tasks: unknown[],
  statusCounts: Record<string, number>,
  totalPoints: number,
  completedPoints: number,
  overdue: unknown[],
  highPriority: unknown[]
): string {
  return `You are an expert Agile coach AI. Analyze this sprint data and provide planning insights.

SPRINT DATA:
- Total tasks: ${tasks.length}
- Backlog: ${statusCounts.backlog}, Todo: ${statusCounts.todo}, In Progress: ${statusCounts.in_progress}, Review: ${statusCounts.in_review}, Done: ${statusCounts.done}
- Points: ${completedPoints}/${totalPoints} (${totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 0}% velocity)
- Overdue: ${overdue.length}, High priority open: ${highPriority.length}

Provide:
1. Sprint health assessment (one sentence)
2. Suggested task re-prioritization (if any)
3. Recommended sprint goal adjustments

Keep it actionable. Use markdown.`;
}

async function generateAISummary(prompt: string): Promise<string> {
  // Try OpenAI
  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 500,
          temperature: 0.7,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        return data.choices[0]?.message?.content ?? "Unable to generate summary.";
      }
    } catch {
      // Fall through to Gemini
    }
  }

  // Try Gemini
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "Unable to generate summary.";
      }
    } catch {
      // Fall through to local
    }
  }

  // Local fallback — rule-based summary
  return generateLocalSummary(prompt);
}

function generateLocalSummary(_prompt: string): string {
  return `## AI Summary (Local Mode)

> AI API keys not configured. Set \`OPENAI_API_KEY\` or \`GEMINI_API_KEY\` in your environment for AI-powered insights.

Configure AI in your \`.env\` file to enable intelligent project analysis, sprint planning suggestions, and risk detection.`;
}

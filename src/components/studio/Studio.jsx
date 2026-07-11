"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_SUBTITLE_FONT, SUBTITLE_FONTS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useState } from "react";

const STATUS_LABELS = {
  created: "Starting…",
  script_generating: "Writing script",
  script_ready: "Script ready",
  assets_generating: "Generating images & audio",
  assets_ready: "Assets ready",
  rendering: "Rendering video",
  completed: "Complete",
  failed: "Failed",
};

function getProgressValue(project) {
  if (!project) return 0;
  const statusOrder = [
    "created",
    "script_generating",
    "script_ready",
    "assets_generating",
    "assets_ready",
    "rendering",
    "completed",
  ];
  const idx = statusOrder.indexOf(project.status);
  if (idx === -1) return project.status === "failed" ? 0 : 0;

  let base = (idx / (statusOrder.length - 1)) * 100;

  if (project.status === "assets_generating" && project.scenes?.length) {
    const done = project.scenes.filter((s) => s.status === "done").length;
    const sceneProgress =
      (done / project.scenes.length) * (100 / (statusOrder.length - 1));
    base = (3 / (statusOrder.length - 1)) * 100 + sceneProgress;
  }

  return Math.min(100, Math.round(base));
}

export function Studio() {
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [showWatermark, setShowWatermark] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [subtitleFont, setSubtitleFont] = useState(DEFAULT_SUBTITLE_FONT);
  const [submitting, setSubmitting] = useState(false);
  const [project, setProject] = useState(null);
  const [error, setError] = useState(null);

  const pollProject = useCallback(async (id) => {
    const res = await fetch(`/api/projects/${id}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.project;
  }, []);

  useEffect(() => {
    if (!project?.id) return undefined;
    if (project.status === "completed" || project.status === "failed")
      return undefined;

    const interval = setInterval(async () => {
      const updated = await pollProject(project.id);
      if (updated) setProject(updated);
    }, 2000);

    return () => clearInterval(interval);
  }, [project?.id, project?.status, pollProject]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          aspectRatio,
          showWatermark,
          showSubtitles,
          subtitleFont,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create project");

      setProject(data.project);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  const isRunning =
    project && !["completed", "failed"].includes(project.status);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">1video</h1>
        <p className="text-muted-foreground">
          AI faceless video studio — enter a topic and get a full video.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create video</CardTitle>
          <CardDescription>
            Script, images, voiceover, and render — all from one prompt.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="flex flex-col gap-5 pb-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="prompt">Topic / prompt</Label>
              <Textarea
                id="prompt"
                placeholder="e.g. 5 mind-blowing facts about black holes"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                required
                disabled={Boolean(isRunning)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label>Aspect ratio</Label>
              <Select
                value={aspectRatio}
                onValueChange={setAspectRatio}
                disabled={Boolean(isRunning)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select aspect ratio" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="16:9">
                      16:9 — YouTube (2–4 min)
                    </SelectItem>
                    <SelectItem value="9:16">
                      9:16 — Shorts / Reels (~40s)
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <Label htmlFor="watermark">1video watermark</Label>
                <p className="text-sm text-muted-foreground">
                  Show brand watermark on rendered video
                </p>
              </div>
              <Switch
                id="watermark"
                checked={showWatermark}
                onCheckedChange={setShowWatermark}
                disabled={Boolean(isRunning)}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <Label htmlFor="subtitles">Subtitles</Label>
                <p className="text-sm text-muted-foreground">
                  Burn animated captions into the video
                </p>
              </div>
              <Switch
                id="subtitles"
                checked={showSubtitles}
                onCheckedChange={setShowSubtitles}
                disabled={Boolean(isRunning)}
              />
            </div>

            {showSubtitles && (
              <div className="flex flex-col gap-2">
                <Label>Subtitle font</Label>
                <Select
                  value={subtitleFont}
                  onValueChange={setSubtitleFont}
                  disabled={Boolean(isRunning)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select font" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {SUBTITLE_FONTS.map((font) => (
                        <SelectItem key={font.id} value={font.id}>
                          {font.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={submitting || Boolean(isRunning)}>
              {submitting
                ? "Starting…"
                : isRunning
                  ? "Generating…"
                  : "Generate video"}
            </Button>
          </CardFooter>
        </form>
      </Card>

      {project && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <CardTitle>Progress</CardTitle>
              <Badge
                variant={
                  project.status === "failed" ? "destructive" : "secondary"
                }
              >
                {STATUS_LABELS[project.status] ?? project.status}
              </Badge>
            </div>
            <CardDescription className="truncate">
              {project.prompt}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Progress value={getProgressValue(project)} />

            {project.scenes?.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">Scenes</p>
                <ul className="flex flex-col gap-1">
                  {project.scenes.map((scene, i) => (
                    <li
                      key={`scene-${scene.narration}`}
                      className="flex items-center justify-between gap-2 text-sm text-muted-foreground"
                    >
                      <span className="truncate">
                        {i + 1}. {scene.narration?.slice(0, 60)}
                        {(scene.narration?.length ?? 0) > 60 ? "…" : ""}
                      </span>
                      <Badge variant="outline">{scene.status}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {project.status === "failed" && project.error && (
              <Alert variant="destructive">
                <AlertTitle>Generation failed</AlertTitle>
                <AlertDescription>
                  {project.failedStep ? `Step: ${project.failedStep}. ` : ""}
                  {project.error}
                </AlertDescription>
              </Alert>
            )}

            {project.status === "completed" && project.videoUrl && (
              <div className="flex flex-col gap-3">
                <video
                  controls
                  className="w-full rounded-lg border"
                  src={project.videoUrl}
                >
                  <track kind="captions" />
                </video>
                <a
                  href={project.videoUrl}
                  download={`1video-${project.id}.mp4`}
                  className={cn(buttonVariants({ variant: "outline" }))}
                >
                  Download MP4
                </a>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

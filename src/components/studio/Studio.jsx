"use client";

import { ProjectList } from "@/components/studio/ProjectList";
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
import {
  getProgressValue,
  isProjectInProgress,
  isResumable,
  STATUS_LABELS,
} from "@/lib/project-progress";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useState } from "react";

export function Studio() {
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [showWatermark, setShowWatermark] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [subtitleFont, setSubtitleFont] = useState(DEFAULT_SUBTITLE_FONT);
  const [submitting, setSubmitting] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [project, setProject] = useState(null);
  const [error, setError] = useState(null);
  const [resumingId, setResumingId] = useState(null);
  const [listRefreshKey, setListRefreshKey] = useState(0);

  const pollProject = useCallback(async (id) => {
    const res = await fetch(`/api/projects/${id}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.project;
  }, []);

  useEffect(() => {
    if (!selectedProjectId) {
      setProject(null);
      return undefined;
    }

    let cancelled = false;

    async function load() {
      const data = await pollProject(selectedProjectId);
      if (!cancelled && data) setProject(data);
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [selectedProjectId, pollProject]);

  useEffect(() => {
    if (!selectedProjectId || !project) return undefined;

    const shouldPoll =
      project.pipelineActive ||
      (isProjectInProgress(project) && !project.stalled);

    if (!shouldPoll) return undefined;

    const interval = setInterval(async () => {
      const updated = await pollProject(selectedProjectId);
      if (updated) {
        setProject(updated);
        if (
          updated.status === "completed" ||
          updated.status === "failed" ||
          updated.stalled
        ) {
          setListRefreshKey((k) => k + 1);
        }
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [selectedProjectId, project, pollProject]);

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

      setSelectedProjectId(data.project.id);
      setProject(data.project);
      setListRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResume(projectId) {
    setResumingId(projectId);
    setError(null);

    try {
      const res = await fetch(`/api/projects/${projectId}/resume`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to resume project");

      setSelectedProjectId(projectId);
      setProject(data.project);
      setListRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resume");
    } finally {
      setResumingId(null);
    }
  }

  const isRunning =
    project &&
    (project.pipelineActive ||
      (isProjectInProgress(project) && !project.stalled));

  const canResumeSelected =
    project && isResumable(project) && !project.pipelineActive;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-12">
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
                disabled={Boolean(isRunning && selectedProjectId)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label>Aspect ratio</Label>
              <Select
                value={aspectRatio}
                onValueChange={setAspectRatio}
                disabled={Boolean(isRunning && selectedProjectId)}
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
                disabled={Boolean(isRunning && selectedProjectId)}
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
                disabled={Boolean(isRunning && selectedProjectId)}
              />
            </div>

            {showSubtitles && (
              <div className="flex flex-col gap-2">
                <Label>Subtitle font</Label>
                <Select
                  value={subtitleFont}
                  onValueChange={setSubtitleFont}
                  disabled={Boolean(isRunning && selectedProjectId)}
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
            <Button type="submit" disabled={submitting}>
              {submitting ? "Starting…" : "Generate video"}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <div className="flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-semibold">Your projects</h2>
          <p className="text-sm text-muted-foreground">
            All local generations — click a card to view details or resume.
          </p>
        </div>
        <ProjectList
          selectedProjectId={selectedProjectId}
          onSelectProject={setSelectedProjectId}
          onResumeProject={handleResume}
          resumingId={resumingId}
          refreshKey={listRefreshKey}
        />
      </div>

      {project && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <CardTitle>Project details</CardTitle>
              <div className="flex items-center gap-2">
                {canResumeSelected && (
                  <Button
                    size="sm"
                    disabled={resumingId === project.id}
                    onClick={() => handleResume(project.id)}
                  >
                    Resume
                  </Button>
                )}
                <Badge
                  variant={
                    project.status === "failed" ? "destructive" : "secondary"
                  }
                >
                  {STATUS_LABELS[project.status] ?? project.status}
                </Badge>
              </div>
            </div>
            <CardDescription className="truncate">{project.prompt}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Progress value={getProgressValue(project)} />

            {project.stalled && (
              <Alert>
                <AlertTitle>Generation interrupted</AlertTitle>
                <AlertDescription>
                  This project stopped at &ldquo;
                  {STATUS_LABELS[project.status] ?? project.status}&rdquo; and is
                  no longer running (the server may have restarted). Click
                  Resume to continue from where it left off.
                </AlertDescription>
              </Alert>
            )}

            {project.pipelineActive && (
              <p className="text-sm text-primary">Pipeline running…</p>
            )}

            {project.scenes?.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">
                  Scenes ({project.scenes.filter((s) => s.status === "done").length}/
                  {project.scenes.length} done)
                </p>
                <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto">
                  {project.scenes.map((scene, i) => (
                    <li
                      key={`scene-${i}-${scene.narration?.slice(0, 20)}`}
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

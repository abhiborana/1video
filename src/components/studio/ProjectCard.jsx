"use client";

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
import { Progress } from "@/components/ui/progress";
import { STATUS_LABELS } from "@/lib/project-progress";
import { cn } from "@/lib/utils";

function formatDate(iso) {
  if (!iso) return "Unknown date";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatCost(costUsd) {
  if (!costUsd) return null;
  return `$${costUsd.toFixed(3)}`;
}

export function ProjectCard({
  project,
  selected,
  onSelect,
  onResume,
  resuming,
}) {
  const showSceneProgress =
    project.status === "assets_generating" && project.sceneCount > 0;

  return (
    <Card
      className={cn(
        "cursor-pointer transition-colors hover:border-primary/50",
        selected && "border-primary ring-1 ring-primary/30",
      )}
      onClick={() => onSelect(project.id)}
    >
      <CardHeader className="gap-2 pb-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="line-clamp-2 text-base leading-snug">
            {project.prompt}
          </CardTitle>
          <Badge
            variant={project.status === "failed" ? "destructive" : "secondary"}
            className="shrink-0"
          >
            {STATUS_LABELS[project.status] ?? project.status}
          </Badge>
        </div>
        <CardDescription className="flex flex-wrap items-center gap-2">
          <span>{project.aspectRatio}</span>
          <span>·</span>
          <span>{formatDate(project.createdAt)}</span>
          {formatCost(project.costUsd) && (
            <>
              <span>·</span>
              <span>{formatCost(project.costUsd)}</span>
            </>
          )}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-2 pb-3">
        <Progress value={project.progressPercent} />
        {showSceneProgress && (
          <p className="text-xs text-muted-foreground">
            {project.scenesDone} / {project.sceneCount} scenes
          </p>
        )}
        {project.pipelineActive && (
          <p className="text-xs text-primary">Pipeline running…</p>
        )}
        {project.stalled && (
          <p className="text-xs text-amber-600">Interrupted — resume to continue</p>
        )}
        {project.status === "failed" && project.error && (
          <p className="line-clamp-2 text-xs text-destructive">{project.error}</p>
        )}
      </CardContent>

      <CardFooter className="gap-2" onClick={(e) => e.stopPropagation()}>
        <Button variant="outline" size="sm" onClick={() => onSelect(project.id)}>
          Open
        </Button>
        {project.isResumable && (
          <Button
            size="sm"
            disabled={resuming || project.pipelineActive}
            onClick={() => onResume(project.id)}
          >
            {project.pipelineActive ? "Running…" : "Resume"}
          </Button>
        )}
        {project.status === "completed" && project.videoUrl && (
          <a
            href={project.videoUrl}
            download={`1video-${project.id}.mp4`}
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
          >
            Download
          </a>
        )}
      </CardFooter>
    </Card>
  );
}

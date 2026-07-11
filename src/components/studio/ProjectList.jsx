"use client";

import { ProjectCard } from "@/components/studio/ProjectCard";
import { isProjectInProgress } from "@/lib/project-progress";
import { useCallback, useEffect, useState } from "react";

export function ProjectList({
  selectedProjectId,
  onSelectProject,
  onResumeProject,
  resumingId,
  refreshKey,
}) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchProjects = useCallback(async () => {
    const res = await fetch("/api/projects");
    if (!res.ok) return;
    const data = await res.json();
    setProjects(data.projects ?? []);
    setLoading(false);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: refreshKey intentionally forces a refetch
  useEffect(() => {
    fetchProjects();
  }, [fetchProjects, refreshKey]);

  useEffect(() => {
    const hasActivity = projects.some(
      (p) => p.pipelineActive || (isProjectInProgress(p) && !p.stalled),
    );
    if (!hasActivity) return undefined;

    const interval = setInterval(fetchProjects, 3000);
    return () => clearInterval(interval);
  }, [projects, fetchProjects]);

  if (loading) {
    return (
      <p className="text-sm text-muted-foreground">Loading projects…</p>
    );
  }

  if (projects.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No projects yet. Create your first video above.
      </p>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {projects.map((project) => (
        <ProjectCard
          key={project.id}
          project={project}
          selected={selectedProjectId === project.id}
          onSelect={onSelectProject}
          onResume={onResumeProject}
          resuming={resumingId === project.id}
        />
      ))}
    </div>
  );
}

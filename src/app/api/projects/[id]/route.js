import { NextResponse } from "next/server";
import { readProject } from "@/lib/storage/project-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request, { params }) {
  const { id } = await params;

  try {
    const project = await readProject(id);
    return NextResponse.json({ project });
  } catch {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
}

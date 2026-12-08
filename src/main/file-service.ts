import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { WorkspaceEntry } from "../shared/ipc-contract";

export const readWorkspaceTree = async (
  root: string,
  directory = "",
): Promise<WorkspaceEntry[]> => {
  const base = directory.length === 0 ? root : directory;
  const entries = await readdir(base, { withFileTypes: true });
  return entries
    .filter(
      (entry) =>
        entry.name !== ".git" &&
        entry.name !== "node_modules" &&
        entry.name !== "build",
    )
    .map((entry): WorkspaceEntry => ({
      name: entry.name,
      path: join(base, entry.name),
      directory: entry.isDirectory(),
    }))
    .sort(
      (a, b) =>
        Number(b.directory) - Number(a.directory) ||
        a.name.localeCompare(b.name),
    );
};

export const readTextFile = async (path: string) => ({
  path,
  contents: await readFile(path, "utf8"),
});
export const writeTextFile = async (path: string, contents: string) =>
  writeFile(path, contents, "utf8");

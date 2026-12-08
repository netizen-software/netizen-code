import { execFile } from "node:child_process";
import type { GitEntry } from "../shared/ipc-contract";

const execute = (file: string, args: string[], cwd: string): Promise<string> =>
  new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      { cwd, maxBuffer: 10 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) reject(new Error(stderr.trim() || error.message));
        else resolve(stdout);
      },
    );
  });

export const getGitStatus = async (cwd: string): Promise<GitEntry[]> => {
  const output = await execute("git", ["status", "--porcelain=v1"], cwd);
  return output
    .split("\n")
    .filter(Boolean)
    .map((line) => ({ status: line.slice(0, 2), path: line.slice(3) }));
};

export const getGitDiff = (cwd: string, path?: string): Promise<string> =>
  execute("git", path === undefined ? ["diff"] : ["diff", "--", path], cwd);

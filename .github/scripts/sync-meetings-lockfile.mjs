import { readFile } from "node:fs/promises";

const token = process.env.GITHUB_TOKEN;
const repository = process.env.GITHUB_REPOSITORY;
const branch = process.env.GITHUB_REF_NAME;
const workflowSha = process.env.GITHUB_SHA;

if (!token || !repository || !branch || !workflowSha) {
  throw new Error("Missing GitHub Actions context for lockfile synchronization.");
}

async function github(path, options = {}) {
  const response = await fetch("https://api.github.com" + path, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.headers ?? {}),
    },
  });
  const raw = await response.text();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    data = { message: raw };
  }
  if (!response.ok) {
    throw new Error("GitHub API " + response.status + ": " + (data.message ?? "request failed"));
  }
  return data;
}

const [owner, repo] = repository.split("/");
const head = await github("/repos/" + owner + "/" + repo + "/git/ref/heads/" + branch);

if (head.object?.sha !== workflowSha) {
  console.log("Skipped: a newer branch commit already exists.");
  process.exit(0);
}

const [packageJsonRaw, packageLockRaw] = await Promise.all([
  readFile("package.json", "utf8"),
  readFile("package-lock.json"),
]);
const packageJson = JSON.parse(packageJsonRaw);
const packageLock = JSON.parse(packageLockRaw.toString("utf8"));
const rootDependencies = packageLock.packages?.[""]?.dependencies ?? {};

for (const [name, version] of Object.entries(packageJson.dependencies ?? {})) {
  if (rootDependencies[name] !== version) {
    throw new Error("Generated package-lock.json is not synchronized for " + name);
  }
}

const filePath = "/repos/" + owner + "/" + repo + "/contents/package-lock.json";
const existing = await github(filePath + "?ref=" + encodeURIComponent(branch));
const nextContent = packageLockRaw.toString("base64");
const existingContent = (existing.content ?? "").replace(/\s/g, "");

if (existingContent === nextContent) {
  console.log("package-lock.json is already synchronized.");
  process.exit(0);
}

await github(filePath, {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    message: "build(deps): synchronize pinned npm lockfile",
    content: nextContent,
    sha: existing.sha,
    branch,
  }),
});

console.log("Committed synchronized package-lock.json to " + branch + ".");

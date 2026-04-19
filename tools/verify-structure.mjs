import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const sourcePath = path.join(
  root,
  "Rules",
  "Website",
  "FolderStructure",
  "GRADUS-Website-Full-Structure.md",
);

const markdown = fs.readFileSync(sourcePath, "utf8");
const blockMatch = markdown.match(/```text\s*([\s\S]*?)```/);

if (!blockMatch) {
  throw new Error("Tree block not found");
}

const lines = blockMatch[1].split(/\r?\n/);
const stack = [];
const missing = [];

for (const rawLine of lines) {
  const line = rawLine.trimEnd();

  if (!line || /^website-app\/?$/.test(line)) {
    continue;
  }

  const lineMatch = line.match(/^((?:\|   |    )*)(?:\|-- |`-- )(.+)$/);

  if (!lineMatch) {
    continue;
  }

  const depth = Math.floor(lineMatch[1].length / 4);
  const name = lineMatch[2].trim();

  while (stack.length > depth) {
    stack.pop();
  }

  const relPath = path.join(...stack, name);
  const absPath = path.join(root, relPath);

  if (name.endsWith("/")) {
    const dirPath = absPath.replace(/[\\/]+$/, "");

    if (!fs.existsSync(dirPath)) {
      missing.push(relPath);
    }

    stack.push(name.slice(0, -1));
    continue;
  }

  if (!fs.existsSync(absPath)) {
    missing.push(relPath);
  }
}

console.log(`Missing paths: ${missing.length}`);

if (missing.length > 0) {
  for (const entry of missing.slice(0, 100)) {
    console.log(entry);
  }
}

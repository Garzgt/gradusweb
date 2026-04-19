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
  throw new Error("Could not find text tree block in structure markdown.");
}

const tree = blockMatch[1].split(/\r?\n/);
const stack = [];

let createdFiles = 0;
let createdDirs = 0;
let skippedFiles = 0;

const defaultPageContent = `export default function Page() {
  return (
    <main>
      <h1>GRADUS Placeholder</h1>
    </main>
  );
}
`;

const defaultLayoutContent = `export default function Layout({ children }) {
  return <>{children}</>;
}
`;

const defaultRouteContent = `import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ message: "Not implemented" }, { status: 501 });
}
`;

function getFileContent(fileName) {
  if (fileName === "page.jsx") {
    return defaultPageContent;
  }

  if (fileName === "layout.jsx") {
    return defaultLayoutContent;
  }

  if (fileName === "route.js") {
    return defaultRouteContent;
  }

  if (fileName.endsWith(".css")) {
    return "/* Placeholder styles */\n";
  }

  if (fileName.endsWith(".jsx")) {
    const componentName = path
      .basename(fileName, ".jsx")
      .replace(/[^A-Za-z0-9]/g, "") || "Component";

    return `export default function ${componentName}() {\n  return null;\n}\n`;
  }

  if (fileName.endsWith(".js")) {
    const fnName =
      path.basename(fileName, ".js").replace(/[^A-Za-z0-9]/g, "") ||
      "service";

    return `export function ${fnName}Placeholder() {\n  return null;\n}\n`;
  }

  return "";
}

for (const rawLine of tree) {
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
      fs.mkdirSync(dirPath, { recursive: true });
      createdDirs += 1;
    }

    stack.push(name.slice(0, -1));
    continue;
  }

  const parentDir = path.dirname(absPath);

  if (!fs.existsSync(parentDir)) {
    fs.mkdirSync(parentDir, { recursive: true });
    createdDirs += 1;
  }

  if (fs.existsSync(absPath)) {
    skippedFiles += 1;
    continue;
  }

  fs.writeFileSync(absPath, getFileContent(path.basename(absPath)), "utf8");
  createdFiles += 1;
}

console.log(`Created files: ${createdFiles}`);
console.log(`Created directories: ${createdDirs}`);
console.log(`Skipped existing files: ${skippedFiles}`);

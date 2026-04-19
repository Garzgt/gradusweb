import fs from "node:fs/promises";
import path from "node:path";

const allowedImageExtensions = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg", ".avif"]);

function toDepartmentLabel(fileName) {
  const rawName = path.parse(fileName).name;
  const cleanedName = rawName
    .replace(/[-_]+/g, " ")
    .replace(/\blogo\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  return cleanedName
    .split(" ")
    .filter(Boolean)
    .map((word) => {
      const lowerWord = word.toLowerCase();

      if (/^[a-z]{2,6}$/.test(lowerWord)) {
        return lowerWord.toUpperCase();
      }

      return lowerWord.charAt(0).toUpperCase() + lowerWord.slice(1);
    })
    .join(" ");
}

export async function getDepartmentLogos() {
  const departmentLogosDir = path.join(process.cwd(), "public", "images", "departments");

  try {
    const entries = await fs.readdir(departmentLogosDir, { withFileTypes: true });

    return entries
      .filter((entry) => {
        if (!entry.isFile()) {
          return false;
        }

        const extension = path.extname(entry.name).toLowerCase();
        return allowedImageExtensions.has(extension);
      })
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((entry, index) => ({
        id: `department-${index + 1}`,
        name: toDepartmentLabel(entry.name),
        src: `/images/departments/${entry.name}`,
      }));
  } catch {
    return [];
  }
}

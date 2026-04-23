export const PROGRAM_CATALOG = [
  {
    code: "BSIT",
    name: "Bachelor of Science in Information Technology",
    logo: "/images/departments/bsit-logo.png",
  },
  {
    code: "BSBA",
    name: "Bachelor of Science in Business Administration",
    logo: "/images/departments/bsba-logo.png",
  },
  {
    code: "BEED",
    name: "Bachelor of Elementary Education",
    logo: "/images/departments/beed-logo.png",
  },
  {
    code: "BSHM",
    name: "Bachelor of Science in Hospitality Management",
    logo: "/images/departments/bshm-logo.png",
  },
];

export const PROGRAM_NAME_BY_CODE = PROGRAM_CATALOG.reduce((acc, item) => {
  acc[item.code] = item.name;
  return acc;
}, {});

const CODE_INDEX = PROGRAM_CATALOG.reduce((acc, item, index) => {
  acc[item.code] = index;
  return acc;
}, {});

const PROGRAM_BY_CODE = PROGRAM_CATALOG.reduce((acc, item) => {
  acc[item.code] = item;
  return acc;
}, {});

export function normalizeProgramCode(value) {
  return String(value ?? "").trim().toUpperCase();
}

export function normalizeProgramName(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

export function isSupportedProgramCode(code) {
  return Object.hasOwn(PROGRAM_NAME_BY_CODE, normalizeProgramCode(code));
}

export function getMissingProgramCatalogRows(programs) {
  const existingCodes = new Set(
    (programs ?? []).map((program) => normalizeProgramCode(program.code))
  );

  return PROGRAM_CATALOG.filter((item) => !existingCodes.has(item.code));
}

export function sortProgramsByCatalog(programs) {
  return [...(programs ?? [])].sort((a, b) => {
    const codeA = normalizeProgramCode(a?.code);
    const codeB = normalizeProgramCode(b?.code);

    const indexA = CODE_INDEX[codeA] ?? Number.MAX_SAFE_INTEGER;
    const indexB = CODE_INDEX[codeB] ?? Number.MAX_SAFE_INTEGER;

    if (indexA !== indexB) return indexA - indexB;
    return codeA.localeCompare(codeB);
  });
}

export function getProgramCatalogEntry(code) {
  return PROGRAM_BY_CODE[normalizeProgramCode(code)] ?? null;
}

export function getDepartmentLogoSrc(code) {
  const entry = getProgramCatalogEntry(code);
  return entry?.logo ?? PROGRAM_CATALOG[0].logo;
}

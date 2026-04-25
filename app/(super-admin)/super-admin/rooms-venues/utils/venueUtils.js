export const VENUE_TYPE_OPTIONS = [
  { value: "lecture", label: "Lecture Room" },
  { value: "lab", label: "Laboratory" },
  { value: "open_area", label: "Open Area" },
  { value: "off_campus", label: "Off Campus" },
];

export const VENUE_SUBTYPE_OPTIONS_BY_TYPE = {
  lecture: [{ value: "General", label: "General" }],
  lab: [
    { value: "Computer Lab", label: "Computer Lab" },
    { value: "Kitchen", label: "Kitchen" },
    { value: "Function Hall", label: "Function Hall" },
  ],
  open_area: [
    { value: "PE Area", label: "PE Area" },
    { value: "Conference Hall", label: "Conference Hall" },
  ],
  off_campus: [{ value: "External", label: "External" }],
};

export const VENUE_TYPE_ACCENT = {
  lecture: "#3b82f6",
  lab: "#7c3aed",
  open_area: "#16a34a",
  off_campus: "#ea580c",
};

export function getVenueSubtypeOptions(venueType) {
  return VENUE_SUBTYPE_OPTIONS_BY_TYPE[venueType] ?? [];
}

export function getVenueTypeAccent(venueType) {
  return VENUE_TYPE_ACCENT[venueType] ?? "#6b7280";
}

export function getVenueTypeLabel(venueType) {
  return VENUE_TYPE_OPTIONS.find((o) => o.value === venueType)?.label ?? venueType ?? "—";
}

const termOptions = ["1st Semester", "2nd Semester", "Summer Term"];
const yearOptions = ["2025-2026", "2024-2025", "2023-2024"];
const programOptions = [
  "All Programs",
  "BS Information Technology",
  "BS Computer Science",
  "BS Business Administration",
  "BSEd",
  "BS Civil Engineering",
];

const maskedNames = [
  "A*** S***",
  "M*** R***",
  "J*** D***",
  "K*** L***",
  "P*** T***",
  "R*** M***",
  "L*** G***",
  "D*** F***",
  "C*** B***",
  "N*** H***",
  "E*** V***",
  "G*** W***",
  "T*** C***",
  "Y*** P***",
  "I*** Q***",
  "O*** E***",
  "U*** K***",
  "B*** N***",
  "F*** A***",
  "S*** J***",
  "H*** U***",
  "Q*** O***",
  "V*** Y***",
  "W*** X***",
  "Z*** I***",
];

function getRecognitionLabel(rank) {
  if (rank === 1) {
    return "President's Lister";
  }

  if (rank <= 5) {
    return "University Achiever";
  }

  if (rank <= 15) {
    return "College Honor Roll";
  }

  return "Academic Distinction";
}

function getProgramByRank(rank) {
  const programs = [
    "BS Information Technology",
    "BS Computer Science",
    "BS Business Administration",
    "BSEd",
    "BS Civil Engineering",
  ];

  return programs[(rank - 1) % programs.length];
}

const achievers = Array.from({ length: 25 }, (_, index) => {
  const rank = index + 1;

  return {
    achieverId: `achiever-${rank}`,
    rank,
    displayName: maskedNames[index],
    isMasked: true,
    program: getProgramByRank(rank),
    recognitionLabel: getRecognitionLabel(rank),
    termCode: "2nd Semester",
    academicYear: "2025-2026",
  };
});

const achieversPayload = {
  controls: {
    termOptions,
    yearOptions,
    programOptions,
  },
  updatedAt: "March 28, 2026",
  criteriaUrl: "/legal/terms#recognition-criteria",
  disclaimer:
    "Public rankings display only policy-approved and published outcomes. Draft records and sensitive identifiers are never shown.",
  achievers,
};

export function getPublicAchieversData() {
  return achieversPayload;
}


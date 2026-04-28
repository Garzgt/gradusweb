const workflowSteps = [
  {
    id: "publish-schedule",
    title: "Schedule Generation And Publication",
    summary:
      "Build deterministic schedule drafts, validate conflicts, and publish approved timetables.",
  },
  {
    id: "advising-flow",
    title: "Advising Plan Review",
    summary:
      "Draft advising plans, generate printable advising forms for physical submission, and enable teacher classlist import.",
  },
  {
    id: "teacher-posting",
    title: "Teacher Grade Posting Workflow",
    summary:
      "Encode, verify, and post final grades through accountable, role-based actions.",
  },
  {
    id: "recognition-publish",
    title: "Recognition Outcome Publishing",
    summary:
      "Publish policy-approved academic recognition after institutional validation.",
  },
];

export function getWorkflowSteps() {
  return workflowSteps;
}


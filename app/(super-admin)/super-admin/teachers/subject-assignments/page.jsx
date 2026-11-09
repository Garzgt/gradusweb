import {
  getTerms,
  getTeachersSimple,
  getAllAssignments,
  getSubjects,
  getPrograms,
  getCurriculumVersions,
  getSectionsForCoverage,
  getVenuesForRoomPicker,
  getOtherTasks,
} from "./services/assignmentService";
import AssignmentList from "./components/AssignmentList";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [terms, teachers, assignments, subjects, programs, versions, otherTasks] = await Promise.all([
    getTerms(),
    getTeachersSimple(),
    getAllAssignments(),
    getSubjects(),
    getPrograms(),
    getCurriculumVersions(),
    getOtherTasks(),
  ]);

  // Sections are fetched per-term (coverage is only meaningful for one term
  // at a time), so this is loaded for whichever term is active by default —
  // AssignmentList re-fetches when the admin switches terms.
  const activeTerm = terms.find((t) => t.is_active) ?? terms[0] ?? null;
  const [sections, venues] = await Promise.all([
    getSectionsForCoverage(activeTerm?.id ?? null),
    getVenuesForRoomPicker(),
  ]);

  return (
    <main className={styles.page}>
      <AssignmentList
        terms={terms}
        teachers={teachers}
        assignments={assignments}
        subjects={subjects}
        programs={programs}
        versions={versions}
        initialSections={sections}
        initialSectionsTermId={activeTerm?.id ?? null}
        venues={venues}
        otherTasks={otherTasks}
      />
    </main>
  );
}

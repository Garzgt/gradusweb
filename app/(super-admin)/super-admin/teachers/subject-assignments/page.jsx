import {
  getTerms,
  getTeachersSimple,
  getAllAssignments,
  getSubjects,
  getPrograms,
  getCurriculumVersions,
} from "./services/assignmentService";
import AssignmentList from "./components/AssignmentList";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [terms, teachers, assignments, subjects, programs, versions] = await Promise.all([
    getTerms(),
    getTeachersSimple(),
    getAllAssignments(),
    getSubjects(),
    getPrograms(),
    getCurriculumVersions(),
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
      />
    </main>
  );
}

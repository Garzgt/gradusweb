import {
  getTerms,
  getTeachersSimple,
  getAllAssignments,
  getSubjects,
  getPrograms,
} from "./services/assignmentService";
import AssignmentList from "./components/AssignmentList";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [terms, teachers, assignments, subjects, programs] = await Promise.all([
    getTerms(),
    getTeachersSimple(),
    getAllAssignments(),
    getSubjects(),
    getPrograms(),
  ]);

  return (
    <main className={styles.page}>
      <AssignmentList
        terms={terms}
        teachers={teachers}
        assignments={assignments}
        subjects={subjects}
        programs={programs}
      />
    </main>
  );
}

import { getStudentAccounts } from "./services/studentAccountService";
import StudentAccountList from "./components/StudentAccountList";
import styles from "./page.module.css";

export default async function StudentAccountsPage() {
  const students = await getStudentAccounts();
  return (
    <div className={styles.page}>
      <StudentAccountList initialStudents={students} />
    </div>
  );
}

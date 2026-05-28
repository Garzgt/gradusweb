import { getTeacherAccounts } from "./services/teacherAccountService";
import TeacherAccountList from "./components/TeacherAccountList";
import styles from "./page.module.css";

export default async function TeacherAccountsPage() {
  const { teachers, programs } = await getTeacherAccounts();
  return (
    <div className={styles.page}>
      <TeacherAccountList initialTeachers={teachers} programs={programs} />
    </div>
  );
}

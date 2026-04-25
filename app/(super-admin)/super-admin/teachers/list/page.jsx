import { getTeachers } from "./services/teacherService";
import TeacherList from "./components/TeacherList";
import styles from "./page.module.css";

export default async function TeachersListPage() {
  const teachers = await getTeachers();

  return (
    <div className={styles.page}>
      <TeacherList teachers={teachers} />
    </div>
  );
}

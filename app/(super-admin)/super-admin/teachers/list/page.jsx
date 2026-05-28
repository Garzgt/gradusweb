import { getTeacherPageData } from "./services/teacherService";
import TeacherList from "./components/TeacherList";
import styles from "./page.module.css";

export default async function TeachersListPage() {
  const { teachers, programs } = await getTeacherPageData();

  return (
    <div className={styles.page}>
      <TeacherList teachers={teachers} programs={programs} />
    </div>
  );
}

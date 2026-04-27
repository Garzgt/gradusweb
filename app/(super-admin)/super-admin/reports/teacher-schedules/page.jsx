import { getTeacherScheduleReportData } from "./services/teacherScheduleReportService";
import TeacherScheduleReport from "./components/TeacherScheduleReport";

export default async function TeacherSchedulesPage() {
  const { activeTerm, teachers, totalEntries } =
    await getTeacherScheduleReportData();

  return (
    <TeacherScheduleReport
      activeTerm={activeTerm}
      teachers={teachers}
      totalEntries={totalEntries}
    />
  );
}

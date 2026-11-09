import { getTeacherScheduleReportData } from "./services/teacherScheduleReportService";
import TeacherScheduleReport from "./components/TeacherScheduleReport";

export default async function TeacherSchedulesPage() {
  const { activeTerm, teachers, totalEntries, programs, dayEndTime, dayStartTime, gridHourlyView } =
    await getTeacherScheduleReportData();

  return (
    <TeacherScheduleReport
      activeTerm={activeTerm}
      teachers={teachers}
      totalEntries={totalEntries}
      programs={programs}
      dayEndTime={dayEndTime}
      dayStartTime={dayStartTime}
      gridHourlyView={gridHourlyView}
    />
  );
}

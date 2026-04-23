import SubjectList from "./components/SubjectList";
import styles from "./page.module.css";
import {
  getCurriculumSubjectsPageData,
  parseSubjectSearchParams,
} from "./services/subjectService";

export default async function Page({ searchParams }) {
  const resolvedSearchParams = await searchParams;

  let queryState;

  try {
    queryState = parseSubjectSearchParams(resolvedSearchParams);
  } catch {
    queryState = parseSubjectSearchParams({});
  }

  let initialData = {
    subjects: [],
    programs: [],
    versions: [],
    prerequisiteCatalog: [],
    stats: {
      visibleCount: 0,
      activeCount: 0,
      totalCount: 0,
    },
    pagination: {
      page: queryState.page,
      pageSize: queryState.pageSize,
      totalCount: 0,
      totalPages: 1,
      from: 0,
      to: 0,
    },
    filters: {
      q: queryState.q,
      programId: queryState.programId,
      curriculumVersionId: queryState.curriculumVersionId,
      yearLevel: queryState.yearLevel,
      semester: queryState.semester,
      subjectType: queryState.subjectType,
      active: queryState.active,
    },
  };

  let initialLoadError = "";

  try {
    initialData = await getCurriculumSubjectsPageData(queryState);
  } catch (error) {
    console.error("[subjects/page]", error);
    initialLoadError =
      "Unable to load curriculum subjects right now. You can refresh and try again.";
  }

  return (
    <div className={styles.page}>
      <SubjectList initialData={initialData} initialLoadError={initialLoadError} />
    </div>
  );
}

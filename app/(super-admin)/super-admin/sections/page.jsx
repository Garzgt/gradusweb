import { getSections, getPrograms, getTerms, getCurriculumVersions } from "./services/sectionService";
import SectionList from "./components/SectionList";
import styles from "./page.module.css";

export default async function SectionsPage() {
  const [sections, programs, terms, curriculumVersions] = await Promise.all([
    getSections(),
    getPrograms(),
    getTerms(),
    getCurriculumVersions(),
  ]);

  return (
    <div className={styles.page}>
      <SectionList
        sections={sections}
        programs={programs}
        terms={terms}
        curriculumVersions={curriculumVersions}
      />
    </div>
  );
}

-- Summer Term feature. Apply manually in the Supabase SQL editor.

-- 1. Discriminator flag. A Summer term still stores semester = 1 to satisfy
--    the existing CHECK (semester = ANY (ARRAY[1, 2])) on academic_terms —
--    is_summer is what every Summer-aware code path actually checks.
ALTER TABLE public.academic_terms
  ADD COLUMN is_summer boolean NOT NULL DEFAULT false;

ALTER TABLE public.academic_terms
  ADD CONSTRAINT academic_terms_summer_semester_check
  CHECK (NOT is_summer OR semester = 1);

-- 2. Per-section manual subject+teacher roster for Summer sections (backlog /
--    retake offerings). Only ever populated for sections whose term has
--    is_summer = true; normal sections keep deriving subjects from
--    curriculum_version_id + year_level + semester as today.
--    No ON DELETE clause on any FK here — this schema never uses CASCADE/SET
--    NULL anywhere. Deleting a section cleans this table up first at the app
--    level (sectionService.js's deleteSection); deleting a term does the
--    same via deleteTermCascade — both before their own delete, to avoid an
--    FK error.
CREATE TABLE public.section_subject_offerings (
  id         uuid NOT NULL DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  term_id    uuid NOT NULL,
  teacher_id uuid,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT section_subject_offerings_pkey PRIMARY KEY (id),
  CONSTRAINT section_subject_offerings_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id),
  CONSTRAINT section_subject_offerings_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id),
  CONSTRAINT section_subject_offerings_term_id_fkey FOREIGN KEY (term_id) REFERENCES public.academic_terms(id),
  CONSTRAINT section_subject_offerings_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teachers(id),
  CONSTRAINT section_subject_offerings_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(user_id),
  CONSTRAINT section_subject_offerings_section_subject_key UNIQUE (section_id, subject_id)
);

CREATE INDEX section_subject_offerings_term_id_idx ON public.section_subject_offerings (term_id);
CREATE INDEX section_subject_offerings_section_id_idx ON public.section_subject_offerings (section_id);

-- ============================================================
-- Gradus — Achievers crowd-test data (DELETE)
-- ============================================================
-- Removes exactly the crowd-test data seeded by crowd_test_insert.sql
-- and nothing else. Matches purely on the 'TEST-' student_number
-- prefix, which real students never have.
--
-- Order matters: academic_honors.student_id -> students.id is a
-- non-cascading foreign key, so the child rows must go first or
-- the student delete will fail with a foreign-key violation.
-- ============================================================

DELETE FROM academic_honors
WHERE student_id IN (SELECT id FROM students WHERE student_number LIKE 'TEST-%');

DELETE FROM students
WHERE student_number LIKE 'TEST-%';

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Gradus Academic Domain Constraints

- Semester values must be limited to 1 and 2 only (1st Semester, 2nd Semester).
- Do not generate or expose Summer (semester 3) in UI, labels, validation, or database checks.
- Year level values across student, section, and curriculum workflows must be limited to 1 through 4 unless an explicit requirement says otherwise.
- When legacy snippets show semester 3 or year levels 5/6, treat them as stale and update to current policy.

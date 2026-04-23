"use client";

import { useEffect, useState } from "react";
import {
  PROGRAM_NAME_BY_CODE,
  normalizeProgramCode,
  normalizeProgramName,
} from "../utils/programCatalog";
import styles from "../page.module.css";

export default function ProgramForm({
  mode,
  program,
  availableCodes,
  onCancel,
  onSubmit,
  submitting,
}) {
  const [fields, setFields] = useState({ code: "", name: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (mode === "edit" && program) {
      setFields({
        code: normalizeProgramCode(program.code),
        name: normalizeProgramName(program.name),
      });
      setErrors({});
      setFormError("");
      return;
    }

    const defaultCode = normalizeProgramCode(availableCodes?.[0]);
    setFields({
      code: defaultCode,
      name: PROGRAM_NAME_BY_CODE[defaultCode] ?? "",
    });
    setErrors({});
    setFormError("");
  }, [availableCodes, mode, program]);

  function setField(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError("");
  }

  function handleCodeChange(value) {
    const nextCode = normalizeProgramCode(value);
    const defaultName = PROGRAM_NAME_BY_CODE[nextCode] ?? "";

    setFields((prev) => {
      const currentDefault = PROGRAM_NAME_BY_CODE[normalizeProgramCode(prev.code)] ?? "";
      const shouldAutofill =
        !prev.name || prev.name === currentDefault || prev.name.trim() === "";

      return {
        code: nextCode,
        name: shouldAutofill ? defaultName : prev.name,
      };
    });

    setErrors((prev) => ({ ...prev, code: undefined }));
    setFormError("");
  }

  function validate() {
    const nextErrors = {};
    const code = normalizeProgramCode(fields.code);
    const name = normalizeProgramName(fields.name);

    if (mode === "create") {
      if (!code) {
        nextErrors.code = "Program code is required.";
      } else if (!(availableCodes ?? []).includes(code)) {
        nextErrors.code = "Program code is not available.";
      }
    }

    if (!name) {
      nextErrors.name = "Program name is required.";
    }

    return nextErrors;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      code: normalizeProgramCode(fields.code),
      name: normalizeProgramName(fields.name),
    };

    const result = await onSubmit(payload);
    if (!result?.success) {
      setFormError(result?.message || "Unable to save program.");
    }
  }

  const isCreate = mode === "create";

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanel}>
        <h2 className={styles.formTitle}>
          {isCreate ? "Add Program" : "Update Program"}
        </h2>

        <form onSubmit={handleSubmit} className={styles.formBody} noValidate>
          <div className={styles.formField}>
            <label className={styles.formLabel}>Program Code</label>

            {isCreate ? (
              <select
                className={`${styles.input} ${errors.code ? styles.inputError : ""}`}
                value={fields.code}
                onChange={(event) => handleCodeChange(event.target.value)}
                disabled={submitting}
              >
                {(availableCodes ?? []).map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            ) : (
              <input className={styles.input} value={fields.code} disabled readOnly />
            )}

            {errors.code && <span className={styles.fieldError}>{errors.code}</span>}
            <p className={styles.inlineHelp}>
              Allowed catalog codes: BSIT, BSBA, BEED, BSHM.
            </p>
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Program Name</label>
            <input
              className={`${styles.input} ${errors.name ? styles.inputError : ""}`}
              type="text"
              value={fields.name}
              onChange={(event) => setField("name", event.target.value)}
              placeholder="Enter program display name"
              disabled={submitting}
              autoComplete="off"
            />
            {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
          </div>

          {formError && <span className={styles.fieldError}>{formError}</span>}

          <div className={styles.formActions}>
            <button
              type="button"
              className={styles.btnCancel}
              onClick={onCancel}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className={styles.btnSubmit} disabled={submitting}>
              {submitting
                ? "Saving..."
                : isCreate
                  ? "Add Program"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


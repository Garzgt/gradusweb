"use client";

import { useState, useRef } from "react";
import { normalizeProgramCode, normalizeProgramName } from "../utils/programCatalog";
import { uploadProgramLogoAction } from "../actions/programActions";
import styles from "../page.module.css";

const CODE_FORMAT = /^[A-Z0-9]{2,10}$/;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_SIZE = 2 * 1024 * 1024;

export default function ProgramForm({ mode, program, onCancel, onSubmit, submitting }) {
  const isEdit = mode === "edit";

  const [fields, setFields] = useState(() => {
    if (isEdit && program) {
      return {
        code: normalizeProgramCode(program.code),
        name: normalizeProgramName(program.name),
      };
    }
    return { code: "", name: "" };
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(program?.logo_url ?? null);
  const [logoRemoved, setLogoRemoved] = useState(false);
  const fileInputRef = useRef(null);
  const formRef = useRef(null);

  const avatarLabel = fields.code?.slice(0, 3) || (isEdit ? "?" : "NEW");
  const displayName = normalizeProgramName(fields.name) || (isEdit ? "Program" : "New Program");

  function setField(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError("");
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setFormError("Only JPEG, PNG, WebP, or GIF images are allowed.");
      return;
    }
    if (file.size > MAX_SIZE) {
      setFormError("Image must be smaller than 2MB.");
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setLogoRemoved(false);
    setFormError("");
  }

  function handleRemoveLogo() {
    setSelectedFile(null);
    setPreviewUrl(null);
    setLogoRemoved(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function validate() {
    const nextErrors = {};
    const code = normalizeProgramCode(fields.code);
    const name = normalizeProgramName(fields.name);
    if (!isEdit) {
      if (!code) nextErrors.code = "Program code is required.";
      else if (!CODE_FORMAT.test(code))
        nextErrors.code = "Code must be 2–10 uppercase letters or digits (e.g. BSCS).";
    }
    if (!name) nextErrors.name = "Program name is required.";
    return nextErrors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) { setErrors(nextErrors); return; }

    let logoUrl = logoRemoved ? null : (program?.logo_url ?? null);
    if (selectedFile) {
      const fd = new FormData();
      fd.append("file", selectedFile);
      const uploadResult = await uploadProgramLogoAction(fd);
      if (!uploadResult.success) {
        setFormError(uploadResult.message || "Logo upload failed.");
        return;
      }
      logoUrl = uploadResult.url;
    }

    const payload = {
      code: normalizeProgramCode(fields.code),
      name: normalizeProgramName(fields.name),
      logo_url: logoUrl,
    };

    const result = await onSubmit(payload);
    if (!result?.success) {
      setFormError(result?.message || "Unable to save program.");
    }
  }

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanelV2}>

        {/* ── Header ── */}
        <div className={styles.formHeaderV2}>
          <div className={styles.formHeaderLeft}>
            <div className={styles.formAvatarLg}>
              {previewUrl ? (
                <img src={previewUrl} alt="logo" className={styles.formAvatarImg} />
              ) : (
                avatarLabel
              )}
            </div>
            <div>
              <p className={styles.formHeaderName}>{displayName}</p>
              <p className={styles.formHeaderSub}>
                {isEdit ? "Edit program record" : "New academic program"}
              </p>
            </div>
          </div>
          <button
            type="button"
            className={styles.formCloseBtn}
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </div>

        <form ref={formRef} onSubmit={handleSubmit} noValidate className={styles.formBodyV2}>

          {/* ── Section: Program Details ── */}
          <div className={styles.formSectionV2}>
            <div className={styles.formSectionHeadV2}>
              <span className={styles.formSectionIconV2}><DetailsIcon /></span>
              <span>Program Details</span>
            </div>

            <div className={styles.formField} style={{ marginBottom: 12 }}>
              <label className={styles.formLabel}>
                Program Code <span className={styles.req}>*</span>
              </label>
              {!isEdit ? (
                <input
                  className={`${styles.inputV2} ${errors.code ? styles.inputError : ""}`}
                  type="text"
                  value={fields.code}
                  onChange={(e) => setField("code", e.target.value.toUpperCase())}
                  placeholder="e.g. BSCS"
                  maxLength={10}
                  disabled={submitting}
                  autoComplete="off"
                />
              ) : (
                <input className={styles.inputV2} value={fields.code} disabled readOnly />
              )}
              {errors.code && <span className={styles.fieldError}>{errors.code}</span>}
              {!isEdit && (
                <p className={styles.inlineHelp}>2–10 uppercase letters or digits. Must be unique.</p>
              )}
            </div>

            <div className={styles.formField}>
              <label className={styles.formLabel}>
                Program Name <span className={styles.req}>*</span>
              </label>
              <input
                className={`${styles.inputV2} ${errors.name ? styles.inputError : ""}`}
                type="text"
                value={fields.name}
                onChange={(e) => setField("name", e.target.value)}
                placeholder="e.g. Bachelor of Science in Computer Science"
                disabled={submitting}
                autoComplete="off"
              />
              {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
            </div>
          </div>

          {/* ── Section: Branding ── */}
          <div className={styles.formSectionV2}>
            <div className={styles.formSectionHeadV2}>
              <span className={styles.formSectionIconV2}><ImageIcon /></span>
              <span>Branding</span>
            </div>

            <div className={styles.formField}>
              <label className={styles.formLabel}>
                Program Logo <span className={styles.opt}>optional</span>
              </label>
              <div className={styles.logoUploadRow}>
                <button
                  type="button"
                  className={`${styles.logoUploadBox} ${previewUrl ? styles.logoUploadBoxFilled : ""}`}
                  onClick={() => fileInputRef.current?.click()}
                  disabled={submitting}
                  title="Click to upload logo"
                >
                  {previewUrl ? (
                    <img src={previewUrl} alt="Logo preview" className={styles.logoUploadPreviewImg} />
                  ) : (
                    <span className={styles.logoUploadPlaceholder}>
                      <UploadIcon />
                      <span className={styles.logoUploadPlaceholderText}>Upload</span>
                    </span>
                  )}
                </button>
                <div className={styles.logoUploadInfo}>
                  <p className={styles.logoUploadHint}>
                    Click the box to select an image.
                    <br />
                    JPG, PNG, WebP · Max 2MB
                  </p>
                  {previewUrl && (
                    <button
                      type="button"
                      className={styles.logoRemoveBtn}
                      onClick={handleRemoveLogo}
                      disabled={submitting}
                    >
                      Remove logo
                    </button>
                  )}
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                style={{ display: "none" }}
                onChange={handleFileChange}
              />
            </div>
          </div>

          {formError && (
            <div className={styles.formErrorBanner}>{formError}</div>
          )}

        </form>

        {/* ── Footer ── */}
        <div className={styles.formFooterV2}>
          <button type="button" className={styles.btnCancel} onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
          <button
            className={styles.btnSubmitV2}
            disabled={submitting}
            onClick={() => formRef.current?.requestSubmit()}
          >
            {submitting
              ? (isEdit ? "Saving…" : "Creating…")
              : (isEdit ? "Save Changes" : "Add Program")}
          </button>
        </div>

      </div>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function DetailsIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
      <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 16 12 12 8 16" />
      <line x1="12" y1="12" x2="12" y2="21" />
      <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
    </svg>
  );
}

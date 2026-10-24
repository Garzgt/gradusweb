"use client";
import { useState, useRef, useEffect } from "react";
import SignaturePad from "signature_pad";
import { createSignatoryAction, updateSignatoryAction, uploadSignatorySignatureAction } from "../actions/signatoryActions";
import styles from "../page.module.css";

function DrawPad({ padRef, onChange }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;
    canvas.getContext("2d").scale(ratio, ratio);

    const pad = new SignaturePad(canvas, { penColor: "rgb(20, 20, 20)" });
    pad.addEventListener("endStroke", () => onChange(pad.isEmpty() ? null : pad.toDataURL("image/png")));
    padRef.current = pad;

    return () => pad.off();
  }, [padRef, onChange]);

  function clear() {
    padRef.current?.clear();
    onChange(null);
  }

  return (
    <div className={styles.sigPadWrap}>
      <div className={styles.sigPadCanvasWrap}>
        <canvas ref={canvasRef} className={styles.sigCanvas} />
        <span className={styles.sigPadBaseline} />
      </div>
      <div className={styles.sigPadFooter}>
        <span className={styles.sigHint}>Sign with your mouse, trackpad, or touchscreen</span>
        <button type="button" className={styles.pickerClearLink} onClick={clear}>Clear</button>
      </div>
    </div>
  );
}

export default function SignatoryForm({ signatory, onCancel, onSuccess, onError }) {
  const isEdit = !!signatory;

  const [label, setLabel] = useState(signatory?.label ?? "");
  const [name, setName] = useState(signatory?.name ?? "");
  const [title, setTitle] = useState(signatory?.title ?? "");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const existingUrl = signatory?.signature_url ?? null;
  const [removeExisting, setRemoveExisting] = useState(false);
  const [drawDataUrl, setDrawDataUrl] = useState(null);
  const drawPadRef = useRef(null);

  // The real export sizes the signature to the printed name's own width
  // (see estimateNameWidthPx in excelBuilder.js) and starts both at the
  // same left edge, which — since the widths match exactly — is the same
  // result as centering the signature over the name. The preview can't
  // replicate that estimate (it's calibrated for Arial Narrow Bold in
  // Excel, not whatever renders here), so instead it measures the name
  // text as actually rendered in this form and centers within that.
  const nameRef = useRef(null);
  const [nameWidthPx, setNameWidthPx] = useState(null);
  useEffect(() => {
    setNameWidthPx(nameRef.current?.offsetWidth ?? null);
  }, [name]);

  const showingEditableSignature = removeExisting || !existingUrl;
  // What the live preview (and, if saving, the upload) should use: a fresh
  // drawing wins over the saved one, which wins over nothing.
  const previewSignatureSrc = drawDataUrl ?? (!removeExisting ? existingUrl : null);

  function changeExisting() {
    setRemoveExisting(true);
  }

  function removeSignatureEntirely() {
    setRemoveExisting(true);
    setDrawDataUrl(null);
    drawPadRef.current?.clear();
  }

  function keepExisting() {
    setRemoveExisting(false);
    setDrawDataUrl(null);
  }

  function validate() {
    const errs = {};
    if (!label.trim()) errs.label = "Label is required.";
    if (!name.trim()) errs.name = "Name is required.";
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setSubmitting(true);
    try {
      let signatureUrl; // undefined = leave unchanged (edit only)

      if (drawDataUrl) {
        const blob = await (await fetch(drawDataUrl)).blob();
        const file = new File([blob], `signature-${Date.now()}.png`, { type: "image/png" });
        const fd = new FormData();
        fd.set("file", file);
        const result = await uploadSignatorySignatureAction(fd);
        if (!result.success) { onError(result.message); setSubmitting(false); return; }
        signatureUrl = result.url;
      } else if (removeExisting) {
        signatureUrl = null;
      }

      const payload = { label: label.trim(), name: name.trim(), title };
      if (signatureUrl !== undefined) payload.signature_url = signatureUrl;

      const result = isEdit
        ? await updateSignatoryAction(signatory.id, payload)
        : await createSignatoryAction(payload);

      setSubmitting(false);
      if (result.success) onSuccess(isEdit ? "Signatory updated." : "Signatory added.");
      else onError(result.message);
    } catch (err) {
      console.error(err);
      setSubmitting(false);
      onError("Something went wrong — please try again.");
    }
  }

  const titleLines = title.split("\n").filter(Boolean);

  return (
    <div className={styles.pickerOverlay} onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className={styles.pickerModal} style={{ width: "min(560px, 94vw)", height: "auto", maxHeight: "calc(100vh - 36px)" }}>
        <div className={styles.pickerHeader}>
          <div className={styles.pickerHeaderLeft}>
            <div className={styles.pickerIcon}><SignatureIcon /></div>
            <div>
              <p className={styles.pickerTitle}>{isEdit ? "Edit Signatory" : "Add Signatory"}</p>
              <p className={styles.pickerSub}>Shown at the bottom of every exported schedule</p>
            </div>
          </div>
          <button type="button" className={styles.pickerClose} onClick={onCancel} aria-label="Close" disabled={submitting}>
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.pickerFormFlex}>
          <div className={styles.pickerBody}>
            <div className={styles.pickerFilterField}>
              <label className={styles.pickerFilterLabel}>Label <span className={styles.sigReq}>*</span></label>
              <input
                className={styles.pickerSearchInput}
                type="text"
                placeholder="e.g. Prepared by:"
                value={label}
                onChange={(e) => { setLabel(e.target.value); setErrors((er) => ({ ...er, label: undefined })); }}
                disabled={submitting}
              />
              {errors.label && <span className={styles.sigFieldError}>{errors.label}</span>}
            </div>

            <div className={styles.pickerFilterField}>
              <label className={styles.pickerFilterLabel}>Name <span className={styles.sigReq}>*</span></label>
              <input
                className={styles.pickerSearchInput}
                type="text"
                placeholder="e.g. JUAN D. DELA CRUZ, Ph.D"
                value={name}
                onChange={(e) => { setName(e.target.value); setErrors((er) => ({ ...er, name: undefined })); }}
                disabled={submitting}
              />
              {errors.name && <span className={styles.sigFieldError}>{errors.name}</span>}
            </div>

            <div className={styles.pickerFilterField}>
              <label className={styles.pickerFilterLabel}>Title</label>
              <textarea
                className={styles.pickerTextarea}
                placeholder="e.g. Campus Director"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={submitting}
                rows={2}
              />
              <span className={styles.sigHint}>A line break here prints as a second line below the name.</span>
            </div>

            <div className={styles.pickerFilterField}>
              <label className={styles.pickerFilterLabel}>Signature</label>

              {!showingEditableSignature ? (
                <div className={styles.sigExistingWrap}>
                  <img src={existingUrl} alt="Current signature" className={styles.sigExistingImg} />
                  <div className={styles.sigExistingActions}>
                    <button type="button" className={styles.pickerClearLink} onClick={changeExisting} disabled={submitting}>
                      Change
                    </button>
                    <button type="button" className={styles.pickerClearLink} onClick={removeSignatureEntirely} disabled={submitting}>
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <DrawPad padRef={drawPadRef} onChange={setDrawDataUrl} />

                  {isEdit && existingUrl && removeExisting && (
                    <button type="button" className={styles.pickerClearLink} onClick={keepExisting} disabled={submitting}>
                      Keep current signature instead
                    </button>
                  )}
                </>
              )}
            </div>

            <div className={styles.sigPreviewCard}>
              <p className={styles.sigPreviewHeading}>Preview</p>
              <div className={styles.sigPreviewBlock}>
                <span className={styles.sigPreviewTag}>{label || "Label"}</span>
                <span
                  className={styles.sigPreviewSigRow}
                  style={nameWidthPx ? { width: nameWidthPx } : undefined}
                >
                  {previewSignatureSrc ? (
                    <img src={previewSignatureSrc} alt="" className={styles.sigPreviewImg} />
                  ) : (
                    <span className={styles.sigPreviewNoSig}>no signature</span>
                  )}
                </span>
                <span ref={nameRef} className={`${styles.sigPreviewName} ${!name ? styles.sigPreviewEmpty : ""}`}>
                  {name || "Full Name"}
                </span>
                {titleLines.length > 0 ? (
                  titleLines.map((line, i) => (
                    <span key={i} className={styles.sigPreviewTitleLine}>{line}</span>
                  ))
                ) : (
                  <span className={`${styles.sigPreviewTitleLine} ${styles.sigPreviewEmpty}`}>Title</span>
                )}
              </div>
            </div>
          </div>

          <div className={styles.pickerFooter}>
            <span />
            <div className={styles.pickerFooterActions}>
              <button type="button" className={styles.pickerCancelBtn} onClick={onCancel} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className={styles.pickerApplyBtn} disabled={submitting}>
                {submitting ? "Saving…" : isEdit ? "Save Changes" : "Add Signatory"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function SignatureIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 17c2-4 4-6 6-4s1 5 3 5 2-6 4-8 3 2 5 2" />
      <path d="M3 21h18" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

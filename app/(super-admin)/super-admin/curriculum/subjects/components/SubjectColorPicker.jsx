import styles from "../page.module.css";
import { SUBJECT_COLOR_PRESETS, normalizeHexColor } from "../utils/subjectUtils";

export default function SubjectColorPicker({ value, onChange, disabled }) {
  const resolvedValue = normalizeHexColor(value);

  return (
    <div className={styles.colorPicker}>
      <div className={styles.swatchGrid}>
        {SUBJECT_COLOR_PRESETS.map((color) => (
          <button
            key={color}
            type="button"
            className={`${styles.colorSwatch} ${
              resolvedValue === color.toUpperCase() ? styles.colorSwatchActive : ""
            }`}
            style={{ backgroundColor: color }}
            onClick={() => onChange(color)}
            disabled={disabled}
            aria-label={`Select color ${color}`}
          />
        ))}
      </div>

      <div className={styles.colorInputRow}>
        <input
          type="color"
          value={resolvedValue}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
        />
        <input
          className={styles.input}
          type="text"
          value={resolvedValue}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          maxLength={7}
          placeholder="#3B82F6"
        />
      </div>
    </div>
  );
}


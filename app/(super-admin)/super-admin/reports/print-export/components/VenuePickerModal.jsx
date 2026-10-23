"use client";
import { useState, useMemo } from "react";
import styles from "../page.module.css";

const VENUE_TYPES = [
  { value: "lecture",   label: "Lecture Rooms" },
  { value: "lab",       label: "Laboratory Rooms" },
  { value: "open_area", label: "Open Areas" },
];

export default function VenuePickerModal({ venues, selectedIds, onConfirm, onCancel }) {
  const [draftIds, setDraftIds] = useState(() => new Set(selectedIds));
  const [mode, setMode] = useState("type"); // "type" | "room"
  const [typeFilter, setTypeFilter] = useState("");
  const [search, setSearch] = useState("");

  const venuesByType = useMemo(() => {
    const m = new Map();
    for (const v of venues) {
      if (!m.has(v.venue_type)) m.set(v.venue_type, []);
      m.get(v.venue_type).push(v);
    }
    return m;
  }, [venues]);

  function typeSelectionState(type) {
    const list = venuesByType.get(type) ?? [];
    const selected = list.filter((v) => draftIds.has(v.id)).length;
    return { total: list.length, selected };
  }

  function toggleType(type) {
    const list = venuesByType.get(type) ?? [];
    const { total, selected } = typeSelectionState(type);
    const makeFull = !(total > 0 && selected === total);
    setDraftIds((prev) => {
      const next = new Set(prev);
      for (const v of list) {
        if (makeFull) next.add(v.id);
        else next.delete(v.id);
      }
      return next;
    });
  }

  // ── "By Room" tab — Venue Type is an optional narrowing filter, plus a
  // name search, same shape as the section/teacher pickers.
  const filteredVenues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return venues.filter((v) => {
      if (typeFilter && v.venue_type !== typeFilter) return false;
      if (q && !v.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [venues, typeFilter, search]);

  const selectedInView = useMemo(
    () => filteredVenues.filter((v) => draftIds.has(v.id)).length,
    [filteredVenues, draftIds]
  );
  const allVisibleSelected = filteredVenues.length > 0 && selectedInView === filteredVenues.length;
  const someVisibleSelected = selectedInView > 0 && !allVisibleSelected;

  function toggleVenue(id) {
    setDraftIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAllInView() {
    setDraftIds((prev) => {
      const next = new Set(prev);
      for (const v of filteredVenues) next.add(v.id);
      return next;
    });
  }

  function deselectAllInView() {
    setDraftIds((prev) => {
      const next = new Set(prev);
      for (const v of filteredVenues) next.delete(v.id);
      return next;
    });
  }

  function clearAll() {
    setDraftIds(new Set());
  }

  function removeVenue(id) {
    setDraftIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function removeType(type) {
    const list = venuesByType.get(type) ?? [];
    setDraftIds((prev) => {
      const next = new Set(prev);
      for (const v of list) next.delete(v.id);
      return next;
    });
  }

  // Basket — collapses to one chip when every room of a type is selected,
  // same as the section picker (a venue has exactly one type, so there's no
  // overlap-across-groups ambiguity the way multi-tagged teachers have).
  const basketGroups = useMemo(() => {
    const groups = [];
    for (const vt of VENUE_TYPES) {
      const { total, selected } = typeSelectionState(vt.value);
      if (selected === 0) continue;
      const list = venuesByType.get(vt.value) ?? [];
      groups.push({
        type: vt.value,
        label: vt.label,
        full: total > 0 && selected === total,
        count: selected,
        venues: list.filter((v) => draftIds.has(v.id)),
      });
    }
    return groups;
  }, [venuesByType, draftIds]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedCount = draftIds.size;

  return (
    <div className={styles.pickerOverlay} onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className={styles.pickerModal}>
        <div className={styles.pickerHeader}>
          <div className={styles.pickerHeaderLeft}>
            <div className={styles.pickerIcon}><VenueIcon /></div>
            <div>
              <p className={styles.pickerTitle}>Select Rooms</p>
              <p className={styles.pickerSub}>Pick a whole venue type at once, or search for specific rooms</p>
            </div>
          </div>
          <button type="button" className={styles.pickerClose} onClick={onCancel} aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        <div className={styles.pickerBody}>

          <div className={styles.pickerModeTabs}>
            <button
              type="button"
              className={`${styles.pickerModeTab} ${mode === "type" ? styles.pickerModeTabActive : ""}`}
              onClick={() => setMode("type")}
            >
              By Venue Type
            </button>
            <button
              type="button"
              className={`${styles.pickerModeTab} ${mode === "room" ? styles.pickerModeTabActive : ""}`}
              onClick={() => setMode("room")}
            >
              By Room
            </button>
          </div>

          {mode === "type" ? (
            <div className={styles.pickerScroll}>
              {VENUE_TYPES.map((vt) => {
                const { total, selected } = typeSelectionState(vt.value);
                const isFull = total > 0 && selected === total;
                const isPartial = selected > 0 && !isFull;
                const isEmpty = total === 0;
                return (
                  <button
                    key={vt.value}
                    type="button"
                    disabled={isEmpty}
                    className={`${styles.pickerSectionRow} ${isFull ? styles.pickerSectionRowActive : ""}`}
                    onClick={() => toggleType(vt.value)}
                  >
                    <span className={styles.pickerSectionRowMain}>
                      <span
                        className={
                          isFull ? styles.pickerCheckboxOn
                          : isPartial ? styles.pickerCheckboxPartial
                          : styles.pickerCheckboxOff
                        }
                      >
                        {isFull && <CheckIcon />}
                        {isPartial && <MinusIcon />}
                      </span>
                      {vt.label}
                    </span>
                    <span className={styles.pickerRowYearTag}>
                      {isEmpty ? "No active rooms" : `${selected}/${total} rooms`}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className={styles.pickerFilters}>
                <div className={styles.pickerFilterField}>
                  <label className={styles.pickerFilterLabel}>Venue Type</label>
                  <select
                    className={styles.exportSelect}
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                  >
                    <option value="">All Types</option>
                    {VENUE_TYPES.map((vt) => (
                      <option key={vt.value} value={vt.value}>{vt.label}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.pickerFilterField}>
                  <label className={styles.pickerFilterLabel}>Search</label>
                  <input
                    className={styles.pickerSearchInput}
                    type="text"
                    placeholder="Room name…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              {filteredVenues.length === 0 ? (
                <div className={styles.pickerPrompt}>
                  <p className={styles.pickerPromptText}>No rooms match this filter.</p>
                </div>
              ) : (
                <>
                  <div className={styles.pickerListHeader}>
                    <span>{filteredVenues.length} room{filteredVenues.length !== 1 ? "s" : ""}</span>
                    <button
                      type="button"
                      className={styles.pickerSelectAllBtn}
                      onClick={allVisibleSelected ? deselectAllInView : selectAllInView}
                    >
                      {allVisibleSelected ? "Deselect all" : someVisibleSelected ? "Select remaining" : "Select all"}
                    </button>
                  </div>
                  <div className={styles.pickerScroll}>
                    {filteredVenues.map((v) => {
                      const isSelected = draftIds.has(v.id);
                      const typeLabel = VENUE_TYPES.find((vt) => vt.value === v.venue_type)?.label ?? v.venue_type;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          className={`${styles.pickerSectionRow} ${isSelected ? styles.pickerSectionRowActive : ""}`}
                          onClick={() => toggleVenue(v.id)}
                        >
                          <span className={styles.pickerSectionRowMain}>
                            <span className={isSelected ? styles.pickerCheckboxOn : styles.pickerCheckboxOff}>
                              {isSelected && <CheckIcon />}
                            </span>
                            {v.name}
                          </span>
                          {typeFilter === "" && (
                            <span className={styles.pickerRowYearTag}>{typeLabel}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}

          {selectedCount > 0 && (
            <div className={styles.pickerBasket}>
              <div className={styles.pickerBasketHeader}>
                <span>Selected ({selectedCount})</span>
                <button type="button" className={styles.pickerClearLink} onClick={clearAll}>Clear all</button>
              </div>
              <div className={styles.pickerBasketItems}>
                {basketGroups.map((g) =>
                  g.full ? (
                    <span key={g.type} className={`${styles.pickerBasketItem} ${styles.pickerBasketItemFull}`}>
                      {g.label} — All ({g.count})
                      <button
                        type="button"
                        className={styles.pickerBasketItemRemove}
                        onClick={() => removeType(g.type)}
                        aria-label={`Remove all ${g.label}`}
                      >
                        <CloseIcon />
                      </button>
                    </span>
                  ) : (
                    g.venues.map((v) => (
                      <span key={v.id} className={styles.pickerBasketItem}>
                        {v.name}
                        <button
                          type="button"
                          className={styles.pickerBasketItemRemove}
                          onClick={() => removeVenue(v.id)}
                          aria-label={`Remove ${v.name}`}
                        >
                          <CloseIcon />
                        </button>
                      </span>
                    ))
                  )
                )}
              </div>
            </div>
          )}
        </div>

        <div className={styles.pickerFooter}>
          <span className={styles.pickerFooterCount}>
            {selectedCount > 0 ? `${selectedCount} room${selectedCount !== 1 ? "s" : ""} selected` : "No rooms selected"}
          </span>
          <div className={styles.pickerFooterActions}>
            <button type="button" className={styles.pickerCancelBtn} onClick={onCancel}>Cancel</button>
            <button
              type="button"
              className={styles.pickerApplyBtn}
              onClick={() => onConfirm([...draftIds])}
              disabled={selectedCount === 0}
            >
              Apply Selection
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function VenueIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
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

function CheckIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

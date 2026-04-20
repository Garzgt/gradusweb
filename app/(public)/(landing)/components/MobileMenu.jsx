"use client";

import { useCallback, useEffect, useRef } from "react";
import styles from "../page.module.css";

export default function MobileMenu({ navLinks, primaryActions }) {
  const detailsRef = useRef(null);

  const closeMenu = useCallback(() => {
    if (!detailsRef.current) {
      return;
    }

    detailsRef.current.removeAttribute("open");
  }, []);

  const handlePanelClick = useCallback(
    (event) => {
      const clickTarget = event.target;

      if (!(clickTarget instanceof Element)) {
        return;
      }

      const pressedLink = clickTarget.closest("a");

      if (!pressedLink) {
        return;
      }

      // Let default navigation start, then collapse the menu for cleaner mobile flow.
      window.requestAnimationFrame(closeMenu);
    },
    [closeMenu],
  );

  useEffect(() => {
    const handlePointerDown = (event) => {
      const menuNode = detailsRef.current;

      if (!menuNode || !menuNode.hasAttribute("open")) {
        return;
      }

      const targetNode = event.target;

      if (!(targetNode instanceof Node)) {
        return;
      }

      if (!menuNode.contains(targetNode)) {
        closeMenu();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [closeMenu]);

  return (
    <details className={styles.mobileMenu} ref={detailsRef}>
      <summary aria-label="Toggle menu" className={styles.mobileMenuButton}>
        Menu
      </summary>

      <div className={styles.mobileMenuPanel} onClick={handlePanelClick}>
        <nav aria-label="Mobile primary">
          {navLinks.map((link) => (
            <a key={link.label} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>

        <div className={styles.actionsCompact}>
          {primaryActions.map((action) => (
            <a
              key={action.label}
              className={`${styles.actionButton} ${styles[`action${action.variant[0].toUpperCase()}${action.variant.slice(1)}`]}`}
              href={action.href}
            >
              {action.label}
            </a>
          ))}
        </div>
      </div>
    </details>
  );
}

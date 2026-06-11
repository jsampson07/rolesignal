import { useEffect, useId, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { useSavedSearchAlerts } from "../context/SavedSearchAlertsContext.js";
import {
  formatNewMatchLabel,
  savedSearchTitle,
} from "../utils/savedSearchDisplay.js";
import {
  formatNotificationBadgeCount,
  formatNotificationBellLabel,
} from "../utils/savedSearchAlerts.js";

export function NewMatchNotificationBell() {
  const navigate = useNavigate();
  const location = useLocation();
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const {
    totalUnseenNewMatchCount,
    savedSearchesWithUnseenAlerts,
    requestApplySavedSearch,
    isClearingAllBellAlerts,
    clearAllBellAlerts,
  } = useSavedSearchAlerts();

  const badgeLabel = formatNotificationBadgeCount(totalUnseenNewMatchCount);
  const bellLabel = formatNotificationBellLabel(totalUnseenNewMatchCount);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current?.contains(event.target as Node)) {
        return;
      }

      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleSeeNewMatches = (savedSearchId: string) => {
    requestApplySavedSearch(savedSearchId);
    setIsOpen(false);

    if (location.pathname !== "/") {
      navigate("/");
    }
  };

  return (
    <div className="site-nav__notifications" ref={rootRef}>
      <button
        className="site-nav__notifications-button"
        type="button"
        aria-label={bellLabel}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-controls={menuId}
        onClick={() => {
          setIsOpen((current) => !current);
        }}
      >
        <span className="site-nav__notifications-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" focusable="false">
            <path
              fill="currentColor"
              d="M12 2a5 5 0 0 0-5 5v2.1c0 .5-.2 1-.6 1.4L4.8 13.3A1 1 0 0 0 5.6 15H18.4a1 1 0 0 0 .8-1.7l-1.6-2.8a2 2 0 0 1-.6-1.4V7a5 5 0 0 0-5-5Zm0 20a2.5 2.5 0 0 0 2.4-2h-4.8A2.5 2.5 0 0 0 12 22Z"
            />
          </svg>
        </span>
        {badgeLabel ? (
          <span className="site-nav__notifications-badge">{badgeLabel}</span>
        ) : null}
      </button>

      {isOpen ? (
        <div
          className="site-nav__notifications-menu"
          id={menuId}
          role="menu"
          aria-label="New match alerts"
        >
          <div className="site-nav__notifications-header">
            <p className="site-nav__notifications-heading">New matches</p>
            {savedSearchesWithUnseenAlerts.length > 0 ? (
              <button
                className="site-nav__notifications-clear-all"
                type="button"
                disabled={isClearingAllBellAlerts}
                onClick={() => {
                  void clearAllBellAlerts();
                }}
              >
                {isClearingAllBellAlerts ? "Clearing…" : "Clear all"}
              </button>
            ) : null}
          </div>

          {savedSearchesWithUnseenAlerts.length === 0 ? (
            <p className="site-nav__notifications-empty">No new matches right now.</p>
          ) : (
            <ul className="site-nav__notifications-list">
              {savedSearchesWithUnseenAlerts.map((savedSearch) => {
                const title = savedSearchTitle(savedSearch);
                const unseenCount =
                  savedSearch.checkStatus.kind === "summary"
                    ? savedSearch.checkStatus.unseenNewMatchCount
                    : 0;
                const unseenLabel = formatNewMatchLabel(unseenCount);

                return (
                  <li key={savedSearch.id} className="site-nav__notifications-item">
                    <div className="site-nav__notifications-item-copy">
                      <span className="site-nav__notifications-item-title">{title}</span>
                      {savedSearch.name !== null ? (
                        <span className="site-nav__notifications-item-query">
                          {savedSearch.query}
                        </span>
                      ) : null}
                      <span className="site-nav__notifications-item-count">{unseenLabel}</span>
                    </div>
                    <button
                      className="site-nav__notifications-action"
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        handleSeeNewMatches(savedSearch.id);
                      }}
                    >
                      See new matches
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

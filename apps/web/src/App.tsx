import { NavLink, Route, Routes } from "react-router-dom";

import { IngestionAdminPage } from "./pages/IngestionAdminPage.js";
import { SearchPage } from "./pages/SearchPage.js";

const App = () => {
  return (
    <>
      <nav className="site-nav" aria-label="Main">
        <div className="site-nav__inner">
          <span className="site-nav__brand">RoleSignal</span>
          <div className="site-nav__links">
            <NavLink
              className={({ isActive }) =>
                isActive ? "site-nav__link site-nav__link--active" : "site-nav__link"
              }
              end
              to="/"
            >
              Search
            </NavLink>
            <NavLink
              className={({ isActive }) =>
                isActive ? "site-nav__link site-nav__link--active" : "site-nav__link"
              }
              to="/admin/ingestion"
            >
              Ingestion admin
            </NavLink>
          </div>
        </div>
      </nav>

      <Routes>
        <Route path="/" element={<SearchPage />} />
        <Route path="/admin/ingestion" element={<IngestionAdminPage />} />
      </Routes>
    </>
  );
};

export default App;

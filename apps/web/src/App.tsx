import { NavLink, Route, Routes } from "react-router-dom";

import { AdminRoute } from "./components/AdminRoute.js";
import { NewMatchNotificationBell } from "./components/NewMatchNotificationBell.js";
import { AuthProvider, useAuth } from "./context/AuthContext.js";
import { SavedSearchAlertsProvider } from "./context/SavedSearchAlertsContext.js";
import { IngestionAdminPage } from "./pages/IngestionAdminPage.js";
import { LoginPage } from "./pages/LoginPage.js";
import { RegisterPage } from "./pages/RegisterPage.js";
import { SearchPage } from "./pages/SearchPage.js";

function SiteNav() {
  const { user, isLoading, logout } = useAuth();

  return (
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
          {user?.isAdmin === true ? (
            <NavLink
              className={({ isActive }) =>
                isActive ? "site-nav__link site-nav__link--active" : "site-nav__link"
              }
              to="/admin/ingestion"
            >
              Ingestion admin
            </NavLink>
          ) : null}

          <span className="site-nav__auth" aria-label="Account">
            {isLoading ? (
              <span className="site-nav__user">Loading account…</span>
            ) : user !== null ? (
              <>
                <NewMatchNotificationBell />
                <span className="site-nav__user">{user.email}</span>
                <button
                  className="site-nav__link site-nav__button"
                  type="button"
                  onClick={() => {
                    void logout();
                  }}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <NavLink
                  className={({ isActive }) =>
                    isActive ? "site-nav__link site-nav__link--active" : "site-nav__link"
                  }
                  to="/login"
                >
                  Sign in
                </NavLink>
                <NavLink
                  className={({ isActive }) =>
                    isActive ? "site-nav__link site-nav__link--active" : "site-nav__link"
                  }
                  to="/register"
                >
                  Register
                </NavLink>
              </>
            )}
          </span>
        </div>
      </div>
    </nav>
  );
}

function AppRoutes() {
  return (
    <>
      <SiteNav />

      <Routes>
        <Route path="/" element={<SearchPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/admin/ingestion"
          element={
            <AdminRoute>
              <IngestionAdminPage />
            </AdminRoute>
          }
        />
      </Routes>
    </>
  );
}

const App = () => {
  return (
    <AuthProvider>
      <SavedSearchAlertsProvider>
        <AppRoutes />
      </SavedSearchAlertsProvider>
    </AuthProvider>
  );
};

export default App;

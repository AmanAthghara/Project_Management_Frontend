import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useParams } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import NotificationPanel from "./NotificationPanel";

const Layout = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const { id: projectId } = useParams();

  const [showMenu, setShowMenu] = useState(false);
  const [projectName, setProjectName] = useState("");

  const isProjectPage = useMemo(() => {
    return location.pathname.startsWith("/projects/") && !!projectId;
  }, [location.pathname, projectId]);

  useEffect(() => {
    const loadProject = async () => {
      if (!isProjectPage) {
        setProjectName("");
        return;
      }

      try {
        const res = await api.get(`/projects/${projectId}`);
        setProjectName(res.data.project?.name || "");
      } catch {
        setProjectName("");
      }
    };

    loadProject();
  }, [isProjectPage, projectId]);

  const initials = (user?.name || "U")
    .trim()
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div style={styles.shell}>
      <header style={styles.topbar}>
        <div style={styles.left}>
          <Link to="/dashboard" style={styles.logo}>
            PM
          </Link>

          <nav style={styles.nav}>
            <NavLink to="/dashboard" style={navStyle}>
              Dashboard
            </NavLink>
            <NavLink to="/my-tasks" style={navStyle}>
              My Tasks
            </NavLink>
          </nav>
        </div>

        <div style={styles.right}>
          <NotificationPanel />

          <div style={styles.avatarWrap}>
            <button onClick={() => setShowMenu((v) => !v)} style={styles.avatarBtn}>
              {initials}
            </button>

            {showMenu && (
              <div style={styles.dropdown}>
                <Link to="/profile" style={styles.dropdownItem} onClick={() => setShowMenu(false)}>
                  Profile
                </Link>
                <button
                  style={styles.dropdownItemButton}
                  onClick={() => {
                    setShowMenu(false);
                    logout();
                  }}
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div style={styles.body}>
        {isProjectPage && (
          <aside style={styles.sidebar}>
            <div style={styles.sidebarTitle}>{projectName || "Project"}</div>
            <Link to={`/projects/${projectId}`} style={styles.sideLink}>
              Overview
            </Link>
            <Link to={`/projects/${projectId}/tasks`} style={styles.sideLink}>
              Tasks
            </Link>
            <Link to={`/projects/${projectId}/members`} style={styles.sideLink}>
              Members
            </Link>
          </aside>
        )}

        <main style={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

const navStyle = ({ isActive }) => ({
  textDecoration: "none",
  color: isActive ? "#111827" : "#6b7280",
  fontWeight: isActive ? 700 : 500,
});

const styles = {
  shell: {
    minHeight: "100vh",
    background: "#f5f7fb",
  },
  topbar: {
    height: 64,
    padding: "0 20px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottom: "1px solid #e5e7eb",
    background: "white",
    position: "sticky",
    top: 0,
    zIndex: 20,
  },
  left: {
    display: "flex",
    alignItems: "center",
    gap: 20,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 12,
    display: "grid",
    placeItems: "center",
    background: "#111827",
    color: "white",
    textDecoration: "none",
    fontWeight: 800,
  },
  nav: {
    display: "flex",
    gap: 16,
    alignItems: "center",
  },
  right: {
    display: "flex",
    alignItems: "center",
    gap: 12,
  },
  avatarWrap: {
    position: "relative",
  },
  avatarBtn: {
    width: 40,
    height: 40,
    borderRadius: "999px",
    border: "1px solid #d1d5db",
    background: "white",
    cursor: "pointer",
    fontWeight: 700,
  },
  dropdown: {
    position: "absolute",
    right: 0,
    top: 48,
    background: "white",
    border: "1px solid #e5e7eb",
    borderRadius: 14,
    minWidth: 160,
    boxShadow: "0 12px 30px rgba(0,0,0,0.12)",
    overflow: "hidden",
  },
  dropdownItem: {
    display: "block",
    padding: "12px 14px",
    textDecoration: "none",
    color: "#111827",
  },
  dropdownItemButton: {
    width: "100%",
    textAlign: "left",
    padding: "12px 14px",
    border: "none",
    background: "white",
    cursor: "pointer",
  },
  body: {
    display: "flex",
    minHeight: "calc(100vh - 64px)",
  },
  sidebar: {
    width: 240,
    padding: 20,
    borderRight: "1px solid #e5e7eb",
    background: "white",
  },
  sidebarTitle: {
    fontWeight: 800,
    marginBottom: 16,
    fontSize: 18,
  },
  sideLink: {
    display: "block",
    padding: "10px 12px",
    marginBottom: 8,
    borderRadius: 10,
    textDecoration: "none",
    color: "#111827",
    background: "#f9fafb",
  },
  main: {
    flex: 1,
    padding: 20,
  },
};

export default Layout;
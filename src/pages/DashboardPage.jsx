import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import "./DashboardPage.css";
import NotificationPanel from "../components/NotificationPanel";

const DashboardPage = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [activeTab, setActiveTab] = useState("my-projects");

  const [myProjects, setMyProjects] = useState([]);
  const [discoverProjects, setDiscoverProjects] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);

  const [loadingMyProjects, setLoadingMyProjects] = useState(true);
  const [loadingDiscover, setLoadingDiscover] = useState(true);

  const fetchMyProjects = async () => {
    try {
      const res = await api.get("/projects");
      setMyProjects(res.data.projects);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMyProjects(false);
    }
  };

  const fetchDiscoverProjects = async () => {
    try {
      const [projectsRes, requestsRes] = await Promise.all([
        api.get("/projects/discover"),
        api.get("/users/me/join-requests"),
      ]);

      setDiscoverProjects(projectsRes.data.projects);
      setPendingRequests(requestsRes.data.requests);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDiscover(false);
    }
  };

  useEffect(() => {
    fetchMyProjects();
    fetchDiscoverProjects();
  }, []);

  const handleRequestJoin = async (projectId) => {
    try {
      await api.post(`/projects/${projectId}/request-join`);

      setPendingRequests((prev) => [
        ...prev,
        {
          project_id: projectId,
          status: "pending",
        },
      ]);
    } catch (err) {
      console.error(err);
    }
  };

  const hasPendingRequest = (projectId) => {
    return pendingRequests.some(
      (req) =>
        req.project_id === projectId &&
        req.status === "pending"
    );
  };

  const SkeletonCard = () => {
    return (
      <div className="project-card skeleton-card">
        <div className="skeleton skeleton-title"></div>
        <div className="skeleton skeleton-text"></div>
        <div className="skeleton skeleton-text short"></div>
      </div>
    );
  };

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <h1>Project Dashboard</h1>

        <div className="header-actions">
          <NotificationPanel />
          <button
            className="create-btn"
            onClick={() => navigate("/projects/create")}
          >
            Create Project
          </button>
          <button className="logout-btn" onClick={logout}>
            Logout
          </button>
        </div>
      </div>

      <div className="tabs">
        <button
          className={activeTab === "my-projects" ? "active" : ""}
          onClick={() => setActiveTab("my-projects")}
        >
          My Projects
        </button>

        <button
          className={activeTab === "discover" ? "active" : ""}
          onClick={() => setActiveTab("discover")}
        >
          Discover Projects
        </button>
      </div>

      {activeTab === "my-projects" && (
        <div className="project-grid">
          {loadingMyProjects ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : myProjects.length === 0 ? (
            <p>No projects joined yet.</p>
          ) : (
            myProjects.map((project) => (
              <div
                key={project.id}
                className="project-card"
                onClick={() => navigate(`/projects/${project.id}`)}
              >
                <div className="project-top">
                  <h3>{project.name}</h3>

                  <span
                    className={
                      project.role === "admin"
                        ? "badge admin"
                        : "badge member"
                    }
                  >
                    {project.role === "admin" ? "Admin" : "Member"}
                  </span>
                </div>

                <p>{project.description}</p>

                <div className="project-footer">
                  <span>
                    Members: {project.member_count || 0}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "discover" && (
        <div className="project-grid">
          {loadingDiscover ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : discoverProjects.length === 0 ? (
            <p>No discoverable projects.</p>
          ) : (
            discoverProjects.map((project) => (
              <div key={project.id} className="project-card">
                <div className="project-top">
                  <h3>{project.name}</h3>
                </div>

                <p>{project.description}</p>

                <div className="project-footer">
                  <span>
                    Members: {project.member_count || 0}
                  </span>

                  {hasPendingRequest(project.id) ? (
                    <button disabled className="pending-btn">
                      Request Pending
                    </button>
                  ) : (
                    <button
                      className="join-btn"
                      onClick={() =>
                        handleRequestJoin(project.id)
                      }
                    >
                      Request to Join
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
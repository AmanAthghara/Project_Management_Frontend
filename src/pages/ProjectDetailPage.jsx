import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const ProjectDetailPage = () => {
  const { id } = useParams();
  const { user } = useAuth();

  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [joinRequests, setJoinRequests] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeTab, setActiveTab] = useState("overview");
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const myRole = useMemo(() => {
    const me = members.find((m) => m.id === user?.id);
    return me?.role || null;
  }, [members, user?.id]);

  const isAdmin = myRole === "admin";
  const isMember = !!myRole;

  const fetchProjectData = async () => {
    setLoading(true);
    setError("");

    try {
      const projectRes = await api.get(`/projects/${id}`);
      setProject(projectRes.data.project);
      setMembers(projectRes.data.members || []);

      if (user?.id) {
        const me = (projectRes.data.members || []).find((m) => m.id === user.id);
        if (me?.role === "admin") {
          const requestsRes = await api.get(`/projects/${id}/join-requests`);
          setJoinRequests(requestsRes.data.requests || []);
        } else {
          setJoinRequests([]);
        }
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load project");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjectData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleRequestAction = async (requestId, action) => {
    setActionLoadingId(requestId);

    try {
      await api.patch(`/projects/${id}/join-requests/${requestId}`, { action });
      const requestsRes = await api.get(`/projects/${id}/join-requests`);
      setJoinRequests(requestsRes.data.requests || []);
    } catch (err) {
      setError(err?.response?.data?.message || "Action failed");
    } finally {
      setActionLoadingId(null);
    }
  };

  if (loading) {
    return <div style={{ padding: "24px" }}>Loading project...</div>;
  }

  if (error) {
    return <div style={{ padding: "24px", color: "red" }}>{error}</div>;
  }

  if (!project) {
    return <div style={{ padding: "24px" }}>Project not found</div>;
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f5f7fb" }}>
      <div
        style={{
          background: "white",
          borderBottom: "1px solid #e5e7eb",
          padding: "16px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <Link to="/dashboard" style={{ textDecoration: "none" }}>
            ← Back to dashboard
          </Link>
          <h1 style={{ margin: "8px 0 0" }}>{project.name}</h1>
        </div>

        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
        {["overview", "tasks", "members"].map((tab) => {
            if (tab === "tasks") {
            return (
                <Link
                key={tab}
                to={`/projects/${id}/tasks`}
                style={{
                    padding: "10px 14px",
                    borderRadius: "10px",
                    border: "1px solid #ddd",
                    background: "white",
                    color: "#111827",
                    cursor: "pointer",
                    textDecoration: "none",
                }}
                >
                Tasks
                </Link>
            );
            }

            return (
            <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                padding: "10px 14px",
                borderRadius: "10px",
                border: "1px solid #ddd",
                background: activeTab === tab ? "#111827" : "white",
                color: activeTab === tab ? "white" : "#111827",
                cursor: "pointer",
                }}
            >
                {tab[0].toUpperCase() + tab.slice(1)}
            </button>
            );
        })}
        </div>
      </div>

      <div style={{ padding: "24px", display: "grid", gap: "24px" }}>
        {activeTab === "overview" && (
          <section
            style={{
              background: "white",
              borderRadius: "16px",
              padding: "20px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.06)",
            }}
          >
            <h2>Overview</h2>
            <p>{project.description || "No description provided."}</p>
            <p>
              <strong>Created:</strong>{" "}
              {new Date(project.created_at).toLocaleDateString()}
            </p>

            {isAdmin && (
              <span
                style={{
                  display: "inline-block",
                  marginTop: "8px",
                  padding: "6px 10px",
                  borderRadius: "999px",
                  background: "#d1fae5",
                }}
              >
                You are the admin
              </span>
            )}

            {isMember && !isAdmin && (
              <span
                style={{
                  display: "inline-block",
                  marginTop: "8px",
                  padding: "6px 10px",
                  borderRadius: "999px",
                  background: "#dbeafe",
                }}
              >
                You are a member
              </span>
            )}
          </section>
        )}

        {activeTab === "members" && (
          <section
            style={{
              background: "white",
              borderRadius: "16px",
              padding: "20px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.06)",
            }}
          >
            <h2>Members</h2>

            <div style={{ display: "grid", gap: "12px", marginTop: "16px" }}>
              {members.map((member) => (
                <div
                  key={member.id}
                  style={{
                    padding: "14px",
                    border: "1px solid #eee",
                    borderRadius: "12px",
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{member.name}</div>
                    <div style={{ color: "#6b7280" }}>{member.email}</div>
                    <div style={{ color: "#6b7280", fontSize: "14px" }}>
                      Joined: {new Date(member.joined_at).toLocaleDateString()}
                    </div>
                  </div>

                  <span
                    style={{
                      alignSelf: "center",
                      padding: "6px 10px",
                      borderRadius: "999px",
                      background:
                        member.role === "admin" ? "#d1fae5" : "#dbeafe",
                    }}
                  >
                    {member.role === "admin" ? "Admin" : "Member"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === "tasks" && (
          <section
            style={{
              background: "white",
              borderRadius: "16px",
              padding: "20px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.06)",
            }}
          >
            <h2>Tasks</h2>
            <p>Tasks section can be connected next.</p>
          </section>
        )}

        {isAdmin && activeTab === "overview" && (
          <section
            style={{
              background: "white",
              borderRadius: "16px",
              padding: "20px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.06)",
            }}
          >
            <h2>Join Requests</h2>

            {joinRequests.length === 0 ? (
              <p>No pending join requests.</p>
            ) : (
              <div style={{ display: "grid", gap: "12px", marginTop: "16px" }}>
                {joinRequests.map((request) => (
                  <div
                    key={request.id}
                    style={{
                      padding: "14px",
                      border: "1px solid #eee",
                      borderRadius: "12px",
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{request.name}</div>
                      <div style={{ color: "#6b7280" }}>{request.email}</div>
                      <div style={{ color: "#6b7280", fontSize: "14px" }}>
                        Requested:{" "}
                        {new Date(request.requested_at).toLocaleDateString()}
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <button
                        onClick={() => handleRequestAction(request.id, "approve")}
                        disabled={actionLoadingId === request.id}
                        style={{
                          padding: "10px 14px",
                          borderRadius: "10px",
                          border: "none",
                          background: "#111827",
                          color: "white",
                          cursor: "pointer",
                        }}
                      >
                        Approve
                      </button>

                      <button
                        onClick={() => handleRequestAction(request.id, "reject")}
                        disabled={actionLoadingId === request.id}
                        style={{
                          padding: "10px 14px",
                          borderRadius: "10px",
                          border: "1px solid #ddd",
                          background: "white",
                          cursor: "pointer",
                        }}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {isMember && !isAdmin && activeTab !== "overview" && (
          <div style={{ padding: "8px 0" }}>
            <span
              style={{
                display: "inline-block",
                padding: "6px 10px",
                borderRadius: "999px",
                background: "#dbeafe",
              }}
            >
              You are a member
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProjectDetailPage;
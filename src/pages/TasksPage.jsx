import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const priorityStyles = {
  low: { background: "#e5e7eb", color: "#374151" },
  medium: { background: "#fef3c7", color: "#92400e" },
  high: { background: "#fee2e2", color: "#991b1b" },
};

const assignmentStatusStyles = {
  pending: { background: "#fef3c7", color: "#92400e" },
  accepted: { background: "#d1fae5", color: "#065f46" },
  rejected: { background: "#fee2e2", color: "#991b1b" },
};

const taskStatusStyles = {
  todo: { background: "#e5e7eb", color: "#374151" },
  in_progress: { background: "#dbeafe", color: "#1d4ed8" },
  done: { background: "#dcfce7", color: "#166534" },
};

const boardColumns = [
  { key: "todo", title: "To Do" },
  { key: "in_progress", title: "In Progress" },
  { key: "done", title: "Done" },
];

const makeTempId = () => `temp-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const normalizeAssignment = (assignment) => {
  if (!assignment) return null;

  return {
    assignment_id: assignment.assignment_id ?? assignment.id,
    assignee_id: assignment.assignee_id ?? assignment.assigned_to,
    assignee_name: assignment.assignee_name ?? assignment.assigned_to_name ?? assignment.name,
    assignee_email: assignment.assignee_email ?? assignment.assigned_to_email ?? assignment.email,
    assigned_by_id: assignment.assigned_by_id ?? assignment.assigned_by,
    assigned_by_name: assignment.assigned_by_name ?? assignment.assigned_by_user_name,
    assigned_by_email: assignment.assigned_by_email ?? assignment.assigned_by_user_email,
    assignment_status: assignment.assignment_status ?? assignment.status,
    assigned_at: assignment.assigned_at,
    requested_by_member: assignment.requested_by_member ?? false,
  };
};

const normalizeTask = (task) => ({
  ...task,
  assignment: normalizeAssignment(task.assignment),
});

const TasksPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [assignmentRequests, setAssignmentRequests] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: "",
    description: "",
    priority: "medium",
  });

  const [assignTask, setAssignTask] = useState(null);
  const [assignUserId, setAssignUserId] = useState("");

  const [requestsTask, setRequestsTask] = useState(null);

  const [busyId, setBusyId] = useState(null);
  const [creatingTask, setCreatingTask] = useState(false);

  const myMembership = useMemo(
    () => members.find((m) => String(m.id) === String(user?.id)) || null,
    [members, user?.id]
  );

  const isAdmin = myMembership?.role === "admin";
  const isMember = !!myMembership;

  const groupedTasks = useMemo(
    () => ({
      todo: tasks.filter((t) => t.status === "todo"),
      in_progress: tasks.filter((t) => t.status === "in_progress"),
      done: tasks.filter((t) => t.status === "done"),
    }),
    [tasks]
  );

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [projectRes, tasksRes] = await Promise.all([
        api.get(`/projects/${id}`),
        api.get(`/projects/${id}/tasks`),
      ]);

      const projectData = projectRes.data.project;
      const membersData = projectRes.data.members || [];
      const tasksData = (tasksRes.data.tasks || []).map(normalizeTask);

      setProject(projectData);
      setMembers(membersData);
      setTasks(tasksData);

      const currentUserMembership = membersData.find(
        (m) => String(m.id) === String(user?.id)
      );

      if (currentUserMembership?.role === "admin") {
        const requestsRes = await api.get(`/projects/${id}/assignment-requests`);
        setAssignmentRequests(requestsRes.data.requests || []);
      } else {
        setAssignmentRequests([]);
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load tasks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const updateTaskById = (taskId, updater) => {
    setTasks((prev) =>
      prev.map((task) =>
        String(task.id) === String(taskId) ? updater(task) : task
      )
    );
  };

  const getAssigneeLabel = (assignment) => {
    if (!assignment?.assignee_name) return "Unassigned";
    return assignment.assignee_name;
  };

  const getTaskRequests = (taskId) =>
    assignmentRequests.filter(
      (req) => String(req.task_id) === String(taskId) && req.status === "pending"
    );

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setCreatingTask(true);
    setError("");

    const tempId = makeTempId();
    const optimisticTask = normalizeTask({
      id: tempId,
      project_id: id,
      title: createForm.title.trim(),
      description: createForm.description,
      status: "todo",
      priority: createForm.priority,
      created_by: user?.id,
      created_by_name: user?.name,
      created_at: new Date().toISOString(),
      assignment: null,
    });

    setTasks((prev) => [optimisticTask, ...prev]);

    try {
      const res = await api.post(`/projects/${id}/tasks`, createForm);
      const serverTask = normalizeTask(res.data.task);

      setTasks((prev) =>
        prev.map((task) => (task.id === tempId ? serverTask : task))
      );

      setShowCreateModal(false);
      setCreateForm({ title: "", description: "", priority: "medium" });
    } catch (err) {
      setTasks((prev) => prev.filter((task) => task.id !== tempId));
      setError(err?.response?.data?.message || "Failed to create task");
    } finally {
      setCreatingTask(false);
    }
  };

  const handleOpenAssign = (task) => {
    setAssignTask(task);
    setAssignUserId(String(members[0]?.id || ""));
  };

  const handleAssignTask = async () => {
    if (!assignTask || !assignUserId) return;

    const selectedMember = members.find(
      (m) => String(m.id) === String(assignUserId)
    );

    if (!selectedMember) return;

    const prevSnapshot = tasks;

    const optimisticAssignment = normalizeAssignment({
      assignment_id: makeTempId(),
      assignee_id: selectedMember.id,
      assignee_name: selectedMember.name,
      assignee_email: selectedMember.email,
      assigned_by_id: user?.id,
      assigned_by_name: user?.name,
      assignment_status: "pending",
      assigned_at: new Date().toISOString(),
      requested_by_member: false,
    });

    updateTaskById(assignTask.id, (task) => ({
      ...task,
      assignment: optimisticAssignment,
    }));

    setBusyId(assignTask.id);

    try {
      const res = await api.post(`/tasks/${assignTask.id}/assign`, {
        userId: selectedMember.id,
      });

      const serverAssignment = normalizeAssignment({
        ...res.data.assignment,
        assignee_name: selectedMember.name,
        assignee_email: selectedMember.email,
        assigned_by_name: user?.name,
      });

      updateTaskById(assignTask.id, (task) => ({
        ...task,
        assignment: serverAssignment,
      }));

      setAssignTask(null);
      setAssignUserId("");
    } catch (err) {
      setTasks(prevSnapshot);
      setError(err?.response?.data?.message || "Failed to assign task");
    } finally {
      setBusyId(null);
    }
  };

  const handleRequestAssignment = async (task) => {
    const prevSnapshot = tasks;

    const optimisticAssignment = normalizeAssignment({
      assignment_id: makeTempId(),
      assignee_id: user?.id,
      assignee_name: user?.name,
      assignee_email: user?.email,
      assigned_by_id: user?.id,
      assigned_by_name: user?.name,
      assignment_status: "pending",
      assigned_at: new Date().toISOString(),
      requested_by_member: true,
    });

    updateTaskById(task.id, (item) => ({
      ...item,
      assignment: optimisticAssignment,
    }));

    setBusyId(task.id);

    try {
      const res = await api.post(`/tasks/${task.id}/request-assignment`);

      const returned = res.data.assignmentRequest || res.data.assignment || null;
      const serverAssignment = normalizeAssignment(
        returned || optimisticAssignment
      );

      updateTaskById(task.id, (item) => ({
        ...item,
        assignment: serverAssignment,
      }));
    } catch (err) {
      setTasks(prevSnapshot);
      setError(err?.response?.data?.message || "Failed to request assignment");
    } finally {
      setBusyId(null);
    }
  };

  const handleRespondToAssignment = async (task, action) => {
    const assignment = task.assignment;
    if (!assignment?.assignment_id) return;

    const prevSnapshot = tasks;

    updateTaskById(task.id, (item) => ({
      ...item,
      assignment: {
        ...item.assignment,
        assignment_status: action === "accept" ? "accepted" : "rejected",
      },
      status: action === "accept" ? "in_progress" : item.status,
    }));

    setBusyId(task.id);

    try {
      const res = await api.patch(
        `/tasks/${task.id}/assignments/${assignment.assignment_id}/respond`,
        { action }
      );

      const serverAssignment = normalizeAssignment(res.data.assignment);

      updateTaskById(task.id, (item) => ({
        ...item,
        assignment: serverAssignment,
        status:
          action === "accept"
            ? "in_progress"
            : item.status,
      }));
    } catch (err) {
      setTasks(prevSnapshot);
      setError(err?.response?.data?.message || "Failed to respond");
    } finally {
      setBusyId(null);
    }
  };

  const handleRespondToRequest = async (request, action) => {
    const prevTasks = tasks;
    const prevRequests = assignmentRequests;

    setAssignmentRequests((prev) =>
      prev.filter((item) => String(item.assignment_id) !== String(request.assignment_id))
    );

    updateTaskById(request.task_id, (task) => ({
      ...task,
      assignment:
        action === "approve"
          ? normalizeAssignment({
              assignment_id: request.assignment_id,
              assignee_id: request.member_id,
              assignee_name: request.member_name,
              assignee_email: request.member_email,
              assigned_by_id: user?.id,
              assigned_by_name: user?.name,
              assignment_status: "accepted",
              assigned_at: request.requested_at,
              requested_by_member: true,
            })
          : normalizeAssignment({
              assignment_id: request.assignment_id,
              assignee_id: request.member_id,
              assignee_name: request.member_name,
              assignee_email: request.member_email,
              assigned_by_id: user?.id,
              assigned_by_name: user?.name,
              assignment_status: "rejected",
              assigned_at: request.requested_at,
              requested_by_member: true,
            }),
      status: action === "approve" ? "in_progress" : task.status,
    }));

    setBusyId(request.assignment_id);

    try {
      const res = await api.patch(
        `/tasks/${request.task_id}/assignment-requests/${request.assignment_id}/respond`,
        { action }
      );

      const serverAssignment = normalizeAssignment(res.data.assignment);

      updateTaskById(request.task_id, (task) => ({
        ...task,
        assignment: serverAssignment,
        status: action === "approve" ? "in_progress" : task.status,
      }));
    } catch (err) {
      setTasks(prevTasks);
      setAssignmentRequests(prevRequests);
      setError(err?.response?.data?.message || "Failed to respond to request");
    } finally {
      setBusyId(null);
    }
  };

  const avatarInitial = (name) => (name ? name.trim().charAt(0).toUpperCase() : "?");

  if (loading) {
    return (
      <div style={styles.page}>
        <HeaderSkeleton />
        <div style={styles.boardGrid}>
          <BoardSkeleton />
          <BoardSkeleton />
          <BoardSkeleton />
        </div>
      </div>
    );
  }

  if (error && !project) {
    return (
      <div style={styles.page}>
        <div style={styles.errorBox}>{error}</div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.topBar}>
        <div>
          <Link to="/dashboard" style={styles.backLink}>
            ← Back to dashboard
          </Link>
          <h1 style={styles.title}>{project?.name || "Project"}</h1>
        </div>

        <div style={styles.navRow}>
          <Link to={`/projects/${id}`} style={styles.navItem}>
            Overview
          </Link>
          <Link to={`/projects/${id}/tasks`} style={{ ...styles.navItem, ...styles.navItemActive }}>
            Tasks
          </Link>
          <Link to={`/projects/${id}#members`} style={styles.navItem}>
            Members
          </Link>
        </div>
      </div>

      <div style={styles.subHeader}>
        <div>
          <div style={styles.projectDescription}>
            {project?.description || "No description provided."}
          </div>
          <div style={styles.smallText}>
            {isAdmin ? "You are the admin" : isMember ? "You are a member" : ""}
          </div>
        </div>

        {isAdmin && (
          <button
            style={styles.primaryButton}
            onClick={() => setShowCreateModal(true)}
          >
            Create Task
          </button>
        )}
      </div>

      {error ? <div style={styles.errorBox}>{error}</div> : null}

      <div style={styles.boardGrid}>
        {boardColumns.map((column) => (
          <div key={column.key} style={styles.column}>
            <div style={styles.columnHeader}>
              <h2 style={styles.columnTitle}>{column.title}</h2>
              <span style={styles.columnCount}>{groupedTasks[column.key].length}</span>
            </div>

            <div style={styles.cardStack}>
              {groupedTasks[column.key].length === 0 ? (
                <div style={styles.emptyState}>No tasks</div>
              ) : (
                groupedTasks[column.key].map((task) => {
                  const reqCount = getTaskRequests(task.id).length;
                  const pendingOwnAssignment =
                    task.assignment &&
                    String(task.assignment.assignee_id) === String(user?.id) &&
                    task.assignment.assignment_status === "pending";

                  const isUnassigned =
                    !task.assignment || task.assignment.assignment_status === "rejected";

                  return (
                    <div key={task.id} style={styles.card}>
                      <div style={styles.cardTop}>
                        <div style={{ flex: 1 }}>
                          <h3 style={styles.cardTitle}>{task.title}</h3>
                          <div style={styles.badgeRow}>
                            <span
                              style={{
                                ...styles.badge,
                                ...priorityStyles[task.priority || "medium"],
                              }}
                            >
                              {task.priority || "medium"}
                            </span>

                            <span
                              style={{
                                ...styles.badge,
                                ...taskStatusStyles[task.status],
                              }}
                            >
                              {task.status.replace("_", " ")}
                            </span>

                            {task.assignment ? (
                              <span
                                style={{
                                  ...styles.badge,
                                  ...assignmentStatusStyles[
                                    task.assignment.assignment_status || "pending"
                                  ],
                                }}
                              >
                                {task.assignment.assignment_status}
                              </span>
                            ) : (
                              <span
                                style={{
                                  ...styles.badge,
                                  background: "#f3f4f6",
                                  color: "#4b5563",
                                }}
                              >
                                unassigned
                              </span>
                            )}
                          </div>
                        </div>

                        {isAdmin && reqCount > 0 && (
                          <button
                            style={styles.requestBadgeButton}
                            onClick={() => setRequestsTask(task)}
                          >
                            Requests ({reqCount})
                          </button>
                        )}
                      </div>

                      <p style={styles.cardDescription}>
                        {task.description || "No description"}
                      </p>

                      <div style={styles.assigneeRow}>
                        {task.assignment?.assignee_name ? (
                          <>
                            <div style={styles.avatar}>
                              {avatarInitial(task.assignment.assignee_name)}
                            </div>
                            <div>
                              <div style={styles.assigneeName}>
                                {task.assignment.assignee_name}
                              </div>
                              <div style={styles.smallText}>
                                {task.assignment.assignee_email || "Assigned user"}
                              </div>
                            </div>
                          </>
                        ) : (
                          <div style={styles.smallText}>No assignee</div>
                        )}
                      </div>

                      <div style={styles.cardFooter}>
                        <div style={styles.smallText}>
                          {task.created_by_name
                            ? `Created by ${task.created_by_name}`
                            : "Created task"}
                        </div>

                        {isAdmin && (
                          <button
                            style={styles.secondaryButton}
                            onClick={() => handleOpenAssign(task)}
                            disabled={busyId === task.id}
                          >
                            Assign
                          </button>
                        )}

                        {isMember && !isAdmin && isUnassigned && (
                          <button
                            style={styles.secondaryButton}
                            onClick={() => handleRequestAssignment(task)}
                            disabled={busyId === task.id}
                          >
                            Request Assignment
                          </button>
                        )}

                        {isMember &&
                          !isAdmin &&
                          pendingOwnAssignment && (
                            <div style={styles.inlineActions}>
                              <button
                                style={styles.primaryButton}
                                onClick={() => handleRespondToAssignment(task, "accept")}
                                disabled={busyId === task.id}
                              >
                                Accept
                              </button>
                              <button
                                style={styles.secondaryButton}
                                onClick={() => handleRespondToAssignment(task, "reject")}
                                disabled={busyId === task.id}
                              >
                                Reject
                              </button>
                            </div>
                          )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ))}
      </div>

      {showCreateModal && (
        <Modal title="Create Task" onClose={() => setShowCreateModal(false)}>
          <form onSubmit={handleCreateTask} style={styles.form}>
            <input
              style={styles.input}
              type="text"
              placeholder="Title"
              value={createForm.title}
              onChange={(e) =>
                setCreateForm((prev) => ({ ...prev, title: e.target.value }))
              }
              required
            />

            <textarea
              style={styles.textarea}
              placeholder="Description"
              value={createForm.description}
              onChange={(e) =>
                setCreateForm((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              rows={5}
            />

            <select
              style={styles.input}
              value={createForm.priority}
              onChange={(e) =>
                setCreateForm((prev) => ({ ...prev, priority: e.target.value }))
              }
            >
              <option value="low">low</option>
              <option value="medium">medium</option>
              <option value="high">high</option>
            </select>

            <div style={styles.modalActions}>
              <button
                type="button"
                style={styles.secondaryButton}
                onClick={() => setShowCreateModal(false)}
              >
                Cancel
              </button>
              <button type="submit" style={styles.primaryButton} disabled={creatingTask}>
                {creatingTask ? "Creating..." : "Create"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {assignTask && (
        <Modal title={`Assign: ${assignTask.title}`} onClose={() => setAssignTask(null)}>
          <div style={styles.form}>
            <select
              style={styles.input}
              value={assignUserId}
              onChange={(e) => setAssignUserId(e.target.value)}
            >
              <option value="">Select member</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name} ({member.role})
                </option>
              ))}
            </select>

            <div style={styles.modalActions}>
              <button
                type="button"
                style={styles.secondaryButton}
                onClick={() => setAssignTask(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                style={styles.primaryButton}
                onClick={handleAssignTask}
                disabled={!assignUserId}
              >
                Assign
              </button>
            </div>
          </div>
        </Modal>
      )}

      {requestsTask && (
        <Modal
          title={`Requests: ${requestsTask.title}`}
          onClose={() => setRequestsTask(null)}
        >
          <div style={styles.form}>
            {getTaskRequests(requestsTask.id).length === 0 ? (
              <div style={styles.emptyState}>No pending requests</div>
            ) : (
              getTaskRequests(requestsTask.id).map((request) => (
                <div key={request.assignment_id} style={styles.requestCard}>
                  <div>
                    <div style={styles.assigneeName}>{request.member_name}</div>
                    <div style={styles.smallText}>{request.member_email}</div>
                    <div style={styles.smallText}>
                      Requested: {new Date(request.requested_at).toLocaleString()}
                    </div>
                  </div>

                  <div style={styles.inlineActions}>
                    <button
                      style={styles.primaryButton}
                      onClick={() => handleRespondToRequest(request, "approve")}
                      disabled={busyId === request.assignment_id}
                    >
                      Approve
                    </button>
                    <button
                      style={styles.secondaryButton}
                      onClick={() => handleRespondToRequest(request, "reject")}
                      disabled={busyId === request.assignment_id}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}

            <div style={styles.modalActions}>
              <button
                type="button"
                style={styles.secondaryButton}
                onClick={() => setRequestsTask(null)}
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

const Modal = ({ title, onClose, children }) => (
  <div style={styles.modalOverlay} onClick={onClose}>
    <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
      <div style={styles.modalHeader}>
        <h3 style={{ margin: 0 }}>{title}</h3>
        <button style={styles.closeButton} onClick={onClose}>
          ×
        </button>
      </div>
      {children}
    </div>
  </div>
);

const HeaderSkeleton = () => (
  <div style={styles.topBar}>
    <div style={styles.skeletonLineLarge} />
    <div style={styles.skeletonLineSmall} />
  </div>
);

const BoardSkeleton = () => (
  <div style={styles.column}>
    <div style={styles.skeletonLineSmall} />
    <div style={styles.skeletonCard} />
    <div style={styles.skeletonCard} />
  </div>
);

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f5f7fb",
    padding: "24px",
  },
  topBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    flexWrap: "wrap",
    marginBottom: "20px",
  },
  backLink: {
    color: "#2563eb",
    textDecoration: "none",
    fontSize: "14px",
  },
  title: {
    margin: "8px 0 0",
    fontSize: "28px",
  },
  navRow: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
  },
  navItem: {
    textDecoration: "none",
    color: "#111827",
    border: "1px solid #e5e7eb",
    borderRadius: "999px",
    padding: "10px 14px",
    background: "white",
  },
  navItemActive: {
    background: "#111827",
    color: "white",
  },
  subHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "16px",
    flexWrap: "wrap",
    marginBottom: "20px",
  },
  projectDescription: {
    color: "#374151",
    marginBottom: "6px",
  },
  smallText: {
    color: "#6b7280",
    fontSize: "14px",
  },
  boardGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
    gap: "16px",
  },
  column: {
    background: "#eef2ff",
    borderRadius: "18px",
    padding: "14px",
    minHeight: "260px",
  },
  columnHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "12px",
  },
  columnTitle: {
    margin: 0,
    fontSize: "18px",
  },
  columnCount: {
    background: "#111827",
    color: "white",
    borderRadius: "999px",
    fontSize: "12px",
    padding: "4px 8px",
  },
  cardStack: {
    display: "grid",
    gap: "12px",
  },
  card: {
    background: "white",
    borderRadius: "16px",
    padding: "16px",
    boxShadow: "0 2px 10px rgba(0,0,0,0.06)",
  },
  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: "10px",
    alignItems: "flex-start",
  },
  cardTitle: {
    margin: "0 0 8px",
    fontSize: "17px",
  },
  badgeRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
  },
  badge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 600,
    textTransform: "capitalize",
  },
  requestBadgeButton: {
    border: "none",
    background: "#fff7ed",
    color: "#9a3412",
    borderRadius: "999px",
    padding: "6px 10px",
    fontSize: "12px",
    fontWeight: 700,
    cursor: "pointer",
  },
  cardDescription: {
    color: "#4b5563",
    margin: "12px 0",
  },
  assigneeRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    marginBottom: "12px",
  },
  avatar: {
    width: "34px",
    height: "34px",
    borderRadius: "999px",
    background: "#111827",
    color: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 700,
    flexShrink: 0,
  },
  assigneeName: {
    fontWeight: 600,
  },
  cardFooter: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
    flexWrap: "wrap",
  },
  inlineActions: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
  },
  primaryButton: {
    border: "none",
    background: "#111827",
    color: "white",
    padding: "10px 14px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 600,
  },
  secondaryButton: {
    border: "1px solid #d1d5db",
    background: "white",
    color: "#111827",
    padding: "10px 14px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 600,
  },
  emptyState: {
    color: "#6b7280",
    background: "rgba(255,255,255,0.8)",
    borderRadius: "14px",
    padding: "16px",
    textAlign: "center",
  },
  errorBox: {
    background: "#fee2e2",
    color: "#991b1b",
    padding: "12px 14px",
    borderRadius: "12px",
    marginBottom: "16px",
  },
  modalOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(17,24,39,0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 50,
  },
  modal: {
    width: "min(560px, 100%)",
    background: "white",
    borderRadius: "18px",
    padding: "18px",
    boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "16px",
  },
  closeButton: {
    border: "none",
    background: "transparent",
    fontSize: "26px",
    cursor: "pointer",
    lineHeight: 1,
  },
  form: {
    display: "grid",
    gap: "12px",
  },
  input: {
    width: "100%",
    padding: "12px 14px",
    borderRadius: "10px",
    border: "1px solid #d1d5db",
    fontSize: "14px",
  },
  textarea: {
    width: "100%",
    padding: "12px 14px",
    borderRadius: "10px",
    border: "1px solid #d1d5db",
    fontSize: "14px",
    resize: "vertical",
  },
  modalActions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "8px",
  },
  requestCard: {
    border: "1px solid #e5e7eb",
    borderRadius: "14px",
    padding: "14px",
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    flexWrap: "wrap",
  },
  skeletonLineLarge: {
    width: "220px",
    height: "22px",
    borderRadius: "8px",
    background: "#e5e7eb",
  },
  skeletonLineSmall: {
    width: "120px",
    height: "18px",
    borderRadius: "8px",
    background: "#e5e7eb",
  },
  skeletonCard: {
    height: "140px",
    borderRadius: "16px",
    background: "#e5e7eb",
    marginTop: "12px",
  },
};

export default TasksPage;
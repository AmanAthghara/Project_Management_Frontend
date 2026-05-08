import { useEffect, useMemo, useState } from "react";
import api from "../api/axios";

const NotificationPanel = () => {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({
    pendingJoinRequests: [],
    myJoinRequestsStatus: [],
    pendingAssignments: [],
    pendingAssignmentRequests: [],
  });
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState(null);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await api.get("/users/me/notifications");
      setData(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  useEffect(() => {
    if (open) fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const pendingCount = useMemo(() => {
    const joinPending = data.pendingJoinRequests.length;
    const assignmentPending = data.pendingAssignments.length;
    const assignmentRequestPending = data.pendingAssignmentRequests.length;
    const myJoinPending = data.myJoinRequestsStatus.filter(
      (item) => item.status === "pending"
    ).length;

    return joinPending + assignmentPending + assignmentRequestPending + myJoinPending;
  }, [data]);

  const action = async (type, item, nextAction) => {
    const key = `${type}-${item.request_id || item.assignment_id}`;
    setBusyKey(key);

    try {
      if (type === "join-request") {
        await api.patch(`/projects/${item.project_id}/join-requests/${item.request_id}`, {
          action: nextAction,
        });
      }

      if (type === "pending-assignment") {
        await api.patch(
          `/tasks/${item.task_id}/assignments/${item.assignment_id}/respond`,
          { action: nextAction }
        );
      }

      if (type === "assignment-request") {
        await api.patch(
          `/tasks/${item.task_id}/assignment-requests/${item.assignment_id}/respond`,
          { action: nextAction }
        );
      }

      await fetchNotifications();
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div style={styles.wrapper}>
      <button onClick={() => setOpen((v) => !v)} style={styles.bellButton}>
        <span style={styles.bellIcon}>🔔</span>
        {pendingCount > 0 && <span style={styles.badge}>{pendingCount}</span>}
      </button>

      {open && <div style={styles.backdrop} onClick={() => setOpen(false)} />}

      <aside style={{ ...styles.panel, transform: open ? "translateX(0)" : "translateX(110%)" }}>
        <div style={styles.header}>
          <h3 style={{ margin: 0 }}>Notifications</h3>
          <button onClick={() => setOpen(false)} style={styles.closeButton}>
            ×
          </button>
        </div>

        {loading ? (
          <div style={styles.section}>Loading...</div>
        ) : (
          <div style={styles.content}>
            <Section title="Pending Join Requests" count={data.pendingJoinRequests.length}>
              {data.pendingJoinRequests.length === 0 ? (
                <Empty />
              ) : (
                data.pendingJoinRequests.map((item) => (
                  <ItemCard
                    key={item.request_id}
                    title={item.requester_name}
                    subtitle={`${item.requester_email} • ${item.project_name}`}
                    meta={new Date(item.requested_at).toLocaleString()}
                    actions={
                      <>
                        <button
                          style={styles.primaryBtn}
                          disabled={busyKey === `join-request-${item.request_id}`}
                          onClick={() => action("join-request", item, "approve")}
                        >
                          Approve
                        </button>
                        <button
                          style={styles.secondaryBtn}
                          disabled={busyKey === `join-request-${item.request_id}`}
                          onClick={() => action("join-request", item, "reject")}
                        >
                          Reject
                        </button>
                      </>
                    }
                  />
                ))
              )}
            </Section>

            <Section title="My Join Requests" count={data.myJoinRequestsStatus.length}>
              {data.myJoinRequestsStatus.length === 0 ? (
                <Empty />
              ) : (
                data.myJoinRequestsStatus.map((item) => (
                  <ItemCard
                    key={item.request_id}
                    title={item.project_name}
                    subtitle={item.project_description || "No description"}
                    meta={new Date(item.requested_at).toLocaleString()}
                    status={item.status}
                  />
                ))
              )}
            </Section>

            <Section title="Pending Assignments" count={data.pendingAssignments.length}>
              {data.pendingAssignments.length === 0 ? (
                <Empty />
              ) : (
                data.pendingAssignments.map((item) => (
                  <ItemCard
                    key={item.assignment_id}
                    title={item.task_title}
                    subtitle={`${item.project_name} • ${item.assigned_by_name}`}
                    meta={new Date(item.assigned_at).toLocaleString()}
                    status={item.assignment_status}
                    actions={
                      <>
                        <button
                          style={styles.primaryBtn}
                          disabled={busyKey === `pending-assignment-${item.assignment_id}`}
                          onClick={() => action("pending-assignment", item, "accept")}
                        >
                          Accept
                        </button>
                        <button
                          style={styles.secondaryBtn}
                          disabled={busyKey === `pending-assignment-${item.assignment_id}`}
                          onClick={() => action("pending-assignment", item, "reject")}
                        >
                          Reject
                        </button>
                      </>
                    }
                  />
                ))
              )}
            </Section>

            <Section
              title="Pending Assignment Requests"
              count={data.pendingAssignmentRequests.length}
            >
              {data.pendingAssignmentRequests.length === 0 ? (
                <Empty />
              ) : (
                data.pendingAssignmentRequests.map((item) => (
                  <ItemCard
                    key={item.assignment_id}
                    title={item.member_name}
                    subtitle={`${item.member_email} • ${item.task_title} • ${item.project_name}`}
                    meta={new Date(item.assigned_at).toLocaleString()}
                    actions={
                      <>
                        <button
                          style={styles.primaryBtn}
                          disabled={busyKey === `assignment-request-${item.assignment_id}`}
                          onClick={() => action("assignment-request", item, "approve")}
                        >
                          Approve
                        </button>
                        <button
                          style={styles.secondaryBtn}
                          disabled={busyKey === `assignment-request-${item.assignment_id}`}
                          onClick={() => action("assignment-request", item, "reject")}
                        >
                          Reject
                        </button>
                      </>
                    }
                  />
                ))
              )}
            </Section>
          </div>
        )}
      </aside>
    </div>
  );
};

const Section = ({ title, count, children }) => (
  <section style={styles.section}>
    <div style={styles.sectionHeader}>
      <h4 style={{ margin: 0 }}>{title}</h4>
      <span style={styles.sectionCount}>{count}</span>
    </div>
    <div style={styles.sectionBody}>{children}</div>
  </section>
);

const ItemCard = ({ title, subtitle, meta, status, actions }) => (
  <div style={styles.card}>
    <div>
      <div style={styles.cardTitle}>{title}</div>
      <div style={styles.cardSubtitle}>{subtitle}</div>
      <div style={styles.cardMeta}>{meta}</div>
      {status ? <span style={styles.statusBadge}>{status}</span> : null}
    </div>
    {actions ? <div style={styles.actions}>{actions}</div> : null}
  </div>
);

const Empty = () => <div style={styles.empty}>Nothing here</div>;

const styles = {
  wrapper: { position: "relative" },
  bellButton: {
    position: "relative",
    border: "1px solid #ddd",
    background: "white",
    borderRadius: "999px",
    width: 42,
    height: 42,
    cursor: "pointer",
  },
  bellIcon: { fontSize: 18 },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    background: "#ef4444",
    color: "white",
    borderRadius: "999px",
    minWidth: 20,
    height: 20,
    padding: "0 6px",
    fontSize: 12,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  backdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.3)",
    zIndex: 40,
  },
  panel: {
    position: "fixed",
    top: 0,
    right: 0,
    width: "min(420px, 92vw)",
    height: "100vh",
    background: "white",
    boxShadow: "-12px 0 40px rgba(0,0,0,0.18)",
    zIndex: 50,
    transition: "transform 0.25s ease",
    display: "flex",
    flexDirection: "column",
  },
  header: {
    padding: 16,
    borderBottom: "1px solid #eee",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  closeButton: {
    border: "none",
    background: "transparent",
    fontSize: 28,
    cursor: "pointer",
    lineHeight: 1,
  },
  content: {
    padding: 16,
    overflowY: "auto",
    display: "grid",
    gap: 16,
  },
  section: {
    border: "1px solid #eee",
    borderRadius: 14,
    padding: 12,
  },
  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionCount: {
    background: "#111827",
    color: "white",
    borderRadius: 999,
    padding: "4px 8px",
    fontSize: 12,
  },
  sectionBody: {
    display: "grid",
    gap: 10,
  },
  card: {
    border: "1px solid #f0f0f0",
    borderRadius: 12,
    padding: 12,
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
  },
  cardTitle: { fontWeight: 700, marginBottom: 4 },
  cardSubtitle: { fontSize: 14, color: "#4b5563", marginBottom: 4 },
  cardMeta: { fontSize: 12, color: "#6b7280", marginBottom: 8 },
  statusBadge: {
    display: "inline-block",
    background: "#e5e7eb",
    color: "#111827",
    borderRadius: 999,
    padding: "4px 8px",
    fontSize: 12,
    textTransform: "capitalize",
  },
  actions: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    alignItems: "flex-end",
  },
  primaryBtn: {
    border: "none",
    background: "#111827",
    color: "white",
    borderRadius: 10,
    padding: "8px 12px",
    cursor: "pointer",
  },
  secondaryBtn: {
    border: "1px solid #d1d5db",
    background: "white",
    color: "#111827",
    borderRadius: 10,
    padding: "8px 12px",
    cursor: "pointer",
  },
  empty: {
    color: "#6b7280",
    fontSize: 14,
    background: "#f9fafb",
    borderRadius: 12,
    padding: 12,
    textAlign: "center",
  },
};

export default NotificationPanel;
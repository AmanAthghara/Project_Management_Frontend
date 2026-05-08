import { useEffect, useMemo, useState } from "react";
import api from "../api/axios";

const MyTasksPage = () => {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const res = await api.get("/users/me/assignments");
        setAssignments(res.data.assignments || []);
      } catch (err) {
        setError(err?.response?.data?.message || "Failed to load tasks");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const grouped = useMemo(() => {
    return assignments.reduce((acc, item) => {
      const key = `${item.project_id}-${item.project_name}`;
      if (!acc[key]) {
        acc[key] = {
          project_id: item.project_id,
          project_name: item.project_name,
          project_description: item.project_description,
          tasks: [],
        };
      }
      acc[key].tasks.push(item);
      return acc;
    }, {});
  }, [assignments]);

  const entries = Object.values(grouped);

  if (loading) return <div>Loading your tasks...</div>;
  if (error) return <div style={{ color: "crimson" }}>{error}</div>;

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>My Tasks</h1>

      {entries.length === 0 ? (
        <div>No assignments yet.</div>
      ) : (
        <div style={{ display: "grid", gap: 20 }}>
          {entries.map((project) => (
            <section
              key={project.project_id}
              style={{
                background: "white",
                borderRadius: 16,
                padding: 16,
                boxShadow: "0 2px 10px rgba(0,0,0,0.06)",
              }}
            >
              <h2 style={{ marginTop: 0 }}>{project.project_name}</h2>
              {project.project_description ? (
                <p style={{ color: "#6b7280" }}>{project.project_description}</p>
              ) : null}

              <div style={{ display: "grid", gap: 12 }}>
                {project.tasks.map((task) => (
                  <div
                    key={task.assignment_id}
                    style={{
                      border: "1px solid #eee",
                      borderRadius: 14,
                      padding: 14,
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700 }}>{task.task_title}</div>
                      <div style={{ color: "#6b7280" }}>
                        {task.task_description || "No description"}
                      </div>
                      <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <Badge text={task.task_status} />
                        <PriorityBadge priority={task.task_priority} />
                        <Badge text={task.assignment_status} />
                      </div>
                    </div>

                    <div style={{ color: "#6b7280", fontSize: 14 }}>
                      Project: {task.project_name}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

const Badge = ({ text }) => (
  <span
    style={{
      padding: "5px 10px",
      borderRadius: 999,
      background: "#e5e7eb",
      fontSize: 12,
      textTransform: "capitalize",
    }}
  >
    {text?.replace("_", " ")}
  </span>
);

const PriorityBadge = ({ priority }) => {
  const styles =
    priority === "high"
      ? { background: "#fee2e2", color: "#991b1b" }
      : priority === "medium"
      ? { background: "#fef3c7", color: "#92400e" }
      : { background: "#e5e7eb", color: "#374151" };

  return (
    <span
      style={{
        padding: "5px 10px",
        borderRadius: 999,
        fontSize: 12,
        textTransform: "capitalize",
        ...styles,
      }}
    >
      {priority}
    </span>
  );
};

export default MyTasksPage;
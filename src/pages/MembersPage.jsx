import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/axios";

const MembersPage = () => {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/projects/${id}`);
        setProject(res.data.project);
        setMembers(res.data.members || []);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [id]);

  if (loading) return <div>Loading members...</div>;

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>{project?.name || "Members"}</h1>
      <div style={{ display: "grid", gap: 12 }}>
        {members.map((member) => (
          <div
            key={member.id}
            style={{
              background: "white",
              borderRadius: 14,
              padding: 14,
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <div>
              <div style={{ fontWeight: 700 }}>{member.name}</div>
              <div style={{ color: "#6b7280" }}>{member.email}</div>
              <div style={{ color: "#6b7280", fontSize: 14 }}>
                Joined: {new Date(member.joined_at).toLocaleDateString()}
              </div>
            </div>

            <span
              style={{
                padding: "5px 10px",
                borderRadius: 999,
                background: member.role === "admin" ? "#d1fae5" : "#dbeafe",
                fontSize: 12,
                height: "fit-content",
              }}
            >
              {member.role}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default MembersPage;
import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Database, Trash2 } from "lucide-react";
import { apiRequest } from "../api/client";

export default function AdminTab({ onRefreshAll, notify }) {
  const [metrics, setMetrics] = useState({});
  const [health, setHealth] = useState(null);
  const [users, setUsers] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [adminReplyText, setAdminReplyText] = useState("");
  const [adminReplyChannel, setAdminReplyChannel] = useState("whatsapp");

  async function loadAdminData() {
    try {
      const params = new URLSearchParams();
      if (userSearch.trim()) params.set("search", userSearch.trim());
      if (roleFilter !== "All") params.set("role", roleFilter);

      const [overview, usersRes, contactsRes, healthRes] = await Promise.all([
        apiRequest("/api/admin/overview"),
        apiRequest(`/api/admin/users?${params.toString()}`),
        apiRequest("/api/admin/contacts"),
        apiRequest("/api/health")
      ]);
      setMetrics(overview.metrics || {});
      setUsers(usersRes.items || []);
      setContacts(contactsRes.items || []);
      setHealth(healthRes);
    } catch (err) {
      notify(err.message);
    }
  }

  useEffect(() => {
    loadAdminData();
  }, [userSearch, roleFilter]);

  async function handleSeed() {
    try {
      const res = await apiRequest("/api/foods/seed", { method: "POST" });
      notify(`Seeded +${res.insertedCount} foods (${res.totalFoods} total)`, "success");
      loadAdminData();
      onRefreshAll();
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleRoleChange(userId, role) {
    await apiRequest(`/api/admin/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify({ role })
    });
    notify("Role updated", "success");
    loadAdminData();
  }

  async function handleToggleActive(u) {
    await apiRequest(`/api/admin/users/${u._id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: u.isActive === false })
    });
    loadAdminData();
  }

  async function handleDeleteUser(userId) {
    try {
      await apiRequest(`/api/admin/users/${userId}`, { method: "DELETE" });
      notify("User deleted", "success");
      loadAdminData();
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleTicketStatus(ticketId, status) {
    await apiRequest(`/api/admin/contacts/${ticketId}`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });
    notify("Ticket updated", "success");
    loadAdminData();
  }

  async function handleSendAdminReply(e) {
    e.preventDefault();
    if (!selectedTicket || !adminReplyText.trim()) return;
    try {
      const res = await apiRequest(`/api/admin/contacts/${selectedTicket._id}/reply`, {
        method: "POST",
        body: JSON.stringify({ message: adminReplyText.trim(), channel: adminReplyChannel })
      });
      setAdminReplyText("");
      setSelectedTicket(res.ticket);
      notify("Reply sent to user in-app chat!", "success");
      loadAdminData();
    } catch (err) {
      notify(err.message);
    }
  }

  const statCards = [
    ["Total Users", metrics.totalUsers ?? 0],
    ["Active Users", metrics.activeUsers ?? 0],
    ["Catalog Foods", metrics.totalFoods ?? 0],
    ["Tracks Today", metrics.tracksToday ?? 0],
    ["Total Tracks", metrics.totalTracks ?? 0],
    ["Open Tickets", metrics.openTickets ?? 0]
  ];

  return (
    <motion.div
      className="tab-view"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="glass-card">
        <div className="card-header">
          <div>
            <h3>Super Backend Overview</h3>
            {health && (
              <span className="muted-sub">
                v{health.version} &middot; DB: {health.database} &middot; Uptime: {health.uptimeSeconds}s
              </span>
            )}
          </div>
          <button type="button" className="gradient-pill-btn compact-btn" onClick={handleSeed}>
            <Database size={14} />
            <span>Seed foods.json</span>
          </button>
        </div>
        <div className="admin-metrics-grid">
          {statCards.map(([label, val]) => (
            <div key={label} className="admin-stat">
              <span>{label}</span>
              <strong>{val}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="bento-grid-equal">
        <div className="glass-card">
          <div className="card-header">
            <h3>User Management ({users.length})</h3>
            <div style={{ display: "flex", gap: 8 }}>
              <div className="pill-input-wrap" style={{ width: 170 }}>
                <input
                  type="text"
                  style={{ height: 34, fontSize: 12 }}
                  placeholder="Search user..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>
              <div className="pill-input-wrap" style={{ width: 110 }}>
                <select
                  style={{ height: 34, fontSize: 12 }}
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                >
                  <option value="All">All Roles</option>
                  <option value="student">student</option>
                  <option value="user">user</option>
                  <option value="admin">admin</option>
                </select>
              </div>
            </div>
          </div>
          <div className="data-table-wrap">
            <table className="dark-table">
              <thead>
                <tr><th>User</th><th>Role</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span className="avatar-ring">
                          <img
                            src={u.avatar || (u.role === "admin" ? "/images/avatar-admin.jpg" : "/images/avatar-user.jpg")}
                            alt={u.name}
                            className="avatar-img avatar-sm"
                          />
                        </span>
                        <div>
                          <strong>{u.name}</strong>
                          <div className="muted-sub">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <select className="lang-select" value={u.role} onChange={(e) => handleRoleChange(u._id, e.target.value)}>
                        <option value="student">student</option>
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="outline-pill-btn"
                        style={{ height: 28, fontSize: 11 }}
                        onClick={() => handleToggleActive(u)}
                      >
                        {u.isActive !== false ? "Active" : "Disabled"}
                      </button>
                    </td>
                    <td>
                      <button type="button" className="danger-pill-btn" onClick={() => handleDeleteUser(u._id)}>
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header"><h3>Support Tickets &amp; WhatsApp Replies</h3></div>
          <div className="data-table-wrap">
            <table className="dark-table">
              <thead>
                <tr><th>From</th><th>Subject</th><th>Status</th><th>Chat</th></tr>
              </thead>
              <tbody>
                {contacts.length ? (
                  contacts.map((c) => (
                    <tr key={c._id}>
                      <td>
                        <strong>{c.name}</strong>
                        <div className="muted-sub">{c.email}</div>
                      </td>
                      <td>{c.subject}</td>
                      <td>
                        <select className="lang-select" value={c.status} onChange={(e) => handleTicketStatus(c._id, e.target.value)}>
                          <option value="open">open</option>
                          <option value="in_progress">in_progress</option>
                          <option value="resolved">resolved</option>
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="outline-pill-btn"
                          style={{ height: 28, fontSize: 11, padding: "0 10px" }}
                          onClick={() => setSelectedTicket(c)}
                        >
                          Reply ({c.replies?.length || 1})
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={4} className="muted-sub">No support tickets yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {selectedTicket && (
            <div style={{ marginTop: 14 }}>
              <div className="muted-sub" style={{ marginBottom: 6 }}>
                Replying to <strong>{selectedTicket.name}</strong> ({selectedTicket.subject})
              </div>
              <div className="chat-thread-box" style={{ maxHeight: 160 }}>
                {(selectedTicket.replies || []).map((r, i) => (
                  <div key={r._id || i} className={`chat-bubble ${r.sender}`}>
                    <div className="chat-meta">{r.senderName}</div>
                    <div>{r.body}</div>
                  </div>
                ))}
              </div>
              <form onSubmit={handleSendAdminReply} style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <div className="pill-input-wrap" style={{ flex: 1 }}>
                  <input
                    type="text"
                    placeholder="Reply to user's app chat..."
                    value={adminReplyText}
                    onChange={(e) => setAdminReplyText(e.target.value)}
                    required
                  />
                </div>
                <select className="lang-select" value={adminReplyChannel} onChange={(e) => setAdminReplyChannel(e.target.value)}>
                  <option value="whatsapp">As WhatsApp (8056922644)</option>
                  <option value="support">As Support</option>
                </select>
                <button type="submit" className="gradient-pill-btn compact-btn">Send</button>
              </form>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

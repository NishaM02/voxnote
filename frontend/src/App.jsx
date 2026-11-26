
import { useEffect, useState } from "react";
import axios from "axios";
import {
  Mic,
  LayoutDashboard,
  History,
  Settings,
  Search,
  Bell,
  Plus,
  Clock,
  FileText,
  Trash2,
  Edit,
  Languages,
  X,
} from "lucide-react";

import "./App.css";
import Recording from "./Recording";

const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/transcriptions`;

function App() {
  const [transcriptions, setTranscriptions] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showRecording, setShowRecording] = useState(false);
const [viewingTranscription, setViewingTranscription] = useState(null);
  // Edit modal state
  const [editingTranscription, setEditingTranscription] = useState(null);
  const [editForm, setEditForm] = useState({
    title: "",
    transcript_text: "",
  });
  const [saving, setSaving] = useState(false);

  // Fetch all transcriptions
  const fetchTranscriptions = async () => {
    try {
      setLoading(true);

      const response = await axios.get(API_URL);

      setTranscriptions(response.data.data || []);
      setError("");
    } catch (err) {
      console.error("Fetch error:", err);
      setError("Unable to load transcriptions. Check your backend server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTranscriptions();
  }, []);

  // Open recording page
  if (showRecording) {
    return <Recording onClose={() => {
      setShowRecording(false);
      fetchTranscriptions();
    }} />;
  }

  // Delete transcription
  const deleteTranscription = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this transcription?"
    );

    if (!confirmed) return;

    try {
      await axios.delete(`${API_URL}/${id}`);

      setTranscriptions((previous) =>
        previous.filter((item) => item.id !== id)
      );
    } catch (err) {
      console.error("Delete error:", err);
      alert("Failed to delete transcription.");
    }
  };


const exportToCSV = () => {
  if (transcriptions.length === 0) {
    alert("No transcriptions available to export.");
    return;
  }

  const headers = [
    "Title",
    "Transcript",
    "Language",
    "Duration (Seconds)",
    "Created At",
  ];

  const rows = transcriptions.map((item) => [
    item.title,
    item.transcript_text,
    item.language,
    item.duration_seconds,
    item.created_at,
  ]);

  const csvContent = [
    headers,
    ...rows,
  ]
    .map((row) =>
      row
        .map((value) =>
          `"${String(value ?? "").replace(/"/g, '""')}"`
        )
        .join(",")
    )
    .join("\n");

  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "VoxNote_Transcriptions.csv";
  link.click();

  URL.revokeObjectURL(url);
};

  // Open edit modal
  const handleEdit = (item) => {
    setEditingTranscription(item);

    setEditForm({
      title: item.title || "",
      transcript_text: item.transcript_text || "",
    });
  };

  // Close edit modal
  const closeEditModal = () => {
    setEditingTranscription(null);

    setEditForm({
      title: "",
      transcript_text: "",
    });
  };

  // Save edited transcription
 
const saveEditedTranscription = async (event) => {
  event.preventDefault();

  if (!editForm.title.trim() || !editForm.transcript_text.trim()) {
    alert("Please fill in both fields.");
    return;
  }

  try {
    setSaving(true);

    await axios.put(
      `${API_URL}/${editingTranscription.id}`,
      {
        title: editForm.title.trim(),
        transcript_text: editForm.transcript_text.trim(),

        // Preserve existing recording details
        language: editingTranscription.language,
        duration_seconds: editingTranscription.duration_seconds,
      }
    );

    await fetchTranscriptions();
    closeEditModal();

    alert("Transcription updated successfully!");
  } catch (err) {
    console.error("Update error:", err);
    alert("Failed to update transcription.");
  } finally {
    setSaving(false);
  }
};


  // Search transcriptions
  const filteredTranscriptions = transcriptions.filter((item) =>
    `${item.title || ""} ${item.transcript_text || ""} ${item.language || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // Calculate total recording time
  const totalSeconds = transcriptions.reduce(
    (total, item) =>
      total + (Number(item.duration_seconds) || 0),
    0
  );

  const totalLanguages = new Set(
    transcriptions.map((item) => item.language).filter(Boolean)
  ).size;

  return (
    <div className="app-container">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Mic size={23} />
          </div>
          <span>VoxNote</span>
        </div>

        <p className="menu-label">MENU</p>

        <nav className="sidebar-nav">
          <a className="nav-item active" href="#dashboard">
            <LayoutDashboard size={19} />
            Dashboard
          </a>

          <a className="nav-item" href="#history">
            <History size={19} />
            Transcriptions
          </a>

          <a className="nav-item" href="#settings">
            <Settings size={19} />
            Settings
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="user-avatar">N</div>

          <div>
            <strong>Nisha</strong>
            <small>Personal Workspace</small>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content" id="dashboard">
        <header className="topbar">
          <div>
            <span className="breadcrumb">
              Workspace / Dashboard
            </span>

            <h1>Dashboard</h1>

            <p>
              Welcome back! Manage your voice recordings and transcripts.
            </p>
          </div>

          
<div className="topbar-actions">
  <button
    className="icon-button"
    aria-label="Notifications"
    type="button"
  >
    <Bell size={20} />
  </button>

  <button
    type="button"
    className="export-button"
    onClick={exportToCSV}
  >
    Export CSV
  </button>

  <button
    className="new-recording"
    type="button"
    onClick={() => setShowRecording(true)}
  >
    <Plus size={18} />
    New Recording
  </button>
</div>
        </header>

        {/* Statistics */}
        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon purple">
              <FileText />
            </div>

            <p>Total Transcriptions</p>
            <h2>{transcriptions.length}</h2>
          </div>

          <div className="stat-card">
            <div className="stat-icon blue">
              <Languages />
            </div>

            <p>Languages Used</p>
            <h2>{totalLanguages}</h2>
          </div>

          <div className="stat-card">
            <div className="stat-icon green">
              <Clock />
            </div>

            <p>Total Recording Time</p>

            <h2>
              {Math.floor(totalSeconds / 60)} min{" "}
              {totalSeconds % 60} sec
            </h2>
          </div>
        </section>

        {/* Transcription History */}
        <section className="history-section" id="history">
          <div className="section-heading">
            <div>
              <h2>Recent Transcriptions</h2>
              <p>View and manage your saved recordings.</p>
            </div>

            <div className="search-box">
              <Search size={18} />

              <input
                type="text"
                placeholder="Search transcriptions..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <p className="status-message">
              Loading transcriptions...
            </p>
          ) : error ? (
            <p className="status-message error">
              {error}
            </p>
          ) : filteredTranscriptions.length === 0 ? (
            <div className="empty-state">
              <FileText size={35} />
              <h3>No transcriptions found</h3>
              <p>Your saved recordings will appear here.</p>
            </div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Language</th>
                    <th>Duration</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredTranscriptions.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="transcript-title">
                          <div className="file-icon">
                            <FileText size={18} />
                          </div>

                          <div>
                            <strong>{item.title}</strong>
                            <small>
  {item.transcript_text?.length > 60
    ? `${item.transcript_text.substring(0, 60)}...`
    : item.transcript_text}
</small>

<button
  type="button"
  className="view-transcript-btn"
  onClick={() => setViewingTranscription(item)}
>
  View Full Transcript
</button>
                          </div>
                        </div>
                      </td>

                      <td>{item.language || "Not specified"}</td>

                      <td>
                        {Number(item.duration_seconds) || 0}s
                      </td>

                      <td>
                        {new Date(item.created_at).toLocaleDateString()}
                      </td>

                      <td>
                        <div className="action-buttons">
                          <button
                            type="button"
                            aria-label="Edit transcription"
                            title="Edit"
                            onClick={() => handleEdit(item)}
                          >
                            <Edit size={17} />
                          </button>

                          <button
                            type="button"
                            className="delete-button"
                            aria-label="Delete transcription"
                            title="Delete"
                            onClick={() =>
                              deleteTranscription(item.id)
                            }
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Edit Transcription Modal */}
      {editingTranscription && (
        <div
          className="edit-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeEditModal();
            }
          }}
        >
          <div
            className="edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-modal-title"
          >
            <div className="edit-modal-header">
              <div>
                <h2 id="edit-modal-title">Edit Transcription</h2>
                <p>Update your recording details below.</p>
              </div>

              <button
                type="button"
                className="close-edit"
                aria-label="Close"
                onClick={closeEditModal}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveEditedTranscription}>
              <label htmlFor="edit-title">
                Recording Title
              </label>

              <input
                id="edit-title"
                type="text"
                value={editForm.title}
                onChange={(event) =>
                  setEditForm((previous) => ({
                    ...previous,
                    title: event.target.value,
                  }))
                }
                placeholder="Enter recording title"
                required
              />

              <label htmlFor="edit-transcript">
                Transcript Text
              </label>

              <textarea
                id="edit-transcript"
                value={editForm.transcript_text}
                onChange={(event) =>
                  setEditForm((previous) => ({
                    ...previous,
                    transcript_text: event.target.value,
                  }))
                }
                placeholder="Enter transcript text"
                rows={7}
                required
              />

              <div className="edit-modal-actions">
                <button
                  type="button"
                  className="cancel-edit"
                  onClick={closeEditModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-edit"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

{viewingTranscription && (
  <div
    className="view-modal-overlay"
    onClick={(event) => {
      if (event.target === event.currentTarget) {
        setViewingTranscription(null);
      }
    }}
  >
    <div className="view-modal">
      <div className="view-modal-header">
        <div>
          <h2>{viewingTranscription.title}</h2>
          <p>Full transcription details</p>
        </div>

        <button
          type="button"
          onClick={() => setViewingTranscription(null)}
          className="close-view-modal"
        >
          <X size={20} />
        </button>
      </div>

      <div className="view-modal-info">
        <div>
          <strong>Language</strong>
          <span>{viewingTranscription.language || "Unknown"}</span>
        </div>

        <div>
          <strong>Duration</strong>
          <span>{viewingTranscription.duration_seconds || 0}s</span>
        </div>

        <div>
          <strong>Created</strong>
          <span>
            {new Date(
              viewingTranscription.created_at
            ).toLocaleString()}
          </span>
        </div>
      </div>

      <div className="full-transcript-content">
        <h3>Transcript</h3>
        <p>{viewingTranscription.transcript_text}</p>
      </div>
    </div>
  </div>
)}

    </div>
  );
}

export default App;

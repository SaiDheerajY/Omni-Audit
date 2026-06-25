import DocumentList from "../components/DocumentList.jsx";
import QueryPanel from "../components/QueryPanel.jsx";
import UploadForm from "../components/UploadForm.jsx";

function Dashboard({
  documents,
  onAsk,
  onDeleteDocument,
  onLogout,
  onRefresh,
  onUpload,
  queryLoading,
  deletingDocumentId,
  uploadLoading,
  response,
  user,
}) {
  return (
    <main className="dashboard">
      <header className="topbar">
        <div>
          <p className="eyebrow">OmniAudit</p>
          <h1>Compliance assistant</h1>
          <p className="muted">{user?.email}</p>
        </div>
        <div className="topbar-actions">
          <button type="button" className="secondary" onClick={onRefresh}>
            Refresh
          </button>
          <button type="button" className="secondary" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>

      <div className="dashboard-grid">
        <div className="side-stack">
          <UploadForm onUpload={onUpload} loading={uploadLoading} />
          <DocumentList
            documents={documents}
            deletingDocumentId={deletingDocumentId}
            onDelete={onDeleteDocument}
          />
        </div>
        <QueryPanel onAsk={onAsk} loading={queryLoading} response={response} />
      </div>
    </main>
  );
}

export default Dashboard;

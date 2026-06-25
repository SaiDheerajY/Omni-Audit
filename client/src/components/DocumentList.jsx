function DocumentList({ deletingDocumentId, documents, onDelete }) {
  return (
    <section className="card">
      <h2>Uploaded documents</h2>
      {documents.length === 0 ? (
        <p className="muted">No policy documents uploaded yet.</p>
      ) : (
        <ul className="document-list">
          {documents.map((document) => (
            <li key={document.id}>
              <span className="document-name">{document.filename}</span>
              <div className="document-actions">
                <strong className={`status status-${document.processing_status}`}>
                  {document.processing_status}
                </strong>
                <button
                  type="button"
                  className="danger small-button"
                  disabled={deletingDocumentId === document.id}
                  onClick={() => onDelete(document)}
                >
                  {deletingDocumentId === document.id ? "Removing" : "Remove"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default DocumentList;

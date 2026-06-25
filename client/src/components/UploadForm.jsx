import { useState } from "react";

function UploadForm({ onUpload, loading }) {
  const [file, setFile] = useState(null);

  function handleSubmit(event) {
    event.preventDefault();

    if (file) {
      onUpload(file);
      setFile(null);
      event.target.reset();
    }
  }

  return (
    <section className="card">
      <h2>Upload policy PDF</h2>
      <form onSubmit={handleSubmit} className="form-stack">
        <input
          type="file"
          accept="application/pdf"
          onChange={(event) => setFile(event.target.files?.[0] || null)}
          required
        />
        <button type="submit" disabled={loading}>
          {loading ? "Uploading..." : "Upload PDF"}
        </button>
      </form>
    </section>
  );
}

export default UploadForm;

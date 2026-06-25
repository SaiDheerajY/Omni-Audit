import { useEffect, useState } from "react";
import AuthForm from "./components/AuthForm.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import {
  askQuestion,
  deleteDocument,
  fetchDocuments,
  loginUser,
  logoutUser,
  registerUser,
  saveSession,
  uploadDocument,
} from "./services/api.js";

function App() {
  const [mode, setMode] = useState("login");
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("omniaudit_user");
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [documents, setDocuments] = useState([]);
  const [response, setResponse] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState({
    auth: false,
    deleteDocumentId: null,
    upload: false,
    query: false,
  });

  async function loadDocuments() {
    if (!localStorage.getItem("omniaudit_access_token")) {
      return;
    }

    const result = await fetchDocuments();
    setDocuments(result.documents);
  }

  useEffect(() => {
    if (user) {
      loadDocuments().catch((error) => setMessage(error.message));
    }
  }, [user]);

  async function handleAuth(form) {
    setLoading((current) => ({ ...current, auth: true }));
    setMessage("");

    try {
      const result = mode === "register" ? await registerUser(form) : await loginUser(form);
      saveSession(result);
      setUser(result.user);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading((current) => ({ ...current, auth: false }));
    }
  }

  async function handleUpload(file) {
    setLoading((current) => ({ ...current, upload: true }));
    setMessage("");

    try {
      await uploadDocument(file);
      setMessage("PDF uploaded. Processing is running in the background.");
      await loadDocuments();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading((current) => ({ ...current, upload: false }));
    }
  }

  async function handleAsk(question) {
    setLoading((current) => ({ ...current, query: true }));
    setMessage("");

    try {
      const result = await askQuestion(question);
      setResponse(result);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading((current) => ({ ...current, query: false }));
    }
  }

  async function handleDeleteDocument(document) {
    const confirmed = window.confirm(`Remove ${document.filename}?`);

    if (!confirmed) {
      return;
    }

    setLoading((current) => ({ ...current, deleteDocumentId: document.id }));
    setMessage("");

    try {
      await deleteDocument(document.id);
      setMessage("PDF removed.");
      await loadDocuments();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading((current) => ({ ...current, deleteDocumentId: null }));
    }
  }

  async function logout() {
    await logoutUser();
    setUser(null);
    setDocuments([]);
    setResponse(null);
  }

  return (
    <>
      {!user ? (
        <main className="auth-layout">
          <AuthForm
            mode={mode}
            onSubmit={handleAuth}
            loading={loading.auth}
            onModeChange={() => setMode(mode === "login" ? "register" : "login")}
          />
        </main>
      ) : (
        <Dashboard
          documents={documents}
          onAsk={handleAsk}
          onLogout={logout}
          onDeleteDocument={handleDeleteDocument}
          onRefresh={() => loadDocuments().catch((error) => setMessage(error.message))}
          onUpload={handleUpload}
          queryLoading={loading.query}
          uploadLoading={loading.upload}
          deletingDocumentId={loading.deleteDocumentId}
          response={response}
          user={user}
        />
      )}

      {message && <div className="toast">{message}</div>}
    </>
  );
}

export default App;

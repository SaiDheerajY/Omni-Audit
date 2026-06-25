import { useState } from "react";

function QueryPanel({ onAsk, loading, response }) {
  const [question, setQuestion] = useState("");

  function handleSubmit(event) {
    event.preventDefault();

    if (question.trim()) {
      onAsk(question.trim());
    }
  }

  return (
    <section className="card query-card">
      <h2>Ask a policy question</h2>
      <form onSubmit={handleSubmit} className="form-stack">
        <textarea
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Can I expense a domestic flight for a conference?"
          rows={4}
          required
        />
        <button type="submit" disabled={loading}>
          {loading ? "Thinking..." : "Ask OmniAudit"}
        </button>
      </form>

      {response && (
        <div className="answer-block">
          <h3>Answer</h3>
          <p>{response.answer}</p>

          <h3>Sources</h3>
          <div className="sources">
            {response.sources.map((source, index) => (
              <article key={`${source.documentId}-${source.chunkIndex}`}>
                <strong>
                  {index + 1}. {source.filename}
                </strong>
                <p>{source.excerpt}</p>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export default QueryPanel;

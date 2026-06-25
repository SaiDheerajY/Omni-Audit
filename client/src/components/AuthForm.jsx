import { useState } from "react";

function AuthForm({ mode, onSubmit, onModeChange, loading }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const isRegister = mode === "register";

  function updateField(event) {
    setForm((currentForm) => ({
      ...currentForm,
      [event.target.name]: event.target.value,
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit(form);
  }

  return (
    <section className="auth-panel">
      <div>
        <p className="eyebrow">OmniAudit</p>
        <h1>{isRegister ? "Create your account" : "Sign in"}</h1>
      </div>

      <form onSubmit={handleSubmit} className="form-stack">
        {isRegister && (
          <label>
            Name
            <input name="name" value={form.name} onChange={updateField} required />
          </label>
        )}

        <label>
          Email
          <input name="email" type="email" value={form.email} onChange={updateField} required />
        </label>

        <label>
          Password
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={updateField}
            minLength={8}
            required
          />
        </label>

        <button type="submit" disabled={loading}>
          {loading ? "Please wait..." : isRegister ? "Register" : "Login"}
        </button>
      </form>

      <button className="link-button" type="button" onClick={onModeChange}>
        {isRegister ? "Already have an account? Login" : "Need an account? Register"}
      </button>
    </section>
  );
}

export default AuthForm;

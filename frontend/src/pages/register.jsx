import { RegisterSchema } from "@antenatogram/shared";
import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import useAuth from "../hooks/useAuth";

const inputClass =
  "bg-gray-50 border border-gray-300 text-gray-900 rounded-lg focus:ring-blue-600 focus:border-blue-600 block w-full p-2.5";

const Register = () => {
  const { auth } = useAuth();
  const [form, setForm] = useState({ fullName: "", email: "", password: "", role: "patient" });
  const [confirm, setConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  if (auth.loggedIn)
    return <Navigate to={auth.role === "doctor" ? "/patients" : "/user"} replace />;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    // The same rules the API applies.
    const parsed = RegisterSchema.safeParse(form);
    const errors = {};
    for (const issue of parsed.error?.issues ?? []) errors[issue.path[0]] ??= issue.message;
    if (form.password !== confirm) errors.confirm = "The passwords don't match";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setBusy(true);
    try {
      const { data } = await api.post("/auth/register", form);
      setDone(data.message);
    } catch (err) {
      setFieldErrors(err?.response?.data?.error?.fields ?? {});
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const field = (id, label, input) => (
    <div>
      <label htmlFor={id} className="block mb-2 text-sm font-medium text-gray-900">
        {label}
      </label>
      {input}
      {fieldErrors[id] && (
        <p id={`${id}-error`} className="text-sm text-red-600 mt-1">
          {fieldErrors[id]}
        </p>
      )}
    </div>
  );
  const inputProps = (id) => ({
    id,
    className: inputClass,
    "aria-invalid": fieldErrors[id] ? "true" : "false",
    "aria-describedby": fieldErrors[id] ? `${id}-error` : undefined,
  });

  return (
    <section className="flex flex-col items-center justify-center px-6 py-8 mx-auto min-h-screen">
      <div className="w-full bg-white rounded-lg shadow sm:max-w-md p-6 sm:p-8 space-y-4">
        <h1 className="text-xl font-bold leading-tight tracking-tight text-center text-gray-900 md:text-2xl">
          Create an account
        </h1>
        {done ? (
          <p className="text-green-700" role="status">
            {done}
          </p>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-gray-900">I am a</legend>
              <div className="flex gap-6">
                {["patient", "doctor"].map((role) => (
                  <label key={role} className="flex items-center gap-2 capitalize">
                    <input
                      type="radio"
                      name="role"
                      value={role}
                      checked={form.role === role}
                      onChange={set("role")}
                    />
                    {role}
                  </label>
                ))}
              </div>
            </fieldset>
            {field(
              "fullName",
              "Full name",
              <input
                {...inputProps("fullName")}
                autoComplete="name"
                value={form.fullName}
                onChange={set("fullName")}
              />,
            )}
            {field(
              "email",
              "Email",
              <input
                {...inputProps("email")}
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={set("email")}
              />,
            )}
            {field(
              "password",
              "Password (at least 10 characters)",
              <input
                {...inputProps("password")}
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={set("password")}
              />,
            )}
            {field(
              "confirm",
              "Confirm password",
              <input
                {...inputProps("confirm")}
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />,
            )}
            {error && (
              <p className="text-red-600 text-sm" aria-live="assertive">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full text-white bg-blue-600 hover:bg-blue-700 focus:ring-4 focus:outline-none focus:ring-blue-300 rounded-lg text-sm px-5 py-2.5 text-center disabled:opacity-60"
            >
              {busy ? "Creating account…" : "Sign up"}
            </button>
          </form>
        )}
        <p className="text-sm font-light text-gray-500">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-blue-600 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </section>
  );
};

export default Register;

import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import useAuth from "../hooks/useAuth";

const homeFor = (role) => (role === "doctor" ? "/patients" : "/user");
const inputClass =
  "bg-gray-50 border border-gray-300 text-gray-900 rounded-lg focus:ring-blue-600 focus:border-blue-600 block w-full p-2.5";

const Login = () => {
  const { auth, signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  if (auth.loggedIn) return <Navigate to={homeFor(auth.role)} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      const { data } = await api.post("/auth/login", { email, password });
      signIn(data);
      navigate(homeFor(data.user.role));
    } catch (err) {
      setError({
        message: errorMessage(err),
        unverified: err?.response?.data?.error?.code === "EMAIL_NOT_VERIFIED",
      });
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    try {
      const { data } = await api.post("/auth/verify-email/resend", { email });
      setError(null);
      setNotice(data.message);
    } catch (err) {
      setError({ message: errorMessage(err) });
    }
  };

  return (
    <section className="h-11/12 flex items-center justify-center">
      <div className="w-4/5 md:max-w-md rounded-lg shadow-md p-6 space-y-6 bg-white">
        <h1 className="text-xl font-bold leading-tight tracking-tight text-center text-gray-900 md:text-2xl">
          Log in
        </h1>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="email" className="block mb-2 text-sm font-medium text-gray-900">
              Email
            </label>
            <input
              type="email"
              id="email"
              autoComplete="email"
              onChange={(e) => setEmail(e.target.value)}
              value={email}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="password" className="block mb-2 text-sm font-medium text-gray-900">
              Password
            </label>
            <input
              type="password"
              id="password"
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
              value={password}
              required
              className={inputClass}
            />
          </div>
          <div aria-live="assertive">
            {error && (
              <p className="text-red-600 text-sm">
                {error.message}{" "}
                {error.unverified && (
                  <button type="button" onClick={resend} className="underline">
                    Send a new link
                  </button>
                )}
              </p>
            )}
            {notice && <p className="text-green-700 text-sm">{notice}</p>}
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full text-white bg-blue-600 hover:bg-blue-700 focus:ring-4 focus:outline-none focus:ring-blue-300 rounded-lg text-sm px-5 py-2.5 text-center disabled:opacity-60"
          >
            {busy ? "Logging in…" : "Log in"}
          </button>
        </form>
        <p className="text-sm font-light text-gray-500">
          {`Don't have an account?`}{" "}
          <Link to="/register" className="font-medium text-blue-600 hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </section>
  );
};

export default Login;

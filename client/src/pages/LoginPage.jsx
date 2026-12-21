import { useState } from "react"
import api from "../api/axios"

export default function LoginPage() {
  const [form, setForm] = useState({ email: "", password: "" })
  const [msg, setMsg] = useState("")

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const res = await api.post("/auth/login", form)
      localStorage.setItem("token", res.data.token)
      window.location.href = "/dashboard"
    } catch (err) {
      setMsg(err.response?.data?.message || "Login failed")
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50">
      <div className="max-w-md w-full bg-white p-8 rounded-xl shadow">
        <h2 className="text-2xl font-bold mb-6 text-center">Sign In</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              name="email"
              type="email"
              className="w-full border border-gray-300 p-2 rounded"
              value={form.email}
              onChange={handleChange}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              name="password"
              type="password"
              className="w-full border border-gray-300 p-2 rounded"
              value={form.password}
              onChange={handleChange}
              required
            />
          </div>
          {msg && <p className="text-sm text-red-600">{msg}</p>}
          <button
            type="submit"
            className="w-full py-3 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Sign in
          </button>
        </form>
        <p className="text-center text-sm mt-4">
          New here?{" "}
          <a href="/register" className="text-blue-600 hover:underline">
            Create account
          </a>
        </p>
      </div>
    </div>
  )
}

import { useAuth } from "../features/auth/useAuth"

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const stats = [
    { label: "Resources", value: "12" },
    { label: "Summaries", value: "5" },
    { label: "Quizzes", value: "3" },
    { label: "Flashcards", value: "24" },
  ]
  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-gray-600">
            Welcome back, {user?.name || "Student"}
          </p>
        </div>
        <button
          onClick={logout}
          className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
        >
          Sign out
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <div
            key={s.label}
            className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm"
          >
            <div className="text-gray-500 text-sm">{s.label}</div>
            <div className="text-2xl font-bold">{s.value}</div>
          </div>
        ))}
      </div>
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <h3 className="font-semibold mb-4">Quick Actions</h3>
        <div className="space-y-3">
          <a
            href="/library"
            className="p-3 border rounded hover:bg-gray-50 block"
          >
            Go to Library
          </a>
          <a href="/tutor" className="p-3 border rounded hover:bg-gray-50 block">
            AI Tutor
          </a>
          <a href="/quiz" className="p-3 border rounded hover:bg-gray-50 block">
            Take a Quiz
          </a>
        </div>
      </div>
    </div>
  )
}

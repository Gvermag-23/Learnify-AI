export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center">
      <h1 className="text-4xl font-bold mb-4">Learnify AI</h1>
      <p className="text-lg mb-8 max-w-md">
        One place for all your learning. Upload resources, generate summaries,
        quizzes, flashcards, and chat with your materials.
      </p>
      <div className="space-y-3">
        <a
          href="/login"
          className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
        >
          Sign in
        </a>
        <a
          href="/register"
          className="px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-100 transition"
        >
          Create account
        </a>
      </div>
    </div>
  )
}

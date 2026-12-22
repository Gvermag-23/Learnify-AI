import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import api from "../../api/axios"

const TABS = [
  { id: "summary", label: "Summary" },
  { id: "notes", label: "Notes" },
  { id: "flashcards", label: "Flashcards" },
  { id: "quiz", label: "Quiz" },
]

const SUMMARY_STYLES = ["short", "detailed", "bullets", "chapter", "beginner", "exam"]
const DIFFICULTIES = ["easy", "medium", "hard", "mixed"]
const QUIZ_FORMATS = ["mcq", "true_false", "mixed"]

export default function StudyTools({ resourceId }) {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState("summary")
  const [summaryStyle, setSummaryStyle] = useState("short")
  const [noteStyle, setNoteStyle] = useState("detailed")
  const [cardCount, setCardCount] = useState(10)
  const [difficulty, setDifficulty] = useState("medium")
  const [questionCount, setQuestionCount] = useState(5)
  const [format, setFormat] = useState("mcq")
  const [topics, setTopics] = useState("")
  const [error, setError] = useState("")
  const [flipped, setFlipped] = useState({})
  const [showAnswers, setShowAnswers] = useState(false)

  const contentQuery = useQuery({
    queryKey: ["generated", resourceId, tab],
    enabled: tab !== "quiz",
    queryFn: async () =>
      (await api.get(`/ai/resources/${resourceId}/content`, { params: { type: tab } })).data.items,
  })

  const quizQuery = useQuery({
    queryKey: ["quizzes", resourceId],
    enabled: tab === "quiz",
    queryFn: async () => (await api.get(`/ai/resources/${resourceId}/quizzes`)).data.quizzes,
  })

  const generate = useMutation({
    mutationFn: async () => {
      setError("")
      const endpoints = {
        summary: [`/ai/resources/${resourceId}/summary`, { style: summaryStyle }],
        notes: [`/ai/resources/${resourceId}/notes`, { style: noteStyle }],
        flashcards: [`/ai/resources/${resourceId}/flashcards`, { count: Number(cardCount) }],
        quiz: [
          `/ai/resources/${resourceId}/quiz`,
          {
            difficulty,
            count: Number(questionCount),
            format,
            topics,
          },
        ],
      }
      const [url, body] = endpoints[tab]
      return (await api.post(url, body)).data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["generated", resourceId, tab] })
      queryClient.invalidateQueries({ queryKey: ["quizzes", resourceId] })
      setFlipped({})
      setShowAnswers(false)
    },
    onError: (err) =>
      setError(err.response?.data?.message || "Generation failed. Please try again."),
  })

  const latestContent = contentQuery.data?.[0] || null
  const latestQuiz = quizQuery.data?.[0] || null

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm mt-6">
      <div className="border-b px-6 pt-4 flex gap-2 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id)
              setError("")
            }}
            className={`px-4 py-2 text-sm font-medium rounded-t border-b-2 ${
              tab === t.id
                ? "border-blue-600 text-blue-700"
                : "border-transparent text-gray-600 hover:text-gray-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-6">
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded text-sm">
            {error}
          </div>
        )}

        {tab === "summary" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <select
                value={summaryStyle}
                onChange={(e) => setSummaryStyle(e.target.value)}
                className="border rounded px-3 py-2 text-sm"
              >
                {SUMMARY_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button
                onClick={() => generate.mutate()}
                disabled={generate.isPending}
                className="px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {generate.isPending ? "Generating..." : "Generate Summary"}
              </button>
            </div>
            {latestContent ? (
              <div>
                <div className="text-xs text-gray-500 mb-2">{latestContent.title}</div>
                <p className="whitespace-pre-wrap text-sm text-gray-800">
                  {latestContent.content.summary}
                </p>
              </div>
            ) : (
              <p className="text-sm text-gray-500">No summary generated yet.</p>
            )}
          </div>
        )}

        {tab === "notes" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <select
                value={noteStyle}
                onChange={(e) => setNoteStyle(e.target.value)}
                className="border rounded px-3 py-2 text-sm"
              >
                {SUMMARY_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button
                onClick={() => generate.mutate()}
                disabled={generate.isPending}
                className="px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {generate.isPending ? "Generating..." : "Generate Notes"}
              </button>
            </div>
            {latestContent ? (
              <div className="space-y-5">
                <h3 className="text-lg font-semibold">{latestContent.title}</h3>
                {latestContent.content.sections?.map((section, idx) => (
                  <div key={idx}>
                    <h4 className="font-medium text-gray-900 mb-1">{section.heading}</h4>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-gray-700">
                      {section.points?.map((point, pIdx) => (
                        <li key={pIdx}>{point}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No notes generated yet.</p>
            )}
          </div>
        )}

        {tab === "flashcards" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <label className="text-sm text-gray-600">
                Cards:
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={cardCount}
                  onChange={(e) => setCardCount(e.target.value)}
                  className="ml-2 w-16 border rounded px-2 py-1"
                />
              </label>
              <button
                onClick={() => generate.mutate()}
                disabled={generate.isPending}
                className="px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {generate.isPending ? "Generating..." : "Generate Flashcards"}
              </button>
            </div>
            {latestContent?.content.cards?.length ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {latestContent.content.cards.map((card, idx) => (
                  <button
                    key={idx}
                    onClick={() => setFlipped((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                    className="text-left p-4 rounded-lg border border-gray-200 hover:bg-gray-50 min-h-[96px]"
                  >
                    <div className="text-xs uppercase tracking-wide text-gray-400 mb-2">
                      {flipped[idx] ? "Answer" : `Card ${idx + 1} · Question`}
                    </div>
                    <div className="text-sm text-gray-800">
                      {flipped[idx] ? card.back : card.front}
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No flashcards generated yet.</p>
            )}
          </div>
        )}

        {tab === "quiz" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="border rounded px-3 py-2 text-sm"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="border rounded px-3 py-2 text-sm"
              >
                {QUIZ_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <label className="text-sm text-gray-600">
                Questions:
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(e.target.value)}
                  className="ml-2 w-16 border rounded px-2 py-1"
                />
              </label>
              <input
                type="text"
                placeholder="Optional topic filter"
                value={topics}
                onChange={(e) => setTopics(e.target.value)}
                className="border rounded px-3 py-2 text-sm"
              />
              <button
                onClick={() => generate.mutate()}
                disabled={generate.isPending}
                className="px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {generate.isPending ? "Generating..." : "Generate Quiz"}
              </button>
            </div>

            {latestQuiz ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">{latestQuiz.title}</h3>
                  <button
                    onClick={() => setShowAnswers(!showAnswers)}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    {showAnswers ? "Hide answers" : "Show answers"}
                  </button>
                </div>
                {latestQuiz.questions?.map((q, idx) => (
                  <div key={idx} className="border rounded-lg p-4">
                    <div className="text-xs uppercase text-gray-400 mb-1">
                      Q{idx + 1} · {q.type} · {latestQuiz.difficulty}
                    </div>
                    <div className="font-medium text-sm mb-2">{q.question}</div>
                    {q.options?.length > 0 && (
                      <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1">
                        {q.options.map((opt, oIdx) => (
                          <li
                            key={oIdx}
                            className={
                              showAnswers && opt === q.correctAnswer
                                ? "text-green-700 font-medium"
                                : ""
                            }
                          >
                            {opt}
                          </li>
                        ))}
                      </ul>
                    )}
                    {showAnswers && (
                      <div className="mt-3 pt-3 border-t text-sm">
                        <div className="text-green-700 font-medium">
                          Answer: {q.correctAnswer}
                        </div>
                        {q.explanation && (
                          <p className="text-gray-600 mt-1">{q.explanation}</p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No quiz generated yet.</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
